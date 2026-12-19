import { config } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { createApp } from './app.js';
import { startVideoWorker, stopVideoWorker } from './services/videoWorker.js';
import { ffmpegAvailable } from './lib/ffmpeg.js';

async function main() {
  await connectDb();
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[server] listening on http://localhost:${config.port} (${config.env}, storage=${config.storageDriver})`);
  });
  server.requestTimeout = 0; // allow long video uploads
  server.headersTimeout = 120_000;

  if (await ffmpegAvailable()) await startVideoWorker();
  else console.warn('[video] ffmpeg/ffprobe not found — video uploads will queue until FFMPEG_PATH/FFPROBE_PATH are configured.');

  const shutdown = async (sig: string) => {
    console.log(`[server] ${sig} received, shutting down`);
    stopVideoWorker();
    server.close();
    await disconnectDb();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((e) => {
  console.error('[server] failed to start', e);
  process.exit(1);
});
