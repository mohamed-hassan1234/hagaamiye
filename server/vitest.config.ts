import { defineConfig } from 'vitest/config';

// Integration tests run against a separate local database and storage folder.
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/zakiya_test',
      STORAGE_DIR: './storage-test',
      SESSION_SECRET: 'test-only-secret-not-used-anywhere-else-0123456789',
      COOKIE_SECURE: 'false',
      PUBLIC_ORIGIN: 'http://localhost:5173',
      SERVE_CLIENT: 'false',
    },
  },
});
