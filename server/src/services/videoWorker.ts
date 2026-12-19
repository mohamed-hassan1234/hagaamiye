import fsp from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.js';
import { Video, VideoProcessingJob } from '../models/media.js';
import { storage, tmpDir } from '../lib/storage.js';
import { aspectLabel, extractFrame, ffprobe, orientationOf, renditionLadder, segmentHls, transcode } from '../lib/ffmpeg.js';
import { invalidatePublicCache } from './content.js';

/**
 * Persistent, restart-safe video processing queue backed by MongoDB.
 * Jobs survive restarts: anything left "running" is re-queued on boot.
 */
let running = 0;
let timer: NodeJS.Timeout | null = null;
const controllers = new Map<string, AbortController>();

export async function enqueueVideo(videoId: string) {
  await VideoProcessingJob.updateMany({ videoId, status: { $in: ['queued', 'running'] } }, { status: 'cancelled', finishedAt: new Date() });
  controllers.get(videoId)?.abort();
  const job = await VideoProcessingJob.create({ videoId, status: 'queued' });
  await Video.updateOne({ _id: videoId }, { status: 'processing', processingProgress: 0, processingError: '' });
  kick();
  return job;
}

export function cancelVideoProcessing(videoId: string) {
  controllers.get(videoId)?.abort();
}

export async function startVideoWorker() {
  await VideoProcessingJob.updateMany({ status: 'running' }, { status: 'queued' });
  timer = setInterval(kick, 3000);
  kick();
}
export function stopVideoWorker() {
  if (timer) clearInterval(timer);
  timer = null;
  for (const c of controllers.values()) c.abort();
}

function kick() {
  while (running < config.videoConcurrency) {
    running++;
    void claimAndRun().finally(() => {
      running--;
    });
    break; // claim one per tick; the interval + completion re-kick fills remaining slots
  }
}

async function claimAndRun() {
  const job = await VideoProcessingJob.findOneAndUpdate(
    { status: 'queued' },
    { status: 'running', startedAt: new Date(), $inc: { attempts: 1 } },
    { sort: { createdAt: 1 }, new: true },
  );
  if (!job) return;
  const videoId = String(job.videoId);
  const ac = new AbortController();
  controllers.set(videoId, ac);
  try {
    await processVideo(videoId, String(job._id), ac.signal);
    await VideoProcessingJob.updateOne({ _id: job._id }, { status: 'done', progress: 100, finishedAt: new Date(), step: 'done' });
  } catch (e: any) {
    const cancelled = ac.signal.aborted;
    const message = cancelled ? 'Cancelled' : String(e?.message ?? e).slice(0, 1000);
    console.error(`[video] job ${job._id} failed:`, message);
    await VideoProcessingJob.updateOne({ _id: job._id }, { status: cancelled ? 'cancelled' : 'failed', error: message, finishedAt: new Date() });
    if (!cancelled) await Video.updateOne({ _id: videoId }, { status: 'failed', processingError: message });
  } finally {
    controllers.delete(videoId);
    invalidatePublicCache();
    setImmediate(kick);
  }
}

async function setProgress(videoId: string, jobId: string, pct: number, step: string) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  await Promise.all([
    Video.updateOne({ _id: videoId }, { processingProgress: p }),
    VideoProcessingJob.updateOne({ _id: jobId }, { progress: p, step }),
  ]);
}

