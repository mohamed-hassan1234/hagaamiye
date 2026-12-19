export type Lang = 'so' | 'en';
export type L = { so: string; en: string };

export interface MediaVariant {
  w: number;
  h: number;
  f: string;
  url: string;
}
export interface Media {
  id: string;
  kind: 'image' | 'document' | 'audio';
  name: string;
  mime: string;
  size: number;
  width: number;
  height: number;
  alt: L;
  focalX: number;
  focalY: number;
  color: string;
  src: string;
  original: string;
  variants: MediaVariant[];
}

export interface Stage {
  key: string;
  title: L;
  heading: L;
  body: L;
}
export interface CampaignValue {
  slug: string;
  order: number;
  icon: string;
  illustration: 'community' | 'growth' | 'compass' | 'balance';
  name: L;
  mainMessage: L;
  core: L;
  stages: Stage[];
  initiatives: { title: L; body: L }[];
  film?: FilmData;
}

export interface FilmScene {
  key: 's1' | 's2' | 's3' | 's4' | 's5' | 'finale';
  duration: number;
  caption: L;
}
export interface FilmData {
  autoplay: boolean;
  scenes: FilmScene[];
  voiceover: { soMediaId: string | null; enMediaId: string | null };
}

export interface VideoItem {
  id: string;
  slug: string;
  title: L;
  description: L;
  transcript: L;
  category: { slug: string; name: L } | null;
  tags: string[];
  duration: number;
  width: number;
  height: number;
  orientation: 'horizontal' | 'vertical' | 'square';
  aspectRatio: string;
  featured: boolean;
  views: number;
  publishedAt: string;
  thumbnail: { src: string; variants: MediaVariant[] } | null;
  sources: { label: string; url: string; width: number; height: number; size: number }[];
  hls: string | null;
  captions: { lang: string; label: string; url: string }[];
  status: string;
  publishState: string;
}

export interface Anchor {
  x: number;
  y: number;
  tx?: number;
  ty?: number;
}

export interface Bootstrap {
  preview: boolean;
  generatedAt: string;
  site: {
    siteName: L;
    campaignIdentity: L;
    hashtags: string[];
    defaultLanguage: Lang;
    logoMediaId: string | null;
    faviconMediaId: string | null;
    header: { positionTitle: L; universityName: L; showLanguageSwitch: boolean };
    footer: { text: L; note: L };
    social: { platform: string; url: string; label: string }[];
    privacy: { title: L; body: L };
    seo: { title: L; description: L; keywords: string; ogImageMediaId: string | null };
    navigation: { key: string; label: L; href: string; icon: string; visible: boolean }[];
    phrases: L[];
  };
  intro: {
    mode: 'oncePerSession' | 'always' | 'disabled';
    durationScale: number;
    eyebrow: L;
    waveText: L;
    showWaveText: boolean;
    headline: L;
    buttonLabel: L;
    buttonHref: string;
    supporting: L;
    replayOnRefresh?: boolean;
    showWaves?: boolean;
    showQuestionMark?: boolean;
    question?: L;
    timing?: { voice: number; question: number; z: number; reveal: number };
  };
  animation: {
    quality: 'auto' | 'high' | 'balanced' | 'lite';
    intensity: number;
    zColorA: string;
    zColorB: string;
    waveColorA: string;
    waveColorB: string;
    accentColor: string;
    waveDensity: number;
    chapterParticles: boolean;
  };
  candidate: {
    name: L;
    shortName: L;
    position: L;
    university: L;
    academicYear: string;
    portraitMediaId: string | null;
    focalX: number;
    focalY: number;
    biography: L;
    personalMessage: L;
    principles: L[];
    education: L[];
    experience: L[];
    achievements: L[];
    introVideoId: string | null;
    introVideo: VideoItem | null;
    photoMediaIds: string[];
  };
  vision: {
    eyebrow: L;
    supporting: L;
    aboutLabel: L;
    aboutHref: string;
    videoLabel: L;
    videoHref: string;
    secondaryTitle: L;
    closing: L;
    portraitMediaId: string | null;
    background: { showZ: boolean; showContours: boolean };
    anchors: Record<string, Anchor>;
    mobileAnchors?: Record<string, { x: number; y: number }>;
  };
  values: CampaignValue[];
  translations: Record<Lang, Record<string, string>>;
  media: Record<string, Media>;
}
