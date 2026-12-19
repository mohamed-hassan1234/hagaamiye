import fsp from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { requirePerm } from '../lib/auth.js';
import { parse, notFound, badRequest, conflict } from '../lib/errors.js';
import { L } from '../lib/schemas.js';
import { MediaAsset, Video, VideoCategory, VideoProcessingJob, Gallery, CampaignPoster } from '../models/media.js';
import { ingestDocument, ingestImage, serializeMedia, slugify, sniffFile, randomSlugSuffix } from '../lib/media.js';
import { storage } from '../lib/storage.js';
import { cleanupUploads, uploadImages, uploadSmall, uploadVideo } from '../lib/upload.js';
import { findMediaReferences, invalidatePublicCache, mediaMap, serializeVideos } from '../services/content.js';
import { cancelVideoProcessing, enqueueVideo } from '../services/videoWorker.js';
import { logActivity } from '../lib/activity.js';

export const adminMediaRouter = Router();
const id24 = z.string().regex(/^[a-f0-9]{24}$/i);

/* ================= Media library ================= */
adminMediaRouter.get('/media', requirePerm('read'), async (req, res) => {
  const q = parse(z.object({ kind: z.enum(['image', 'document', 'audio']).optional(), q: z.string().max(100).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(40) }), req.query);
  const filter: any = {};
  if (q.kind) filter.kind = q.kind;
  if (q.q) filter.originalName = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [items, total] = await Promise.all([
    MediaAsset.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    MediaAsset.countDocuments(filter),
  ]);
  res.json({ items: items.map((m) => serializeMedia(m as any)), total, pages: Math.ceil(total / q.limit) });
});

adminMediaRouter.post('/media', requirePerm('read'), cleanupUploads, uploadImages.array('files', 20), async (req, res) => {
  const u = req.user!;
  if (!['super_admin', 'admin', 'editor', 'media_manager'].includes(u.role)) throw badRequest('Your role cannot upload media');
  const files = (req.files as Express.Multer.File[]) ?? [];
  if (!files.length) throw badRequest('No files uploaded');
  const out: any[] = [];
  const errors: { name: string; error: string }[] = [];
  for (const f of files) {
    try {
      const s = await sniffFile(f.path);
      const doc = s?.kind === 'document' || s?.kind === 'audio' ? await ingestDocument(f.path, f.originalname, u.id) : await ingestImage(f.path, f.originalname, u.id);
      out.push(serializeMedia(doc as any));
      await logActivity(req, 'media.upload', 'media', String(doc._id), f.originalname);
    } catch (e: any) {
      errors.push({ name: f.originalname, error: e?.message ?? 'Upload failed' });
    }
  }
  res.status(out.length ? 201 : 422).json({ items: out, errors });
});

adminMediaRouter.patch('/media/:id', requirePerm('read'), async (req, res) => {
  const body = parse(z.object({ alt: L(300).optional(), focalX: z.number().min(0).max(100).optional(), focalY: z.number().min(0).max(100).optional(), tags: z.array(z.string().max(40)).max(20).optional() }), req.body);
  const m = await MediaAsset.findByIdAndUpdate(req.params.id, body, { new: true }).lean();
  if (!m) throw notFound();
  invalidatePublicCache();
  await logActivity(req, 'media.update', 'media', String(m._id));
  res.json(serializeMedia(m as any));
});

adminMediaRouter.get('/media/:id', requirePerm('read'), async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(String(req.params.id))) throw notFound();
  const m = await MediaAsset.findById(req.params.id).lean();
  if (!m) throw notFound();
  res.json(serializeMedia(m as any));
});

adminMediaRouter.get('/media/:id/references', requirePerm('read'), async (req, res) => {
  res.json({ references: await findMediaReferences(String(req.params.id)) });
});

adminMediaRouter.delete('/media/:id', requirePerm('media:write'), async (req, res) => {
  const m = await MediaAsset.findById(req.params.id);
  if (!m) throw notFound();
  const refs = await findMediaReferences(String(m._id));
  if (refs.length && req.query.force !== '1') throw conflict('This file is still used on the website', { references: refs });
  await storage.remove(m.kind === 'image' ? `images/${m._id}` : `files/${m._id}`);
  await m.deleteOne();
  invalidatePublicCache();
  await logActivity(req, 'media.delete', 'media', String(m._id), m.originalName);
  res.status(204).end();
});

