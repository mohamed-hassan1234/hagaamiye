# Performance report

Date: 2026-12-19 · Production build served by the Node server on the same machine (no CDN, no Nginx, no HTTP/2),
Microsoft Edge via Playwright, cache disabled (first visit). Measured with the browser's own Performance APIs
(`e2e/tests/perf.spec.ts`), **not** Lighthouse. These are lab numbers from one machine, not field data from real visitors.

- **Desktop**: 1366×820, unthrottled.
- **Mobile**: Pixel 7 emulation, network throttled to ~1.6 Mbps down / 150 ms latency, CPU slowed 4×.

## Results (final run)

Times in milliseconds; sizes are transferred KB (gzip where applicable).

| Page | TTFB | FCP | LCP | CLS | Requests | Total KB | JS KB | Images KB | Fonts KB |
|---|---|---|---|---|---|---|---|---|---|
| desktop `/` | 54 | 656 | 692 | 0 | 14 | 282 | 161 | 43 | 57 |
| desktop `/vision` | 7 | 328 | 360 | 0 | 14 | 258 | 161 | 19 | 57 |
| desktop `/vision/midnimo` | 7 | 328 | 776 | 0 | 18 | 293 | 199 | 15 | 57 |
| desktop `/videos` | 13 | 188 | 556 | 0 | 18 | 256 | 165 | 10 | 57 |
| mobile `/` | 157 | 2088 | 2456 | 0 | 15 | 282 | 161 | 43 | 57 |
| mobile `/vision` | 153 | 2060 | 2176 | 0 | 14 | 265 | 161 | 25 | 57 |
| mobile `/vision/midnimo` | 154 | 1676 | **2576** | 0 | 18 | 293 | 199 | 15 | 57 |
| mobile `/videos` | 153 | 1720 | 2320 | 0 | 18 | 256 | 165 | 10 | 57 |

Against Core Web Vitals "good" thresholds (LCP ≤ 2500 ms, CLS ≤ 0.1):

- **CLS**: good on every page.
- **LCP**: good on all desktop pages and on 3 of 4 throttled-mobile pages. The throttled-mobile chapter page (2576 ms) is just over the threshold.
- INP was not measured.

## Run-to-run variation

Three runs were made. Numbers moved by a few hundred milliseconds between runs. One run showed a 1.9 s TTFB on the
very first request after the server started (cold caches), and on two pages the browser recorded no paint entries.
Treat the numbers as approximate.

## Fixed during measurement

- `/videos` on mobile had **CLS 0.25** (poor): the footer appeared inside the viewport while the video list loaded,
  then got pushed down. Data-driven pages now reserve a full viewport of height. CLS is now 0.

## What keeps the pages light

- Code splitting: the CMS (111 KB), chapter illustrations and video pages load only when visited.
  The public shell is about 160 KB of gzip JavaScript: React (68 KB), other libraries (42 KB), GSAP (27 KB) and the app (23 KB).
- Images are served as AVIF/WebP at several widths through `srcset` and `sizes`, so phones download small versions.
  The portrait is the LCP element; it is not preloaded yet (see below).
- Fonts are self-hosted variable WOFF2 with `unicode-range` subsets, so only the Latin subsets download.
- Initial content is embedded in the HTML (`window.__BOOTSTRAP__`), so no API round trip is needed before first render.
- Hashed assets are cached for a year; videos are streamed with byte ranges and never preloaded.

## Possible next improvements (not done)

- Serve through Nginx with HTTP/2 and Brotli, or a CDN, in production. Expected to lower mobile LCP; not measured.
- Preload the portrait image from the server-rendered HTML on `/` and `/vision`. This is the most direct lever on mobile LCP.
- Load the feedback form (react-hook-form + zod) on demand instead of in the chapter page's first chunk.
- Run Lighthouse and collect field data (for example the `web-vitals` library) after launch.
