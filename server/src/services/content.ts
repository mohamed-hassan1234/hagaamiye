import { SINGLETON_SCHEMAS } from '../lib/schemas.js';
import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';
import { config } from '../config.js';
import { CampaignValue, ContentRevision, SINGLETONS, type SingletonKey } from '../models/content.js';
import { MediaAsset, Video, VideoCategory, isVideoPublic, type VideoDoc, type VideoCategoryDoc } from '../models/media.js';
import { Translation } from '../models/system.js';
import { serializeMedia, mediaUrl } from '../lib/media.js';
import { notFound } from '../lib/errors.js';

export const seedContent = JSON.parse(fs.readFileSync(path.join(config.sharedDir, 'seed-content.json'), 'utf8'));
export const uiStrings = JSON.parse(fs.readFileSync(path.join(config.sharedDir, 'ui-strings.json'), 'utf8')) as Record<'so' | 'en', Record<string, string>>;

/* ---------------- cache (invalidated on every publish / content change) ---------------- */
let cacheVersion = 1;
const cache = new Map<string, { v: number; at: number; data: unknown }>();
export function invalidatePublicCache() {
  cacheVersion++;
  cache.clear();
}
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.v === cacheVersion && Date.now() - hit.at < ttlMs) return hit.data as T;
  const data = await fn();
  cache.set(key, { v: cacheVersion, at: Date.now(), data });
  return data;
}

/* ---------------- media reference helpers ---------------- */
export function collectMediaIds(obj: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(obj)) obj.forEach((o) => collectMediaIds(o, out));
  else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (/MediaId$/.test(k) && typeof v === 'string' && v) out.add(v);
      else if (/MediaIds$/.test(k) && Array.isArray(v)) v.forEach((x) => typeof x === 'string' && out.add(x));
      else collectMediaIds(v, out);
    }
  }
  return out;
}

export async function mediaMap(ids: Iterable<string>) {
  const list = [...new Set(ids)].filter((id) => /^[a-f0-9]{24}$/i.test(id));
  if (!list.length) return {};
  const docs = await MediaAsset.find({ _id: { $in: list } }).lean();
  return Object.fromEntries(docs.map((d) => [String(d._id), serializeMedia(d as any)]));
}

/** Where is a media asset used? Used to protect against deleting referenced media. */
export async function findMediaReferences(id: string) {
  const refs: string[] = [];
  for (const [key, M] of Object.entries(SINGLETONS)) {
    const doc = await M.findOne().lean();
    if (!doc) continue;
    if (collectMediaIds(doc.draft).has(id) || collectMediaIds(doc.published).has(id)) refs.push(`content:${key}`);
  }
  const values = await CampaignValue.find().lean();
  for (const v of values) if (collectMediaIds(v.draft).has(id) || collectMediaIds(v.published).has(id)) refs.push(`value:${v.slug}`);
  const { Gallery, CampaignPoster } = await import('../models/media.js');
  if (await Gallery.exists({ mediaId: id })) refs.push('gallery');
  if (await CampaignPoster.exists({ $or: [{ mediaId: id }, { fileMediaId: id }] })) refs.push('posters');
  if (await Video.exists({ customThumbnailMediaId: id })) refs.push('video-thumbnail');
  return refs;
}

/* ---------------- singletons: draft / publish / revisions ---------------- */
export async function getSingletonDoc(key: SingletonKey) {
  const M = SINGLETONS[key];
  let doc = await M.findOne();
  if (!doc) doc = await M.create({ draft: seedContent[key] ?? {}, published: null });
  return doc;
}

export async function readSingleton(key: SingletonKey, preview: boolean) {
  const doc = await SINGLETONS[key].findOne().lean();
  if (!doc) return seedContent[key] ?? {};
  const data = (preview ? doc.draft : doc.published ?? doc.draft) as Record<string, any>;
  // Fill fields added after this content was saved with their defaults (backward compatible).
  const parsed = SINGLETON_SCHEMAS[key].safeParse(data);
  return (parsed.success ? parsed.data : data) as Record<string, any>;
}

export const filmDefaults = JSON.parse(fs.readFileSync(path.join(config.sharedDir, 'films.json'), 'utf8')) as Record<string, any[]>;
/** Public film data: stored scenes or the built-in defaults; voiceover ids are resolved through the media map. */
export function publicFilm(v: any, slug: string) {
  const f = v.film ?? {};
  const scenes = (Array.isArray(f.scenes) && f.scenes.length ? f.scenes : filmDefaults[slug] ?? []).filter((s: any) => s.visible !== false);
  return { autoplay: f.autoplay !== false, scenes: scenes.map((s: any) => ({ key: s.key, duration: s.duration, caption: s.caption })), voiceover: { soMediaId: f.voiceover?.soMediaId ?? null, enMediaId: f.voiceover?.enMediaId ?? null } };
}

export async function recordRevision(req: Request, entityType: string, entityId: string, data: unknown, version: number, action: 'publish' | 'restore' = 'publish', label = '') {
  await ContentRevision.create({ entityType, entityId, data, version, action, label, createdBy: req.user?.id ?? null, createdByEmail: req.user?.email ?? '' });
  // keep the 50 most recent revisions per entity
  const old = await ContentRevision.find({ entityType, entityId }).sort({ createdAt: -1 }).skip(50).select('_id').lean();
  if (old.length) await ContentRevision.deleteMany({ _id: { $in: old.map((o) => o._id) } });
}

