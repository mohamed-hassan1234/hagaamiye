import { useRef } from 'react';
import { gsap } from 'gsap';
import { C, useStage, type IllustrationProps } from './common';

/** HORUMAR — closed book → open book with ideas → connected opportunities → pages become steps → growth + achievement. */
const BX = 320;
const BY = 300;

// educational elements: idea, pencil, atom, formula, star, flask
const SCATTER: [number, number, number][] = [[200, 120, -12], [290, 80, 8], [390, 96, -6], [470, 140, 10], [160, 200, 6], [500, 215, -8]];
const GRID: [number, number, number][] = [[200, 110, 0], [320, 90, 0], [440, 110, 0], [200, 200, 0], [320, 180, 0], [440, 200, 0]];
const STEP_X = [160, 240, 320, 400, 480];
const STEP_H = [50, 95, 140, 185, 230];
const STEP_TOP = (i: number) => 380 - STEP_H[i];
const ON_STEPS: [number, number, number][] = [0, 1, 2, 3, 4, 2].map((s, i) => [STEP_X[s] + (i === 5 ? 22 : 0), STEP_TOP(s) - 24, 0]);

function Item({ kind, ...rest }: { kind: number } & Record<string, any>) {
  return (
    <g {...rest}>
      <circle r="22" fill="#fff" stroke={C.green} strokeOpacity="0.35" />
      {kind === 0 && (
        <g fill="none" stroke={C.deep} strokeWidth="2.4" strokeLinecap="round">
          <path d="M-7 4 C-12 -1 -10 -12 0 -12 C10 -12 12 -1 7 4 L6 8 H-6 Z" fill={C.gold} fillOpacity="0.35" />
          <path d="M-4 12 H4" />
        </g>
      )}
      {kind === 1 && <path d="M-9 9 L6 -6 L9 -3 L-6 12 L-10 13 Z M4 -8 L7 -11 L11 -7 L8 -4" fill={C.fresh} stroke={C.deep} strokeWidth="1.6" strokeLinejoin="round" />}
      {kind === 2 && (
        <g fill="none" stroke={C.blue} strokeWidth="1.8">
          <ellipse rx="12" ry="5" />
          <ellipse rx="12" ry="5" transform="rotate(60)" />
          <ellipse rx="12" ry="5" transform="rotate(-60)" />
          <circle r="2.4" fill={C.blue} />
        </g>
      )}
      {kind === 3 && (
        <text textAnchor="middle" dy="5" fontFamily="Sora Variable, Sora, sans-serif" fontWeight="800" fontSize="14" fill={C.deep}>
          a²
        </text>
      )}
      {kind === 4 && <path d="M0 -11 L3.2 -3.4 L11 -3 L5 2 L7 10 L0 5.6 L-7 10 L-5 2 L-11 -3 L-3.2 -3.4 Z" fill={C.gold} />}
      {kind === 5 && <path d="M-4 -11 H4 M-3 -11 V-3 L-10 9 C-11 11 -10 12 -8 12 H8 C10 12 11 11 10 9 L3 -3 V-11" fill={C.light} stroke={C.green} strokeWidth="1.8" strokeLinejoin="round" />}
    </g>
  );
}

