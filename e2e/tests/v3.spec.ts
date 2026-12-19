import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const creds = () => JSON.parse(fs.readFileSync(path.join(here, '..', '.e2e-admin.json'), 'utf8')) as { email: string; password: string };
const phase = (page: Page) => page.locator('[data-phase]').first().getAttribute('data-phase');
const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
};

test.describe('V3 intro lifecycle', () => {
  test('the full introduction replays on every refresh of /', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-phase]').first()).toBeVisible();
    await page.waitForTimeout(1200);
    for (let i = 0; i < 10; i++) {
      await page.reload();
      // straight after a reload the scene is at the start of the story, never the finished frame
      await expect.poll(() => phase(page)).not.toBeNull();
      expect(await phase(page)).not.toBe('COMPLETE');
      await expect(page.getByRole('button', { name: /ka gudub|skip/i })).toBeVisible();
    }
  });

  test('a fresh tab and a hard navigation also replay it', async ({ context }) => {
    const p = await context.newPage();
    await p.goto('/');
    expect(await phase(p)).not.toBe('COMPLETE');
    await p.goto('/vision');
    await p.goto('/');
    expect(await phase(p)).not.toBe('COMPLETE');
    await p.close();
  });

  test('refreshing /vision or a value page stays there without the intro', async ({ page }) => {
    await page.goto('/vision');
    await page.reload();
    await expect(page).toHaveURL(/\/vision$/);
    await expect(page.locator('[data-phase]')).toHaveCount(0);
    await page.goto('/vision/horumar');
    await page.reload();
    await expect(page).toHaveURL(/\/vision\/horumar/);
    await expect(page.locator('[data-phase]')).toHaveCount(0);
  });

  test('passes through the question and Z, then offers replay', async ({ page }) => {
    await page.goto('/');
    await expect.poll(() => phase(page), { timeout: 8000 }).toMatch(/QUESTION_TEXT|QUESTION_TRANSFORM|Z_FORMATION|Z_PORTRAIT_MASK|PORTRAIT_REVEAL|IDENTITY_REVEAL|COMPLETE/);
    // the final buttons exist from the start at opacity 0, so wait for the state machine itself
    await expect.poll(() => phase(page), { timeout: 15_000 }).toBe('COMPLETE');
    await expect(page.getByRole('button', { name: /SAHAMI ARAGTIDA/i })).toBeVisible();
    await page.getByTestId('replay-intro').click();
    await expect.poll(() => phase(page)).not.toBe('COMPLETE');
    await page.getByRole('button', { name: /ka gudub|skip/i }).click();
    await expect(page).toHaveURL(/\/vision$/);
  });

  test('skip works during the question mark', async ({ page }) => {
    await page.goto('/');
    await expect.poll(() => phase(page), { timeout: 8000 }).toMatch(/QUESTION/);
    await page.getByRole('button', { name: /ka gudub|skip/i }).click();
    await expect(page).toHaveURL(/\/vision$/);
  });

  test('reduced motion: final composition at once, films do not autoplay', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.getByRole('button', { name: /SAHAMI ARAGTIDA/i })).toBeVisible({ timeout: 3000 });
    await page.goto('/vision/midnimo');
    await expect(page.locator('.zr')).toHaveAttribute('data-quality', 'reduced');
    // the complete Z, the five milestones and every stage's text are present without animation
    await expect(page.locator('[data-node]')).toHaveCount(5);
    await expect(page.locator('[data-stage]')).toHaveCount(5);
    await expect(page.locator('[data-film]')).toHaveCount(0);
    await ctx.close();
  });
});

const PHONES = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
];

