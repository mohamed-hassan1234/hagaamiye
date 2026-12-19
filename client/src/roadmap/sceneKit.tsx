import type { ReactNode } from 'react';
import { Defs, Glyph, K } from '../films/kit';

export { Bubble, Campus, Figure, Icon, K, Line, Palm, Sun } from '../films/kit';
export { LOOKS, Student } from '../films/rig';

/** Every roadmap illustration: transparent (it floats on the page), one shared 1000×640 stage, ground at y = 560. */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 90 1000 550" className="zr-scene-svg" aria-hidden="true" focusable="false">
      <Defs />
      {children}
    </svg>
  );
}

/** Soft elliptical floor the characters stand on, so the scene reads as an island and not a boxed picture. */
export function Floor({ tone = K.light, y = 588 }: { tone?: string; y?: number }) {
  return (
    <g>
      <ellipse cx="500" cy={y} rx="478" ry="50" fill={tone} opacity="0.75" />
      <ellipse cx="500" cy={y - 8} rx="430" ry="32" fill="#fff" opacity="0.6" />
      <ellipse cx="500" cy={y - 8} rx="430" ry="32" fill="none" stroke="#BFE6D1" strokeWidth="2" strokeDasharray="3 10" />
    </g>
  );
}

/** Open book. `k` prefixes its animatable parts: kC cover, kL / kR pages, kT text lines. Spine at (x, y). */
export function Book({ k, x, y, s = 1, tone = K.ink }: { k: string; x: number; y: number; s?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g data-k={`${k}C`}>
        <path d="M-122 -6 Q-62 -24 0 -8 Q62 -24 122 -6 V92 Q62 78 0 96 Q-62 78 -122 92 Z" fill={tone} />
      </g>
      <g data-k={`${k}L`}>
        <path d="M-2 -4 Q-58 -20 -114 -2 V82 Q-58 68 -2 86 Z" fill="#fff" />
        <path d="M-96 18 q40 -10 84 0 M-96 36 q40 -10 84 0 M-96 54 q40 -10 84 0" stroke="#BFE6D1" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
      <g data-k={`${k}R`}>
        <path d="M2 -4 Q58 -20 114 -2 V82 Q58 68 2 86 Z" fill="#F7FCF9" />
        <path d="M14 18 q40 -10 84 0 M14 36 q40 -10 84 0 M14 54 q30 -8 60 0" stroke="#BFE6D1" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
      <path d="M0 -6 V92" stroke="#063D2C" strokeWidth="2.5" opacity="0.35" />
    </g>
  );
}

/** Compass face centred on (cx, cy); parts: cp-ring (drawn), cp-tick, cp-card, needle group `cp-needle`. */
export function CompassArt({ cx, cy, r = 130, gold = K.gold }: { cx: number; cy: number; r?: number; gold?: string }) {
  return (
    <g>
      <circle data-k="cp-glow" cx={cx} cy={cy} r={r * 1.7} fill="url(#film-glow)" opacity="0.55" />
      <circle cx={cx} cy={cy} r={r + 14} fill="#fff" stroke="#CFEBDD" strokeWidth="2" />
      <circle data-k="cp-ring" cx={cx} cy={cy} r={r} fill="#F7FCF9" stroke={K.deep} strokeWidth="7" pathLength={100} strokeDasharray="100 100" />
      <circle cx={cx} cy={cy} r={r * 0.72} fill="none" stroke="#CFEBDD" strokeWidth="2" />
      {Array.from({ length: 36 }, (_, i) => (
        <line key={i} data-k="cp-tick" x1={cx} y1={cy - r + 10} x2={cx} y2={cy - r + (i % 9 === 0 ? 30 : 20)} stroke={i % 9 === 0 ? K.deep : K.green} strokeWidth={i % 9 === 0 ? 4 : 2} strokeLinecap="round" transform={`rotate(${i * 10} ${cx} ${cy})`} />
      ))}
      {[
        ['N', 0, -1],
        ['E', 1, 0],
        ['S', 0, 1],
        ['W', -1, 0],
      ].map(([l, dx, dy]) => (
        <text key={l as string} data-k="cp-card" x={cx + (dx as number) * (r * 0.55)} y={cy + (dy as number) * (r * 0.55) + 9} textAnchor="middle" fontFamily="var(--font-display, sans-serif)" fontWeight="800" fontSize="26" fill={K.dark}>
          {l}
        </text>
      ))}
      <g data-k="cp-needle">
        <path d={`M${cx} ${cy - r * 0.62} L${cx + 15} ${cy} L${cx} ${cy + 12} L${cx - 15} ${cy} Z`} fill={gold} />
        <path d={`M${cx} ${cy + r * 0.62} L${cx + 13} ${cy} L${cx} ${cy - 10} L${cx - 13} ${cy} Z`} fill={K.deep} />
      </g>
      <circle cx={cx} cy={cy} r="9" fill="#fff" stroke={K.deep} strokeWidth="4" />
    </g>
  );
}

