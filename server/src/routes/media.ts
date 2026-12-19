import path from 'node:path';
import { Router } from 'express';
import { can } from '../lib/auth.js';
import { storage } from '../lib/storage.js';
import { Video, isVideoPublic, MediaAsset } from '../models/media.js';

export const mediaRouter = Router();

const TYPES: Record<string, string> = {
  '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t', '.vtt': 'text/vtt; charset=utf-8', '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg', '.aac': 'audio/aac', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
};

/**
 * GET /media/<images|files|videos>/<id>/<file...>
 * - images & files: public, immutable (keys are unique per upload)
 * - videos: only when the video is publicly visible, or to signed-in CMS users (preview)
 * Supports HTTP byte ranges for seeking.
 */
mediaRouter.get(/^\/(images|files|videos)\/([a-f0-9]{24})\/([\w./-]+)$/, async (req, res) => {
  const m = /^\/(images|files|videos)\/([a-f0-9]{24})\/([\w./-]+)$/.exec(req.path);
  if (!m || m[3].includes('..')) return void res.status(404).end();
  const [, bucket, id, file] = m;
  const ext = path.extname(file).toLowerCase();
  if (bucket === 'videos' && file.startsWith('source.')) return void res.status(404).end(); // never serve raw uploads
  const contentType = TYPES[ext];
  if (!contentType) return void res.status(404).end();

  let cacheControl = 'public, max-age=31536000, immutable';
  let downloadName: string | undefined;
  if (bucket === 'videos') {
    const v = await Video.findById(id).select('status publishState publishAt slug').lean();
    if (!v) return void res.status(404).end();
    const pub = isVideoPublic(v as any);
    if (!pub && !can(req.user, 'read')) return void res.status(404).end();
    cacheControl = pub ? 'public, max-age=86400' : 'private, no-store';
  }
  if (bucket === 'files' && req.query.download === '1') {
    const asset = await MediaAsset.findById(id).select('originalName').lean();
    downloadName = asset?.originalName || file;
  }
  if (bucket === 'images' && file.startsWith('original.') && req.query.download === '1') {
    const asset = await MediaAsset.findById(id).select('originalName').lean();
    downloadName = asset?.originalName || file;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  await storage.send(res, `${bucket}/${id}/${file}`, { contentType, cacheControl, range: req.headers.range, downloadName });
});
