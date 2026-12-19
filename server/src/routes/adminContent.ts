import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { requirePerm, hashPassword } from '../lib/auth.js';
import { parse, notFound, badRequest, forbidden } from '../lib/errors.js';
import { SINGLETON_SCHEMAS, valueSchema, passwordSchema } from '../lib/schemas.js';
import { SINGLETONS, CampaignValue, ContentRevision, type SingletonKey } from '../models/content.js';
import { ActivityLog, AnalyticsDaily, Feedback, Translation, User, ROLES } from '../models/system.js';
import { Video, MediaAsset } from '../models/media.js';
import { getSingletonDoc, invalidatePublicCache, recordRevision, uiStrings, seedContent, filmDefaults } from '../services/content.js';
import { logActivity } from '../lib/activity.js';
import { slugify } from '../lib/media.js';

export const adminContentRouter = Router();

const keyParam = (k: string): SingletonKey => {
  if (!(k in SINGLETONS)) throw notFound('Unknown content section');
  return k as SingletonKey;
};
const perm = (key: SingletonKey) => (key === 'site' || key === 'animation' || key === 'intro' ? 'settings:write' : 'content:write');

/* ---------------- dashboard ---------------- */
adminContentRouter.get('/dashboard', requirePerm('read'), async (_req, res) => {
  const since = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  const [videos, processing, media, feedbackNew, feedbackTotal, values, views, recent, singletons] = await Promise.all([
    Video.countDocuments(),
    Video.countDocuments({ status: 'processing' }),
    MediaAsset.countDocuments(),
    Feedback.countDocuments({ status: 'new' }),
    Feedback.countDocuments(),
    CampaignValue.countDocuments(),
    AnalyticsDaily.aggregate([{ $match: { date: { $gte: since }, event: 'pageview' } }, { $group: { _id: null, n: { $sum: '$count' } } }]),
    ActivityLog.find().sort({ createdAt: -1 }).limit(8).lean(),
    Promise.all(Object.entries(SINGLETONS).map(async ([k, M]) => {
      const d = await M.findOne().lean();
      return { key: k, unpublished: !!d && JSON.stringify(d.draft) !== JSON.stringify(d.published), publishedAt: d?.publishedAt ?? null };
    })),
  ]);
  const valueDocs = await CampaignValue.find().lean();
  const unpublishedValues = valueDocs.filter((v) => JSON.stringify(v.draft) !== JSON.stringify(v.published)).map((v) => v.slug);
  res.json({
    counts: { videos, processing, media, feedbackNew, feedbackTotal, values, views30d: views[0]?.n ?? 0 },
    unpublished: [...singletons.filter((s) => s.unpublished).map((s) => s.key), ...unpublishedValues.map((s) => `value:${s}`)],
    recent,
  });
});

/* ---------------- singletons ---------------- */
function summarize(doc: any) {
  return {
    draft: doc.draft,
    published: doc.published,
    publishedAt: doc.publishedAt,
    draftUpdatedAt: doc.draftUpdatedAt,
    version: doc.version,
    hasUnpublishedChanges: JSON.stringify(doc.draft) !== JSON.stringify(doc.published),
  };
}

adminContentRouter.get('/content/:key', requirePerm('read'), async (req, res) => {
  const key = keyParam(String(req.params.key));
  res.json(summarize(await getSingletonDoc(key)));
});

adminContentRouter.put('/content/:key', async (req, res, next) => {
  const key = keyParam(String(req.params.key));
  requirePerm(perm(key))(req, res, async (err?: unknown) => {
    if (err) return next(err);
    try {
      const data = parse(SINGLETON_SCHEMAS[key], req.body?.data);
      const doc = await getSingletonDoc(key);
      doc.draft = data;
      doc.draftUpdatedAt = new Date();
      doc.updatedBy = req.user!.id as any;
      doc.markModified('draft');
      await doc.save();
      invalidatePublicCache();
      await logActivity(req, 'content.save_draft', key, key);
      res.json(summarize(doc));
    } catch (e) {
      next(e);
    }
  });
});

adminContentRouter.post('/content/:key/publish', requirePerm('content:publish'), async (req, res) => {
  const key = keyParam(String(req.params.key));
  if (perm(key) === 'settings:write' && !['super_admin', 'admin'].includes(req.user!.role)) throw forbidden('Only administrators can publish site settings');
  const doc = await getSingletonDoc(key);
  const data = parse(SINGLETON_SCHEMAS[key], doc.draft);
  doc.draft = data;
  doc.published = data;
  doc.publishedAt = new Date();
  doc.version = (doc.version ?? 0) + 1;
  doc.markModified('draft');
  doc.markModified('published');
  await doc.save();
  await recordRevision(req, key, key, data, doc.version, 'publish', String(req.body?.label ?? '').slice(0, 120));
  invalidatePublicCache();
  await logActivity(req, 'content.publish', key, key, `v${doc.version}`);
  res.json(summarize(doc));
});