/** Balance scale; beam pivot at (cx, cy), arm half-length. Parts: sc-base, sc-post, sc-beam, sc-panL, sc-panR. */
export function Scale({ cx, cy, arm = 230, base = 560, tone = '#0E8C8C', left, right }: { cx: number; cy: number; arm?: number; base?: number; tone?: string; left?: ReactNode; right?: ReactNode }) {
  const pan = (hx: number, key: string, content?: ReactNode) => (
    <g data-k={key}>
      <g data-k={`${key}-in`}>
        <path d={`M${hx} ${cy} L${hx - 70} ${cy + 140} M${hx} ${cy} L${hx + 70} ${cy + 140}`} stroke={tone} strokeWidth="3" fill="none" strokeLinecap="round" data-k="sc-chain" />
        <path d={`M${hx - 92} ${cy + 140} H${hx + 92} Q${hx + 80} ${cy + 176} ${hx} ${cy + 176} Q${hx - 80} ${cy + 176} ${hx - 92} ${cy + 140} Z`} fill={tone} />
        <path d={`M${hx - 92} ${cy + 140} H${hx + 92}`} stroke="#fff" strokeWidth="3" opacity="0.6" />
      </g>
      {content}
    </g>
  );
  return (
    <g>
      <path data-k="sc-base" d={`M${cx - 120} ${base} Q${cx} ${base - 40} ${cx + 120} ${base} Z`} fill={tone} />
      <rect data-k="sc-post" x={cx - 9} y={cy} width="18" height={base - cy - 6} rx="9" fill={tone} />
      <g data-k="sc-beam">
        <path d={`M${cx - arm} ${cy} H${cx + arm}`} stroke={tone} strokeWidth="12" strokeLinecap="round" />
        <circle cx={cx - arm} cy={cy} r="12" fill="#fff" stroke={tone} strokeWidth="5" />
        <circle cx={cx + arm} cy={cy} r="12" fill="#fff" stroke={tone} strokeWidth="5" />
      </g>
      <circle data-k="sc-pivot" cx={cx} cy={cy} r="17" fill="#fff" stroke={tone} strokeWidth="7" />
      {pan(cx - arm, 'sc-panL', left)}
      {pan(cx + arm, 'sc-panR', right)}
    </g>
  );
}

/** A table the group can gather around (x centre, y top). */
export function Table({ x, y, w = 320, k }: { x: number; y: number; w?: number; k?: string }) {
  return (
    <g data-k={k}>
      <rect x={x - w / 2} y={y} width={w} height="18" rx="9" fill="#C9A96A" />
      <rect x={x - w / 2 + 24} y={y + 18} width="14" height={560 - y - 18} fill="#A88A4E" />
      <rect x={x + w / 2 - 38} y={y + 18} width="14" height={560 - y - 18} fill="#A88A4E" />
    </g>
  );
}

export const Sheet = ({ x, y, k, w = 70, h = 90, c = K.ink, rot = 0 }: { x: number; y: number; k?: string; w?: number; h?: number; c?: string; rot?: number }) => (
  <g data-k={k} transform={`translate(${x} ${y}) rotate(${rot})`}>
    <g>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="6" fill="#fff" stroke={c} strokeWidth="3" />
      <path d={`M${-w / 2 + 12} ${-h / 2 + 20} H${w / 2 - 12} M${-w / 2 + 12} ${-h / 2 + 36} H${w / 2 - 12} M${-w / 2 + 12} ${-h / 2 + 52} H${w / 2 - 28}`} stroke={c} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
    </g>
  </g>
);

export const G = Glyph;

/** A Z drawn as a route, used for the closing frames of the scenes (`k` is the draw target). */
export function MiniZ({ x, y, w = 260, h = 200, k = 'zdraw', c = K.green, sw = 12 }: { x: number; y: number; w?: number; h?: number; k?: string; c?: string; sw?: number }) {
  const d = `M${x} ${y} H${x + w} Q${x + w + 8} ${y} ${x + w - 14} ${y + 16} L${x + 14} ${y + h - 16} Q${x - 8} ${y + h} ${x + 14} ${y + h} H${x + w}`;
  return <path data-k={k} d={d} fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray="100 100" />;
}