/* ================= Video categories ================= */
adminMediaRouter.get('/video-categories', requirePerm('read'), async (_req, res) => {
  const cats = await VideoCategory.find().sort({ order: 1 }).lean();
  const counts = await Video.aggregate([{ $group: { _id: '$categoryId', n: { $sum: 1 } } }]);
  const cm = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ items: cats.map((c) => ({ ...c, id: String(c._id), videoCount: cm.get(String(c._id)) ?? 0 })) });
});
const catBody = z.object({ slug: z.string().max(80).optional(), name: L(120), visible: z.boolean().default(true) });
adminMediaRouter.post('/video-categories', requirePerm('media:write'), async (req, res) => {
  const b = parse(catBody, req.body);
  const slug = slugify(b.slug || b.name.so || b.name.en);
  if (!slug) throw badRequest('Name required');
  const max = await VideoCategory.findOne().sort({ order: -1 }).lean();
  const c = await VideoCategory.create({ ...b, slug, order: (max?.order ?? 0) + 1 });
  invalidatePublicCache();
  await logActivity(req, 'video_category.create', 'video_category', String(c._id), slug);
  res.status(201).json(c);
});
adminMediaRouter.put('/video-categories/:id', requirePerm('media:write'), async (req, res) => {
  const b = parse(catBody, req.body);
  const c = await VideoCategory.findByIdAndUpdate(req.params.id, { ...b, ...(b.slug ? { slug: slugify(b.slug) } : {}) }, { new: true });
  if (!c) throw notFound();
  invalidatePublicCache();
  await logActivity(req, 'video_category.update', 'video_category', String(c._id));
  res.json(c);
});
adminMediaRouter.post('/video-categories/reorder', requirePerm('media:write'), async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(id24).max(100) }), req.body);
  await Promise.all(ids.map((id, i) => VideoCategory.updateOne({ _id: id }, { order: i + 1 })));
  invalidatePublicCache();
  res.json({ ok: true });
});
adminMediaRouter.delete('/video-categories/:id', requirePerm('media:write'), async (req, res) => {
  await Video.updateMany({ categoryId: req.params.id }, { categoryId: null });
  await VideoCategory.deleteOne({ _id: req.params.id });
  invalidatePublicCache();
  await logActivity(req, 'video_category.delete', 'video_category', String(req.params.id));
  res.status(204).end();
});

/* ================= Videos ================= */
async function videoOut(v: any) {
  const [s] = await serializeVideos([v]);
  const job = await VideoProcessingJob.findOne({ videoId: v._id }).sort({ createdAt: -1 }).lean();
  return {
    ...s,
    categoryId: v.categoryId ? String(v.categoryId) : null,
    publishAt: v.publishAt,
    order: v.order,
    originalName: v.originalName,
    sourceSize: v.sourceSize,
    processingProgress: v.processingProgress,
    processingError: v.processingError,
    customThumbnailMediaId: v.customThumbnailMediaId ? String(v.customThumbnailMediaId) : null,
    job: job ? { status: job.status, step: job.step, progress: job.progress, attempts: job.attempts, error: job.error } : null,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

adminMediaRouter.get('/videos', requirePerm('read'), async (req, res) => {
  const q = parse(z.object({ q: z.string().max(100).optional(), status: z.string().max(20).optional(), publishState: z.string().max(20).optional(), category: z.string().max(30).optional(), page: z.coerce.number().int().min(1).default(1) }), req.query);
  const filter: any = {};
  if (q.status) filter.status = q.status;
  if (q.publishState) filter.publishState = q.publishState;
  if (q.category) filter.categoryId = q.category;
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ 'title.so': rx }, { 'title.en': rx }, { slug: rx }, { originalName: rx }];
  }
  const [items, total] = await Promise.all([Video.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * 30).limit(30).lean(), Video.countDocuments(filter)]);
  res.json({ items: await Promise.all(items.map(videoOut)), total, pages: Math.ceil(total / 30) });
});