/* ---------------- public serialization ---------------- */
type L = { so: string; en: string };
export function publicValue(v: any, slug: string, order: number) {
  return {
    slug,
    order,
    icon: v.icon,
    illustration: v.illustration,
    name: v.name as L,
    mainMessage: v.mainMessage as L,
    core: v.core as L,
    stages: (v.stages ?? []).filter((s: any) => s.visible !== false).map((s: any) => ({
      key: s.key,
      title: s.title && (s.title.so || s.title.en) ? s.title : seedContent.stageTitles[s.key] ?? { so: s.key.toUpperCase(), en: s.key.toUpperCase() },
      heading: s.heading,
      body: s.body,
    })),
    initiatives: (v.initiatives ?? []).filter((i: any) => i.status === 'approved').map((i: any) => ({ title: i.title, body: i.body })),
    film: publicFilm(v, slug),
  };
}

export async function listValues(preview: boolean) {
  const docs = await CampaignValue.find().sort({ order: 1 }).lean();
  return docs
    .map((d) => ({ d, data: (preview ? d.draft : d.published) as any }))
    .filter(({ data }) => data && data.visible !== false)
    .map(({ d, data }, i) => ({ ...publicValue(data, d.slug, i + 1), _raw: data }));
}

export function serializeVideo(v: VideoDoc, cats: Map<string, VideoCategoryDoc>, media: Record<string, any> = {}) {
  const base = `/media/videos/${v._id}`;
  const custom = v.customThumbnailMediaId ? media[String(v.customThumbnailMediaId)] : null;
  const thumbVariants = (v.thumbnailVariants ?? []).map((t) => ({ w: t.width!, h: t.height!, f: t.format!, url: mediaUrl(t.key!) }));
  const cat = v.categoryId ? cats.get(String(v.categoryId)) : undefined;
  return {
    id: String(v._id),
    slug: v.slug,
    title: v.title,
    description: v.description,
    transcript: v.transcript,
    category: cat ? { slug: cat.slug, name: cat.name } : null,
    tags: v.tags ?? [],
    duration: v.duration,
    width: v.width,
    height: v.height,
    orientation: v.orientation,
    aspectRatio: v.aspectRatio,
    featured: v.featured,
    views: v.views,
    publishedAt: v.publishAt ?? v.createdAt,
    thumbnail: custom
      ? { src: custom.src, variants: custom.variants }
      : thumbVariants.length
        ? { src: thumbVariants.find((t) => t.f === 'webp' && t.w >= 640)?.url ?? thumbVariants[0].url, variants: thumbVariants }
        : null,
    sources: [...(v.renditions ?? [])]
      .sort((a, b) => (b.height ?? 0) * (b.width ?? 0) - (a.height ?? 0) * (a.width ?? 0))
      .map((r) => ({ label: r.label, url: mediaUrl(r.key!), width: r.width, height: r.height, size: r.size })),
    hls: v.hlsKey ? mediaUrl(v.hlsKey) : null,
    captions: (v.captions ?? []).map((c) => ({ lang: c.lang, label: c.label, url: mediaUrl(c.key!) })),
    status: v.status,
    publishState: v.publishState,
  };
}

export async function categoriesMap() {
  const cats = await VideoCategory.find().sort({ order: 1 }).lean();
  return new Map(cats.map((c) => [String(c._id), c as unknown as VideoCategoryDoc]));
}

export async function serializeVideos(list: VideoDoc[]) {
  const cats = await categoriesMap();
  const media = await mediaMap(list.map((v) => String(v.customThumbnailMediaId ?? '')).filter(Boolean));
  return list.map((v) => serializeVideo(v, cats, media));
}

export async function buildBootstrap(preview: boolean) {
  const [site, intro, animation, candidate, vision, values, translations] = await Promise.all([
    readSingleton('site', preview),
    readSingleton('intro', preview),
    readSingleton('animation', preview),
    readSingleton('candidate', preview),
    readSingleton('vision', preview),
    listValues(preview),
    Translation.find().lean(),
  ]);
  const ids = collectMediaIds([site, candidate, vision, values.map((v: any) => v.film?.voiceover ?? {})]);
  const media = await mediaMap(ids);

  let introVideo: any = null;
  if (candidate.introVideoId) {
    const v = await Video.findById(candidate.introVideoId).lean();
    if (v && (preview || isVideoPublic(v as any))) introVideo = (await serializeVideos([v as any]))[0];
  }
  const overrides: Record<'so' | 'en', Record<string, string>> = { so: {}, en: {} };
  for (const t of translations) {
    if (t.so) overrides.so[t.key] = t.so;
    if (t.en) overrides.en[t.key] = t.en;
  }
  return {
    preview,
    generatedAt: new Date().toISOString(),
    site,
    intro,
    animation,
    candidate: { ...candidate, introVideo },
    vision,
    values: values.map(({ _raw, ...v }) => v),
    translations: overrides,
    media,
  };
}

export async function getValueBySlugOr404(slug: string, preview: boolean) {
  const v = (await listValues(preview)).find((x) => x.slug === slug);
  if (!v) throw notFound('Value not found');
  return v;
}
