# ZAKIYA — The Z Reveal Experience

Campaign website and content management system for **Zakiya Abdullahi Abdirahman**,
candidate for President of the Hormuud University Student Representative Council (2026–2027).

- **Public site** (Somali first, English available): animated Z-reveal intro → vision page with the
  four values (MIDNIMO, HORUMAR, HOGGAAN, CADAALAD) around the portrait → a scroll-driven five-stage Z roadmap
  ("The Living Z", see [docs/ROADMAP-V4.md](docs/ROADMAP-V4.md)) for each value, plus videos, gallery, posters, an "about" modal and anonymous feedback.
- **CMS** at `/admin`: every text, image, video, colour, animation setting and node position is
  editable, with drafts, live preview, publishing, revision history, roles and an activity log.

## Repository layout

| Path | Contents |
|---|---|
| `client/` | React + TypeScript + Vite + Tailwind. Public site (`src/pages`, `src/intro`, `src/illustrations`) and CMS (`src/admin`). |
| `server/` | Node + Express + TypeScript + MongoDB (Mongoose). API, media pipeline (Sharp, FFmpeg), server-rendered meta tags, scripts. |
| `shared/` | Seed content and interface strings (Somali/English) shared by client and server. |
| `e2e/` | Playwright end-to-end, accessibility (axe) and performance checks. |
| `deploy/` | Nginx config, systemd unit, backup script. |
| `docs/` | Design audit, deployment, testing and performance reports. |
| `assets-source/` | Original campaign assets (portrait, logo, posters) used by the seed. |

## Requirements

- Node.js 20 or newer (developed on 22.14)
- MongoDB 6 or newer
- FFmpeg and FFprobe on the PATH (or set `FFMPEG_PATH` / `FFPROBE_PATH`) for video processing

## Run locally

```powershell
npm install
```

```powershell
Copy-Item server/.env.example server/.env
```

Edit `server/.env` and set `SESSION_SECRET` to a long random value:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Seed the content (safe to re-run: existing content and administrator edits are never overwritten):

```powershell
npm run seed
```

Create your own administrator (there are no default accounts; the password is asked for with hidden input
and must have at least 12 characters with upper case, lower case and a number):

```powershell
npm run create-admin -- --email you@example.org --name "Your Name"
```

Start the API (port 4000) and the client dev server (port 5173) in two terminals:

```powershell
npm run dev:server
```

```powershell
npm run dev:client
```

Open http://localhost:5173 for the site and http://localhost:5173/admin for the CMS.

## Scripts

| Command | What it does |
|---|---|
| `npm run build` | Builds the client (`client/dist`) and compiles the server (`server/dist`). |
| `npm start` | Runs the compiled server; in production it also serves the built client. |
| `npm run seed` | Imports seed media and content where missing. `--force-media` re-imports seed images. |
| `npm run create-admin -- --email … --name … [--role …]` | Creates or resets a CMS user. Roles: `super_admin`, `admin`, `editor`, `media_manager`, `viewer`. |
| `npm test` | Server (Vitest + Supertest, uses the `zakiya_test` database) and client (Vitest + Testing Library + axe) tests. |
| `npm run test:e2e` | Playwright against an isolated production build (`zakiya_e2e` database). Run `npm run build` first. |
| `npm run typecheck` | TypeScript checks for server and client. |

## Content that needs the campaign's review

The seed was written from the supplied poster and portrait only. Before launch, the campaign should review in the CMS:

- **Chapter text for stages 2–5 of every value** (Caqabadda, Xalka, Fulinta, Natiijada). These were drafted
  for this build and are not official campaign statements.
- **Proposed initiatives**: seeded as *drafts*. They are not shown publicly until an editor approves them and publishes the value.
- The English translations of all campaign text.
- **Film captions** (V3): the Somali captions come from the campaign brief; the English captions were translated for
  this build. Scene artwork shows generic students, never the candidate, and the CADAALAD film shows no misconduct.
- **Intro question** "MAXAAD KU DOORANAYSAA?" (editable; the alternative "MAXAAD KU DOORANAYSAA ZAKIYA?" is offered in the CMS hint).
- **Voiceovers**: none are included. Upload only an approved recording; the site never generates a voice.

No endorsements, statistics, achievements or biography beyond the supplied materials were added.
Feedback messages are anonymous comments, not votes; the site has no vote counters.

## Further reading

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): VPS, Nginx, HTTPS, backups and recovery
- [docs/TESTING.md](docs/TESTING.md): what was tested and the results
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md): measured page performance
- [docs/DESIGN-AUDIT.md](docs/DESIGN-AUDIT.md): what was kept, improved and replaced from the reference site
- [docs/CREATIVE-V3.md](docs/CREATIVE-V3.md): the cinematic intro, the four value films and the phone node layout