/** Status endpoint used for polling processing progress of several videos at once. */
adminMediaRouter.get('/videos-status', requirePerm('read'), async (req, res) => {
  const ids = String(req.query.ids ?? '').split(',').filter((s) => /^[a-f0-9]{24}$/i.test(s)).slice(0, 50);
  const vids = await Video.find({ _id: { $in: ids } }).select('status processingProgress processingError').lean();
  res.json({ items: vids.map((v) => ({ id: String(v._id), status: v.status, progress: v.processingProgress, error: v.processingError })) });
});

async function acceptVideoFile(file: Express.Multer.File | undefined) {
  if (!file) throw badRequest('No video file uploaded');
  const s = await sniffFile(file.path);
  if (!s || s.kind !== 'video') throw badRequest('Unsupported file. Upload an MP4, MOV, WebM, MKV, AVI, 3GP or MPEG-TS video.');
  return s;
}

adminMediaRouter.post('/videos', requirePerm('media:write'), cleanupUploads, uploadVideo.single('file'), async (req, res) => {
  const s = await acceptVideoFile(req.file);
  const file = req.file!;
  const meta = parse(z.object({ titleSo: z.string().max(200).optional(), titleEn: z.string().max(200).optional(), categoryId: id24.optional().or(z.literal('')) }), req.body);
  const titleSo = meta.titleSo || path.parse(file.originalname).name.replace(/[_-]+/g, ' ').slice(0, 120);
  let slug = slugify(titleSo) || 'video';
  if (await Video.exists({ slug })) slug = `${slug}-${randomSlugSuffix()}`;
  const _id = new mongoose.Types.ObjectId();
  const sourceKey = `videos/${_id}/source.${s.ext}`;
  await storage.putFile(sourceKey, file.path, s.mime);
  const v = await Video.create({
    _id,
    slug,
    title: { so: titleSo, en: meta.titleEn ?? '' },
    categoryId: meta.categoryId || null,
    originalName: file.originalname.slice(0, 200),
    sourceKey,
    sourceSize: file.size,
    status: 'processing',
    publishState: 'draft',
    createdBy: req.user!.id,
  });
  await enqueueVideo(String(v._id));
  await logActivity(req, 'video.upload', 'video', String(v._id), file.originalname);
  res.status(201).json(await videoOut(v.toObject()));
});

adminMediaRouter.get('/videos/:id', requirePerm('read'), async (req, res) => {
  const v = await Video.findById(req.params.id).lean();
  if (!v) throw notFound();
  res.json(await videoOut(v));
});

adminMediaRouter.patch('/videos/:id', requirePerm('media:write'), async (req, res) => {
  const b = parse(
    z.object({
      slug: z.string().max(80).optional(),
      title: L(200).optional(),
      description: L(4000).optional(),
      transcript: L(50000).optional(),
      categoryId: id24.nullable().optional(),
      tags: z.array(z.string().max(40)).max(20).optional(),
      publishState: z.enum(['draft', 'published', 'scheduled', 'archived']).optional(),
      publishAt: z.coerce.date().nullable().optional(),
      featured: z.boolean().optional(),
      order: z.number().int().min(0).max(100000).optional(),
      customThumbnailMediaId: id24.nullable().optional(),
    }),
    req.body,
  );
  const v = await Video.findById(req.params.id);
  if (!v) throw notFound();
  if (b.slug !== undefined) {
    const slug = slugify(b.slug);
    if (!slug) throw badRequest('Invalid slug');
    if (slug !== v.slug && (await Video.exists({ slug }))) throw conflict('Slug already in use');
    v.slug = slug;
  }
  if (b.publishState === 'scheduled' && !(b.publishAt ?? v.publishAt)) throw badRequest('Choose a publish date for scheduled videos');
  if (b.publishState === 'published' && v.status !== 'ready') throw badRequest('The video is still processing; publish it when it is ready (or schedule it).');
  if (b.featured) await Video.updateMany({ _id: { $ne: v._id } }, { featured: false });
  const { slug: _s, ...rest } = b;
  Object.assign(v, rest);
  if (b.publishState === 'published' && !v.publishAt) v.publishAt = new Date();
  await v.save();
  invalidatePublicCache();
  await logActivity(req, 'video.update', 'video', String(v._id), Object.keys(b).join(','));
  res.json(await videoOut(v.toObject()));
});

