# Living Z canvas (V5 / V5.1)

One renderer for every device: `ZMap` (layered ribbon: atmosphere, silhouette, inactive route, active route gradient,
inner highlight, sweep, travelling light + trail, ripple, five numbered milestones) driven by `geometry.ts`
(`Z_SIZES`: desktop 1100x700, tablet 760x620, mobile 360x340, compact 320x310; one canonical `buildZ`).

Layout (`layout.ts`):
- `wide` (>=900px, >=560px tall): approved desktop canvas, illustration and text use the Z's two open triangles.
- `stack` (phones, tablets): the same canvas stacked in ONE sticky stage: large Z, illustration, text.
- `flow` (height < 560px, phone landscape): nothing pinned; large Z, then the stages.

Scroll lifecycle: `.zr-track` = sticky `.zr-stage` + `.zr-steps` (5 spacers + `.zr-dwell`). The steps are pulled up by the
stage height (never a negative margin on the sticky box itself, which let it escape its containing block and caused the V5
completion overlap). `data-phase` on `.zr`: entering, exploring, final, completed, releasing, completion.
The completion section `[data-finale]` is a normal-flow sibling after the track.

Tests: `e2e/tests/completion.spec.ts` walks the release boundary for all four values on desktop and mobile.
