import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');
export const REPO_ROOT = path.resolve(SERVER_ROOT, '..');

const env = process.env;
const bool = (v: string | undefined, d: boolean) => (v === undefined || v === '' ? d : v === 'true' || v === '1');
const num = (v: string | undefined, d: number) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));

export const config = {
  env: env.NODE_ENV ?? 'development',
  isProd: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test' || !!env.VITEST,
  port: num(env.PORT, 4000),
  mongoUri: env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/zakiya',
  publicOrigin: (env.PUBLIC_ORIGIN ?? 'http://localhost:5173').replace(/\/$/, ''),
  corsOrigins: (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  sessionSecret: env.SESSION_SECRET ?? '',
  sessionTtlHours: num(env.SESSION_TTL_HOURS, 12),
  cookieSecure: bool(env.COOKIE_SECURE, env.NODE_ENV === 'production'),
  trustProxy: num(env.TRUST_PROXY, 1),
  storageDriver: (env.STORAGE_DRIVER ?? 'local') as 'local' | 's3',
  storageDir: path.resolve(SERVER_ROOT, env.STORAGE_DIR ?? './storage'),
  s3: {
    bucket: env.S3_BUCKET ?? '',
    region: env.S3_REGION ?? 'us-east-1',
    endpoint: env.S3_ENDPOINT || undefined,
    accessKeyId: env.S3_ACCESS_KEY_ID ?? '',
    secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? '',
    forcePathStyle: bool(env.S3_FORCE_PATH_STYLE, true),
  },
  ffmpeg: env.FFMPEG_PATH ?? 'ffmpeg',
  ffprobe: env.FFPROBE_PATH ?? 'ffprobe',
  videoConcurrency: Math.max(1, num(env.VIDEO_CONCURRENCY, 1)),
  videoMaxBytes: num(env.VIDEO_MAX_MB, 2048) * 1024 * 1024,
  imageMaxBytes: num(env.IMAGE_MAX_MB, 25) * 1024 * 1024,
  enableHls: bool(env.ENABLE_HLS, false),
  hlsMinSeconds: num(env.HLS_MIN_SECONDS, 300),
  serveClient: bool(env.SERVE_CLIENT, true),
  clientDist: path.resolve(REPO_ROOT, 'client', 'dist'),
  sharedDir: path.resolve(REPO_ROOT, 'shared'),
};

if (config.isProd && (!config.sessionSecret || config.sessionSecret.length < 32 || config.sessionSecret.startsWith('change-me'))) {
  throw new Error('SESSION_SECRET must be set to a long random value in production.');
}
