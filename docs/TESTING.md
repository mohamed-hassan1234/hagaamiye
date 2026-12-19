# Testing report

Date: 2026-12-19 · Environment: Windows 11, Node 22.14, MongoDB (local), FFmpeg 8.0.1, Microsoft Edge (Chromium) via Playwright.

Statuses: **PASSED** (ran and succeeded) · **FAILED** (ran and did not succeed) · **NOT TESTED** (not run) · **BLOCKED** (could not be run).

## Summary

| Suite | Command | Result |
|---|---|---|
| Server integration (Vitest + Supertest) | `npm test -w server` | **PASSED**: 32/32 (28 API + 4 real-FFmpeg video tests) |
| Client unit/component (Vitest + Testing Library + axe-core) | `npm test -w client` | **PASSED**: 11/11 |
| End-to-end (Playwright, desktop 1366×820 + Pixel 7) | `npm run test:e2e` | **PASSED**: 35 passed, 11 skipped (8 performance specs need `PERF=1`; 3 CMS/tablet specs are desktop-only) |
| Performance measurements | `PERF=1 npx playwright test tests/perf.spec.ts` (in `e2e/`) | **PASSED**: 8/8 measured, see [PERFORMANCE.md](PERFORMANCE.md) |
| TypeScript | `npm run typecheck` | **PASSED** (client and server) |
| Production build | `npm run build`, then `node server/dist/index.js` | **PASSED**: compiled server started, `/api/v1/health` 200, server-rendered title on `/vision/midnimo` |

Tests use separate databases (`zakiya_test`, `zakiya_e2e`) and storage folders, and refuse to run against any database whose name lacks `test`/`e2e`. The development content was not modified by the test runs.

## Detail

### Security and API (server)

| Check | Status |
|---|---|
| Wrong password and unknown email return the same generic message | PASSED |
| Session cookie is `HttpOnly` + `SameSite`; CSRF cookie issued | PASSED |
| Admin API without a session → 401 | PASSED |
| State-changing admin request without `X-CSRF-Token` → 403 | PASSED |
| Logout invalidates the session server-side | PASSED |
| Login rate limit counts failed attempts only | PASSED (found and fixed during testing: successful logins were counted too) |
| Role checks: viewer read-only; editor cannot change site settings; media manager cannot edit content | PASSED |
| Last super admin cannot be demoted or deleted | PASSED |
| Password policy enforced on user creation | PASSED |
| `javascript:` links rejected in content | PASSED |
| Stored text is escaped in server-rendered HTML (no script injection) | PASSED |
| Security headers (CSP with `object-src 'none'`, `nosniff`, no `X-Powered-By`) | PASSED |
| Upload with a forged extension/MIME (PHP text as `.png`) rejected | PASSED |
| Raw video uploads (`source.*`) never served; path traversal → 404 | PASSED |

### Content workflow

| Check | Status |
|---|---|
| Draft saved → public API unchanged; `?preview=1` shows the draft only to signed-in users | PASSED (API test, e2e and manual check in the CMS) |
| Publish → public API updated, revision recorded, version incremented | PASSED |
| Restore revision → draft only; live content unchanged until published | PASSED (found and fixed: seeded content had no initial revision, so the original version could not be restored) |
| Discard draft → back to published | PASSED (manual, CMS) |
| Initiatives hidden until approved **and** the value is published | PASSED |
| Seed never overwrites existing content | PASSED (seed re-run logs "exists (kept)") |
| Media in use cannot be deleted without `force` | PASSED |

### Media and video

