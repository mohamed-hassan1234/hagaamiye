import { useLayoutEffect, useRef, type RefObject } from 'react';
import { gsap } from 'gsap';
import type { Quality } from '../lib/motion';

export interface IllustrationProps {
  stage: number;
  quality: Quality;
  accent?: string;
  title?: string;
}

export const C = {
  green: '#109C55',
  deep: '#075B38',
  dark: '#063D2C',
  fresh: '#25B86A',
  mint: '#E9F8F0',
  light: '#D8F3E5',
  blue: '#28A5D5',
  gold: '#D7B66B',
};

/**
 * Runs `apply(stage)` whenever the stage changes, killing the previous transition first.
 * `dur` is 0 for reduced motion so every state is still reachable without animation.
 */
export function useStage(root: RefObject<SVGSVGElement | null>, stage: number, quality: Quality, setup: (q: (s: string) => Element[]) => void, apply: (stage: number, q: (s: string) => Element[], dur: number, tl: gsap.core.Timeline) => void) {
  const tl = useRef<gsap.core.Timeline | null>(null);
  const ready = useRef(false);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const q = gsap.utils.selector(el);
    if (!ready.current) {
      setup(q);
      ready.current = true;
    }
    tl.current?.kill();
    const dur = quality === 'reduced' ? 0 : 1;
    const t = gsap.timeline({ defaults: { ease: 'power3.inOut', duration: 0.9 * (dur || 0.0001) } });
    apply(stage, q, dur, t);
    if (!dur) t.progress(1);
    tl.current = t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, quality]);
  useLayoutEffect(
    () => () => {
      tl.current?.kill();
    },
    [],
  );
}

/** Pause decorative loops when the illustration is off-screen or the tab is hidden. */
export function useInView(root: RefObject<Element | null>, cb: (visible: boolean) => void) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let inView = true;
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      cb(inView && !document.hidden);
    });
    const vis = () => cb(inView && !document.hidden);
    io.observe(el);
    document.addEventListener('visibilitychange', vis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** A simplified editorial student figure (head + shoulders). */
export function Person({ fill = C.green, head = C.deep, className, ...rest }: { fill?: string; head?: string; className?: string } & Record<string, any>) {
  return (
    <g className={className} {...rest}>
      <path d="M-17 15 C-17 0 -9 -5 0 -5 C9 -5 17 0 17 15 Z" fill={fill} />
      <circle cx="0" cy="-15" r="9.5" fill={head} />
    </g>
  );
}
