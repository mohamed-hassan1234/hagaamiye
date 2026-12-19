import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { can } from '../lib/auth.js';
import { parse, notFound } from '../lib/errors.js';
import { Video, Gallery, CampaignPoster, VideoCategory, videoPublicFilter, isVideoPublic } from '../models/media.js';
import { AnalyticsDaily, Feedback } from '../models/system.js';
import { CampaignValue } from '../models/content.js';
import { buildBootstrap, cached, mediaMap, serializeVideos } from '../services/content.js';

export const publicRouter = Router();

/** Draft content is only served to signed-in CMS users who ask for preview. */
const isPreview = (req: any) => req.query.preview === '1' && can(req.user, 'read');

function cacheHeaders(res: any, preview: boolean, seconds = 30) {
  res.setHeader('Cache-Control', preview ? 'private, no-store' : `public, max-age=${seconds}, stale-while-revalidate=300`);
}

publicRouter.get('/bootstrap', async (req, res) => {
  const preview = isPreview(req);
  const data = preview ? await buildBootstrap(true) : await cached('bootstrap', 60_000, () => buildBootstrap(false));
  cacheHeaders(res, preview);
  res.json(data);
});

publicRouter.get('/videos', async (req, res) => {
  const q = parse(
    z.object({
      q: z.string().max(100).optional(),
      category: z.string().max(80).optional(),
      orientation: z.enum(['horizontal', 'vertical', 'square']).optional(),
      page: z.coerce.number().int().min(1).max(500).default(1),
      limit: z.coerce.number().int().min(1).max(60).default(24),
    }),
    req.query,
  );
  const preview = isPreview(req);
  const key = `videos:${JSON.stringify(q)}`;
  const run = async () => {
    const filter: any = preview ? { status: 'ready', publishState: { $ne: 'archived' } } : videoPublicFilter();
    if (q.category) {
      const cat = await VideoCategory.findOne({ slug: q.category }).lean();
      filter.categoryId = cat?._id ?? null;
    }
    if (q.orientation) filter.orientation = q.orientation;
    if (q.q) {
      const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$and = [{ $or: [{ 'title.so': rx }, { 'title.en': rx }, { 'description.so': rx }, { 'description.en': rx }, { tags: rx }] }];
    }
    const [items, total, featured, categories] = await Promise.all([
      Video.find(filter).sort({ featured: -1, order: 1, publishAt: -1, createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
      Video.countDocuments(filter),
      Video.findOne({ ...(preview ? { status: 'ready' } : videoPublicFilter()), featured: true }).sort({ updatedAt: -1 }).lean(),
      VideoCategory.find({ visible: true }).sort({ order: 1 }).lean(),
    ]);
    return {
      items: await serializeVideos(items as any),
      total,
      page: q.page,
      pages: Math.ceil(total / q.limit),
      featured: featured ? (await serializeVideos([featured as any]))[0] : null,
      categories: categories.map((c) => ({ slug: c.slug, name: c.name })),
    };
  };
  const data = preview ? await run() : await cached(key, 30_000, run);
  cacheHeaders(res, preview);
  res.json(data);
});

publicRouter.get('/videos/:slug', async (req, res) => {
  const preview = isPreview(req);
  const v = await Video.findOne({ slug: req.params.slug }).lean();
  if (!v || (!preview && !isVideoPublic(v as any))) throw notFound('Video not found');
  const base = preview ? { status: 'ready' } : videoPublicFilter();
  const ordered = await Video.find(base).sort({ featured: -1, order: 1, publishAt: -1, createdAt: -1 }).select('_id').lean();
  const idx = ordered.findIndex((o) => String(o._id) === String(v._id));
  const prevId = idx > 0 ? ordered[idx - 1]._id : null;
  const nextId = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1]._id : null;
  const related = await Video.find({ ...base, _id: { $ne: v._id }, ...(v.categoryId ? { categoryId: v.categoryId } : {}) }).limit(8).lean();
  const extra = related.length < 4 ? await Video.find({ ...base, _id: { $nin: [v._id, ...related.map((r) => r._id)] } }).limit(8 - related.length).lean() : [];
  const neighbours = await Video.find({ _id: { $in: [prevId, nextId].filter(Boolean) } }).lean();
  const [video] = await serializeVideos([v as any]);
  const rel = await serializeVideos([...related, ...extra] as any);
  const nb = await serializeVideos(neighbours as any);
  cacheHeaders(res, preview);
  res.json({
    video,
    related: rel,
    prev: nb.find((n) => n.id === String(prevId)) ?? null,
    next: nb.find((n) => n.id === String(nextId)) ?? null,
  });
});

const viewLimiter = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });
publicRouter.post('/videos/:slug/view', viewLimiter, async (req, res) => {
  await Video.updateOne({ slug: req.params.slug, ...videoPublicFilter() }, { $inc: { views: 1 } });
  res.status(204).end();
});

publicRouter.get('/gallery', async (_req, res) => {
  const data = await cached('gallery', 60_000, async () => {
    const items = await Gallery.find({ visible: true }).sort({ order: 1, createdAt: -1 }).lean();
    const media = await mediaMap(items.map((i) => String(i.mediaId)));
    return { items: items.filter((i) => media[String(i.mediaId)]).map((i) => ({ id: String(i._id), caption: i.caption, media: media[String(i.mediaId)] })) };
  });
  cacheHeaders(res, false, 60);
  res.json(data);
});

publicRouter.get('/posters', async (_req, res) => {
  const data = await cached('posters', 60_000, async () => {
    const items = await CampaignPoster.find({ visible: true }).sort({ order: 1, createdAt: -1 }).lean();
    const media = await mediaMap(items.flatMap((i) => [String(i.mediaId), i.fileMediaId ? String(i.fileMediaId) : '']));
    return {
      items: items
        .filter((i) => media[String(i.mediaId)])
        .map((i) => ({ id: String(i._id), title: i.title, media: media[String(i.mediaId)], file: i.fileMediaId ? media[String(i.fileMediaId)] ?? null : null })),
    };
  });
  cacheHeaders(res, false, 60);
  res.json(data);
});

const feedbackLimiter = rateLimit({ windowMs: 10 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many submissions. Please try again later.' } });
publicRouter.post('/feedback', feedbackLimiter, async (req, res) => {
  const body = parse(
    z.object({
      valueSlug: z.string().max(60).regex(/^[a-z0-9-]*$/).default(''),
      message: z.string().trim().min(3).max(2000),
      lang: z.enum(['so', 'en']).default('so'),
      website: z.string().max(0).optional(), // honeypot: must stay empty
    }),
    req.body,
  );
  if (body.valueSlug && !(await CampaignValue.exists({ slug: body.valueSlug }))) body.valueSlug = '';
  await Feedback.create({ valueSlug: body.valueSlug, message: body.message, lang: body.lang });
  res.status(201).json({ ok: true });
});

const analyticsLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false });
const EVENTS = ['pageview', 'video_play', 'share', 'poster_download', 'intro_complete', 'intro_skip', 'value_open'] as const;
publicRouter.post('/analytics', analyticsLimiter, async (req, res) => {
  const body = parse(z.object({ event: z.enum(EVENTS).default('pageview'), path: z.string().max(200).regex(/^\/[\w\-/?=&.%]*$/).default('/') }), req.body);
  const date = new Date().toISOString().slice(0, 10);
  const pathOnly = body.path.split('?')[0].slice(0, 120);
  await AnalyticsDaily.updateOne({ date, event: body.event, path: pathOnly }, { $inc: { count: 1 } }, { upsert: true });
  res.status(204).end();
});
