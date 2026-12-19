import { useId, useMemo } from 'react';
import { Check } from 'lucide-react';
import { Z_SIZES, type ZGeometry, type ZSize } from './geometry';
import type { RoadmapTheme } from './themes';

export interface MapStage {
  title: string;
}

/** Deterministic pseudo-random sequence (no per-render randomness). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DecorItem {
  x: number;
  y: number;
  at: number;
  rot: number;
  s: number;
}

/** Decor beside the route; `at` is the path fraction at which it lights up. */
function decorItems(g: ZGeometry, theme: RoadmapTheme, size: ZSize): DecorItem[] {
  const rand = rng(theme.slug.length * 7919 + 13);
  const out: DecorItem[] = [];
  const dense = size === 'desktop' ? 1 : size === 'tablet' ? 0.75 : 0.55;
  const n = Math.round((theme.decor === 'compass' ? 18 : theme.decor === 'balance' ? 6 : 10) * dense);
  const ribbon = Z_SIZES[size].ribbon;
  for (let i = 0; i < n; i++) {
    const f = theme.decor === 'compass' ? (i + 0.5) / n : (i + 0.4 + rand() * 0.4) / n;
    const p = g.at(f * g.total);
    const nr = ((p.angle + 90) * Math.PI) / 180;
    const side = i % 2 === 0 ? 1 : -1;
    const off = (ribbon * 1.15 + ribbon * 0.35 * rand()) * side;
    const item = { x: p.x + Math.cos(nr) * off, y: p.y + Math.sin(nr) * off, at: f, rot: p.angle, s: (0.7 + rand() * 0.6) * (ribbon / 36) };
    out.push(item);
    
  }
  return out;
}

/** Quiet decoration: a few small marks hugging the route (never long lines, never over the copy). */
function Decor({ g, theme, size }: { g: ZGeometry; theme: RoadmapTheme; size: ZSize }) {
  const items = useMemo(() => decorItems(g, theme, size), [g, theme, size]);
  const c = theme.primary;
  const c2 = theme.secondary;
  const k = Z_SIZES[size].ribbon / 36;
  return (
    <g aria-hidden="true">
      {items.map((it, i) =>
        theme.decor === 'growth' ? (
          <g key={i} className="zr-d" data-at={it.at} transform={`translate(${it.x} ${it.y}) rotate(${it.rot - 90}) scale(${it.s * 0.8})`}>
            <path d="M0 0 C-12 -8 -12 -24 0 -32 C12 -24 12 -8 0 0 Z" fill={i % 2 ? c : c2} opacity="0.85" />
          </g>
        ) : theme.decor === 'compass' ? (
          <line key={i} className="zr-d" data-at={it.at} x1={it.x} y1={it.y} x2={it.x + Math.cos(((it.rot + 90) * Math.PI) / 180) * 7 * k} y2={it.y + Math.sin(((it.rot + 90) * Math.PI) / 180) * 7 * k} stroke={c} strokeWidth={1.6 * k} strokeLinecap="round" />
        ) : theme.decor === 'balance' ? (
          <rect key={i} className="zr-d" data-at={it.at} x={it.x - 4 * k} y={it.y - 4 * k} width={8 * k} height={8 * k} rx={2 * k} fill={i % 2 ? c : c2} opacity="0.8" />
        ) : (
          <circle key={i} className="zr-d" data-at={it.at} cx={it.x} cy={it.y} r={(2.6 + it.s * 1.6) * k} fill={i % 3 === 0 ? c2 : c} />
        ),
      )}
    </g>
  );
}

interface Props {
  geom: ZGeometry;
  theme: RoadmapTheme;
  size: ZSize;
  stages: MapStage[];
  active: number;
  stageLabel: (i: number) => string;
  completedLabel: string;
  onSelect: (i: number) => void;
  /** Compact progress strip: no labels, no decor. */
  strip?: boolean;
}

const SIDE = ['below', 'below-left', 'right', 'above', 'above-left'];
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * THE Z: a layered vector ribbon (atmosphere, silhouette, inactive route, active route, inner highlight, sweep,
 * travelling light, ripple) with the five milestones as real buttons over it. Milestone numbers are permanent; a
 * completed stage only adds a small separate check badge.
 */