adminMediaRouter.post('/videos/:id/replace', requirePerm('media:write'), cleanupUploads, uploadVideo.single('file'), async (req, res) => {
  const s = await acceptVideoFile(req.file);
  const v = await Video.findById(req.params.id);
  if (!v) throw notFound();
  cancelVideoProcessing(String(v._id));
  await storage.remove(`videos/${v._id}`);
  v.sourceKey = `videos/${v._id}/source.${s.ext}`;
  await storage.putFile(v.sourceKey, req.file!.path, s.mime);
  v.originalName = req.file!.originalname.slice(0, 200);
  v.sourceSize = req.file!.size;
  v.renditions = [] as any;
  v.thumbnailVariants = [] as any;
  v.captions = [] as any;
  v.hlsKey = '';
  v.status = 'processing';
  await v.save();
  await enqueueVideo(String(v._id));
  invalidatePublicCache();
  await logActivity(req, 'video.replace', 'video', String(v._id), req.file!.originalname);
  res.json(await videoOut(v.toObject()));
});

adminMediaRouter.post('/videos/:id/retry', requirePerm('media:write'), async (req, res) => {
  const v = await Video.findById(req.params.id);
  if (!v) throw notFound();
  if (!v.sourceKey || !(await storage.exists(v.sourceKey))) throw badRequest('Original upload is missing; replace the file instead.');
  await enqueueVideo(String(v._id));
  await logActivity(req, 'video.retry', 'video', String(v._id));
  res.json(await videoOut((await Video.findById(v._id).lean())!));
});

adminMediaRouter.post('/videos/:id/cancel', requirePerm('media:write'), async (req, res) => {
  cancelVideoProcessing(String(req.params.id));
  await VideoProcessingJob.updateMany({ videoId: req.params.id, status: 'queued' }, { status: 'cancelled' });
  await Video.updateOne({ _id: req.params.id, status: 'processing' }, { status: 'failed', processingError: 'Processing cancelled' });
  const v = await Video.findById(req.params.id).lean();
  if (!v) throw notFound();
  await logActivity(req, 'video.cancel', 'video', String(v._id));
  res.json(await videoOut(v));
});

adminMediaRouter.post('/videos/:id/thumbnail', requirePerm('media:write'), cleanupUploads, uploadImages.single('file'), async (req, res) => {
  const v = await Video.findById(req.params.id);
  if (!v) throw notFound();
  if (!req.file) throw badRequest('No image uploaded');
  const m = await ingestImage(req.file.path, req.file.originalname, req.user!.id);
  v.customThumbnailMediaId = m._id;
  await v.save();
  invalidatePublicCache();
  await logActivity(req, 'video.thumbnail', 'video', String(v._id));
  res.json(await videoOut(v.toObject()));
});

adminMediaRouter.post('/videos/:id/captions', requirePerm('media:write'), cleanupUploads, uploadSmall.single('file'), async (req, res) => {
  const { lang, label } = parse(z.object({ lang: z.enum(['so', 'en']), label: z.string().max(40).default('') }), req.body);
  const v = await Video.findById(req.params.id);
  if (!v) throw notFound();
  if (!req.file) throw badRequest('No caption file uploaded');
  const s = await sniffFile(req.file.path);
  if (!s || s.kind !== 'vtt') throw badRequest('Captions must be a WebVTT (.vtt) file');
  const text = await fsp.readFile(req.file.path, 'utf8');
  if (/<script|javascript:/i.test(text)) throw badRequest('Caption file contains disallowed content');
  const key = `videos/${v._id}/captions-${lang}.vtt`;
  await storage.putBuffer(key, Buffer.from(text, 'utf8'), 'text/vtt');
  v.captions = [...(v.captions ?? []).filter((c) => c.lang !== lang), { lang, label: label || (lang === 'so' ? 'Soomaali' : 'English'), key }] as any;
  await v.save();
  invalidatePublicCache();
  await logActivity(req, 'video.captions', 'video', String(v._id), lang);
  res.json(await videoOut(v.toObject()));
});

