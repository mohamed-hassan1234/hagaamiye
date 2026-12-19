import { expect, test } from '@playwright/test';

/** Selecting another campaign value is a real document navigation that starts at stage 01 with a clean URL. */
test('value links reload the document and start every roadmap at stage 01', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  let docNavs = 0;
  page.on('load', () => docNavs++); // 'load' fires only for real document loads (not for pushState or hash updates)
  const order = ['midnimo', 'horumar', 'hoggaan', 'cadaalad', 'midnimo'];

  await page.goto(`/vision/${order[0]}#stage-4`);
  await expect(page.locator('[data-node]').nth(3)).toHaveAttribute('aria-current', 'step');

  for (let i = 1; i < order.length; i++) {
    // mark the current document; a real navigation destroys the marker
    await page.evaluate(() => ((window as unknown as { __doc: number }).__doc = 1));
    await page.evaluate(() => window.scrollTo(0, 1500));
    const next = page.locator('[data-finale]').getByRole('link', { name: /halbeegga xiga|next/i });
    await next.scrollIntoViewIfNeeded();
    const before = docNavs;
    await Promise.all([page.waitForURL(`**/vision/${order[i]}`), next.click()]);
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => (window as unknown as { __doc?: number }).__doc), 'document was replaced').toBeUndefined();
    expect(page.url()).not.toContain('#');
    expect(docNavs - before, 'exactly one navigation, no reload loop').toBe(1);
    await expect(page.locator('[data-node]').nth(0)).toHaveAttribute('aria-current', 'step');
    expect(await page.evaluate(() => scrollY)).toBeLessThan(50);
    await page.waitForTimeout(800);
    expect(docNavs - before).toBe(1);
  }
  expect(errors).toEqual([]);
});

test('milestone selection stays inside the document and direct stage links work', async ({ page }) => {
  await page.goto('/vision/horumar#stage-3');
  await expect(page.locator('[data-node]').nth(2)).toHaveAttribute('aria-current', 'step');
  await page.evaluate(() => ((window as unknown as { __doc: number }).__doc = 1));
  await page.locator('[data-node]').nth(1).click();
  await expect(page.locator('[data-node]').nth(1)).toHaveAttribute('aria-current', 'step', { timeout: 6000 });
  expect(await page.evaluate(() => (window as unknown as { __doc?: number }).__doc)).toBe(1);
  expect(page.url()).toContain('#stage-2');
});