export function GrowthIllustration({ stage, quality, title }: IllustrationProps) {
  const root = useRef<SVGSVGElement>(null);
  useStage(
    root,
    stage,
    quality,
    (q) => {
      gsap.set(q('[data-item]'), { x: BX, y: BY - 20, scale: 0, opacity: 0, transformOrigin: '50% 50%' });
      gsap.set(q('[data-closed]'), { opacity: 0, y: 20, transformOrigin: '50% 100%' });
      gsap.set(q('[data-page-l]'), { scaleX: 0, transformOrigin: '100% 50%' });
      gsap.set(q('[data-page-r]'), { scaleX: 0, transformOrigin: '0% 50%' });
      gsap.set(q('[data-step]'), { scaleY: 0, transformOrigin: '50% 100%' });
      gsap.set(q('[data-net]'), { opacity: 0, strokeDashoffset: 1 });
      gsap.set(q('[data-arrow]'), { strokeDashoffset: 1, opacity: 0 });
      gsap.set(q('[data-cap]'), { scale: 0, opacity: 0, transformOrigin: '50% 50%' });
      gsap.set(q('[data-glow]'), { opacity: 0, scale: 0.6, transformOrigin: '50% 50%' });
    },
    (s, q, dur, tl) => {
      const items = q('[data-item]');
      const open = s >= 1 && s <= 2;
      tl.to(q('[data-closed]'), { opacity: s === 0 ? 1 : 0, y: s === 0 ? 0 : -10, duration: 0.6 * dur }, 0);
      tl.to(q('[data-book]'), { opacity: s >= 3 ? 0 : 1, y: s >= 3 ? 40 : 0, duration: 0.7 * dur }, 0);
      tl.to(q('[data-page-l],[data-page-r]'), { scaleX: open ? 1 : 0, duration: 0.7 * dur, ease: 'power2.out' }, 0.1 * dur);
      const pos = s === 0 ? null : s === 1 ? SCATTER : s === 2 ? GRID : ON_STEPS;
      items.forEach((it, i) => {
        // five steps carry five ideas; the sixth folds away so nothing overlaps
        if (s >= 3 && i === 5) tl.to(it, { x: pos![i][0], y: pos![i][1], scale: 0, opacity: 0, duration: 0.5 * dur }, 0.3 * dur);
        else if (!pos) tl.to(it, { x: BX, y: BY - 20, scale: 0, opacity: 0, duration: 0.5 * dur }, 0);
        else tl.to(it, { x: pos[i][0], y: pos[i][1], rotation: pos[i][2], scale: s >= 3 ? 0.78 : 1, opacity: 1, ease: s === 1 ? 'back.out(1.5)' : 'power3.inOut' }, (0.3 + i * 0.05) * dur);
      });
      tl.to(q('[data-net]'), { opacity: s === 2 ? 1 : 0, strokeDashoffset: s === 2 ? 0 : 1, duration: 0.8 * dur, stagger: 0.06 * dur }, 0.6 * dur);
      tl.to(q('[data-step]'), { scaleY: s >= 3 ? 1 : 0, duration: 0.8 * dur, stagger: 0.09 * dur, ease: 'power3.out' }, 0.2 * dur);
      tl.to(q('[data-arrow]'), { opacity: s === 4 ? 1 : 0, strokeDashoffset: s === 4 ? 0 : 1, duration: 0.9 * dur }, 0.7 * dur);
      tl.to(q('[data-cap]'), { scale: s === 4 ? 1 : 0, opacity: s === 4 ? 1 : 0, duration: 0.6 * dur, ease: 'back.out(2)' }, 1.1 * dur);
      tl.to(q('[data-glow]'), { opacity: s === 4 ? 1 : 0, scale: s === 4 ? 1 : 0.6, duration: 0.8 * dur }, 1 * dur);
    },
  );

  return (
    <svg ref={root} viewBox="0 0 640 430" className="h-full w-full" role="img" aria-label={title}>
      <line x1="110" y1="381" x2="530" y2="381" stroke={C.green} strokeOpacity="0.25" strokeWidth="2" />
      <circle data-glow cx={STEP_X[4]} cy={STEP_TOP(4) - 60} r="70" fill={C.gold} fillOpacity="0.16" />
      {/* steps */}
      {STEP_X.map((x, i) => (
        <g key={i} data-step>
          <rect x={x - 34} y={STEP_TOP(i)} width="68" height={STEP_H[i]} rx="8" fill={i === 4 ? C.green : i % 2 ? C.fresh : C.light} fillOpacity={i === 4 ? 1 : 0.9} />
          <rect x={x - 34} y={STEP_TOP(i)} width="68" height="8" rx="4" fill="#fff" fillOpacity="0.45" />
        </g>
      ))}
      <path data-arrow pathLength={1} strokeDasharray="1 1" d={`M ${STEP_X[0] - 30} ${STEP_TOP(0) - 40} C 260 ${STEP_TOP(2) - 60}, 360 ${STEP_TOP(3) - 70}, ${STEP_X[4] - 10} ${STEP_TOP(4) - 80}`} fill="none" stroke={C.deep} strokeWidth="3" strokeLinecap="round" />
      <g data-cap transform={`translate(${STEP_X[4]} ${STEP_TOP(4) - 62})`}>
        <g>
          <path d="M-30 -2 L0 -16 L30 -2 L0 12 Z" fill={C.dark} />
          <path d="M-16 5 V16 C-16 22 16 22 16 16 V5 L0 12 Z" fill={C.deep} />
          <path d="M24 1 V18" stroke={C.gold} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24" cy="20" r="3.5" fill={C.gold} />
        </g>
      </g>
      {/* network for connected opportunities */}
      <g fill="none" stroke={C.green} strokeWidth="1.8" strokeOpacity="0.6">
        {[[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5], [0, 4], [2, 4]].map(([a, b], i) => (
          <line key={i} data-net pathLength={1} strokeDasharray="1 1" x1={GRID[a][0]} y1={GRID[a][1]} x2={GRID[b][0]} y2={GRID[b][1]} />
        ))}
      </g>
      {/* book */}
      <g data-book>
        <g data-closed>
          <rect x={BX - 62} y={BY - 70} width="124" height="150" rx="10" fill={C.green} />
          <rect x={BX - 62} y={BY - 70} width="16" height="150" rx="6" fill={C.deep} />
          <rect x={BX - 34} y={BY - 40} width="70" height="10" rx="5" fill="#fff" fillOpacity="0.75" />
          <rect x={BX - 34} y={BY - 22} width="46" height="8" rx="4" fill="#fff" fillOpacity="0.45" />
        </g>
        <path data-page-l d={`M${BX} ${BY - 30} C ${BX - 40} ${BY - 48}, ${BX - 90} ${BY - 48}, ${BX - 130} ${BY - 36} V ${BY + 70} C ${BX - 90} ${BY + 58}, ${BX - 40} ${BY + 58}, ${BX} ${BY + 76} Z`} fill="#fff" stroke={C.green} strokeWidth="2.5" />
        <path data-page-r d={`M${BX} ${BY - 30} C ${BX + 40} ${BY - 48}, ${BX + 90} ${BY - 48}, ${BX + 130} ${BY - 36} V ${BY + 70} C ${BX + 90} ${BY + 58}, ${BX + 40} ${BY + 58}, ${BX} ${BY + 76} Z`} fill="#fff" stroke={C.green} strokeWidth="2.5" />
      </g>
      {Array.from({ length: 6 }).map((_, i) => (
        <Item key={i} kind={i} data-item />
      ))}
    </svg>
  );
}
