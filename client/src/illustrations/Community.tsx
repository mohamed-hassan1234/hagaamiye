import { useRef } from 'react';
import { gsap } from 'gsap';
import { C, Person, useInView, useStage, type IllustrationProps } from './common';

/** MIDNIMO — isolated students → separate groups → connecting lines → collaboration arc → connected community ring. */
const CX = 320;
const CY = 215;
const N = 9;

const SCATTER: [number, number][] = [
  [88, 92], [222, 300], [560, 84], [410, 352], [140, 222], [498, 238], [330, 70], [600, 330], [292, 196],
];
const GROUPS: [number, number][] = (() => {
  const centres: [number, number][] = [[150, 150], [492, 140], [322, 318]];
  const offs: [number, number][] = [[-30, 10], [30, 10], [0, -22]];
  return Array.from({ length: N }, (_, i) => [centres[i % 3][0] + offs[Math.floor(i / 3)][0], centres[i % 3][1] + offs[Math.floor(i / 3)][1]] as [number, number]);
})();
const ARC: [number, number][] = Array.from({ length: N }, (_, i) => {
  const a = Math.PI * (1.08 - (i / (N - 1)) * 1.16);
  return [CX + Math.cos(a) * 230, CY + 20 + Math.sin(a) * 120 * -1 + 70] as [number, number];
});
const RING: [number, number][] = Array.from({ length: N }, (_, i) => {
  const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
  return [CX + Math.cos(a) * 150, CY + Math.sin(a) * 150] as [number, number];
});
const ORDER = [0, 3, 6, 1, 4, 7, 2, 5, 8]; // figure -> group slot mapping keeps groups mixed in the ring

