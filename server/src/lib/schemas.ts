import { z } from 'zod';

/** Localized string (Somali primary, English secondary). Plain text only. */
export const L = (max = 4000) => z.object({ so: z.string().max(max).default(''), en: z.string().max(max).default('') });
const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
const optId = objectId.nullable().optional().default(null);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a #RRGGBB colour');
/** Internal paths ("/vision") or absolute https URLs. Blocks javascript: and other schemes. */
export const href = z
  .string()
  .max(500)
  .refine((v) => v === '' || v.startsWith('/') || /^https:\/\//i.test(v) || /^mailto:/i.test(v) || /^tel:/i.test(v), 'Use a path starting with / or an https:// URL');
const pct = (min = -40, max = 140) => z.number().min(min).max(max);

export const siteSchema = z.object({
  siteName: L(200),
  campaignIdentity: L(200),
  hashtags: z.array(z.string().max(60)).max(20).default([]),
  defaultLanguage: z.enum(['so', 'en']).default('so'),
  logoMediaId: optId,
  faviconMediaId: optId,
  header: z.object({
    positionTitle: L(300),
    universityName: L(200),
    showLanguageSwitch: z.boolean().default(true),
  }),
  footer: z.object({ text: L(500), note: L(500) }),
  social: z.array(z.object({ platform: z.string().max(40), url: href, label: z.string().max(80).default('') })).max(12).default([]),
  privacy: z.object({ title: L(200), body: L(8000) }),
  seo: z.object({ title: L(200), description: L(400), keywords: z.string().max(500).default(''), ogImageMediaId: optId }),
  navigation: z
    .array(z.object({ key: z.string().max(40), label: L(120), href, icon: z.string().max(40).default('link'), visible: z.boolean().default(true) }))
    .max(20)
    .default([]),
  phrases: z.array(L(300)).max(30).default([]),
});

export const introSchema = z.object({
  mode: z.enum(['oncePerSession', 'always', 'disabled']).default('oncePerSession'),
  durationScale: z.number().min(0.5).max(2).default(1),
  eyebrow: L(200),
  waveText: L(200),
  showWaveText: z.boolean().default(true),
  headline: L(200),
  buttonLabel: L(80),
  buttonHref: href.default('/vision'),
  supporting: L(300),
  /** V3: replay the full intro on every visit/refresh of "/" (session flag ignored) */
  replayOnRefresh: z.boolean().default(true),
  showWaves: z.boolean().default(true),
  showQuestionMark: z.boolean().default(true),
  question: L(120).default({ so: 'MAXAAD KU DOORANAYSAA?', en: 'WHAT WILL YOU CHOOSE?' }),
  /** per-act speed factors (1 = default choreography) */
  timing: z
    .object({
      voice: z.number().min(0.5).max(2).default(1),
      question: z.number().min(0.5).max(2).default(1),
      z: z.number().min(0.5).max(2).default(1),
      reveal: z.number().min(0.5).max(2).default(1),
    })
    .default({}),
});

export const animationSchema = z.object({
  quality: z.enum(['auto', 'high', 'balanced', 'lite']).default('auto'),
  intensity: z.number().min(0).max(1.5).default(1),
  zColorA: hex,
  zColorB: hex,
  waveColorA: hex,
  waveColorB: hex,
  accentColor: hex,
  waveDensity: z.number().int().min(8).max(32).default(18),
  chapterParticles: z.boolean().default(true),
});

export const candidateSchema = z.object({
  name: L(200),
  shortName: L(80),
  position: L(400),
  university: L(200),
  academicYear: z.string().max(40),
  portraitMediaId: optId,
  focalX: pct(0, 100).default(50),
  focalY: pct(0, 100).default(30),
  biography: L(8000),
  personalMessage: L(4000),
  principles: z.array(L(500)).max(20).default([]),
  education: z.array(L(500)).max(20).default([]),
  experience: z.array(L(500)).max(20).default([]),
  achievements: z.array(L(500)).max(20).default([]),
  introVideoId: optId,
  photoMediaIds: z.array(objectId).max(30).default([]),
});

const anchor = z.object({ x: pct(), y: pct(), tx: pct(0, 100).optional(), ty: pct(0, 100).optional() });
export const visionSchema = z.object({
  eyebrow: L(120),
  supporting: L(300),
  aboutLabel: L(80),
  aboutHref: href.default('/about'),
  videoLabel: L(80),
  videoHref: href.default('/videos'),
  secondaryTitle: L(120),
  closing: L(200),
  portraitMediaId: optId,
  background: z.object({ showZ: z.boolean().default(true), showContours: z.boolean().default(true) }),
  anchors: z.record(z.string().max(40), anchor).default({}),
  /** V3: numbered node positions on phones, as % of the portrait image (x,y = button centre) */
  mobileAnchors: z.record(z.string().max(40), z.object({ x: pct(-10, 110), y: pct(-10, 110) })).default({}),
});

export const stageSchema = z.object({
  key: z.string().max(40),
  title: L(120).optional(),
  heading: L(200),
  body: L(4000),
  visible: z.boolean().default(true),
});
export const initiativeSchema = z.object({
  title: L(200),
  body: L(2000),
  status: z.enum(['draft', 'approved']).default('draft'),
});
export const FILM_SCENE_KEYS = ['s1', 's2', 's3', 's4', 's5', 'finale'] as const;
export const filmSceneSchema = z.object({
  key: z.enum(FILM_SCENE_KEYS),
  duration: z.number().min(2).max(20),
  caption: L(400),
  visible: z.boolean().default(true),
});
export const filmSchema = z
  .object({
    autoplay: z.boolean().default(true),
    /** empty = use the built-in default scenes for this value */
    scenes: z.array(filmSceneSchema).max(8).default([]),
    voiceover: z.object({ soMediaId: optId, enMediaId: optId }).default({}),
  })
  .default({});
export const ICONS = ['users', 'handshake', 'trending-up', 'sprout', 'compass', 'star', 'scale', 'shield', 'heart', 'book-open', 'lightbulb', 'graduation-cap'] as const;
export const ILLUSTRATIONS = ['community', 'growth', 'compass', 'balance'] as const;
export const valueSchema = z.object({
  icon: z.enum(ICONS).default('star'),
  illustration: z.enum(ILLUSTRATIONS).default('community'),
  visible: z.boolean().default(true),
  name: L(80),
  mainMessage: L(200),
  core: L(400),
  stages: z.array(stageSchema).min(1).max(8),
  initiatives: z.array(initiativeSchema).max(30).default([]),
  film: filmSchema,
});

export const SINGLETON_SCHEMAS = {
  site: siteSchema,
  intro: introSchema,
  animation: animationSchema,
  candidate: candidateSchema,
  vision: visionSchema,
} as const;

export const loginSchema = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) });
export const passwordSchema = z
  .string()
  .min(12, 'Use at least 12 characters')
  .max(200)
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), 'Use upper and lower case letters and a number');
