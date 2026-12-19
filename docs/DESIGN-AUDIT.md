# Design audit — reference site https://zdu.elivateict.com/

Inspected on 2026-12-18 in a JavaScript-enabled browser (Claude desktop browser pane)
at a desktop viewport (1024×768) and a mobile viewport (375×812).

Pages opened: `/` (intro), the reveal interaction (button → `/vision`), `/vision`
(desktop and mobile, including the secondary pillar list and "Yaan ahay?" entry),
and `/roadmap/midnimo` (scrolled through stages 1–2).
`/roadmap/waxbarasho` and `/roadmap/hoggaan` were **not** opened individually; they
share the `/roadmap/:slug` template seen on `/roadmap/midnimo`.

## What the reference does

| Area | Observation |
|---|---|
| Header | ~64px, white, thin bottom border. Left: university crest + two-line position title (bold) + "Jaamacadda Hormuud" in green. Right: SO/EN pill toggle, and on the intro a "Ka gudub hordhaca →" (skip) pill. Mobile hides the long position title and keeps crest + university name + language pill. |
| Intro `/` | Fully centered: letter-spaced green eyebrow, large heavy dark-green heading, an arch-shaped (rounded top) mint frame containing a silhouetted portrait with a "?" medallion over the face, a single green pill button "DAAH-FUR ARAGTIDA" and one short muted line under it. Fits in one viewport. |
| Reveal | Click → page transitions to `/vision`. |
| Vision | Centered "ARAGTIDA" eyebrow + candidate name. Portrait inside the same arch frame (~360px wide desktop). Floating white label cards with circular icon buttons sit on the portrait edges (left / right / lower centre) with thin connector lines; centre "YAAN AHAY?" bubble. Below: a row of four bordered cards (number, icon, pillar, short description, "4 marxaladood", ↗) and "Dib u daawo hordhaca" replay link. Mobile: nodes collapse to numbered circular icons on the portrait; cards stack full-width below. |
| Roadmap | Back link, huge faint pillar title, description, then a winding double-line SVG "road" with numbered nodes and alternating left/right cards, plus a floating bottom pill (prev / "Marxaladda 1 ee 4" / next / top / share). |

## 1. Preserve
- Compact white header with crest, position title, university name, SO/EN pill, skip pill.
- Centered single-viewport intro: eyebrow → heading → arch portrait frame → one primary pill button → one muted line.
- Intro → `/vision` page-by-page flow; direct `/vision` access; "replay intro" link on vision.
- Vision: candidate as the central anchor inside the arch frame with floating labelled nodes and thin connectors.
- Secondary conventional list of pillars under the portrait; "about the candidate" entry.
- Floating bottom control pill concept (prev / position / next / share) on inner pages.

## 2. Improve
- Nodes on the reference partially sit over the body/arms; ours use an anchor system relative to the portrait container, kept clear of the face, with an admin-editable safe position.
- Mobile nodes on the reference become unlabeled icons; ours keep labels (2-column node grid under the portrait).
- Typography: Sora headings + Manrope body, clamp-based sizes.
- Add a visible video entry point ("Daawo fariinta Zakiya") on vision.

## 3. Replace
- The "?" silhouette reveal → waveform → custom vector **Z** → portrait masked by the Z → mask expansion.
- The winding roadmap, dotted road, alternating cards and numbered-node timeline → **Interactive 2D Chapter Journey** (one central illustration per value that transforms across five stages, tabs + prev/next + swipe + keys).
- Pillars (Waxbarasho/Midnimo/Hoggaan) → Zakiya's four values (Midnimo, Horumar, Hoggaan, Cadaalad).

## 4. Original implementation
- Z reveal scene and state machine, wave/strand geometry interpolation.
- Four chapter illustrations (community, growth, compass, balance).
- Video platform (gallery, player, upload, FFmpeg processing, range streaming).
- CMS with draft/publish/revisions, live preview, roles.

No portrait, personal details, campaign text or branding of the previous candidate are reused.
