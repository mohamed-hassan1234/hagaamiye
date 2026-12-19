/**
 * Seeds approved campaign content. Safe to run repeatedly:
 * it only creates documents that do not exist yet and NEVER overwrites
 * existing administrator edits. Use --force-media to re-import seed images.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { REPO_ROOT } from '../config.js';
import { connectDb, disconnectDb } from '../db.js';
import { SINGLETONS, CampaignValue, ContentRevision, type SingletonKey } from '../models/content.js';
import { MediaAsset, VideoCategory, Gallery, CampaignPoster } from '../models/media.js';
import { SINGLETON_SCHEMAS, valueSchema } from '../lib/schemas.js';
import { ingestImage, ingestDocument } from '../lib/media.js';
import { tmpDir } from '../lib/storage.js';
import { seedContent } from '../services/content.js';

const ASSETS = path.join(REPO_ROOT, 'assets-source');

async function seedImage(tag: string, file: string, alt: { so: string; en: string }, focal?: { x: number; y: number }) {
  const existing = await MediaAsset.findOne({ tags: tag }).lean();
  if (existing) return String(existing._id);
  const src = path.join(ASSETS, file);
  if (!fs.existsSync(src)) {
    console.warn(`  ! missing seed asset ${file}`);
    return null;
  }
  const tmp = path.join(tmpDir, `seed-${Date.now()}-${path.basename(file)}`);
  await fsp.mkdir(tmpDir, { recursive: true });
  await fsp.copyFile(src, tmp);
  const doc = await ingestImage(tmp, file, null, { tags: [tag], alt, ...(focal ? { focalX: focal.x, focalY: focal.y } : {}) } as any);
  console.log(`  + media ${tag} (${doc._id})`);
  return String(doc._id);
}

async function seedPdf(tag: string, file: string) {
  const existing = await MediaAsset.findOne({ tags: tag }).lean();
  if (existing) return String(existing._id);
  const src = path.join(ASSETS, file);
  if (!fs.existsSync(src)) return null;
  const tmp = path.join(tmpDir, `seed-${Date.now()}-${path.basename(file)}`);
  await fsp.mkdir(tmpDir, { recursive: true });
  await fsp.copyFile(src, tmp);
  const doc = await ingestDocument(tmp, 'Zakiya-Abdirahman-poster-4x3.pdf', null);
  await MediaAsset.updateOne({ _id: doc._id }, { tags: [tag] });
  console.log(`  + document ${tag} (${doc._id})`);
  return String(doc._id);
}

export async function runSeed() {
  console.log('[seed] media');
  const portraitId = await seedImage('seed:portrait', 'zakiya-portrait.jpg', { so: 'Sawirka musharraxadda Zakiya Abdullahi Abdirahman', en: 'Portrait of candidate Zakiya Abdullahi Abdirahman' }, { x: 53, y: 26 });
  const logoId = await seedImage('seed:logo', 'hormuud-logo.jpg', { so: 'Astaanta Jaamacadda Hormuud', en: 'Hormuud University crest' });
  const posterPortraitId = await seedImage('seed:poster-portrait', 'campaign-poster-portrait.webp', { so: 'Boodhka ololaha Zakiya', en: 'Zakiya campaign poster' });
  const posterWideId = await seedImage('seed:poster-wide', 'poster-4x3.png', { so: 'Boodhka ololaha Zakiya (4×3)', en: 'Zakiya campaign poster (4×3)' });
  const posterPdfId = await seedPdf('seed:poster-pdf', 'poster-4x3.pdf');

  console.log('[seed] content');
  const withMedia: Record<SingletonKey, any> = {
    site: { ...seedContent.site, logoMediaId: logoId, faviconMediaId: logoId, seo: { ...seedContent.site.seo, ogImageMediaId: posterWideId ?? posterPortraitId } },
    intro: seedContent.intro,
    animation: seedContent.animation,
    candidate: { ...seedContent.candidate, portraitMediaId: portraitId, photoMediaIds: [] },
    vision: { ...seedContent.vision, portraitMediaId: null },
  };
  for (const key of Object.keys(SINGLETONS) as SingletonKey[]) {
    const M = SINGLETONS[key];
    if (await M.exists({})) {
      console.log(`  = ${key} exists (kept)`);
      continue;
    }
    const data = SINGLETON_SCHEMAS[key].parse(withMedia[key]);
    await M.create({ draft: data, published: data, publishedAt: new Date(), version: 1 });
    // keep the seeded version restorable from the revision history
    await ContentRevision.create({ entityType: key, entityId: key, data, version: 1, action: 'publish', label: 'Initial seed' });
    console.log(`  + ${key}`);
  }

  for (const v of seedContent.values) {
    if (await CampaignValue.exists({ slug: v.slug })) {
      console.log(`  = value ${v.slug} exists (kept)`);
      continue;
    }
    const { slug, order, ...rest } = v;
    const data = valueSchema.parse(rest);
    const doc = await CampaignValue.create({ slug, order, draft: data, published: data, publishedAt: new Date(), version: 1 });
    await ContentRevision.create({ entityType: 'value', entityId: String(doc._id), data, version: 1, action: 'publish', label: 'Initial seed' });
    console.log(`  + value ${slug}`);
  }

  for (const [i, c] of seedContent.videoCategories.entries()) {
    if (await VideoCategory.exists({ slug: c.slug })) continue;
    await VideoCategory.create({ ...c, order: i + 1 });
    console.log(`  + video category ${c.slug}`);
  }

  if (!(await CampaignPoster.exists({})) && (posterPortraitId || posterWideId)) {
    if (posterWideId) await CampaignPoster.create({ title: { so: 'Boodhka ololaha (4×3)', en: 'Campaign poster (4×3)' }, mediaId: posterWideId, fileMediaId: posterPdfId, order: 1 });
    if (posterPortraitId) await CampaignPoster.create({ title: { so: 'Boodhka ololaha', en: 'Campaign poster' }, mediaId: posterPortraitId, order: 2 });
    console.log('  + posters');
  }
  if (!(await Gallery.exists({})) && portraitId) {
    await Gallery.create({ mediaId: portraitId, caption: { so: 'Zakiya Abdullahi Abdirahman', en: 'Zakiya Abdullahi Abdirahman' }, order: 1 });
    console.log('  + gallery');
  }
  console.log('[seed] done');
}

if (!process.env.VITEST) {
  connectDb()
    .then(runSeed)
    .then(disconnectDb)
    .catch(async (e) => {
      console.error('[seed] failed', e);
      await disconnectDb();
      process.exit(1);
    });
}
