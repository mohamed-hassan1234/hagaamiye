import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';

/**
 * Lab performance measurement (run with PERF=1). Writes e2e/perf-results.json.
 * Mobile project: simulated ~1.6 Mbps / 150 ms RTT network and 4× CPU slowdown.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', 'perf-results.json');
const PAGES = ['/', '/vision', '/vision/midnimo', '/videos'];

test.skip(!process.env.PERF, 'set PERF=1 to run performance measurements');

for (const p of PAGES) {
  test(`perf ${p}`, async ({ page, context, isMobile }, info) => {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    if (isMobile) {
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    await page.addInitScript(() => {
      (window as any).__perf = { lcp: 0, cls: 0 };
      new PerformanceObserver((l) => { for (const e of l.getEntries()) (window as any).__perf.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries() as any[]) if (!e.hadRecentInput) (window as any).__perf.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(p, { waitUntil: 'load' });
    await page.waitForTimeout(isMobile ? 7000 : 4000);
    const m = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
      const sum = (f: (r: PerformanceResourceTiming) => boolean) => Math.round(res.filter(f).reduce((a, r) => a + (r.transferSize || 0), 0) / 1024);
      return {
        ttfb: Math.round(nav.responseStart),
        fcp: Math.round(fcp),
        lcp: Math.round((window as any).__perf.lcp),
        cls: Number((window as any).__perf.cls.toFixed(3)),
        load: Math.round(nav.loadEventEnd),
        requests: res.length + 1,
        totalKB: sum(() => true) + Math.round((nav.transferSize || 0) / 1024),
        jsKB: sum((r) => r.name.endsWith('.js')),
        imgKB: sum((r) => r.initiatorType === 'img' || /\.(webp|avif|jpg|png)/.test(r.name)),
        fontKB: sum((r) => r.name.endsWith('.woff2')),
      };
    });
    const all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
    all[`${info.project.name} ${p}`] = m;
    fs.writeFileSync(out, JSON.stringify(all, null, 2));
  });
}
