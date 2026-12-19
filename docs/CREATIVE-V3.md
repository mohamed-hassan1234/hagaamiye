# Creative upgrade V3: intro, value films, phone navigation

This note describes how the V3 features are built and how to change them. Measured results are in
[TESTING.md](TESTING.md) and [PERFORMANCE.md](PERFORMANCE.md).

## 1. Introduction at `/`

**When it plays.** Every load of `/` (first visit, refresh, hard refresh, new tab, or the "Dib u daawo hordhaca"
button) runs the whole story from the start. This is the CMS setting *Replay the full introduction whenever / is
loaded or refreshed* (`intro.replayOnRefresh`, on by default). Refreshing `/vision`, a value page or the CMS never
shows the intro. Skip, the global *When to play → Disabled*, and reduced motion still work as before.

**Choreography** (`client/src/intro/ZakiyaRevealScene.tsx`): one master GSAP timeline, and the
`data-phase` attribute gives the current state.

| Time (s) | Phase | What happens |
|---|---|---|
| 0–0.8 | `VOICE_SEED` | a seed dot with two rings |
| 0.8–2.5 | `VOICE_WAVES` | 18–32 layered harmonic strands (desktop), 12–16 (phones), 7 (lite) |
| 2.3–3.2 | `RIGHT_SWEEP` | the waves sweep to the right and gather |
| 3.0–4.2 | `QUESTION_MARK` | the strands draw a custom question mark; its dot drops, bounces and pulses |
| 3.9–5.5 | `QUESTION_TEXT` | "MAXAAD KU DOORANAYSAA?" with a word mask reveal and underline |
| 5.3–6.8 | `QUESTION_TRANSFORM` → `Z_FORMATION` | geometric morph: the curve becomes the top bar, the stem the diagonal, the dot traces the bottom stroke; a light sweep follows |
| 6.6–7.8 | `Z_PORTRAIT_MASK` | the portrait (decoded first) appears inside the Z |
| 7.6–8.9 | `PORTRAIT_REVEAL` | the mask opens to the full arched portrait |
| 8.7–10 | `IDENTITY_REVEAL` → `COMPLETE` | name, "CODKEENNA HA NOQDO ISBEDDEL!", "SAHAMI ARAGTIDA", supporting line, replay |

- **Deterministic.** The waves are a sum of sine harmonics with fixed per-strand parameters, with no per-frame
  randomness. If the first 40 frames average more than 26 ms, half the strands are hidden.
- **Cleanup** is StrictMode-safe: the timeline is killed, the GSAP context reverted, the ticker listener and
  failsafe timer removed.
- **Photograph.** The portrait is never warped or animated, only masked.

**CMS (Introduction):** replay on refresh, waves on/off, question mark on/off, question text (SO/EN), the
overall duration scale and per-act timing (voice, question, Z, reveal; 0.5–2×). Wave colour, density (up to 32)
and intensity live under *Animation & motion*.

## 2. Value films (`client/src/films/`)

> **Superseded on the public value pages by V4** ([ROADMAP-V4.md](ROADMAP-V4.md)): the film player is no longer shown there. The engine, rig and stored film data are kept (the V4 scenes reuse them).


| File | Role |
|---|---|
| `rig.tsx` | articulated student: nested joints (hip → knee → foot, shoulder → elbow → hand, neck → head). Modest clothing: abayas with hijab, long-sleeved shirts and trousers. Faces are minimal; no character represents the candidate. |
| `engine.ts` | turns declarative scene scripts into **one** GSAP timeline. Actions are placed in fractions of the scene's length, so CMS duration edits keep the story intact. Every tween is a deterministic `fromTo`, so seeking in any direction draws the same frame (unit-tested). |
| `kit.tsx` | shared scenery: sky, ground, arcaded campus, palms, bubbles, icons, title card |
| `midnimo.tsx`, `horumar.tsx`, `hoggaan.tsx`, `cadaalad.tsx` | the four films, each loaded on demand (about 2 KB gzipped each, plus a shared 3 KB kit) |
| `CampaignFilmPlayer.tsx` | player: states `LOADING`, `READY`, `PLAYING`, `PAUSED`, `SEEKING`, `COMPLETED`, `ERROR`, `REDUCED_MOTION` |

**Walk cycle.** During stance, the thigh angle is solved from the body's travel (`asin`), so the planted foot
does not slide (unit test: drift under 3% of a stride). The swing leg bends at the knee, and the arms
counter-swing.

**Player.**
- Controls: play/pause, restart, previous/next scene, a seekable progress bar with scene ticks and keyboard
  support, time, speed (from 640 px wide), sound (only with a voiceover), full screen and skip.
- Subtitles have their own strip below the picture, so they never cover the characters.
- Behaviour: autoplays when at least 35% visible. It pauses when scrolled away or the tab is hidden, and resumes
  when back.
- End actions: *Dib u Daawo*, *Tiirka Xiga*, *Akhri Faahfaahinta*, *Ku Noqo Aragtida*.
- The film and the page's five-stage selector stay in sync both ways, and `#stage-n` deep links still work.
- If a film fails to load, the V2 illustration is shown instead.

**Reduced motion.** No autoplay. Each stage shows the finished still of its scene, and a Play button lets the
visitor choose to watch.

**Voiceover.** Optional, one approved MP3/AAC/M4A/WAV/OGG recording per language, uploaded in the media
library. Files are checked by content, not by name.
- The film keeps time with the audio and corrects drift above 0.35 s.
- If the browser blocks sound, the visuals still play and the sound starts on the next click.
- No voice is generated.

**CMS.**
- *Experience → Animated stories* gives an overview of the four films.
- Each value's editor has an *Animated story* section with:
  - captions (SO/EN) and seconds per scene (2–20);
  - scene order and visibility, autoplay, and pace presets;
  - preview of the whole film or one scene;
  - reset to defaults, and the voiceovers.
- Drafts and publishing work as for all content. Only data is stored; no code is read from the database.

**Story content (summary).**

| Film | Scenes |
|---|---|
| MIDNIMO | four students arrive by four routes → four different dreams → they line up and walk forward together → a connected community network → hands raised at sunrise |
| HORUMAR | a seed sprouts → books and a key → laptop, gears and opening doors → climbing steps past milestones to a flag → a grown tree and the group together |
| HOGGAAN | everyone speaks → a student leader listens and nods → ideas reach a decision board → students carry and build a bench together → the leader walks behind the group, lighting the way |
| CADAALAD | everyone has rights → light reaches every student, and a path is added for the one further away → each raised hand is acknowledged → the scale settles level and students shake hands → equal rights on one platform |

## 3. Vision nodes on phones

Below 768 px the four values sit on the portrait as numbered 48 px buttons (01–04) at the upper-left, upper-right,
lower-left and lower-right.

- **Placement.** Positions are stored as percentages of the **photograph**, not the box, and mapped through the
  same object-fit/object-position maths as the image (`client/src/lib/imageAnchors.ts`, recomputed with
  `ResizeObserver`). They stay on the shoulders and background at every phone size.
- **Links.** Each node is one link and one tap target. Decorative lines and dots ignore pointer events.
- **Selection.** Tapping highlights the node, dims the others and pulses for about 0.5 s before the route
  changes. A second tap during the transition is ignored. Coming back with the browser's Back button refocuses
  and highlights that node.
- **Desktop.** Cards now show their number. The connector dots are also clickable, but they are hidden from
  assistive technology because the card is the accessible link.
- **CMS.** *Node positions* has a separate *Phones* editor (drag on the whole photo, or type X/Y), with a reset.