| Check | Status |
|---|---|
| Image upload → WebP/AVIF/JPEG variants, never upscaled | PASSED |
| Byte ranges: 206 with correct `Content-Range`/`Content-Length`; 416 when unsatisfiable | PASSED |
| Real video upload (1280×720 H.264/AAC, generated with FFmpeg) → probe, thumbnails, 360p/480p/720p renditions, **no 1080p** (no upscaling) | PASSED |
| Vertical video (540×960) stays vertical; renditions capped at source size | PASSED |
| Draft video and its files hidden from the public (404), available to CMS users; published → public with range streaming; archived → hidden again | PASSED |
| Fake `.mp4` (text) rejected | PASSED |
| Cannot schedule without a date | PASSED |
| 1080p rendition from a 1080p+ source | NOT TESTED (no 1080p source used; same code path as 720p) |
| HLS output (`ENABLE_HLS=true`) | NOT TESTED |
| Caption (.vtt) upload and display | NOT TESTED |
| Scheduled publishing becoming visible at the set time | NOT TESTED (only validation tested) |
| Cancel / retry processing | NOT TESTED |
| Upload of a multi-GB file through Nginx | NOT TESTED (no production server) |
| S3-compatible storage driver | NOT TESTED |

### Public experience (e2e, desktop and mobile)

| Check | Status |
|---|---|
| Intro plays to the final frame; its button opens `/vision` | PASSED |
| Skip goes straight to `/vision` | PASSED |
| Reduced motion shows the final frame immediately | PASSED |
| Intro plays once per session | PASSED |
| Vision: four values visible, **no node overlaps the face** (measured), no horizontal scroll | PASSED |
| Value node labels never overflow at 768px | PASSED (found and fixed: all four labels overflowed at 768–880px) |
| Clicking a value during its entrance animation still navigates | PASSED |
| Chapter: five-stage tablist, arrow-key navigation, `#stage-n` URL, deep link to a stage | PASSED |
| About modal opens at `/about`, closes with Escape back to `/vision` | PASSED |
| Anonymous feedback submits; no personal fields sent | PASSED |
| `/videos`, `/gallery`, `/posters`, `/privacy` render without horizontal scroll | PASSED |
| 404 page | PASSED |
| SO → EN switch sets `<html lang="en">` | PASSED |
| Without JavaScript: per-page `<title>`, `og:image`, canonical | PASSED |
| Swipe gestures on a real touch device | NOT TESTED (only emulated mobile viewport) |
| Real phones / Safari / Firefox | NOT TESTED (Chromium-based Edge only) |
| Video playback controls in the browser with a real uploaded video | NOT TESTED in e2e (pipeline tested at API level) |

### Accessibility (axe-core, WCAG 2.0/2.1 A + AA rules)

| Page | Status |
|---|---|
| `/vision`, `/vision/horumar` (stage 2), `/videos`, `/gallery`, `/posters`, `/privacy`: desktop and mobile | PASSED (0 violations) |
| Feedback form, chapter page (component level, jsdom; colour contrast not checked there) | PASSED |
| Intro `/` (animated) | NOT TESTED with axe |
| CMS pages | NOT TESTED with axe |

Found and fixed during testing:

- Small green text (#109C55, 3.55:1) and white text on green buttons failed contrast. Added `brand-ink` #0B7A42 (5.4:1) for text and text-bearing buttons. #109C55 stays the identity colour for graphics and fills.
- The header logo link's accessible name did not match its visible text.

Automated checks find only part of accessibility problems. A manual screen-reader pass (NVDA/VoiceOver) is NOT TESTED.

### CMS (manual, in the browser)

| Check | Status |
|---|---|
| Sign in, dashboard | PASSED |
| All 27 CMS screens open without errors (dashboard, intro, animation, vision, node positions, values, initiatives, candidate profile, portrait, videos, video categories, media, gallery, posters, six site sections, translations, feedback, analytics, users, activity, revisions, account) | PASSED (each opened; no console errors) |
| Intro: edit → save draft → preview isolation → discard | PASSED |
| Node position editor renders portrait, nodes and connectors | PASSED |
| Dragging nodes, focal-point picker, uploads from the CMS UI, user creation in the UI, every form's save | NOT TESTED interactively (the underlying API endpoints are covered by server tests) |

## Content review still required

Stage texts 2–5 of each value were drafted for this build and must be reviewed and approved by the campaign
before launch. Proposed initiatives are seeded as drafts and stay hidden until approved.
