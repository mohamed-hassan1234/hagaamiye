import { useRef } from 'react';
import { gsap } from 'gsap';
import { C, Person, useStage, type IllustrationProps } from './common';

/** HOGGAAN — compass appears → needle searches → lines organise into one direction → connects to students → guiding star. */
const CX = 320;
const CY = 215;
const R = 118;
const RAYS = 14;
const SCATTER_ANGLES = Array.from({ length: RAYS }, (_, i) => (i * 137.5) % 360);
const ALIGNED_ANGLES = Array.from({ length: RAYS }, (_, i) => -18 + (i / (RAYS - 1)) * 36);
const STAR_ANGLES = Array.from({ length: RAYS }, (_, i) => (i / RAYS) * 360);
const STUDENTS = Array.from({ length: 6 }, (_, i) => {
  const a = Math.PI * (0.15 + (i / 5) * 0.7);
  return [CX + Math.cos(a) * 250 * (i % 2 ? 1 : 0.94), CY + Math.sin(a) * 175] as [number, number];
});

function starPath(r1: number, r2: number, n = 8) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = -Math.PI / 2 + (i / (n * 2)) * Math.PI * 2;
    d += `${i ? 'L' : 'M'}${(CX + Math.cos(a) * r).toFixed(1)} ${(CY + Math.sin(a) * r).toFixed(1)}`;
  }
  return d + 'Z';
}