adminContentRouter.post('/content/:key/discard', requirePerm('content:write'), async (req, res) => {
  const key = keyParam(String(req.params.key));
  const doc = await getSingletonDoc(key);
  if (doc.published) {
    doc.draft = doc.published;
    doc.markModified('draft');
    await doc.save();
  }
  invalidatePublicCache();
  res.json(summarize(doc));
});

/* ---------------- revisions (all entities) ---------------- */
adminContentRouter.get('/revisions', requirePerm('read'), async (req, res) => {
  const q = parse(z.object({ entityType: z.string().max(40).optional(), entityId: z.string().max(80).optional(), limit: z.coerce.number().int().min(1).max(200).default(50) }), req.query);
  const filter: any = {};
  if (q.entityType) filter.entityType = q.entityType;
  if (q.entityId) filter.entityId = q.entityId;
  const items = await ContentRevision.find(filter).sort({ createdAt: -1 }).limit(q.limit).select('-data').lean();
  res.json({ items });
});

adminContentRouter.get('/revisions/:id', requirePerm('read'), async (req, res) => {
  const r = await ContentRevision.findById(req.params.id).lean();
  if (!r) throw notFound();
  res.json(r);
});

/** Restores a revision into the draft (it is not published until someone publishes). */
adminContentRouter.post('/revisions/:id/restore', requirePerm('content:write'), async (req, res) => {
  const r = await ContentRevision.findById(req.params.id).lean();
  if (!r) throw notFound();
  if (r.entityType === 'value') {
    const v = await CampaignValue.findById(r.entityId);
    if (!v) throw notFound('Value no longer exists');
    const parsed = valueSchema.safeParse(r.data);
    v.draft = parsed.success ? parsed.data : r.data;
    v.draftUpdatedAt = new Date();
    v.markModified('draft');
    await v.save();
  } else {
    const key = keyParam(r.entityType);
    const doc = await getSingletonDoc(key);
    const parsed = SINGLETON_SCHEMAS[key].safeParse(r.data);
    doc.draft = parsed.success ? parsed.data : r.data;
    doc.draftUpdatedAt = new Date();
    doc.markModified('draft');
    await doc.save();
  }
  invalidatePublicCache();
  await logActivity(req, 'content.restore_revision', r.entityType, r.entityId, `revision v${r.version}`);
  res.json({ ok: true });
});

/* ---------------- campaign values (+ chapters + initiatives) ---------------- */
const valueOut = (v: any) => ({
  id: String(v._id),
  slug: v.slug,
  order: v.order,
  draft: v.draft,
  published: v.published,
  publishedAt: v.publishedAt,
  version: v.version,
  hasUnpublishedChanges: JSON.stringify(v.draft) !== JSON.stringify(v.published),
});

adminContentRouter.get('/values', requirePerm('read'), async (_req, res) => {
  const items = await CampaignValue.find().sort({ order: 1 }).lean();
  res.json({ items: items.map(valueOut), stageTitles: seedContent.stageTitles, filmDefaults: Object.fromEntries(Object.entries(filmDefaults).filter(([k]) => !k.startsWith('_'))) });
});

adminContentRouter.post('/values', requirePerm('content:write'), async (req, res) => {
  const body = parse(z.object({ slug: z.string().max(60).optional(), name: z.object({ so: z.string().min(1).max(80), en: z.string().max(80).default('') }) }), req.body);
  const slug = slugify(body.slug || body.name.so);
  if (!slug) throw badRequest('Slug required');
  const max = await CampaignValue.findOne().sort({ order: -1 }).lean();
  const draft = valueSchema.parse({
    name: body.name,
    mainMessage: { so: '', en: '' },
    core: { so: '', en: '' },
    stages: ['aragtida', 'caqabadda', 'xalka', 'fulinta', 'natiijada'].map((key) => ({ key, heading: { so: '', en: '' }, body: { so: '', en: '' } })),
    visible: false,
  });
  const v = await CampaignValue.create({ slug, order: (max?.order ?? 0) + 1, draft, published: null });
  await logActivity(req, 'value.create', 'value', String(v._id), slug);
  res.status(201).json(valueOut(v));
});

adminContentRouter.get('/values/:id', requirePerm('read'), async (req, res) => {
  const v = await CampaignValue.findById(req.params.id).lean();
  if (!v) throw notFound();
  res.json(valueOut(v));
});

