import fs from 'node:fs';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { connectDb, disconnectDb } from '../src/db.js';
import { runSeed } from '../src/scripts/seed.js';
import { User } from '../src/models/system.js';
import { hashPassword } from '../src/lib/auth.js';

export const app = createApp();
export const PASSWORD = 'Test-Password-123';
export const ROLES = ['super_admin', 'admin', 'editor', 'media_manager', 'viewer'] as const;

let ready: Promise<void> | null = null;
/** Fresh database + storage, seeded once per test file. */
export function setup() {
  if (!ready) {
    ready = (async () => {
      if (!config.mongoUri.includes('test')) throw new Error('Refusing to run tests against a non-test database');
      fs.rmSync(config.storageDir, { recursive: true, force: true });
      await connectDb();
      await mongoose.connection.dropDatabase();
      const log = console.log;
      console.log = () => {};
      try {
        await runSeed();
      } finally {
        console.log = log;
      }
      const hash = await hashPassword(PASSWORD);
      await User.insertMany(ROLES.map((role) => ({ email: `${role}@test.local`, name: role, role, passwordHash: hash })));
    })();
  }
  return ready;
}
export async function teardown() {
  await disconnectDb();
}

const sessions = new Map<string, Awaited<ReturnType<typeof freshLogin>>>();
/** A logged-in agent (cached per role) that sends the CSRF header on every request. */
export async function login(role: (typeof ROLES)[number], fresh = false) {
  if (fresh || !sessions.has(role)) sessions.set(role, await freshLogin(role));
  return sessions.get(role)!;
}
async function freshLogin(role: (typeof ROLES)[number]) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').send({ email: `${role}@test.local`, password: PASSWORD }).expect(200);
  const csrf = res.body.csrfToken as string;
  const wrap = (m: 'get' | 'post' | 'put' | 'patch' | 'delete') => (url: string) => agent[m](url).set('X-CSRF-Token', csrf);
  return { agent, csrf, get: wrap('get'), post: wrap('post'), put: wrap('put'), patch: wrap('patch'), del: wrap('delete'), cookies: res.headers['set-cookie'] as unknown as string[] };
}
