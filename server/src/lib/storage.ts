import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import type { Response } from 'express';
import { config } from '../config.js';

/**
 * Persistent media storage. Keys are POSIX-like relative paths, e.g. "videos/<id>/720.mp4".
 * Local disk is the default driver; S3-compatible storage is optional.
 */
export interface StorageDriver {
  name: string;
  putFile(key: string, srcPath: string, contentType?: string): Promise<void>;
  putBuffer(key: string, buf: Buffer, contentType?: string): Promise<void>;
  remove(prefixOrKey: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  /** Streams the object to the response, honouring HTTP Range requests. */
  send(res: Response, key: string, opts: { contentType: string; cacheControl: string; range?: string; downloadName?: string }): Promise<void>;
  /** Local path when available (needed by ffmpeg); for remote drivers it downloads to a temp file. */
  toLocalFile(key: string): Promise<string>;
}

function safeKey(key: string) {
  const norm = path.posix.normalize(key.replace(/\\/g, '/'));
  if (norm.startsWith('..') || path.posix.isAbsolute(norm) || norm.includes('\0')) throw new Error('Invalid storage key');
  return norm;
}

export function parseRange(range: string | undefined, size: number): { start: number; end: number } | null | 'invalid' {
  if (!range) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m) return 'invalid';
  let start: number;
  let end: number;
  if (m[1] === '' && m[2] === '') return 'invalid';
  if (m[1] === '') {
    const suffix = Number(m[2]);
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start > end || start >= size) return 'invalid';
  return { start, end };
}

