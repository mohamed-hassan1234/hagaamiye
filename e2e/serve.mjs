// Starts an isolated production-mode server for end-to-end tests:
// fresh `zakiya_e2e` database, separate storage folder, built client, random admin password.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(here, '..', 'server');
const tsx = path.resolve(here, '..', 'node_modules', 'tsx', 'dist', 'cli.mjs');
const env = {
  ...process.env,
  NODE_ENV: 'production',
  PORT: process.env.E2E_PORT ?? '4100',
  MONGODB_URI: process.env.E2E_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/zakiya_e2e',
  STORAGE_DIR: './storage-e2e',
  SESSION_SECRET: crypto.randomBytes(32).toString('hex'),
  COOKIE_SECURE: 'false',
  PUBLIC_ORIGIN: `http://localhost:${process.env.E2E_PORT ?? '4100'}`,
  SERVE_CLIENT: 'true',
};
if (!env.MONGODB_URI.includes('e2e')) throw new Error('Refusing to run e2e against a non-e2e database');

const run = (args, extra = {}) => {
  const r = spawnSync(process.execPath, [tsx, ...args], { cwd: serverDir, env: { ...env, ...extra }, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

fs.rmSync(path.join(serverDir, 'storage-e2e'), { recursive: true, force: true });
run(['-e', "import('mongoose').then(async m=>{await m.default.connect(process.env.MONGODB_URI);await m.default.connection.dropDatabase();await m.default.disconnect();})"]);
run(['src/scripts/seed.ts']);
const password = `E2e-${crypto.randomBytes(9).toString('base64url')}9a`;
run(['src/scripts/create-admin.ts', '--email', 'e2e-admin@zakiya.test', '--name', 'E2E Admin'], { ADMIN_PASSWORD: password });
fs.writeFileSync(path.join(here, '.e2e-admin.json'), JSON.stringify({ email: 'e2e-admin@zakiya.test', password }));

const child = spawn(process.execPath, [tsx, 'src/index.ts'], { cwd: serverDir, env, stdio: 'inherit' });
const stop = () => child.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