export async function processVideo(videoId: string, jobId: string, signal: AbortSignal) {
  const video = await Video.findById(videoId);
  if (!video || !video.sourceKey) throw new Error('Video source missing');
  const src = await storage.toLocalFile(video.sourceKey);
  const probe = await ffprobe(src);
  if (probe.duration <= 0) throw new Error('Could not determine video duration');
  await setProgress(videoId, jobId, 2, 'probe');

  const work = path.join(tmpDir, `job-${jobId}`);
  await fsp.mkdir(work, { recursive: true });
  const prefix = `videos/${videoId}`;
  try {
    // Thumbnail first so admins see something quickly.
    const frame = path.join(work, 'thumb.jpg');
    await extractFrame(src, frame, Math.min(probe.duration * 0.15, 8));
    const thumbVariants: any[] = [];
    for (const w of [480, 960, 1280]) {
      for (const format of ['webp', 'jpg'] as const) {
        const pipe = sharp(frame).resize({ width: w, withoutEnlargement: true });
        const buf = format === 'webp' ? await pipe.webp({ quality: 78 }).toBuffer() : await pipe.jpeg({ quality: 80, mozjpeg: true }).toBuffer();
        const meta = await sharp(buf).metadata();
        const key = `${prefix}/thumb-${w}.${format}`;
        await storage.putBuffer(key, buf, format === 'webp' ? 'image/webp' : 'image/jpeg');
        thumbVariants.push({ width: meta.width, height: meta.height, format, key, size: buf.length });
      }
    }
    await Video.updateOne(
      { _id: videoId },
      {
        width: probe.width,
        height: probe.height,
        duration: probe.duration,
        orientation: orientationOf(probe.width, probe.height),
        aspectRatio: aspectLabel(probe.width, probe.height),
        thumbnailKey: thumbVariants.find((t) => t.format === 'jpg' && t.width >= 960)?.key ?? thumbVariants[0]?.key ?? '',
        thumbnailVariants: thumbVariants,
      },
    );
    await setProgress(videoId, jobId, 5, 'thumbnail');

    const ladder = renditionLadder(probe.width, probe.height);
    const renditions: any[] = [];
    const span = 90 / ladder.length;
    for (let i = 0; i < ladder.length; i++) {
      if (signal.aborted) throw new Error('Cancelled');
      const r = ladder[i];
      const out = path.join(work, `${r.label}.mp4`);
      let lastWrite = 0;
      await transcode(src, out, r, probe.hasAudio, probe.duration, (f) => {
        const now = Date.now();
        if (now - lastWrite > 1000) {
          lastWrite = now;
          void setProgress(videoId, jobId, 5 + span * (i + f), `transcode ${r.label}`);
        }
      }, signal);
      const size = (await fsp.stat(out)).size;
      if (config.enableHls && probe.duration >= config.hlsMinSeconds) {
        const hdir = path.join(work, 'hls', r.label);
        await fsp.mkdir(hdir, { recursive: true });
        await segmentHls(out, hdir);
      }
      const key = `${prefix}/${r.label}.mp4`;
      await storage.putFile(key, out, 'video/mp4');
      renditions.push({ label: r.label, width: r.width, height: r.height, key, size, bitrate: r.bitrate });
    }

    let hlsKey = '';
    if (config.enableHls && probe.duration >= config.hlsMinSeconds) {
      const lines = ['#EXTM3U', '#EXT-X-VERSION:3'];
      for (const r of renditions) {
        const hdir = path.join(work, 'hls', r.label);
        for (const f of await fsp.readdir(hdir)) await storage.putFile(`${prefix}/hls/${r.label}/${f}`, path.join(hdir, f), f.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t');
        lines.push(`#EXT-X-STREAM-INF:BANDWIDTH=${(r.bitrate + 128) * 1000},RESOLUTION=${r.width}x${r.height}`, `hls/${r.label}/index.m3u8`);
      }
      hlsKey = `${prefix}/master.m3u8`;
      await storage.putBuffer(hlsKey, Buffer.from(lines.join('\n') + '\n'), 'application/vnd.apple.mpegurl');
    }

    await Video.updateOne({ _id: videoId }, { renditions, hlsKey, status: 'ready', processingProgress: 100, processingError: '' });
  } finally {
    await fsp.rm(work, { recursive: true, force: true });
    if (config.storageDriver !== 'local') await fsp.rm(src, { force: true });
  }
}