export function ZMap({ geom, theme, size, stages, active, stageLabel, completedLabel, onSelect, strip }: Props) {
  const uid = useId().replace(/:/g, '');
  const sw = Z_SIZES[size].ribbon;
  const light = theme.glow;
  return (
    <div className="zr-mapbox" data-size={size} data-strip={strip || undefined} style={{ aspectRatio: `${geom.w} / ${geom.h}`, ['--ar' as string]: geom.w / geom.h }}>
      <svg viewBox={`0 0 ${geom.w} ${geom.h}`} className="zr-svg" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`${uid}-g`} gradientUnits="userSpaceOnUse" x1={geom.nodes[0].x} y1={geom.nodes[0].y} x2={geom.nodes[4].x} y2={geom.nodes[4].y}>
            <stop offset="0" stopColor={theme.from} />
            <stop offset="0.55" stopColor={theme.primary} />
            <stop offset="1" stopColor={theme.to} />
          </linearGradient>
          <radialGradient id={`${uid}-m`}>
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.3" stopColor={light} stopOpacity="0.85" />
            <stop offset="1" stopColor={light} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-bg`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={light} stopOpacity="0.4" />
            <stop offset="1" stopColor={light} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-sw`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={geom.w} y2={geom.h}>
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* 1 atmosphere */}
        <ellipse cx={geom.w / 2} cy={geom.h / 2} rx={geom.w * 0.6} ry={geom.h * 0.58} fill={`url(#${uid}-bg)`} />
        {!strip && <Decor g={geom} theme={theme} size={size} />}
        {/* 2 wide silhouette: the Z is recognisable before any progress */}
        <path d={geom.d} fill="none" stroke={light} strokeOpacity="0.2" strokeWidth={sw * 1.4} strokeLinecap="round" strokeLinejoin="round" />
        {/* 3 inactive route */}
        <path data-z="base" d={geom.d} fill="none" stroke={theme.secondary} strokeOpacity="0.85" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
        <path d={geom.d} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth={sw * 0.16} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${sw * 0.06} ${sw * 0.34}`} />
        {/* 4 active route + 5 inner highlight */}
        <path data-z="active" d={geom.d} fill="none" stroke={`url(#${uid}-g)`} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
        <path data-z="hl" d={geom.d} fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth={sw * 0.14} strokeLinecap="round" strokeLinejoin="round" transform={`translate(${-sw * 0.12} ${-sw * 0.12})`} />
        <path data-z="sweep" d={geom.d} fill="none" stroke={`url(#${uid}-sw)`} strokeWidth={sw * 0.7} strokeLinecap="round" strokeLinejoin="round" opacity="0" />
        {/* 6 travelling light with a short trail and a ripple at each milestone */}
        <circle data-z="ripple" cx="0" cy="0" r={sw * 0.5} fill="none" stroke={theme.to} strokeWidth={sw * 0.08} opacity="0" />
        {!strip && Array.from({ length: 4 }, (_, i) => <circle key={i} data-z="trail" cx="0" cy="0" r={sw * (0.26 - i * 0.03)} fill={light} opacity="0" />)}
        <g data-z="marker">
          <circle r={sw * 1.25} fill={`url(#${uid}-m)`} />
          <circle r={sw * 0.34} fill="#fff" stroke={theme.to} strokeWidth={sw * 0.12} />
        </g>
      </svg>

      {/* 7 milestones */}
      <ol className="zr-nodes">
        {stages.map((s, i) => (
          <li key={i} style={{ left: `${(geom.nodes[i].x / geom.w) * 100}%`, top: `${(geom.nodes[i].y / geom.h) * 100}%` }}>
            <button type="button" {...(strip ? { 'data-strip-node': i, tabIndex: -1 } : { 'data-node': i })} data-state="inactive" data-side={SIDE[i]} aria-current={i === active ? 'step' : undefined} className="zr-node focus-ring" onClick={() => onSelect(i)}>
              <span className="zr-node-ring" aria-hidden="true" />
              <span className="zr-node-core">
                <span className="zr-node-num">{pad(i + 1)}</span>
              </span>
              <span className="zr-node-badge" aria-hidden="true">
                <Check strokeWidth={4} />
              </span>
              {strip ? <span className="sr-only">{s.title}</span> : <span className="zr-node-label">{s.title}</span>}
              <span className="sr-only">
                {' '}
                {stageLabel(i)}
                {i < active ? ` (${completedLabel})` : ''}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
