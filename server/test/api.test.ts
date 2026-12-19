import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { app, login, setup, teardown } from './helpers.js';
import { parseRange } from '../src/lib/storage.js';
import { renderPage } from '../src/services/html.js';
import { CampaignValue } from '../src/models/content.js';

beforeAll(setup);
afterAll(teardown);

describe('public API', () => {
  it('serves published bootstrap content with the four values in order', async () => {
    const r = await request(app).get('/api/v1/public/bootstrap').expect(200);
    expect(r.body.preview).toBe(false);
    expect(r.body.values.map((v: any) => v.slug)).toEqual(['midnimo', 'horumar', 'hoggaan', 'cadaalad']);
    expect(r.body.values[0].stages).toHaveLength(5);
    expect(r.body.candidate.name.so).toMatch(/ZAKIYA/i);
  });

  it('never exposes draft initiatives publicly', async () => {
    const r = await request(app).get('/api/v1/public/bootstrap').expect(200);
    const all = r.body.values.flatMap((v: any) => v.initiatives);
    expect(all).toHaveLength(0); // seeded initiatives are drafts awaiting approval
  });

  it('ignores ?preview=1 for anonymous visitors', async () => {
    const r = await request(app).get('/api/v1/public/bootstrap?preview=1').expect(200);
    expect(r.body.preview).toBe(false);
  });

  it('accepts anonymous feedback and rejects the honeypot / bad input', async () => {
    await request(app).post('/api/v1/public/feedback').send({ message: 'Fikrad wanaagsan', valueSlug: 'midnimo' }).expect(201);
    await request(app).post('/api/v1/public/feedback').send({ message: 'spam', website: 'http://x' }).expect(422);
    await request(app).post('/api/v1/public/feedback').send({ message: 'x' }).expect(422);
  });

  it('only records whitelisted analytics events', async () => {
    await request(app).post('/api/v1/public/analytics').send({ event: 'pageview', path: '/vision' }).expect(204);
    await request(app).post('/api/v1/public/analytics').send({ event: 'vote', path: '/vision' }).expect(422);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    const r = await request(app).get('/api/v1/nope').expect(404);
    expect(r.body.error).toBeTruthy();
  });

  it('sets security headers', async () => {
    const r = await request(app).get('/api/v1/health').expect(200);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['content-security-policy']).toContain("object-src 'none'");
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
});

describe('authentication & CSRF', () => {
  it('rejects wrong passwords with a generic message', async () => {
    const r = await request(app).post('/api/v1/auth/login').send({ email: 'editor@test.local', password: 'wrong-password' }).expect(401);
    expect(r.body.error).toBe('Incorrect email or password');
    const r2 = await request(app).post('/api/v1/auth/login').send({ email: 'nobody@test.local', password: 'wrong-password' }).expect(401);
    expect(r2.body.error).toBe(r.body.error);
  });

  it('issues an httpOnly session cookie and a readable CSRF cookie', async () => {
    const s = await login('editor', true);
    const cookies = s.cookies.join('\n');
    expect(cookies).toMatch(/zk_session=[^;]+;.*HttpOnly/i);
    expect(cookies).toMatch(/SameSite=Lax|SameSite=Strict/i);
    expect(cookies).toMatch(/zk_csrf=/);
    const me = await s.get('/api/v1/auth/me').expect(200);
    expect(me.body.user.role).toBe('editor');
    expect(me.body.user.passwordHash).toBeUndefined();
  });

  it('blocks admin API without a session', async () => {
    await request(app).get('/api/v1/admin/dashboard').expect(401);
  });

  it('blocks state-changing admin requests without the CSRF header', async () => {
    const s = await login('admin');
    await s.agent.put('/api/v1/admin/content/intro').send({ data: {} }).expect(403);
  });

  it('logs out and invalidates the session', async () => {
    const s = await login('viewer', true);
    await s.post('/api/v1/auth/logout').expect(204);
    await s.agent.get('/api/v1/auth/me').expect(401);
  });
});

describe('role-based access', () => {
  it('viewer can read but not write', async () => {
    const s = await login('viewer', true);
    await s.get('/api/v1/admin/content/candidate').expect(200);
    const cur = (await s.get('/api/v1/admin/content/candidate')).body.draft;
    await s.put('/api/v1/admin/content/candidate').send({ data: cur }).expect(403);
    await s.get('/api/v1/admin/users').expect(403);
  });

  it('editor cannot change or publish site settings', async () => {
    const s = await login('editor');
    const site = (await s.get('/api/v1/admin/content/site')).body.draft;
    await s.put('/api/v1/admin/content/site').send({ data: site }).expect(403);
    await s.post('/api/v1/admin/content/site/publish').send({}).expect(403);
  });

  it('media manager cannot edit content', async () => {
    const s = await login('media_manager');
    const v = (await s.get('/api/v1/admin/values')).body.items[0];
    await s.put(`/api/v1/admin/values/${v.id}`).send({ data: v.draft }).expect(403);
  });

  it('protects the last super admin', async () => {
    const s = await login('super_admin');
    const me = (await s.get('/api/v1/auth/me')).body.user;
    await s.patch(`/api/v1/admin/users/${me.id}`).send({ role: 'viewer' }).expect(400);
    await s.del(`/api/v1/admin/users/${me.id}`).expect(400);
  });

  it('enforces the password policy when creating users', async () => {
    const s = await login('super_admin');
    await s.post('/api/v1/admin/users').send({ email: 'weak@test.local', name: 'Weak', role: 'viewer', password: 'short' }).expect(422);
  });
});

describe('draft → publish → revision → restore', () => {
  it('keeps drafts private until published, then records a revision', async () => {
    const s = await login('admin');
    const before = (await s.get('/api/v1/admin/content/intro')).body;
    const draft = { ...before.draft, waveText: { so: 'Qabyo tijaabo', en: 'Draft test' } };

    const saved = await s.put('/api/v1/admin/content/intro').send({ data: draft }).expect(200);
    expect(saved.body.hasUnpublishedChanges).toBe(true);

    const pub = await request(app).get('/api/v1/public/bootstrap').expect(200);
    expect(pub.body.intro.waveText.en).not.toBe('Draft test');
    const pre = await s.agent.get('/api/v1/public/bootstrap?preview=1').expect(200);
    expect(pre.body.preview).toBe(true);
    expect(pre.body.intro.waveText.en).toBe('Draft test');

    const published = await s.post('/api/v1/admin/content/intro/publish').send({}).expect(200);
    expect(published.body.version).toBe(before.version + 1);
    const live = await request(app).get('/api/v1/public/bootstrap').expect(200);
    expect(live.body.intro.waveText.en).toBe('Draft test');

    const revs = (await s.get('/api/v1/admin/revisions?entityType=intro')).body.items;
    expect(revs.length).toBeGreaterThanOrEqual(2);
    const original = revs.find((r: any) => r.version === before.version);
    await s.post(`/api/v1/admin/revisions/${original._id}/restore`).send({}).expect(200);
    const afterRestore = (await s.get('/api/v1/admin/content/intro')).body;
    expect(afterRestore.draft.waveText.en).toBe(before.draft.waveText.en);
    // restoring only touches the draft
    const stillLive = await request(app).get('/api/v1/public/bootstrap').expect(200);
    expect(stillLive.body.intro.waveText.en).toBe('Draft test');
    await s.post('/api/v1/admin/content/intro/publish').send({}).expect(200);
  });

  it('rejects unsafe links (javascript:) in content', async () => {
    const s = await login('admin');
    const intro = (await s.get('/api/v1/admin/content/intro')).body.draft;
    const r = await s.put('/api/v1/admin/content/intro').send({ data: { ...intro, buttonHref: 'javascript:alert(1)' } }).expect(422);
    expect(JSON.stringify(r.body.details)).toContain('buttonHref');
  });

  it('shows initiatives publicly only after approval and publishing', async () => {
    const s = await login('editor');
    const v = (await s.get('/api/v1/admin/values')).body.items.find((x: any) => x.slug === 'horumar');
    const draft = { ...v.draft, initiatives: v.draft.initiatives.map((i: any) => ({ ...i, status: 'approved' })) };
    await s.put(`/api/v1/admin/values/${v.id}`).send({ data: draft }).expect(200);
    let pub = await request(app).get('/api/v1/public/bootstrap');
    expect(pub.body.values.find((x: any) => x.slug === 'horumar').initiatives).toHaveLength(0);
    await s.post(`/api/v1/admin/values/${v.id}/publish`).send({}).expect(200);
    pub = await request(app).get('/api/v1/public/bootstrap');
    expect(pub.body.values.find((x: any) => x.slug === 'horumar').initiatives.length).toBeGreaterThan(0);
    // put it back the way the seed had it
    await s.put(`/api/v1/admin/values/${v.id}`).send({ data: v.draft }).expect(200);
    await s.post(`/api/v1/admin/values/${v.id}/publish`).send({}).expect(200);
  });
});

describe('media', () => {
  it('rejects files whose content does not match an allowed type', async () => {
    const s = await login('media_manager');
    const r = await s.post('/api/v1/admin/media').attach('files', Buffer.from('<?php echo 1; ?>'), { filename: 'evil.png', contentType: 'image/png' });
    expect(r.status).toBe(422);
    expect(r.body.errors[0].name).toBe('evil.png');
  });

  it('accepts a real image, creates responsive variants, and refuses to delete while referenced', async () => {
    const s = await login('media_manager');
    const png = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#109C55' } }).png().toBuffer();
    const r = await s.post('/api/v1/admin/media').attach('files', png, { filename: 'green.png', contentType: 'image/png' }).expect(201);
    const m = r.body.items[0];
    expect(m.variants.some((v: any) => v.f === 'webp')).toBe(true);
    expect(Math.max(...m.variants.map((v: any) => v.w))).toBeLessThanOrEqual(800); // never upscaled
    const img = await request(app).get(m.src).expect(200);
    expect(img.headers['content-type']).toBe('image/webp');

    const admin = await login('admin');
    await admin.post('/api/v1/admin/gallery').send({ mediaId: m.id }).expect(201);
    await admin.del(`/api/v1/admin/media/${m.id}`).expect(409);
  });

  it('parses byte ranges correctly', () => {
    expect(parseRange('bytes=0-99', 1000)).toEqual({ start: 0, end: 99 });
    expect(parseRange('bytes=900-', 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange('bytes=-100', 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange('bytes=2000-3000', 1000)).toBe('invalid');
    expect(parseRange(undefined, 1000)).toBeNull();
  });

  it('serves partial content (206) and 416 for unsatisfiable ranges', async () => {
    const pub = await request(app).get('/api/v1/public/posters').expect(200);
    const pdf = pub.body.items.find((p: any) => p.file)?.file ?? pub.body.items[0].media;
    const url = pdf.original;
    const head = await request(app).get(url).set('Range', 'bytes=0-1023').expect(206);
    expect(head.headers['content-range']).toMatch(/^bytes 0-1023\/\d+$/);
    expect(head.headers['accept-ranges']).toBe('bytes');
    expect(Number(head.headers['content-length'])).toBe(1024);
    await request(app).get(url).set('Range', 'bytes=999999999-').expect(416);
  });

  it('never serves raw video uploads and rejects path traversal', async () => {
    await request(app).get('/media/videos/0123456789abcdef01234567/source.mp4').expect(404);
    await request(app).get('/media/images/0123456789abcdef01234567/..%2F..%2Fsecret').expect(404);
  });
});

describe('server-rendered metadata', () => {
  it('renders per-route title, Open Graph tags and embedded bootstrap without JavaScript', async () => {
    const html = await renderPage('/vision/hoggaan', 'so');
    expect(html).toMatch(/<title>[^<]*HOGGAAN/i);
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('rel="canonical"');
    expect(html).toContain('__BOOTSTRAP__');
  });

  it('keeps the CMS out of search engines and out of the embedded payload', async () => {
    const html = await renderPage('/admin', 'so');
    expect(html).toContain('noindex');
    expect(html).not.toContain('__BOOTSTRAP__');
  });

  it('escapes content so stored text cannot inject markup', async () => {
    const s = await login('admin');
    const v = await CampaignValue.findOne({ slug: 'cadaalad' }).lean();
    const draft = { ...(v as any).draft, name: { so: 'CADAALAD</title><script>alert(1)</script>', en: 'JUSTICE' } };
    const id = String((v as any)._id);
    await s.put(`/api/v1/admin/values/${id}`).send({ data: draft }).expect(200);
    await s.post(`/api/v1/admin/values/${id}/publish`).send({}).expect(200);
    const html = await renderPage('/vision/cadaalad', 'so');
    expect(html).not.toContain('<script>alert(1)</script>');
    await s.put(`/api/v1/admin/values/${id}`).send({ data: (v as any).draft }).expect(200);
    await s.post(`/api/v1/admin/values/${id}/publish`).send({}).expect(200);
  });
});
