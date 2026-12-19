import { expect, test } from '@playwright/test';
test('clicking a value during the entrance animation still navigates', async ({ page }) => {
  await page.goto('/vision');
  await page.locator('a[href="/vision/horumar"]:visible').first().click({ force: true, timeout: 2000 });
  await expect(page).toHaveURL(/\/vision\/horumar/, { timeout: 4000 });
});

test('value node labels never overflow at tablet width', async ({ page, isMobile }) => {
  test.skip(isMobile, 'nodes are a grid on phones');
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto('/vision');
  await page.waitForTimeout(1500);
  const overflow = await page.locator('a.vnode [class*="font-display"]').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  expect(overflow).toEqual([]);
});
