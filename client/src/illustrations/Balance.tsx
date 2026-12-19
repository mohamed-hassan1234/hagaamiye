import { useRef } from 'react';
import { gsap } from 'gsap';
import { C, useStage, type IllustrationProps } from './common';

/**
 * CADAALAD — two groups → imbalance → central support drawn → blocks move toward equilibrium → balanced scale.
 * The beam rotates about a real pivot; pans hang from the beam ends and stay vertical; blocks ride on the pans.
 */
const PX = 320;
const PY = 150;
const ARM = 170;
const HANG = 92;
const GROUND = 372;

// block slots: left group 3 blocks, right group 1 block; one left block moves right in stage 4
const GROUND_POS: [number, number][] = [[130, GROUND - 17], [166, GROUND - 17], [148, GROUND - 51], [494, GROUND - 17]];
const SLOT = (side: -1 | 1, k: number): [number, number] => [side * 0 + (k === 0 ? -18 : k === 1 ? 18 : 0), k === 2 ? -34 : 0];

export function BalanceIllustration({ stage, quality, title }: IllustrationProps) {
  const root = useRef<SVGSVGElement>(null);
  const st = useRef({ angle: 0, g: 0, move: 0 });

  const layout = () => {
    const el = root.current;
    if (!el) return;
    const a = (st.current.angle * Math.PI) / 180;
    const ends: [number, number][] = [
      [PX - Math.cos(a) * ARM, PY - Math.sin(a) * ARM],
      [PX + Math.cos(a) * ARM, PY + Math.sin(a) * ARM],
    ];
    el.querySelector('[data-beam]')?.setAttribute('transform', `rotate(${st.current.angle} ${PX} ${PY})`);
    const pans = el.querySelectorAll('[data-pan]');
    pans.forEach((p, i) => p.setAttribute('transform', `translate(${ends[i][0]} ${ends[i][1]})`));
    const blocks = el.querySelectorAll<SVGGElement>('[data-block]');
    const panTop = (i: number): [number, number] => [ends[i][0], ends[i][1] + HANG - 17];
    // targets per block: [side, slot]
    const before: [0 | 1, number][] = [[0, 0], [0, 1], [0, 2], [1, 0]];
    const after: [0 | 1, number][] = [[0, 0], [0, 1], [1, 1], [1, 0]];
    blocks.forEach((b, i) => {
      const [s0, k0] = before[i];
      const [s1, k1] = after[i];
      const p0 = panTop(s0);
      const o0 = SLOT(s0 ? 1 : -1, k0);
      const p1 = panTop(s1);
      const o1 = SLOT(s1 ? 1 : -1, k1);
      const m = st.current.move;
      let x = p0[0] + o0[0] + (p1[0] + o1[0] - p0[0] - o0[0]) * m;
      let y = p0[1] + o0[1] + (p1[1] + o1[1] - p0[1] - o0[1]) * m - Math.sin(Math.PI * m) * (i === 2 ? 70 : 0);
      const g = st.current.g;
      x = GROUND_POS[i][0] + (x - GROUND_POS[i][0]) * g;
      y = GROUND_POS[i][1] + (y - GROUND_POS[i][1]) * g - Math.sin(Math.PI * g) * 40;
      b.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    });
  };

  useStage(
    root,
    stage,
    quality,
    (q) => {
      st.current = { angle: 0, g: 0, move: 0 };
      gsap.set(q('[data-beamwrap],[data-pans]'), { opacity: 0 });
      gsap.set(q('[data-support]'), { strokeDashoffset: 1, opacity: 0 });
      gsap.set(q('[data-base]'), { scaleX: 0, transformOrigin: '50% 50%' });
      gsap.set(q('[data-block]'), { opacity: 0 });
      gsap.set(q('[data-cap]'), { scale: 0, opacity: 0, svgOrigin: `${PX} ${PY}` });
      gsap.set(q('[data-equal]'), { opacity: 0 });
      layout();
    },
    (s, q, dur, tl) => {
      const target = s === 0 ? { angle: 0, g: 0, move: 0 } : s === 1 || s === 2 ? { angle: -14, g: 1, move: 0 } : { angle: 0, g: 1, move: 1 };
      tl.to(q('[data-block]'), { opacity: 1, duration: 0.4 * dur, stagger: 0.06 * dur }, 0);
      tl.to(q('[data-beamwrap],[data-pans]'), { opacity: s === 0 ? 0 : s === 1 ? 0.85 : 1, duration: 0.5 * dur }, 0.1 * dur);
      tl.to(q('[data-support]'), { strokeDashoffset: s >= 2 ? 0 : 1, opacity: s >= 2 ? 1 : 0, duration: 0.9 * dur, stagger: 0.12 * dur, ease: 'power2.inOut' }, 0.15 * dur);
      tl.to(q('[data-base]'), { scaleX: s >= 2 ? 1 : 0, duration: 0.6 * dur }, 0.3 * dur);
      tl.to(st.current, { g: target.g, duration: 0.9 * dur, ease: 'power2.inOut', onUpdate: layout }, 0.1 * dur);
      tl.to(st.current, { move: target.move, duration: 0.9 * dur, ease: 'power2.inOut', onUpdate: layout }, (s >= 3 ? 0.2 : 0) * dur);
      // physics-inspired settle: overshoot and damp around the pivot
      tl.to(st.current, { angle: target.angle, duration: (s >= 3 ? 1.8 : 1.2) * dur, ease: s >= 3 ? 'elastic.out(1, 0.35)' : 'back.out(1.4)', onUpdate: layout }, (s >= 3 ? 0.75 : 0.45) * dur);
      tl.to(q('[data-cap]'), { scale: s === 4 ? 1 : 0, opacity: s === 4 ? 1 : 0, duration: 0.5 * dur, ease: 'back.out(2)' }, 0.9 * dur);
      tl.to(q('[data-equal]'), { opacity: s === 4 ? 1 : 0, duration: 0.5 * dur }, 1.3 * dur);
      tl.eventCallback('onUpdate', layout);
    },
  );

  const block = (fill: string) => (
    <g>
      <rect x="-17" y="-17" width="34" height="34" rx="7" fill={fill} />
      <rect x="-17" y="-17" width="34" height="8" rx="4" fill="#fff" fillOpacity="0.3" />
    </g>
  );

  return (
    <svg ref={root} viewBox="0 0 640 430" className="h-full w-full" role="img" aria-label={title}>
      <line x1="80" y1={GROUND + 1} x2="560" y2={GROUND + 1} stroke={C.green} strokeOpacity="0.25" strokeWidth="2" />
      {/* central support */}
      <g fill="none" stroke={C.deep} strokeWidth="6" strokeLinecap="round">
        <path data-support pathLength={1} strokeDasharray="1 1" d={`M${PX} ${PY} L${PX} ${GROUND - 14}`} />
        <path data-support pathLength={1} strokeDasharray="1 1" d={`M${PX - 34} ${GROUND - 14} L${PX} ${PY + 40} L${PX + 34} ${GROUND - 14}`} strokeWidth="3" stroke={C.green} />
      </g>
      <rect data-base x={PX - 70} y={GROUND - 14} width="140" height="14" rx="7" fill={C.deep} />
      {/* beam */}
      <g data-beamwrap>
        <g data-beam>
          <rect x={PX - ARM - 8} y={PY - 5} width={ARM * 2 + 16} height="10" rx="5" fill={C.green} />
          <circle cx={PX - ARM} cy={PY} r="6" fill={C.deep} />
          <circle cx={PX + ARM} cy={PY} r="6" fill={C.deep} />
        </g>
        <circle cx={PX} cy={PY} r="12" fill={C.deep} stroke="#fff" strokeWidth="3" />
      </g>
      <g data-cap>
        <circle cx={PX} cy={PY} r="17" fill={C.gold} stroke="#fff" strokeWidth="3" />
        <path d={`M${PX} ${PY - 34} L${PX + 8} ${PY - 22} H${PX - 8} Z`} fill={C.gold} />
      </g>
      {/* pans hang from beam ends and stay level */}
      <g data-pans>
        {[0, 1].map((i) => (
          <g key={i} data-pan>
            <path d={`M0 0 L-46 ${HANG} M0 0 L46 ${HANG}`} stroke={C.green} strokeOpacity="0.7" strokeWidth="1.6" />
            <path d={`M-58 ${HANG} H58 C 52 ${HANG + 20}, -52 ${HANG + 20}, -58 ${HANG} Z`} fill={C.light} stroke={C.green} strokeWidth="2" />
          </g>
        ))}
      </g>
      {[C.green, C.fresh, C.blue, C.deep].map((f, i) => (
        <g key={i} data-block>
          {block(f)}
        </g>
      ))}
      <g data-equal fill={C.gold}>
        <rect x={PX - 16} y={GROUND + 18} width="32" height="5" rx="2.5" />
        <rect x={PX - 16} y={GROUND + 28} width="32" height="5" rx="2.5" />
      </g>
    </svg>
  );
}