adminContentRouter.put('/values/:id', requirePerm('content:write'), async (req, res) => {
  const v = await CampaignValue.findById(req.params.id);
  if (!v) throw notFound();
  const data = parse(valueSchema, req.body?.data);
  if (req.body?.slug && req.body.slug !== v.slug) {
    const slug = slugify(String(req.body.slug));
    if (!slug) throw badRequest('Invalid slug');
    v.slug = slug;
  }
  v.draft = data;
  v.draftUpdatedAt = new Date();
  v.updatedBy = req.user!.id as any;
  v.markModified('draft');
  await v.save();
  invalidatePublicCache();
  await logActivity(req, 'value.save_draft', 'value', String(v._id), v.slug);
  res.json(valueOut(v));
});

adminContentRouter.post('/values/:id/publish', requirePerm('content:publish'), async (req, res) => {
  const v = await CampaignValue.findById(req.params.id);
  if (!v) throw notFound();
  const data = parse(valueSchema, v.draft);
  v.published = data;
  v.publishedAt = new Date();
  v.version = (v.version ?? 0) + 1;
  v.markModified('published');
  await v.save();
  await recordRevision(req, 'value', String(v._id), data, v.version, 'publish', v.slug);
  invalidatePublicCache();
  await logActivity(req, 'value.publish', 'value', String(v._id), `${v.slug} v${v.version}`);
  res.json(valueOut(v));
});

adminContentRouter.post('/values/reorder', requirePerm('content:write'), async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(50) }), req.body);
  await Promise.all(ids.map((id, i) => CampaignValue.updateOne({ _id: id }, { order: i + 1 })));
  invalidatePublicCache();
  await logActivity(req, 'value.reorder', 'value', '', ids.join(','));
  res.json({ ok: true });
});

adminContentRouter.delete('/values/:id', requirePerm('content:publish'), async (req, res) => {
  const v = await CampaignValue.findByIdAndDelete(req.params.id);
  if (!v) throw notFound();
  invalidatePublicCache();
  await logActivity(req, 'value.delete', 'value', String(v._id), v.slug);
  res.status(204).end();
});

/* ---------------- translations (UI strings) ---------------- */
adminContentRouter.get('/translations', requirePerm('read'), async (_req, res) => {
  const overrides = await Translation.find().lean();
  const map = new Map(overrides.map((o) => [o.key, o]));
  const keys = Object.keys(uiStrings.so);
  res.json({
    items: keys.map((key) => ({
      key,
      defaults: { so: uiStrings.so[key] ?? '', en: uiStrings.en[key] ?? '' },
      so: map.get(key)?.so ?? '',
      en: map.get(key)?.en ?? '',
    })),
  });
});

adminContentRouter.put('/translations/:key', requirePerm('content:write'), async (req, res) => {
  const key = String(req.params.key);
  if (!(key in uiStrings.so)) throw notFound('Unknown translation key');
  const body = parse(z.object({ so: z.string().max(500).default(''), en: z.string().max(500).default('') }), req.body);
  if (!body.so && !body.en) await Translation.deleteOne({ key });
  else await Translation.updateOne({ key }, { ...body, key }, { upsert: true });
  invalidatePublicCache();
  await logActivity(req, 'translation.update', 'translation', key);
  res.json({ ok: true });
});

/* ---------------- feedback ---------------- */
adminContentRouter.get('/feedback', requirePerm('read'), async (req, res) => {
  const q = parse(z.object({ status: z.enum(['new', 'read', 'archived']).optional(), value: z.string().max(60).optional(), page: z.coerce.number().int().min(1).default(1) }), req.query);
  const filter: any = {};
  if (q.status) filter.status = q.status;
  if (q.value) filter.valueSlug = q.value;
  const [items, total] = await Promise.all([Feedback.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * 50).limit(50).lean(), Feedback.countDocuments(filter)]);
  res.json({ items, total, pages: Math.ceil(total / 50) });
});
adminContentRouter.patch('/feedback/:id', requirePerm('feedback:manage'), async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['new', 'read', 'archived']) }), req.body);
  const f = await Feedback.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!f) throw notFound();
  res.json(f);
});
adminContentRouter.delete('/feedback/:id', requirePerm('feedback:manage'), async (req, res) => {
  await Feedback.deleteOne({ _id: req.params.id });
  await logActivity(req, 'feedback.delete', 'feedback', String(req.params.id));
  res.status(204).end();
});

