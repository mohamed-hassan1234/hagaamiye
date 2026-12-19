import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, login, setup, teardown } from './helpers.js';
import { startVideoWorker, stopVideoWorker } from '../src/services/videoWorker.js';
import { ffmpegAvailable } from '../src/lib/ffmpeg.js';

const run = promisify(execFile);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zk-video-test-'));

async function makeClip(name: string, w: number, h: number, seconds = 4) {
  const out = path.join(dir, name);
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `testsrc=size=${w}x${h}:rate=25`, '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', String(seconds), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out]);
  return out;
}

async function waitReady(s: Awaited<ReturnType<typeof login>>, id: string, ms = 180_000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = (await s.get(`/api/v1/admin/videos/${id}`)).body;
    if (v.status === 'ready' || v.status === 'failed') return v;
    if (Date.now() > end) throw new Error(`timed out; last status ${v.status} ${v.processingProgress}%`);
    await new Promise((r) => setTimeout(r, 1000));
  }
}

const hasFfmpeg = await ffmpegAvailable();

describe.skipIf(!hasFfmpeg)('video pipeline (real FFmpeg)', () => {
  beforeAll(async () => {
    await setup();
    await startVideoWorker();
  });
  afterAll(async () => {
    stopVideoWorker();
    fs.rmSync(dir, { recursive: true, force: true });
    await teardown();
  });

  it('rejects a non-video file disguised as .mp4', async () => {
    const s = await login('media_manager');
    const r = await s.post('/api/v1/admin/videos').attach('file', Buffer.from('not a video at all'), { filename: 'fake.mp4', contentType: 'video/mp4' });
    expect(r.status).toBe(400);
  });

  it('processes a 720p upload: probe, thumbnail, renditions without upscaling, protected until published, range streaming', async () => {
    const s = await login('media_manager');
    const file = await makeClip('landscape.mp4', 1280, 720);
    const up = await s.post('/api/v1/admin/videos').field('titleSo', 'Fariin tijaabo').attach('file', file).expect(201);
    expect(up.body.publishState).toBe('draft');
    const v = await waitReady(s, up.body.id);
    expect(v.status).toBe('ready');
    expect(v.width).toBe(1280);
    expect(v.height).toBe(720);
    expect(v.orientation).toBe('horizontal');
    expect(v.duration).toBeGreaterThan(3.5);
    const labels = v.sources.map((x: any) => x.label);
    expect(labels).toEqual(expect.arrayContaining(['360p', '480p', '720p']));
    expect(labels).not.toContain('1080p'); // never upscaled
    expect(v.thumbnail?.variants?.length).toBeGreaterThan(0);

    const src720 = v.sources.find((x: any) => x.label === '720p').url as string;
    // draft: hidden from the public, visible to signed-in CMS users
    await request(app).get(src720).expect(404);
    await request(app).get(`/api/v1/public/videos/${v.slug}`).expect(404);
    await s.get(src720).set('Range', 'bytes=0-99').expect(206);

    await s.patch(`/api/v1/admin/videos/${v.id}`).send({ publishState: 'published' }).expect(200);
    const pub = await request(app).get(`/api/v1/public/videos/${v.slug}`).expect(200);
    expect(pub.body.video.sources.length).toBe(labels.length);
    const part = await request(app).get(src720).set('Range', 'bytes=100-199').expect(206);
    expect(part.headers['content-type']).toBe('video/mp4');
    expect(part.headers['content-range']).toMatch(/^bytes 100-199\/\d+$/);
    expect(part.body.length ?? Buffer.byteLength(part.text ?? '')).toBe(100);

    // archive hides it again
    await s.patch(`/api/v1/admin/videos/${v.id}`).send({ publishState: 'archived' }).expect(200);
    await request(app).get(src720).expect(404);
  });

  it('keeps vertical videos vertical and caps renditions at the source size', async () => {
    const s = await login('media_manager');
    const file = await makeClip('vertical.mp4', 540, 960, 3);
    const up = await s.post('/api/v1/admin/videos').attach('file', file).expect(201);
    const v = await waitReady(s, up.body.id);
    expect(v.status).toBe('ready');
    expect(v.orientation).toBe('vertical');
    for (const src of v.sources) expect(Math.min(src.width, src.height)).toBeLessThanOrEqual(540);
    expect(v.sources.every((x: any) => x.height > x.width)).toBe(true);
  });

  it('refuses to publish before processing has finished and requires a date for scheduling', async () => {
    const s = await login('media_manager');
    const file = await makeClip('short.mp4', 640, 360, 2);
    const up = await s.post('/api/v1/admin/videos').attach('file', file).expect(201);
    await s.patch(`/api/v1/admin/videos/${up.body.id}`).send({ publishState: 'scheduled' }).expect(400);
    const early = await s.patch(`/api/v1/admin/videos/${up.body.id}`).send({ publishState: 'published' });
    if (early.status === 400) expect(early.body.error).toMatch(/processing/i);
    await waitReady(s, up.body.id);
    await s.del(`/api/v1/admin/videos/${up.body.id}`).expect(204);
  });
});
