# V4: The Living Z roadmap (campaign value pages)

Replaces the simulated video player on `/vision/midnimo`, `/vision/horumar`, `/vision/hoggaan` and
`/vision/cadaalad` with a scroll-driven, illustrated roadmap shaped like the letter Z. Everything outside those
four pages is unchanged: intro, vision page, real videos (`/videos`, uploads), biography, CMS, API, data.

| Value | Z | Primary / secondary | Route decor |
|---|---|---|---|
| MIDNIMO | The Connected Z | emerald / mint | network dots and spokes that light up as the light passes |
| HORUMAR | The Growing Z | university blue / emerald | leaves that grow along the route |
| HOGGAAN | The Guiding Z | deep emerald / soft gold | compass rings and ticks, gold light |
| CADAALAD | The Balanced Z | teal / emerald | point-symmetric twins, centre axis |

## Files (`client/src/roadmap/`)

| File | Role |
|---|---|
| `geometry.ts` | Pure Z geometry: 5 waypoints, rounded corners, cached lengths, milestone fractions; `stagePosition` (scroll → position), `pathFraction`, `nodeStates` |
| `themes.ts` | Per-value colours and decor kind |
| `ZMap.tsx` | The Z as layered SVG (background, decor, inactive route, active route, sweep, travelling light) with the five milestones as real `<button>`s over it |
| `mapController.ts` | Imperative renderer: `apply(pos)` writes stroke offset, marker, trail, milestone `data-state`, decor and camera; entrance timeline; finale light sweep. Never touches React state |
| `ZRoadmap.tsx` | The page: intro, five stage sections (semantic HTML from the CMS), finale. One ScrollTrigger is the only progress source |
| `StageScene.tsx`, `sceneRunner.ts` | Builds each illustration's GSAP timeline (paused), plays it once when the stage enters, leaves it on its last frame. Reuses the articulated `Student` rig and the declarative script engine from `films/` |
| `scenes/<value>.tsx` | The 5 illustrations of each value (20 total), one lazy chunk per value |
| `sceneKit.tsx` | Shared art: floor, open book, compass, balance scale, table, sheets, mini Z |

## How it works

- **One progress source.** Native scrolling → `ScrollTrigger` `onUpdate` → `stagePosition(probe, anchors)` (anchors
  are the measured centres of the stage sections, cached on refresh) → `apply(pos)`. Clicking a milestone only
  scrolls to that section (and updates `#stage-n` with `replaceState`), so scroll and click can never disagree.
  Scrolling up retracts the route because the mapping is a pure function of position.
- **Geometry.** `buildZ(w, h)` is measured once per size (flattened polyline for fractions; `getTotalLength` /
  `getPointAtLength` on the live path for the stroke and light). Desktop uses 520×600, phones use a 200×200 mini Z.
  Milestones sit on the drawn path (corner milestones on the middle of the rounded turn).
- **Layout.** ≥1024px: sticky Z on the left, stages scroll on the right, each stage with its own composition
  (`data-layout` a–e). Below: a compact sticky bar with the mini Z (44px touch areas) and the current stage.
  Stage content is normal flow, so long Somali/English text just grows the page; nothing is clipped or nested-scrolled.
- **Motion.** Entrance (≈2s, never blocks scrolling, skipped for `#stage-n` links or if already scrolled) → traveling
  light → per-stage scene plays once on entry; stages the visitor jumps past show their finished frame at once.
- **Quality** (`detectQuality`, `?motion=` override): `high` 6 trail particles; `balanced` 3; `lite` none, no camera,
  scenes 1.3× faster; `reduced` (prefers-reduced-motion) shows finished illustrations, no camera, no light trail.
- **Local progress.** Finished journeys are remembered in `localStorage` (`zk_roadmap_done`), shown as a ✓ on the
  value links and "n of 4 explored". Never sent anywhere, never a vote.

## CMS compatibility

No schema change. Titles, headings, bodies, core message, initiatives, feedback, translations and publication
status are read from the same bootstrap data as before. The old `film` data (captions, durations, voiceovers) is
kept untouched in the database and the *Animated stories* admin screen still works, but the public value pages no
longer play it. `films/` code is retained (its engine and rig power the new scenes). Stages have no
"details" field in the schema, so there is no *Faahfaahin dheeraad ah* control yet; it can be added when the CMS
gains a per-stage detail field.

New UI strings (both languages, `shared/ui-strings.json`): `zConnected`, `zGrowing`, `zGuiding`, `zBalanced`,
`roadmapJourney`, `roadmapMap`, `roadmapStart`, `roadmapDone`, `roadmapComplete`, `roadmapRestart`,
`roadmapExplored`, `roadmapScrollHint`.

## Tests

- `client/src/test/roadmap.test.tsx`: geometry (milestone order, Z not S, cached), scroll mapping (monotonic, clamped,
  reversible), node states, all 20 scenes build and replay to identical frames.
- `client/src/test/components.test.tsx` (ChapterPage): five milestones, five CMS stages, no player controls, axe.
- `e2e/tests/v3.spec.ts` ("V4 Living Z roadmap") and `public.spec.ts`: milestones, scroll forward/back, deep links,
  reduced motion, all four values reach the finale without console errors, axe on the chapter.