adminMediaRouter.delete('/videos/:id/captions/:lang', requirePerm('media:write'), async (req, res) => {
  const v = await Video.findById(req.params.id);
  if (!v) throw notFound();
  v.captions = (v.captions ?? []).filter((c) => c.lang !== req.params.lang) as any;
  await v.save();
  await storage.remove(`videos/${v._id}/captions-${req.params.lang}.vtt`);
  invalidatePublicCache();
  res.json(await videoOut(v.toObject()));
});

adminMediaRouter.delete('/videos/:id', requirePerm('media:write'), async (req, res) => {
  const v = await Video.findById(req.params.id);
  if (!v) throw notFound();
  cancelVideoProcessing(String(v._id));
  await VideoProcessingJob.deleteMany({ videoId: v._id });
  await storage.remove(`videos/${v._id}`);
  await v.deleteOne();
  invalidatePublicCache();
  await logActivity(req, 'video.delete', 'video', String(v._id), v.slug);
  res.status(204).end();
});

/* ================= Gallery + Posters (simple ordered collections) ================= */
function orderedCollection(name: 'gallery' | 'posters') {
  const M: any = name === 'gallery' ? Gallery : CampaignPoster;
  const body =
    name === 'gallery'
      ? z.object({ mediaId: id24, caption: L(300).default({ so: '', en: '' }), visible: z.boolean().default(true) })
      : z.object({ mediaId: id24, fileMediaId: id24.nullable().default(null), title: L(200).default({ so: '', en: '' }), visible: z.boolean().default(true) });

  const out = async (items: any[]) => {
    const media = await mediaMap(items.flatMap((i) => [String(i.mediaId), i.fileMediaId ? String(i.fileMediaId) : '']));
    return items.map((i) => ({ ...i, id: String(i._id), media: media[String(i.mediaId)] ?? null, file: i.fileMediaId ? media[String(i.fileMediaId)] ?? null : null }));
  };

  adminMediaRouter.get(`/${name}`, requirePerm('read'), async (_req, res) => {
    res.json({ items: await out(await M.find().sort({ order: 1, createdAt: -1 }).lean()) });
  });
  adminMediaRouter.post(`/${name}`, requirePerm('media:write'), async (req, res) => {
    const b = parse(body, req.body);
    if (!(await MediaAsset.exists({ _id: b.mediaId, kind: 'image' }))) throw badRequest('Choose an image from the media library');
    const max = await M.findOne().sort({ order: -1 }).lean();
    const doc = await M.create({ ...b, order: (max?.order ?? 0) + 1 });
    invalidatePublicCache();
    await logActivity(req, `${name}.create`, name, String(doc._id));
    res.status(201).json((await out([doc.toObject()]))[0]);
  });
  adminMediaRouter.put(`/${name}/:id`, requirePerm('media:write'), async (req, res) => {
    const b = parse(body, req.body);
    const doc = await M.findByIdAndUpdate(req.params.id, b, { new: true }).lean();
    if (!doc) throw notFound();
    invalidatePublicCache();
    await logActivity(req, `${name}.update`, name, String(doc._id));
    res.json((await out([doc]))[0]);
  });
  adminMediaRouter.post(`/${name}/reorder`, requirePerm('media:write'), async (req, res) => {
    const { ids } = parse(z.object({ ids: z.array(id24).max(500) }), req.body);
    await Promise.all(ids.map((id, i) => M.updateOne({ _id: id }, { order: i + 1 })));
    invalidatePublicCache();
    res.json({ ok: true });
  });
  adminMediaRouter.delete(`/${name}/:id`, requirePerm('media:write'), async (req, res) => {
    await M.deleteOne({ _id: req.params.id });
    invalidatePublicCache();
    await logActivity(req, `${name}.delete`, name, String(req.params.id));
    res.status(204).end();
  });
}
orderedCollection('gallery');
orderedCollection('posters');