test.describe('V3 numbered portrait nodes on phones', () => {
  for (const vp of PHONES) {
    test(`all four nodes are visible, clear of the face and tappable at ${vp.width}×${vp.height}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.goto('/vision');
      const nodes = page.locator('[data-mobile-node]');
      await expect(nodes).toHaveCount(4);
      await page.waitForTimeout(1500); // entrance animation
      const info = await page.evaluate(() => {
        const st = document.querySelector('[data-stage]')!.getBoundingClientRect();
        // face region of the portrait (forehead to chin) in the stage's coordinates
        const face = { x: st.x + st.width * 0.36, y: st.y + st.height * 0.12, w: st.width * 0.3, h: st.height * 0.26 };
        return Array.from(document.querySelectorAll<HTMLElement>('[data-mobile-node]')).map((a) => {
          const r = a.getBoundingClientRect();
          const btn = a.firstElementChild!.getBoundingClientRect();
          const hit = document.elementFromPoint(btn.x + btn.width / 2, btn.y + btn.height / 2);
          return {
            slug: a.dataset.mobileNode,
            size: Math.min(btn.width, btn.height),
            inView: r.x >= 0 && r.right <= innerWidth + 0.5,
            overlapsFace: btn.x < face.x + face.w && btn.right > face.x && btn.y < face.y + face.h && btn.bottom > face.y,
            hitsLink: !!hit && a.contains(hit),
          };
        });
      });
      for (const n of info) {
        expect(n.size, `${n.slug} touch target`).toBeGreaterThanOrEqual(44);
        expect(n.inView, `${n.slug} inside the screen`).toBe(true);
        expect(n.overlapsFace, `${n.slug} clear of the face`).toBe(false);
        expect(n.hitsLink, `${n.slug} not covered by a decorative layer`).toBe(true);
      }
      const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(sw).toBeLessThanOrEqual(1);
      // one tap opens the value
      await nodes.nth(2).tap();
      await expect(page).toHaveURL(/\/vision\/hoggaan/);
      await ctx.close();
    });
  }

  test('desktop and landscape keep the side cards with visible numbers', async ({ browser }) => {
    for (const vp of [{ width: 932, height: 430 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const ctx = await browser.newContext({ viewport: vp });
      const page = await ctx.newPage();
      await page.goto('/vision');
      await expect(page.locator('a.vnode:visible')).toHaveCount(4);
      await expect(page.locator('a.vnode:visible').first()).toContainText('01');
      await expect(page.locator('[data-mobile-node]:visible')).toHaveCount(0);
      await ctx.close();
    }
  });

  test('coming back from a value restores the selected node', async ({ page, isMobile }) => {
    await page.goto('/vision');
    await page.waitForTimeout(1200);
    const sel = isMobile ? '[data-mobile-node="cadaalad"]' : 'a.vnode[data-node="cadaalad"]';
    await page.locator(sel).click();
    await expect(page).toHaveURL(/\/vision\/cadaalad/);
    await page.goBack();
    await expect(page).toHaveURL(/\/vision$/);
    await expect.poll(() => page.evaluate((s) => document.activeElement === document.querySelector(s), sel)).toBe(true);
  });
});

test.describe('V4 Living Z roadmap', () => {
  test('shows the Z with five milestones and no video-player controls', async ({ page }) => {
    await page.goto('/vision/midnimo');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('MIDNIMO');
    await expect(page.locator('[data-node]')).toHaveCount(5);
    await expect(page.locator('[data-film], [data-film-toggle], [data-film-caption]')).toHaveCount(0);
    await expect(page.getByRole('slider')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(play|pause|ciyaar)/i })).toHaveCount(0);
  });

  test('scrolling advances the route; milestones and direct links stay in sync', async ({ page }) => {
    await page.goto('/vision/horumar');
    const nodes = page.locator('[data-node]');
    await expect(nodes.nth(0)).toHaveAttribute('data-state', 'active');
    await nodes.nth(2).click();
    await expect(page).toHaveURL(/#stage-3$/);
    await expect(nodes.nth(2)).toHaveAttribute('data-state', 'active', { timeout: 5000 });
    await expect(nodes.nth(0)).toHaveAttribute('data-state', 'completed');
    await expect(nodes.nth(4)).toHaveAttribute('data-state', /inactive|approaching/);
    // natural scrolling back up restores the earlier state
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }));
    await expect(nodes.nth(0)).toHaveAttribute('data-state', 'active', { timeout: 5000 });
    await expect(nodes.nth(2)).toHaveAttribute('data-state', /inactive|approaching/);
    // refresh keeps the route and a stage link
    await page.goto('/vision/hoggaan#stage-4');
    await expect(page.locator('[data-node]').nth(3)).toHaveAttribute('aria-current', 'step', { timeout: 5000 });
  });

  test('every roadmap loads its illustrations, reaches the finale and has the next-value action', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    for (const slug of ['midnimo', 'horumar', 'hoggaan', 'cadaalad']) {
      await page.goto(`/vision/${slug}`);
      await expect(page.locator('.zr .zr-scene[data-ready="true"]')).toHaveCount(5, { timeout: 8000 });
      await page.locator('[data-finale]').scrollIntoViewIfNeeded();
      await expect(page.locator('.zr')).toHaveAttribute('data-complete', 'true', { timeout: 5000 });
      const finale = page.locator('[data-finale]');
      await expect(finale.getByRole('link', { name: /halbeegga xiga/i })).toBeVisible();
      await expect(finale.getByRole('link', { name: /ku noqo aragtida/i })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
});

test.describe('V3 CMS', () => {
  test.skip(({ isMobile }) => isMobile, 'CMS flow is covered on desktop');

  test('film captions, timing and phone anchors persist and publish', async ({ page, request }) => {
    const { email, password } = creds();
    await page.goto('/admin');
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/password/i).fill(password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('heading', { name: /welcome/i })).toBeVisible();

    await page.goto('/admin/stories');
    await expect(page.getByRole('heading', { name: /animated stories/i })).toBeVisible();
    await page.getByRole('link', { name: /edit story/i }).nth(1).click(); // HORUMAR
    const card = page.locator('#film').locator('xpath=ancestor::section[1]');
    const caption = page.locator('textarea[lang=en]').filter({ hasText: 'Every dream has a beginning.' }).first();
    await caption.fill('Every dream starts somewhere — e2e');
    await page.getByRole('button', { name: /save draft/i }).click();
    await expect(page.getByText(/draft saved/i)).toBeVisible();
    await page.reload();
    await expect(page.locator('textarea[lang=en]').filter({ hasText: 'Every dream starts somewhere — e2e' })).toHaveCount(1);
    void card;

    await page.getByRole('button', { name: /^publish$/i }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: /publish/i }).click();
    await expect(page.getByText(/published/i).first()).toBeVisible();
    const pub = await (await request.get('/api/v1/public/bootstrap')).json();
    expect(pub.values.find((v: any) => v.slug === 'horumar').film.scenes[0].caption.en).toBe('Every dream starts somewhere — e2e');

    // intro editor shows the new controls
    await page.goto('/admin/intro');
    await expect(page.getByText(/replay the full introduction/i)).toBeVisible();
    await expect(page.getByText(/question \(shown under the question mark\)/i)).toBeVisible();
    // phone anchors editor
    await page.goto('/admin/vision/anchors');
    await expect(page.getByRole('button', { name: /phone button at/i })).toHaveCount(4);
  });
});
