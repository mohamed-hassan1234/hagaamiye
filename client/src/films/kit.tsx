import type { ReactNode } from 'react';

/** Shared scenery and props for the campaign films (viewBox 0 0 1000 672, ground at y = 560). */
export const K = {
  green: '#109C55',
  ink: '#0B7A42',
  deep: '#075B38',
  dark: '#063D2C',
  fresh: '#25B86A',
  mint: '#E9F8F0',
  light: '#D8F3E5',
  blue: '#28A5D5',
  gold: '#D7B66B',
  sand: '#F3EBDD',
  white: '#FFFFFF',
};
export const GROUND = 560;
export const VIEW = '0 0 1000 672';

/** A scene: hidden unless it is the current one; `data-cam` gets a slow push-in. */
export function Scene({ k, children, sky = 'day' }: { k: string; children: ReactNode; sky?: 'day' | 'dawn' | 'soft' }) {
  return (
    <g data-scene={k} style={{ display: 'none' }}>
      <rect width="1000" height="672" fill={`url(#film-sky-${sky})`} />
      <g data-cam>{children}</g>
    </g>
  );
}

export function Defs() {
  return (
    <defs>
      <linearGradient id="film-sky-day" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E3F5EC" />
        <stop offset="0.75" stopColor="#F8FCFA" />
      </linearGradient>
      <linearGradient id="film-sky-dawn" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#DCEFF6" />
        <stop offset="0.55" stopColor="#FBF4E6" />
        <stop offset="1" stopColor="#FFFFFF" />
      </linearGradient>
      <linearGradient id="film-sky-soft" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F1FAF5" />
        <stop offset="1" stopColor="#FFFFFF" />
      </linearGradient>
      <radialGradient id="film-glow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFF6D8" stopOpacity="0.95" />
        <stop offset="1" stopColor="#FFF6D8" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="film-green-glow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#25B86A" stopOpacity="0.35" />
        <stop offset="1" stopColor="#25B86A" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

export function Ground({ y = GROUND, tone = K.light }: { y?: number; tone?: string }) {
  return (
    <g>
      <rect x="-60" y={y - 4} width="1120" height={720 - y} fill={tone} />
      <rect x="-60" y={y - 4} width="1120" height="3" fill="#BFE6D1" />
      <path d={`M-60 ${y + 46} H1060`} stroke="#CFEBDD" strokeWidth="2" strokeDasharray="10 14" />
    </g>
  );
}

/** Low-contrast campus silhouette: white arcaded buildings typical of Mogadishu architecture. */
export function Campus({ x = 0, y = GROUND, s = 1, op = 1 }: { x?: number; y?: number; s?: number; op?: number }) {
  const arches = (cx: number, n: number, w: number, top: number) =>
    Array.from({ length: n }, (_, i) => <path key={i} d={`M${cx + i * w + 6} ${y - 4} V${top + 12} a${w / 2 - 6} ${w / 2 - 6} 0 0 1 ${w - 12} 0 V${y - 4} Z`} fill="#CDEBDB" />);
  return (
    <g transform={`translate(${x} 0) scale(${s} 1)`} opacity={op}>
      <rect x="40" y={y - 170} width="300" height="166" fill="#F4FBF7" stroke="#CFEBDD" strokeWidth="2" />
      <rect x="30" y={y - 180} width="320" height="14" fill="#E3F4EB" />
      {arches(52, 5, 58, y - 120)}
      <rect x="380" y={y - 230} width="200" height="226" fill="#F7FCF9" stroke="#CFEBDD" strokeWidth="2" />
      <path d={`M380 ${y - 230} L480 ${y - 272} L580 ${y - 230} Z`} fill="#E3F4EB" />
      {arches(392, 3, 62, y - 110)}
      {Array.from({ length: 3 }, (_, i) => <rect key={i} x={404 + i * 62} y={y - 200} width="34" height="40" rx="17" fill="#D8F0E3" />)}
      <rect x="620" y={y - 150} width="300" height="146" fill="#F4FBF7" stroke="#CFEBDD" strokeWidth="2" />
      {arches(632, 5, 57, y - 100)}
      <line x1="480" y1={y - 272} x2="480" y2={y - 322} stroke="#BFE6D1" strokeWidth="3" />
      <path d={`M480 ${y - 322} h34 l-8 9 l8 9 h-34 z`} fill="#BFE6D1" />
    </g>
  );
}

export function Palm({ x, y = GROUND, s = 1, op = 1 }: { x: number; y?: number; s?: number; op?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={op}>
      <path d="M0 0 C4 -60 -6 -120 6 -170" stroke="#9DBFA8" strokeWidth="9" fill="none" strokeLinecap="round" />
      {[-150, -110, -60, -20, 25].map((a, i) => (
        <path key={i} d="M6 -170 q40 -18 70 10 q-34 -6 -70 -10 Z" fill={i % 2 ? '#7FC49C' : '#5FB585'} transform={`rotate(${a} 6 -170)`} />
      ))}
    </g>
  );
}

export function Sun({ cx = 820, cy = 140, r = 52, k }: { cx?: number; cy?: number; r?: number; k?: string }) {
  return (
    <g data-k={k}>
      <circle cx={cx} cy={cy} r={r * 2.6} fill="url(#film-glow)" />
      <circle cx={cx} cy={cy} r={r} fill="#FFE7A6" />
    </g>
  );
}

/** Thought / speech bubble with optional icon content. */
export function Bubble({ x, y, w = 96, h = 70, tail = 'down', k, children }: { x: number; y: number; w?: number; h?: number; tail?: 'down' | 'left' | 'right' | 'dots'; k?: string; children?: ReactNode }) {
  return (
    <g data-k={k} transform={`translate(${x} ${y})`}>
      <g>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2.4} fill="#fff" stroke={K.green} strokeWidth="2.5" />
        {tail === 'down' && <path d={`M-10 ${h / 2 - 1} L-2 ${h / 2 + 16} L8 ${h / 2 - 1}`} fill="#fff" stroke={K.green} strokeWidth="2.5" strokeLinejoin="round" />}
        {tail === 'down' && <rect x="-9" y={h / 2 - 4} width="16" height="5" fill="#fff" />}
        {tail === 'dots' && (
          <>
            <circle cx="-6" cy={h / 2 + 12} r="6" fill="#fff" stroke={K.green} strokeWidth="2" />
            <circle cx="-14" cy={h / 2 + 28} r="4" fill="#fff" stroke={K.green} strokeWidth="2" />
          </>
        )}
        {children}
      </g>
    </g>
  );
}

/* ---- small icon glyphs (centred on 0,0, about 40 units) ---- */
export const Glyph = {
  book: (c = K.ink) => (
    <g>
      <path d="M-22 -14 Q-11 -20 0 -14 V16 Q-11 10 -22 16 Z" fill={c} />
      <path d="M22 -14 Q11 -20 0 -14 V16 Q11 10 22 16 Z" fill={K.fresh} />
      <path d="M-16 -6 q6 -3 12 0 M-16 2 q6 -3 12 0 M4 -6 q6 -3 12 0" stroke="#fff" strokeWidth="1.6" fill="none" opacity="0.8" />
    </g>
  ),
  bulb: (c = K.gold) => (
    <g>
      <path d="M0 -22 a15 15 0 0 1 9 27 v6 h-18 v-6 a15 15 0 0 1 9 -27 Z" fill={c} />
      <rect x="-8" y="12" width="16" height="6" rx="2" fill={K.dark} />
      <path d="M-4 -6 l4 6 l4 -6" stroke="#fff" strokeWidth="2" fill="none" />
    </g>
  ),
  gear: (c = K.blue) => (
    <g>
      {Array.from({ length: 8 }, (_, i) => <rect key={i} x="-4" y="-22" width="8" height="10" rx="2" fill={c} transform={`rotate(${i * 45})`} />)}
      <circle r="15" fill={c} />
      <circle r="6" fill="#fff" />
    </g>
  ),
  globe: (c = K.green) => (
    <g>
      <circle r="18" fill="#fff" stroke={c} strokeWidth="3" />
      <ellipse rx="8" ry="18" fill="none" stroke={c} strokeWidth="2.4" />
      <path d="M-18 0 H18 M-15 -9 H15 M-15 9 H15" stroke={c} strokeWidth="2" />
    </g>
  ),
  key: (c = K.gold) => (
    <g>
      <circle cx="-10" r="10" fill="none" stroke={c} strokeWidth="6" />
      <path d="M0 0 H24 M14 0 v8 M21 0 v6" stroke={c} strokeWidth="6" strokeLinecap="round" />
    </g>
  ),
  heart: (c = '#E0607E') => <path d="M0 16 C-22 2 -20 -16 -8 -16 C-3 -16 0 -12 0 -9 C0 -12 3 -16 8 -16 C20 -16 22 2 0 16 Z" fill={c} />,
  pin: (c = K.green) => (
    <g>
      <path d="M0 22 C-14 4 -16 -4 -16 -8 a16 16 0 0 1 32 0 c0 4 -2 12 -16 30 Z" fill={c} />
      <circle cy="-8" r="6" fill="#fff" />
    </g>
  ),
  check: (c = K.green) => (
    <g>
      <circle r="16" fill={c} />
      <path d="M-7 0 l5 5 l9 -10" stroke="#fff" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  shield: (c = K.green) => (
    <g>
      <path d="M0 -20 L16 -13 V0 C16 10 8 17 0 21 C-8 17 -16 10 -16 0 V-13 Z" fill={c} />
      <path d="M-6 0 l4 5 l8 -9" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
  ),
  doc: (c = K.ink) => (
    <g>
      <rect x="-14" y="-18" width="28" height="36" rx="4" fill="#fff" stroke={c} strokeWidth="2.5" />
      <path d="M-8 -8 H8 M-8 -1 H8 M-8 6 H3" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  star: (c = K.gold) => <path d="M0 -18 L5 -6 L18 -6 L8 2 L12 15 L0 7 L-12 15 L-8 2 L-18 -6 L-5 -6 Z" fill={c} />,
  wave: (c = K.green) => <path d="M-20 0 q5 -12 10 0 t10 0 t10 0 t10 0" stroke={c} strokeWidth="3.5" fill="none" strokeLinecap="round" />,
  equal: (c = K.green) => (
    <g>
      <rect x="-18" y="-10" width="36" height="7" rx="3.5" fill={c} />
      <rect x="-18" y="4" width="36" height="7" rx="3.5" fill={c} />
    </g>
  ),
  laptop: (c = K.dark) => (
    <g>
      <rect x="-20" y="-16" width="40" height="26" rx="3" fill={c} />
      <rect x="-16" y="-12" width="32" height="18" rx="1.5" fill={K.blue} opacity="0.85" />
      <path d="M-26 12 H26 l-4 5 H-22 Z" fill={c} />
    </g>
  ),
};

export function Icon({ g, x, y, s = 1, k, c }: { g: keyof typeof Glyph; x: number; y: number; s?: number; k?: string; c?: string }) {
  return (
    <g data-k={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <g>{Glyph[g](c)}</g>
    </g>
  );
}

/** A dashed / drawn path (`fx: draw` animates it). */
export function Line({ d, k, c = K.green, w = 4, dash, op = 1 }: { d: string; k?: string; c?: string; w?: number; dash?: boolean; op?: number }) {
  return <path data-k={k} d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray={dash ? '2 3' : '100 100'} opacity={op} />;
}

/** Background crowd silhouette (head + shoulders), for depth. */
export function Figure({ x, y, s = 1, c = K.green, k, scarf }: { x: number; y: number; s?: number; c?: string; k?: string; scarf?: boolean }) {
  return (
    <g data-k={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <g>
        <path d="M-18 16 C-18 0 -9 -5 0 -5 C9 -5 18 0 18 16 Z" fill={c} />
        <circle cx="0" cy="-16" r={scarf ? 11 : 9.5} fill={scarf ? '#1F2A44' : '#6E422A'} />
        {scarf && <ellipse cx="0" cy="-15" rx="6" ry="7.5" fill="#94603F" />}
      </g>
    </g>
  );
}

/** Closing title card shared by every film. */
export function TitleCard({ k, n, name, line }: { k: string; n: number; name: string; line: string }) {
  return (
    <Scene k={k} sky="soft">
      <circle cx="500" cy="300" r="250" fill="url(#film-green-glow)" />
      <g data-k="tc-ring">
        <circle cx="500" cy="290" r="118" fill="none" stroke={K.green} strokeWidth="3" pathLength={100} strokeDasharray="100 100" data-k="tc-circle" />
      </g>
      <text data-k="tc-num" x="500" y="270" textAnchor="middle" fontFamily="var(--font-display, sans-serif)" fontWeight="800" fontSize="34" letterSpacing="6" fill={K.ink}>
        {String(n).padStart(2, '0')}
      </text>
      <text data-k="tc-name" x="500" y="322" textAnchor="middle" fontFamily="var(--font-display, sans-serif)" fontWeight="800" fontSize="46" letterSpacing="4" fill={K.dark}>
        {name}
      </text>
      <text data-k="tc-line" x="500" y="470" textAnchor="middle" fontFamily="var(--font-display, sans-serif)" fontWeight="700" fontSize="22" letterSpacing="5" fill={K.ink}>
        {line}
      </text>
    </Scene>
  );
}
export const titleScript = [
  { at: 0, d: 0.45, el: 'tc-circle', fx: 'draw' as const },
  { at: 0.12, d: 0.3, el: 'tc-num', fx: 'rise' as const },
  { at: 0.22, d: 0.35, el: 'tc-name', fx: 'rise' as const },
  { at: 0.45, d: 0.3, el: 'tc-line', fx: 'fade' as const },
];
