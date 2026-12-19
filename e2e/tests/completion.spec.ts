import { expect, test } from '@playwright/test';

const SLUGS = ['midnimo', 'horumar', 'hoggaan', 'cadaalad'];

/** V5.1: the completion section is an independent block after the released roadmap and never overlaps the Z. */
for (const slug of SLUGS) {
  test(`completion boundary: ${slug}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`/vision/${slug}?motion=reduced#stage-5`);
    const root = page.locator('.zr');
    await expect(root).toBeVisible();
    await expect(page.locator('[data-node]').nth(4)).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('[data-node]').nth(4)).toHaveText(/05/);
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();

    const sample = () =>
      page.evaluate(() => {
        const rect = (s: string) => {
          const e = document.querySelector(s);
          if (!e) return null;
          const r = e.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom };
        };
        const finale = document.querySelector('[data-finale]')!.getBoundingClientRect();
        const stage = document.querySelector('.zr-stagebox');
        const sticky = document.querySelector('.zr-sticky')?.getBoundingClientRect();
        // the stage's visible artwork bottom (fall back to the sticky stage) must not extend below the finale's top
        const art = stage ? stage.getBoundingClientRect() : null;
        return {
          mode: (document.querySelector('.zr') as HTMLElement).dataset.mode,
          phase: (document.querySelector('.zr') as HTMLElement).dataset.phase,
          finaleTop: finale.top,
          artBottom: art ? Math.min(art.bottom, sticky ? sticky.bottom : art.bottom) : null,
          heading: rect('#zr-finale-h'),
          stageBottom: art?.bottom ?? null,
          vh: innerHeight,
          scrollW: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

    // walk down through the release boundary and assert no intersection at each step
    const end = await page.evaluate(() => document.querySelector('.zr-track')!.getBoundingClientRect().bottom + scrollY);
    const vh = page.viewportSize()!.height;
    let sawRelease = false;
    for (const off of [-0.5, -0.25, 0, 0.2, 0.4, 0.7, 1]) {
      await page.evaluate(([e, h, o]) => window.scrollTo(0, e - h + h * o), [end, vh, off] as const);
      await page.waitForTimeout(250);
      const s = await sample();
      if (s.mode !== 'flow') {
        if (s.stageBottom !== null && s.heading) expect(s.stageBottom, `${slug} @${off}: stage must end above the completion heading`).toBeLessThanOrEqual(s.heading.top + 1);
        expect(s.artBottom!, `${slug} @${off}`).toBeLessThanOrEqual(s.finaleTop + 1);
      }
      if (s.phase === 'releasing' || s.phase === 'completion') sawRelease = true;
      expect(s.scrollW).toBeLessThanOrEqual(0);
    }
    expect(sawRelease).toBe(true);

    // completion is readable and carries the actions
    const finale = page.locator('[data-finale]');
    await finale.scrollIntoViewIfNeeded();
    await expect(finale.getByRole('heading', { level: 2 })).toBeVisible();
    await expect(finale.getByRole('link').first()).toBeVisible();

    // reverse: the roadmap returns, milestone 05 is restored, no duplicate maps
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-node="4"]')!.scrollIntoView({ block: 'center' }));
    await expect(page.locator('[data-node]')).toHaveCount(5);
    await expect(page.locator('.zr-mapbox')).toHaveCount(1);
    expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
  });
}
