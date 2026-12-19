import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, login, setup, teardown } from './helpers.js';
import { sniff } from '../src/lib/media.js';
import { renderPage } from '../src/services/html.js';

beforeAll(setup);
afterAll(teardown);

/** A tiny, valid 8 kHz mono 16-bit PCM WAV (0.1 s of silence). */
function wav() {
  const samples = 800;
  const b = Buffer.alloc(44 + samples * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + samples * 2, 4);
  b.write('WAVE', 8);
  b.write('fmt ', 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(16000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(samples * 2, 40);
  return b;
}

describe('V3 introduction settings', () => {
  it('publishes backward-compatible defaults for the cinematic intro', async () => {
    const r = await request(app).get('/api/v1/public/bootstrap').expect(200);
    expect(r.body.intro.replayOnRefresh).toBe(true);
    expect(r.body.intro.showWaves).toBe(true);
    expect(r.body.intro.showQuestionMark).toBe(true);
    expect(r.body.intro.question.so).toBe('MAXAAD KU DOORANAYSAA?');
    expect(r.body.intro.timing).toEqual({ voice: 1, question: 1, z: 1, reveal: 1 });
  });

  it('validates the new intro fields', async () => {
    const s = await login('admin');
    const draft = (await s.get('/api/v1/admin/content/intro')).body.draft;
    await s.put('/api/v1/admin/content/intro').send({ data: { ...draft, timing: { ...draft.timing, z: 5 } } }).expect(422);
    await s.put('/api/v1/admin/content/intro').send({ data: { ...draft, question: { so: 'x'.repeat(200), en: '' } } }).expect(422);
    const ok = await s.put('/api/v1/admin/content/intro').send({ data: { ...draft, question: { so: 'MAXAAD KU DOORANAYSAA ZAKIYA?', en: 'WHAT WILL YOU CHOOSE, ZAKIYA?' }, timing: { voice: 1.2, question: 1, z: 0.8, reveal: 1 } } }).expect(200);
    expect(ok.body.draft.question.so).toBe('MAXAAD KU DOORANAYSAA ZAKIYA?');
    // drafts stay private
    const pub = await request(app).get('/api/v1/public/bootstrap');
    expect(pub.body.intro.question.so).toBe('MAXAAD KU DOORANAYSAA?');
    await s.put('/api/v1/admin/content/intro').send({ data: draft }).expect(200);
  });

  it('stores phone anchors for the vision nodes within bounds', async () => {
    const s = await login('admin');
    const draft = (await s.get('/api/v1/admin/content/vision')).body.draft;
    await s.put('/api/v1/admin/content/vision').send({ data: { ...draft, mobileAnchors: { midnimo: { x: 500, y: 40 } } } }).expect(422);
    const r = await s.put('/api/v1/admin/content/vision').send({ data: { ...draft, mobileAnchors: { midnimo: { x: 10, y: 42 } } } }).expect(200);
    expect(r.body.draft.mobileAnchors.midnimo).toEqual({ x: 10, y: 42 });
    await s.put('/api/v1/admin/content/vision').send({ data: draft }).expect(200);
  });
});

describe('V3 animated stories', () => {
  it('serves default film scenes and captions for every value', async () => {
    const r = await request(app).get('/api/v1/public/bootstrap').expect(200);
    for (const v of r.body.values) {
      expect(v.film.autoplay).toBe(true);
      expect(v.film.scenes.map((s: any) => s.key)).toEqual(['s1', 's2', 's3', 's4', 's5', 'finale']);
      const total = v.film.scenes.reduce((a: number, s: any) => a + s.duration, 0);
      expect(total).toBeGreaterThanOrEqual(28);
      expect(total).toBeLessThanOrEqual(36);
      expect(v.film.scenes[0].caption.so.length).toBeGreaterThan(5);
    }
    const mid = r.body.values.find((v: any) => v.slug === 'midnimo');
    expect(mid.film.scenes[4].caption.so).toBe('Hal Cod. Hal Bulsho. Hal Mustaqbal.');
  });

  it('lets editors change captions, timing, order and visibility; publishes only on publish', async () => {
    const s = await login('editor');
    const list = (await s.get('/api/v1/admin/values')).body;
    expect(list.filmDefaults.cadaalad).toHaveLength(6);
    const v = list.items.find((x: any) => x.slug === 'cadaalad');
    const scenes = list.filmDefaults.cadaalad.map((sc: any) => ({ ...sc, visible: true }));
    scenes[0] = { ...scenes[0], caption: { so: 'Qoraal tijaabo', en: 'Test caption' }, duration: 6.5 };
    [scenes[1], scenes[2]] = [scenes[2], scenes[1]];
    scenes[3] = { ...scenes[3], visible: false };
    const film = { autoplay: false, scenes, voiceover: { soMediaId: null, enMediaId: null } };

    await s.put(`/api/v1/admin/values/${v.id}`).send({ data: { ...v.draft, film: { ...film, scenes: [{ ...scenes[0], duration: 1 }] } } }).expect(422);
    await s.put(`/api/v1/admin/values/${v.id}`).send({ data: { ...v.draft, film: { ...film, scenes: [{ ...scenes[0], key: 'evil' }] } } }).expect(422);
    await s.put(`/api/v1/admin/values/${v.id}`).send({ data: { ...v.draft, film } }).expect(200);

    let pub = (await request(app).get('/api/v1/public/bootstrap')).body.values.find((x: any) => x.slug === 'cadaalad');
    expect(pub.film.scenes[0].caption.en).not.toBe('Test caption');

    await s.post(`/api/v1/admin/values/${v.id}/publish`).send({}).expect(200);
    pub = (await request(app).get('/api/v1/public/bootstrap')).body.values.find((x: any) => x.slug === 'cadaalad');
    expect(pub.film.autoplay).toBe(false);
    expect(pub.film.scenes[0]).toMatchObject({ key: 's1', duration: 6.5, caption: { en: 'Test caption' } });
    expect(pub.film.scenes.map((x: any) => x.key)).toEqual(['s1', 's3', 's2', 's5', 'finale']); // reordered, s4 hidden

    // restore the seeded state
    await s.put(`/api/v1/admin/values/${v.id}`).send({ data: v.draft }).expect(200);
    await s.post(`/api/v1/admin/values/${v.id}/publish`).send({}).expect(200);
  });
});

describe('V3 voiceover audio', () => {
  it('recognises audio by content, not by name', () => {
    expect(sniff(wav())?.ext).toBe('wav');
    expect(sniff(Buffer.concat([Buffer.from('ID3'), Buffer.alloc(64)]))?.ext).toBe('mp3');
    expect(sniff(Buffer.concat([Buffer.from('OggS'), Buffer.alloc(64)]))?.ext).toBe('ogg');
    expect(sniff(Buffer.from('not audio at all, just text'))).toBeNull();
  });

  it('uploads an approved recording, serves it with the right type and links it to a film', async () => {
    const mm = await login('media_manager');
    const up = await mm.post('/api/v1/admin/media').attach('files', wav(), { filename: 'voiceover.wav', contentType: 'audio/wav' }).expect(201);
    const m = up.body.items[0];
    expect(m.kind).toBe('audio');
    const file = await request(app).get(m.original).expect(200);
    expect(file.headers['content-type']).toMatch(/audio\/(wav|x-wav|wave)/);
    // byte ranges work for seeking in audio players
    await request(app).get(m.original).set('Range', 'bytes=0-9').expect(206);

    const fake = await mm.post('/api/v1/admin/media').attach('files', Buffer.from('<script>alert(1)</script>'), { filename: 'voice.mp3', contentType: 'audio/mpeg' });
    expect(fake.status).toBe(422);

    const ed = await login('editor');
    const v = (await ed.get('/api/v1/admin/values')).body.items.find((x: any) => x.slug === 'hoggaan');
    await ed.put(`/api/v1/admin/values/${v.id}`).send({ data: { ...v.draft, film: { ...(v.draft.film ?? {}), voiceover: { soMediaId: m.id, enMediaId: null } } } }).expect(200);
    await ed.post(`/api/v1/admin/values/${v.id}/publish`).send({}).expect(200);
    const pub = (await request(app).get('/api/v1/public/bootstrap')).body;
    expect(pub.values.find((x: any) => x.slug === 'hoggaan').film.voiceover.soMediaId).toBe(m.id);
    expect(pub.media[m.id].kind).toBe('audio');
    // referenced media cannot be deleted
    const admin = await login('admin');
    await admin.del(`/api/v1/admin/media/${m.id}`).expect(409);

    await ed.put(`/api/v1/admin/values/${v.id}`).send({ data: v.draft }).expect(200);
    await ed.post(`/api/v1/admin/values/${v.id}/publish`).send({}).expect(200);
  });
});

describe('V3 performance hints', () => {
  it('preloads the portrait only where it is the largest paint (/vision)', async () => {
    const vision = await renderPage('/vision', 'so');
    expect(vision).toMatch(/<link rel="preload" as="image" type="image\/(avif|webp)" imagesrcset="[^"]+\d+w"/);
    expect(vision).toContain('fetchpriority="high"');
    for (const p of ['/', '/vision/midnimo', '/videos']) expect(await renderPage(p, 'so')).not.toContain('rel="preload" as="image"');
  });
});