/* ---------------- analytics ---------------- */
adminContentRouter.get('/analytics', requirePerm('read'), async (req, res) => {
  const { days } = parse(z.object({ days: z.coerce.number().int().min(1).max(365).default(30) }), req.query);
  const since = new Date(Date.now() - (days - 1) * 86400_000).toISOString().slice(0, 10);
  const [byDay, topPaths, byEvent] = await Promise.all([
    AnalyticsDaily.aggregate([{ $match: { date: { $gte: since }, event: 'pageview' } }, { $group: { _id: '$date', n: { $sum: '$count' } } }, { $sort: { _id: 1 } }]),
    AnalyticsDaily.aggregate([{ $match: { date: { $gte: since }, event: 'pageview' } }, { $group: { _id: '$path', n: { $sum: '$count' } } }, { $sort: { n: -1 } }, { $limit: 15 }]),
    AnalyticsDaily.aggregate([{ $match: { date: { $gte: since } } }, { $group: { _id: '$event', n: { $sum: '$count' } } }, { $sort: { n: -1 } }]),
  ]);
  const topVideos = await Video.find().sort({ views: -1 }).limit(8).select('slug title views').lean();
  res.json({ since, byDay, topPaths, byEvent, topVideos });
});

/* ---------------- activity log ---------------- */
adminContentRouter.get('/activity', requirePerm('logs:read'), async (req, res) => {
  const q = parse(z.object({ page: z.coerce.number().int().min(1).default(1), action: z.string().max(60).optional() }), req.query);
  const filter: any = q.action ? { action: new RegExp('^' + q.action.replace(/[^\w.]/g, '')) } : {};
  const [items, total] = await Promise.all([ActivityLog.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * 50).limit(50).lean(), ActivityLog.countDocuments(filter)]);
  res.json({ items, total, pages: Math.ceil(total / 50) });
});

/* ---------------- users & roles ---------------- */
adminContentRouter.get('/users', requirePerm('users:manage'), async (_req, res) => {
  res.json({ items: await User.find().sort({ createdAt: 1 }).lean(), roles: ROLES });
});
adminContentRouter.post('/users', requirePerm('users:manage'), async (req, res) => {
  const body = parse(z.object({ email: z.string().email().max(200), name: z.string().min(1).max(120), role: z.enum(ROLES), password: passwordSchema }), req.body);
  const u = await User.create({ email: body.email.toLowerCase(), name: body.name, role: body.role, passwordHash: await hashPassword(body.password) });
  await logActivity(req, 'user.create', 'user', String(u._id), `${u.email} (${u.role})`);
  res.status(201).json({ id: String(u._id), email: u.email, name: u.name, role: u.role, active: u.active });
});
adminContentRouter.patch('/users/:id', requirePerm('users:manage'), async (req, res) => {
  const body = parse(z.object({ name: z.string().min(1).max(120).optional(), role: z.enum(ROLES).optional(), active: z.boolean().optional(), password: passwordSchema.optional() }), req.body);
  const u = await User.findById(req.params.id);
  if (!u) throw notFound();
  if (String(u._id) === req.user!.id && (body.role && body.role !== 'super_admin' || body.active === false)) throw badRequest('You cannot demote or deactivate yourself');
  if (u.role === 'super_admin' && ((body.role && body.role !== 'super_admin') || body.active === false)) {
    const others = await User.countDocuments({ role: 'super_admin', active: true, _id: { $ne: u._id } });
    if (others === 0) throw badRequest('At least one active super admin is required');
  }
  if (body.name) u.name = body.name;
  if (body.role) u.role = body.role;
  if (body.active !== undefined) u.active = body.active;
  if (body.password) u.passwordHash = await hashPassword(body.password);
  await u.save();
  if (body.active === false || body.password) await mongoose.model('Session').deleteMany({ userId: u._id });
  await logActivity(req, 'user.update', 'user', String(u._id), JSON.stringify({ ...body, password: body.password ? '***' : undefined }));
  res.json({ id: String(u._id), email: u.email, name: u.name, role: u.role, active: u.active });
});
adminContentRouter.delete('/users/:id', requirePerm('users:manage'), async (req, res) => {
  if (req.params.id === req.user!.id) throw badRequest('You cannot delete yourself');
  const u = await User.findById(req.params.id);
  if (!u) throw notFound();
  if (u.role === 'super_admin' && (await User.countDocuments({ role: 'super_admin', _id: { $ne: u._id } })) === 0) throw badRequest('At least one super admin is required');
  await u.deleteOne();
  await mongoose.model('Session').deleteMany({ userId: u._id });
  await logActivity(req, 'user.delete', 'user', String(u._id), u.email);
  res.status(204).end();
});

