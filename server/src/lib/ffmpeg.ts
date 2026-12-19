import { spawn } from 'node:child_process';
import { config } from '../config.js';

export interface ProbeResult {
  duration: number;
  width: number;
  height: number;
  rotation: number;
  videoCodec: string;
  hasAudio: boolean;
  bitRate: number;
}

function run(cmd: string, args: string[], onStdout?: (chunk: string) => void, signal?: AbortSignal): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    p.stdout.on('data', (d) => {
      const s = d.toString();
      stdout += s.length < 1e6 ? s : '';
      onStdout?.(s);
    });
    p.stderr.on('data', (d) => {
      stderr = (stderr + d.toString()).slice(-8000);
    });
    p.on('error', reject);
    p.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
    signal?.addEventListener('abort', () => p.kill('SIGKILL'));
  });
}

export async function ffprobe(file: string): Promise<ProbeResult> {
  const { code, stdout, stderr } = await run(config.ffprobe, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]);
  if (code !== 0) throw new Error(`ffprobe failed: ${stderr.slice(-400)}`);
  const j = JSON.parse(stdout);
  const v = (j.streams ?? []).find((s: any) => s.codec_type === 'video');
  if (!v) throw new Error('No video stream found in file');
  const a = (j.streams ?? []).find((s: any) => s.codec_type === 'audio');
  let rotation = Number(v.tags?.rotate ?? 0);
  const sd = (v.side_data_list ?? []).find((s: any) => s.rotation !== undefined);
  if (sd) rotation = Number(sd.rotation);
  rotation = ((Math.round(rotation) % 360) + 360) % 360;
  let width = Number(v.width) || 0;
  let height = Number(v.height) || 0;
  if (rotation === 90 || rotation === 270) [width, height] = [height, width];
  const duration = Number(j.format?.duration ?? v.duration ?? 0) || 0;
  return { duration, width, height, rotation, videoCodec: v.codec_name ?? '', hasAudio: !!a, bitRate: Number(j.format?.bit_rate ?? 0) || 0 };
}

export function aspectLabel(w: number, h: number) {
  const r = w / h;
  const known: [string, number][] = [['16:9', 16 / 9], ['9:16', 9 / 16], ['4:3', 4 / 3], ['3:4', 3 / 4], ['1:1', 1], ['21:9', 21 / 9], ['4:5', 4 / 5]];
  let best = known[0];
  for (const k of known) if (Math.abs(k[1] - r) < Math.abs(best[1] - r)) best = k;
  return Math.abs(best[1] - r) < 0.06 ? best[0] : `${w}:${h}`;
}

export function orientationOf(w: number, h: number): 'horizontal' | 'vertical' | 'square' {
  if (Math.abs(w - h) / Math.max(w, h) < 0.06) return 'square';
  return w > h ? 'horizontal' : 'vertical';
}

/** Rendition ladder by short side; never upscales. */
export function renditionLadder(w: number, h: number) {
  const short = Math.min(w, h);
  const ladder = [360, 480, 720, 1080].filter((t) => t <= short);
  if (ladder.length === 0) ladder.push(Math.max(2, short - (short % 2)));
  return ladder.map((t) => {
    const scale = t / short;
    const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
    return { label: `${t}p`, short: t, width: even(w * scale), height: even(h * scale), bitrate: t >= 1080 ? 4500 : t >= 720 ? 2600 : t >= 480 ? 1200 : 750 };
  });
}

export async function transcode(
  input: string,
  output: string,
  r: { width: number; height: number; bitrate: number },
  hasAudio: boolean,
  duration: number,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
) {
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error', '-i', input,
    '-map', '0:v:0', ...(hasAudio ? ['-map', '0:a:0?'] : []),
    '-vf', `scale=${r.width}:${r.height}:flags=lanczos,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'high', '-crf', '23',
    '-maxrate', `${r.bitrate}k`, '-bufsize', `${r.bitrate * 2}k`,
    '-g', '60', '-sc_threshold', '0',
    ...(hasAudio ? ['-c:a', 'aac', '-b:a', '128k', '-ac', '2'] : ['-an']),
    '-movflags', '+faststart',
    '-progress', 'pipe:1', '-nostats',
    output,
  ];
  const { code, stderr } = await run(
    config.ffmpeg,
    args,
    (chunk) => {
      const m = /out_time_(?:us|ms)=(\d+)/.exec(chunk);
      if (m && duration > 0) onProgress(Math.min(1, Number(m[1]) / 1e6 / duration));
    },
    signal,
  );
  if (code !== 0) throw new Error(`ffmpeg transcode failed: ${stderr.slice(-600)}`);
}

export async function extractFrame(input: string, output: string, atSeconds: number) {
  const { code, stderr } = await run(config.ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(Math.max(0, atSeconds)), '-i', input, '-frames:v', '1', '-q:v', '2', output]);
  if (code !== 0) throw new Error(`ffmpeg thumbnail failed: ${stderr.slice(-400)}`);
}

export async function segmentHls(inputMp4: string, outDir: string) {
  const { code, stderr } = await run(config.ffmpeg, [
    '-y', '-hide_banner', '-loglevel', 'error', '-i', inputMp4, '-c', 'copy', '-bsf:v', 'h264_mp4toannexb',
    '-hls_time', '6', '-hls_playlist_type', 'vod', '-hls_segment_filename', `${outDir}/seg_%04d.ts`, `${outDir}/index.m3u8`,
  ]);
  if (code !== 0) throw new Error(`ffmpeg HLS failed: ${stderr.slice(-400)}`);
}

export async function ffmpegAvailable() {
  try {
    const r = await run(config.ffmpeg, ['-version']);
    const p = await run(config.ffprobe, ['-version']);
    return r.code === 0 && p.code === 0;
  } catch {
    return false;
  }
}
