import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const noOverflow = async (page: Page) => {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw, 'no horizontal scrolling').toBeLessThanOrEqual(cw + 1);
};
const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
};

test.describe('intro', () => {
  test('plays to the final frame, whose button opens the vision page', async ({ page }) => {
    await page.goto('/');
    const cta = page.getByRole('button', { name: /SAHAMI ARAGTIDA/i });
    await expect(cta).toBeVisible({ timeout: 15_000 });
    await cta.click();
    await expect(page).toHaveURL(/\/vision$/);
  });

  test('skip goes straight to the vision page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /ka gudub|skip/i }).click();
    await expect(page).toHaveURL(/\/vision$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('reduced motion shows the final frame immediately', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.getByRole('button', { name: /SAHAMI ARAGTIDA/i })).toBeVisible({ timeout: 3000 });
    await ctx.close();
  });

  test('plays once per session, then goes straight to the final frame', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /ka gudub|skip/i }).click();
    await expect(page).toHaveURL(/\/vision$/);
    await page.goto('/');
    await expect(page.getByRole('button', { name: /SAHAMI ARAGTIDA/i })).toBeVisible({ timeout: 3000 });
  });
});

test.describe('vision & chapters', () => {
  test('vision page shows the four values without covering the face', async ({ page }) => {
    await page.goto('/vision');
    for (const v of ['MIDNIMO', 'HORUMAR', 'HOGGAAN', 'CADAALAD']) await expect(page.getByRole('link', { name: new RegExp(v) }).first()).toBeVisible();
    await noOverflow(page);
    // nodes must not overlap the face region (upper-middle of the portrait)
    const portrait = await page.locator('[data-portrait]').first().boundingBox();
    expect(portrait).not.toBeNull();
    const face = { x: portrait!.x + portrait!.width * 0.3, y: portrait!.y + portrait!.height * 0.08, w: portrait!.width * 0.4, h: portrait!.height * 0.3 };
    await page.waitForTimeout(1800); // entrance animation
    const boxes = await page.locator('.vnode:visible, [data-mnode]:visible').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    expect(boxes.length).toBe(4);
    for (const box of boxes) {
      const overlap = box.x < face.x + face.w && box.x + box.width > face.x && box.y < face.y + face.h && box.y + box.height > face.y;
      expect(overlap, `node at ${Math.round(box.x)},${Math.round(box.y)} overlaps the face`).toBe(false);
    }
    await axe(page);
  });

  test('a value opens its five-stage chapter, navigable by keyboard', async ({ page }) => {
    await page.goto('/vision');
    await page.getByRole('link', { name: /HORUMAR/ }).first().click();
    await expect(page).toHaveURL(/\/vision\/horumar/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('HORUMAR');
    const nodes = page.locator('[data-node]');
    await expect(nodes).toHaveCount(5);
    await nodes.nth(1).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#stage-2$/);
    await expect(nodes.nth(1)).toHaveAttribute('aria-current', 'step');
    await page.waitForTimeout(900); // let colour transitions finish before measuring contrast
    await noOverflow(page);
    await axe(page);
  });

  test('deep links to a stage and the about modal work', async ({ page }) => {
    await page.goto('/vision/cadaalad#stage-4');
    await expect(page.locator('[data-node]').nth(3)).toHaveAttribute('aria-current', 'step');
    await page.goto('/about');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/Zakiya/i);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/vision$/);
  });

  test('anonymous feedback can be sent', async ({ page }) => {
    await page.goto('/vision/midnimo');
    const box = page.getByRole('textbox').last();
    await box.scrollIntoViewIfNeeded();
    await box.fill('Tani waa fariin tijaabo oo e2e ah.');
    await page.getByRole('button', { name: /dir|send/i }).last().click();
    await expect(page.getByRole('status').last()).toBeVisible();
  });
});

test.describe('other pages', () => {
  for (const path of ['/videos', '/gallery', '/posters', '/privacy']) {
    test(`${path} renders without overflow or a11y violations`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await noOverflow(page);
      await axe(page);
    });
  }

  test('unknown routes show a 404 page', async ({ page }) => {
    await page.goto('/no-such-page');
    await expect(page.getByText('404')).toBeVisible();
  });

  test('language switch changes the interface to English', async ({ page }) => {
    await page.goto('/vision');
    await page.getByRole('button', { name: /^EN$|English/i }).first().click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test.describe('server-rendered SEO (no JavaScript)', () => {
  test.use({ javaScriptEnabled: false });
  test('chapter page has its own title and social tags', async ({ page }) => {
    await page.goto('/vision/hoggaan');
    await expect(page).toHaveTitle(/HOGGAAN/i);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^http/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/vision\/hoggaan$/);
  });
});