export function CommunityIllustration({ stage, quality, title }: IllustrationProps) {
  const root = useRef<SVGSVGElement>(null);
  const particles = quality === 'high';
  const loop = useRef<gsap.core.Tween | null>(null);

  useStage(
    root,
    stage,
    quality,
    (q) => {
      gsap.set(q('[data-fig]'), { x: CX, y: CY, scale: 0, opacity: 0, transformOrigin: '50% 50%' });
      gsap.set(q('[data-hull],[data-link],[data-spoke],[data-ringline],[data-arcline]'), { opacity: 0 });
      gsap.set(q('[data-link],[data-arcline],[data-ringline]'), { strokeDashoffset: 1 });
      gsap.set(q('[data-core]'), { scale: 0, opacity: 0, transformOrigin: '50% 50%' });
      gsap.set(q('[data-particle]'), { opacity: 0 });
    },
    (s, q, dur, tl) => {
      const figs = q('[data-fig]');
      const pos = s === 0 ? SCATTER : s <= 2 ? GROUPS : s === 3 ? ARC : RING.map((_, i) => RING[ORDER.indexOf(i)]);
      figs.forEach((f, i) => {
        tl.to(f, { x: pos[i][0], y: pos[i][1], scale: s === 0 ? 0.82 : s === 4 ? 0.95 : 1, opacity: s === 0 ? 0.55 + (i % 3) * 0.15 : 1 }, i * 0.035 * dur);
      });
      tl.to(q('[data-hull]'), { opacity: s === 1 || s === 2 ? 1 : 0, duration: 0.5 * dur }, 0.2 * dur);
      tl.to(q('[data-link]'), { opacity: s === 2 ? 1 : 0, strokeDashoffset: s === 2 ? 0 : 1, duration: 0.9 * dur, stagger: 0.12 * dur }, 0.35 * dur);
      tl.to(q('[data-arcline]'), { opacity: s === 3 ? 1 : 0, strokeDashoffset: s === 3 ? 0 : 1, duration: 0.9 * dur }, 0.45 * dur);
      tl.to(q('[data-ringline]'), { opacity: s === 4 ? 1 : 0, strokeDashoffset: s === 4 ? 0 : 1, duration: 1 * dur }, 0.5 * dur);
      tl.to(q('[data-spoke]'), { opacity: s === 4 ? 0.55 : 0, duration: 0.6 * dur, stagger: 0.03 * dur }, 0.6 * dur);
      tl.to(q('[data-core]'), { scale: s === 4 ? 1 : 0, opacity: s === 4 ? 1 : 0, duration: 0.7 * dur, ease: 'back.out(1.6)' }, 0.75 * dur);
      tl.to(q('[data-particle]'), { opacity: s === 4 && particles ? 1 : 0, duration: 0.4 * dur }, 1 * dur);
    },
  );

  // Subtle connected particles travelling around the final ring (high quality only, paused off-screen).
  useInView(root, (visible) => {
    if (!particles || !root.current) return;
    if (!loop.current) {
      const ps = root.current.querySelectorAll('[data-particle]');
      const proxy = { a: 0 };
      loop.current = gsap.to(proxy, {
        a: Math.PI * 2,
        duration: 14,
        repeat: -1,
        ease: 'none',
        onUpdate: () => ps.forEach((p, i) => {
          const a = proxy.a + (i / ps.length) * Math.PI * 2;
          p.setAttribute('cx', String(CX + Math.cos(a) * 150));
          p.setAttribute('cy', String(CY + Math.sin(a) * 150));
        }),
      });
    }
    if (visible) loop.current.play();
    else loop.current.pause();
  });

  return (
    <svg ref={root} viewBox="0 0 640 430" className="h-full w-full" role="img" aria-label={title}>
      {/* group hulls */}
      {[[150, 150], [492, 140], [322, 318]].map(([x, y], i) => (
        <circle key={i} data-hull cx={x} cy={y + 2} r="62" fill={C.mint} stroke={C.green} strokeOpacity="0.35" strokeDasharray="4 7" />
      ))}
      {/* links between groups */}
      <g fill="none" stroke={C.green} strokeWidth="2.2" strokeLinecap="round">
        <path data-link pathLength={1} strokeDasharray="1 1" d="M205 150 C 300 100, 380 100, 438 140" />
        <path data-link pathLength={1} strokeDasharray="1 1" d="M478 196 C 460 260, 420 300, 380 312" />
        <path data-link pathLength={1} strokeDasharray="1 1" d="M268 318 C 210 300, 160 260, 150 210" />
      </g>
      {/* collaboration arc */}
      <path data-arcline pathLength={1} strokeDasharray="1 1" d={`M${ARC[0][0]} ${ARC[0][1] + 26} Q ${CX} ${CY - 120} ${ARC[N - 1][0]} ${ARC[N - 1][1] + 26}`} fill="none" stroke={C.blue} strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
      {/* ring + spokes */}
      <circle data-ringline pathLength={1} strokeDasharray="1 1" cx={CX} cy={CY} r="150" fill="none" stroke={C.green} strokeWidth="2" />
      <g stroke={C.green} strokeWidth="1.4">
        {RING.map(([x, y], i) => (
          <line key={i} data-spoke x1={CX} y1={CY} x2={x} y2={y} strokeDasharray="3 5" />
        ))}
      </g>
      <g data-core>
        <circle cx={CX} cy={CY} r="46" fill={C.green} />
        <circle cx={CX} cy={CY} r="56" fill="none" stroke={C.gold} strokeWidth="2" />
        <path d={`M${CX - 16} ${CY - 13} H${CX + 16} L${CX - 16} ${CY + 13} H${CX + 16}`} fill="none" stroke="#fff" strokeWidth="6" strokeLinejoin="miter" />
      </g>
      {Array.from({ length: N }).map((_, i) => (
        <Person key={i} data-fig fill={i % 3 === 0 ? C.green : i % 3 === 1 ? C.fresh : C.deep} head={i % 2 ? C.dark : C.deep} />
      ))}
      {particles && Array.from({ length: 6 }).map((_, i) => <circle key={i} data-particle r="3.2" cx={CX} cy={CY - 150} fill={i % 2 ? C.gold : C.blue} />)}
    </svg>
  );
}