class LocalStorage implements StorageDriver {
  name = 'local';
  constructor(private root: string) {}
  abs(key: string) {
    return path.join(this.root, ...safeKey(key).split('/'));
  }
  async putFile(key: string, srcPath: string) {
    const dest = this.abs(key);
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    if (path.resolve(srcPath) === path.resolve(dest)) return;
    try {
      await fsp.rename(srcPath, dest);
    } catch {
      await fsp.copyFile(srcPath, dest);
      await fsp.rm(srcPath, { force: true });
    }
  }
  async putBuffer(key: string, buf: Buffer) {
    const dest = this.abs(key);
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.writeFile(dest, buf);
  }
  async remove(prefixOrKey: string) {
    await fsp.rm(this.abs(prefixOrKey), { recursive: true, force: true });
  }
  async exists(key: string) {
    try {
      await fsp.access(this.abs(key));
      return true;
    } catch {
      return false;
    }
  }
  async toLocalFile(key: string) {
    return this.abs(key);
  }
  async send(res: Response, key: string, opts: { contentType: string; cacheControl: string; range?: string; downloadName?: string }) {
    const file = this.abs(key);
    let stat: fs.Stats;
    try {
      stat = await fsp.stat(file);
    } catch {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const size = stat.size;
    const etag = `W/"${size.toString(16)}-${stat.mtimeMs.toString(16)}"`;
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', opts.contentType);
    res.setHeader('Cache-Control', opts.cacheControl);
    res.setHeader('ETag', etag);
    res.setHeader('Last-Modified', stat.mtime.toUTCString());
    if (opts.downloadName) res.setHeader('Content-Disposition', `attachment; filename="${opts.downloadName.replace(/[^\w.\- ]/g, '_')}"`);
    if (!opts.range && res.req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    const r = parseRange(opts.range, size);
    if (r === 'invalid') {
      res.setHeader('Content-Range', `bytes */${size}`);
      res.status(416).end();
      return;
    }
    let stream: Readable;
    if (r) {
      res.status(206);
      res.setHeader('Content-Range', `bytes ${r.start}-${r.end}/${size}`);
      res.setHeader('Content-Length', String(r.end - r.start + 1));
      stream = fs.createReadStream(file, { start: r.start, end: r.end });
    } else {
      res.status(200);
      res.setHeader('Content-Length', String(size));
      stream = fs.createReadStream(file);
    }
    if (res.req.method === 'HEAD') {
      res.end();
      return;
    }
    await new Promise<void>((resolve) => {
      stream.on('error', () => {
        if (!res.headersSent) res.status(500);
        res.end();
        resolve();
      });
      res.on('close', () => {
        stream.destroy();
        resolve();
      });
      stream.pipe(res);
    });
  }
}

/** Optional S3-compatible driver. Requires `npm i -w server @aws-sdk/client-s3`. Status: NOT TESTED against a live bucket. */
class S3Storage implements StorageDriver {
  name = 's3';
  private clientPromise: Promise<any> | null = null;
  private async sdk() {
    const mod = '@aws-sdk/client-s3';
    const s3: any = await import(/* @vite-ignore */ mod);
    if (!this.clientPromise) {
      this.clientPromise = Promise.resolve(
        new s3.S3Client({
          region: config.s3.region,
          endpoint: config.s3.endpoint,
          forcePathStyle: config.s3.forcePathStyle,
          credentials: { accessKeyId: config.s3.accessKeyId, secretAccessKey: config.s3.secretAccessKey },
        }),
      );
    }
    return { s3, client: await this.clientPromise };
  }
  async putFile(key: string, srcPath: string, contentType?: string) {
    const { s3, client } = await this.sdk();
    await client.send(new s3.PutObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key), Body: fs.createReadStream(srcPath), ContentType: contentType }));
    await fsp.rm(srcPath, { force: true });
  }
  async putBuffer(key: string, buf: Buffer, contentType?: string) {
    const { s3, client } = await this.sdk();
    await client.send(new s3.PutObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key), Body: buf, ContentType: contentType }));
  }
  async remove(prefix: string) {
    const { s3, client } = await this.sdk();
    const list = await client.send(new s3.ListObjectsV2Command({ Bucket: config.s3.bucket, Prefix: safeKey(prefix) }));
    for (const o of list.Contents ?? []) await client.send(new s3.DeleteObjectCommand({ Bucket: config.s3.bucket, Key: o.Key }));
  }
  async exists(key: string) {
    const { s3, client } = await this.sdk();
    try {
      await client.send(new s3.HeadObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key) }));
      return true;
    } catch {
      return false;
    }
  }
  async toLocalFile(key: string) {
    const { s3, client } = await this.sdk();
    const tmp = path.join(config.storageDir, 'tmp', `${Date.now()}-${path.posix.basename(key)}`);
    await fsp.mkdir(path.dirname(tmp), { recursive: true });
    const out = await client.send(new s3.GetObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key) }));
    await new Promise<void>((resolve, reject) => out.Body.pipe(fs.createWriteStream(tmp)).on('finish', resolve).on('error', reject));
    return tmp;
  }
  async send(res: Response, key: string, opts: { contentType: string; cacheControl: string; range?: string; downloadName?: string }) {
    const { s3, client } = await this.sdk();
    try {
      const out = await client.send(new s3.GetObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key), Range: opts.range }));
      res.status(out.ContentRange ? 206 : 200);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', opts.contentType);
      res.setHeader('Cache-Control', opts.cacheControl);
      if (out.ContentRange) res.setHeader('Content-Range', out.ContentRange);
      if (out.ContentLength) res.setHeader('Content-Length', String(out.ContentLength));
      if (opts.downloadName) res.setHeader('Content-Disposition', `attachment; filename="${opts.downloadName.replace(/[^\w.\- ]/g, '_')}"`);
      out.Body.pipe(res);
    } catch (e: any) {
      res.status(e?.$metadata?.httpStatusCode === 416 ? 416 : 404).end();
    }
  }
}

export const storage: StorageDriver = config.storageDriver === 's3' ? new S3Storage() : new LocalStorage(config.storageDir);
export const tmpDir = path.join(config.storageDir, 'tmp');
fs.mkdirSync(tmpDir, { recursive: true });