export function CompassIllustration({ stage, quality, title }: IllustrationProps) {
  const root = useRef<SVGSVGElement>(null);
  useStage(
    root,
    stage,
    quality,
    (q) => {
      gsap.set(q('[data-ring]'), { strokeDashoffset: 1 });
      gsap.set(q('[data-ticks]'), { opacity: 0, rotation: -30, svgOrigin: `${CX} ${CY}` });
      gsap.set(q('[data-needle]'), { rotation: 35, opacity: 0, svgOrigin: `${CX} ${CY}` });
      q('[data-ray]').forEach((r, i) => gsap.set(r, { rotation: SCATTER_ANGLES[i], opacity: 0, svgOrigin: `${CX} ${CY}` }));
      gsap.set(q('[data-student]'), { scale: 0, opacity: 0, transformOrigin: '50% 50%' });
      gsap.set(q('[data-tie]'), { opacity: 0, strokeDashoffset: 1 });
      gsap.set(q('[data-star]'), { scale: 0, opacity: 0, rotation: -40, svgOrigin: `${CX} ${CY}` });
      gsap.set(q('[data-pulse]'), { scale: 0.5, opacity: 0, svgOrigin: `${CX} ${CY}` });
    },
    (s, q, dur, tl) => {
      tl.to(q('[data-ring]'), { strokeDashoffset: 0, opacity: s === 4 ? 0.25 : 1, duration: 1 * dur }, 0);
      tl.to(q('[data-ticks]'), { opacity: s === 4 ? 0.15 : 1, rotation: 0, duration: 0.9 * dur }, 0.1 * dur);
      // needle: searching in the challenge stage, then settles north
      const needle = q('[data-needle]');
      if (s === 1 && dur) {
        tl.to(needle, { opacity: 1, duration: 0.3 }, 0)
          .to(needle, { rotation: -70, duration: 0.55, ease: 'power2.inOut' }, 0.1)
          .to(needle, { rotation: 95, duration: 0.7, ease: 'power2.inOut' })
          .to(needle, { rotation: -35, duration: 0.6, ease: 'power2.inOut' })
          .to(needle, { rotation: 48, duration: 0.6, ease: 'power2.inOut' })
          .to(needle, { rotation: 22, duration: 0.9, ease: 'elastic.out(1, 0.4)' });
      } else {
        tl.to(needle, { rotation: s === 0 ? 35 : s === 1 ? 22 : 0, opacity: s === 4 ? 0 : 1, duration: 1 * dur, ease: s >= 2 ? 'elastic.out(1, 0.5)' : 'power3.inOut' }, 0.15 * dur);
      }
      const angles = s === 1 ? SCATTER_ANGLES : s === 2 || s === 3 ? ALIGNED_ANGLES : s === 4 ? STAR_ANGLES : SCATTER_ANGLES;
      q('[data-ray]').forEach((r, i) =>
        tl.to(r, { rotation: angles[i], opacity: s === 0 ? 0 : s === 1 ? 0.45 : s === 4 ? 0.75 : 0.9, duration: 1 * dur, ease: 'power3.inOut' }, (0.2 + i * 0.025) * dur),
      );
      tl.to(q('[data-student]'), { scale: s >= 3 ? 1 : 0, opacity: s >= 3 ? 1 : 0, duration: 0.5 * dur, stagger: 0.07 * dur, ease: 'back.out(1.7)' }, 0.4 * dur);
      tl.to(q('[data-tie]'), { opacity: s >= 3 ? 0.6 : 0, strokeDashoffset: s >= 3 ? 0 : 1, duration: 0.7 * dur, stagger: 0.07 * dur }, 0.6 * dur);
      tl.to(q('[data-star]'), { scale: s === 4 ? 1 : 0, opacity: s === 4 ? 1 : 0, rotation: s === 4 ? 0 : -40, duration: 1 * dur, ease: 'power3.out' }, 0.5 * dur);
      if (s === 4 && dur) tl.fromTo(q('[data-pulse]'), { scale: 0.5, opacity: 0.6 }, { scale: 1.6, opacity: 0, duration: 1.4, ease: 'power2.out' }, 1.1);
    },
  );

  return (
    <svg ref={root} viewBox="0 0 640 430" className="h-full w-full" role="img" aria-label={title}>
      <circle cx={CX} cy={CY} r={R + 26} fill={C.mint} />
      {/* rays (align into one direction) */}
      <g stroke={C.green} strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: RAYS }).map((_, i) => (
          <line key={i} data-ray x1={CX} y1={CY - R - 36} x2={CX} y2={CY - R - 58 - (i % 3) * 10} stroke={i % 4 === 0 ? C.gold : C.green} />
        ))}
      </g>
      <circle data-ring pathLength={1} strokeDasharray="1 1" cx={CX} cy={CY} r={R} fill="#fff" stroke={C.deep} strokeWidth="4" />
      <g data-ticks stroke={C.green} strokeLinecap="round">
        {Array.from({ length: 36 }).map((_, i) => {
          const a = (i / 36) * Math.PI * 2;
          const long = i % 9 === 0;
          return <line key={i} x1={CX + Math.cos(a) * (R - 8)} y1={CY + Math.sin(a) * (R - 8)} x2={CX + Math.cos(a) * (R - (long ? 24 : 15))} y2={CY + Math.sin(a) * (R - (long ? 24 : 15))} strokeWidth={long ? 3 : 1.5} />;
        })}
      </g>
      <g data-needle>
        <path d={`M${CX} ${CY - 88} L${CX + 15} ${CY} L${CX - 15} ${CY} Z`} fill={C.green} />
        <path d={`M${CX} ${CY + 88} L${CX + 15} ${CY} L${CX - 15} ${CY} Z`} fill={C.light} stroke={C.green} strokeWidth="1.5" />
        <circle cx={CX} cy={CY} r="9" fill={C.gold} stroke="#fff" strokeWidth="3" />
      </g>
      <circle data-pulse cx={CX} cy={CY} r="110" fill="none" stroke={C.gold} strokeWidth="3" />
      <g data-star>
        <path d={starPath(104, 38)} fill={C.green} />
        <path d={starPath(70, 26)} fill={C.fresh} />
        <path d={starPath(34, 14, 4)} fill={C.gold} />
      </g>
      {STUDENTS.map(([x, y], i) => (
        <line key={i} data-tie pathLength={1} strokeDasharray="1 1" x1={x} y1={y - 20} x2={CX + (x - CX) * 0.48} y2={CY + (y - CY) * 0.48} stroke={C.green} strokeWidth="1.6" />
      ))}
      {STUDENTS.map(([x, y], i) => (
        <g key={i} data-student>
          <Person transform={`translate(${x} ${y})`} fill={i % 2 ? C.fresh : C.green} head={C.deep} />
        </g>
      ))}
    </svg>
  );
}
