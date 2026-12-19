import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import mongoose from 'mongoose';
import { MediaAsset, type MediaAssetDoc } from '../models/media.js';
import { storage } from './storage.js';
import { badRequest } from './errors.js';

// Do not keep file handles open (Windows cannot move/delete files sharp has cached).
sharp.cache(false);

/* ---------------- File signature validation ---------------- */
export type Sniffed =
  | { kind: 'image'; mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | 'image/avif'; ext: string }
  | { kind: 'video'; mime: string; ext: string }
  | { kind: 'document'; mime: 'application/pdf'; ext: 'pdf' }
  | { kind: 'audio'; mime: string; ext: string }
  | { kind: 'vtt'; mime: 'text/vtt'; ext: 'vtt' };

export async function readHead(file: string, bytes = 64) {
  const fh = await fsp.open(file, 'r');
  try {
    const buf = Buffer.alloc(bytes);
    const { bytesRead } = await fh.read(buf, 0, bytes, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

export function sniff(head: Buffer): Sniffed | null {
  const ascii = (s: number, e: number) => head.subarray(s, e).toString('latin1');
  if (head.length < 12) return null;
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { kind: 'image', mime: 'image/png', ext: 'png' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { kind: 'image', mime: 'image/webp', ext: 'webp' };
  if (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a') return { kind: 'image', mime: 'image/gif', ext: 'gif' };
  if (ascii(0, 5) === '%PDF-') return { kind: 'document', mime: 'application/pdf', ext: 'pdf' };
  // audio (voiceovers): MP3 (ID3 tag or MPEG frame sync), AAC (ADTS), WAV, OGG, M4A
  if (ascii(0, 3) === 'ID3') return { kind: 'audio', mime: 'audio/mpeg', ext: 'mp3' };
  if (head[0] === 0xff && (head[1] & 0xf6) === 0xf0) return { kind: 'audio', mime: 'audio/aac', ext: 'aac' };
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return { kind: 'audio', mime: 'audio/mpeg', ext: 'mp3' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return { kind: 'audio', mime: 'audio/wav', ext: 'wav' };
  if (ascii(0, 4) === 'OggS') return { kind: 'audio', mime: 'audio/ogg', ext: 'ogg' };
  if (ascii(4, 8) === 'ftyp' && /^M4A|^M4B/.test(ascii(8, 12))) return { kind: 'audio', mime: 'audio/mp4', ext: 'm4a' };
  const text = head.toString('utf8').replace(/^\uFEFF/, '');
  if (text.startsWith('WEBVTT')) return { kind: 'vtt', mime: 'text/vtt', ext: 'vtt' };
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    if (brand === 'avif' || brand === 'avis') return { kind: 'image', mime: 'image/avif', ext: 'avif' };
    if (brand === 'qt  ') return { kind: 'video', mime: 'video/quicktime', ext: 'mov' };
    if (brand.startsWith('3g')) return { kind: 'video', mime: 'video/3gpp', ext: '3gp' };
    return { kind: 'video', mime: 'video/mp4', ext: 'mp4' };
  }
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return { kind: 'video', mime: 'video/webm', ext: 'webm' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'AVI ') return { kind: 'video', mime: 'video/x-msvideo', ext: 'avi' };
  if (head[0] === 0x47 && head.length > 1) return { kind: 'video', mime: 'video/mp2t', ext: 'ts' };
  return null;
}

export async function sniffFile(file: string) {
  return sniff(await readHead(file));
}

/* ---------------- Images ---------------- */
const IMAGE_WIDTHS = [320, 640, 960, 1280, 1920];

export async function makeImageVariants(src: string | Buffer, prefix: string, opts: { avif?: boolean } = {}) {
  const base = sharp(src, { failOn: 'error' }).rotate();
  const meta = await base.metadata();
  const width = meta.autoOrient?.width ?? meta.width ?? 0;
  const height = meta.autoOrient?.height ?? meta.height ?? 0;
  if (!width || !height) throw badRequest('Could not read image dimensions');
  if (width * height > 60_000_000) throw badRequest('Image is too large (max 60 megapixels)');
  const widths = IMAGE_WIDTHS.filter((w) => w < width);
  widths.push(Math.min(width, 2400));
  const variants: { width: number; height: number; format: string; key: string; size: number }[] = [];
  const formats: ('webp' | 'avif')[] = opts.avif === false ? ['webp'] : ['webp', 'avif'];
  for (const w of [...new Set(widths)]) {
    for (const format of formats) {
      const pipeline = sharp(src).rotate().resize({ width: w, withoutEnlargement: true });
      const buf = format === 'webp' ? await pipeline.webp({ quality: 80, effort: 4 }).toBuffer() : await pipeline.avif({ quality: 52, effort: 3 }).toBuffer();
      const key = `${prefix}/${w}.${format}`;
      await storage.putBuffer(key, buf, `image/${format}`);
      variants.push({ width: w, height: Math.round((height * w) / width), format, key, size: buf.length });
    }
  }
  let dominantColor = '';
  try {
    const { dominant } = await sharp(src).stats();
    dominantColor = '#' + [dominant.r, dominant.g, dominant.b].map((n) => n.toString(16).padStart(2, '0')).join('');
  } catch {
    /* optional */
  }
  return { width, height, variants, dominantColor };
}

export async function ingestImage(filePath: string, originalName: string, userId?: string | null, extra: Partial<MediaAssetDoc> = {}) {
  const s = await sniffFile(filePath);
  if (!s || s.kind !== 'image') throw badRequest('Unsupported image. Use JPEG, PNG, WebP, GIF or AVIF.');
  const id = new mongoose.Types.ObjectId();
  const prefix = `images/${id}`;
  const stat = await fsp.stat(filePath);
  const processed = await makeImageVariants(await fsp.readFile(filePath), prefix);
  const originalKey = `${prefix}/original.${s.ext}`;
  await storage.putFile(originalKey, filePath, s.mime);
  return MediaAsset.create({
    _id: id,
    kind: 'image',
    originalName: path.basename(originalName).slice(0, 200),
    mime: s.mime,
    size: stat.size,
    width: processed.width,
    height: processed.height,
    originalKey,
    variants: processed.variants,
    dominantColor: processed.dominantColor,
    createdBy: userId ?? null,
    ...extra,
  });
}

export async function ingestDocument(filePath: string, originalName: string, userId?: string | null) {
  const s = await sniffFile(filePath);
  if (!s || (s.kind !== 'document' && s.kind !== 'audio')) throw badRequest('Unsupported file. Use PDF, MP3, AAC, M4A, WAV or OGG.');
  const id = new mongoose.Types.ObjectId();
  const stat = await fsp.stat(filePath);
  const originalKey = `files/${id}/original.${s.ext}`;
  await storage.putFile(originalKey, filePath, s.mime);
  return MediaAsset.create({ _id: id, kind: s.kind, originalName: path.basename(originalName).slice(0, 200), mime: s.mime, size: stat.size, originalKey, createdBy: userId ?? null });
}

/* ---------------- Public URL shapes ---------------- */
export function mediaUrl(key: string) {
  return `/media/${key}`;
}

export function serializeMedia(m: MediaAssetDoc | null | undefined) {
  if (!m) return null;
  const variants = (m.variants ?? []).map((v) => ({ w: v.width!, h: v.height!, f: v.format!, url: mediaUrl(v.key!) }));
  const webp = variants.filter((v) => v.f === 'webp').sort((a, b) => a.w - b.w);
  return {
    id: String(m._id),
    kind: m.kind,
    name: m.originalName,
    mime: m.mime,
    size: m.size,
    width: m.width ?? 0,
    height: m.height ?? 0,
    alt: m.alt ?? { so: '', en: '' },
    focalX: m.focalX ?? 50,
    focalY: m.focalY ?? 50,
    color: m.dominantColor ?? '',
    src: m.kind === 'image' ? webp[Math.min(2, webp.length - 1)]?.url ?? mediaUrl(m.originalKey) : mediaUrl(m.originalKey),
    original: mediaUrl(m.originalKey),
    variants,
  };
}
export type SerializedMedia = NonNullable<ReturnType<typeof serializeMedia>>;

export const randomSlugSuffix = () => crypto.randomBytes(3).toString('hex');
export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}
