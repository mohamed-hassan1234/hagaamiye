import { gsap } from 'gsap';
import type { Quality } from '../lib/motion';
import { nodeStates, pathFraction, type ZGeometry } from './geometry';

export interface MapController {
  apply: (pos: number) => void;
  introduce: () => gsap.core.Timeline;
  sweep: () => void;
  dispose: () => void;
}

/**
 * Imperative renderer for the Z map. One call, `apply(pos)`, positions everything for the journey position
 * `pos` (0–4): stroke, travelling light, milestone states, decor and camera. It runs on scroll only and never
 * touches React state. Geometry (path length, node fractions) is measured once.
 */
export function createMapController(root: HTMLElement, geom: ZGeometry, quality: Quality): MapController {
  const q = <T extends Element>(s: string) => Array.from(root.querySelectorAll<T>(s));
  const base = root.querySelector<SVGPathElement>('[data-z="base"]')!;
  const act = root.querySelector<SVGPathElement>('[data-z="active"]')!;
  const sweepEl = root.querySelector<SVGPathElement>('[data-z="sweep"]')!;
  const marker = root.querySelector<SVGGElement>('[data-z="marker"]')!;
  const trail = quality === 'high' ? q<SVGCircleElement>('[data-z="trail"]') : quality === 'balanced' ? q<SVGCircleElement>('[data-z="trail"]').slice(0, 3) : [];
  q<SVGCircleElement>('[data-z="trail"]').forEach((c) => !trail.includes(c) && c.remove());
  const nodes = q<HTMLButtonElement>('[data-node],[data-strip-node]');
  const decor = q<SVGElement>('[data-at]').map((el) => ({ el, at: Number(el.getAttribute('data-at')), on: false }));
  const hl = root.querySelector<SVGPathElement>('[data-z="hl"]')!;
  const ripple = root.querySelector<SVGCircleElement>('[data-z="ripple"]')!;
  const rippleR = Number(ripple?.getAttribute('r') ?? 0);
  const movie = quality !== 'reduced' && quality !== 'lite';

  // measured once
  const L = typeof base.getTotalLength === 'function' ? base.getTotalLength() || geom.total : geom.total;
  const hasDom = typeof act.getPointAtLength === 'function';
  const point = (len: number) => {
    if (hasDom) {
      try {
        return act.getPointAtLength(Math.min(L, Math.max(0, len)));
      } catch {
        /* fall through */
      }
    }
    return geom.at((len / L) * geom.total);
  };
  for (const p of [act, sweepEl, hl]) {
    p.style.strokeDasharray = `${L}`;
    p.style.strokeDashoffset = `${L}`;
  }
  base.style.strokeDasharray = `${L}`;

  const intro = { v: 0, draw: 1 };
  let lastPos = 0;
  let lastStates = '';

  const apply = (pos: number) => {
    lastPos = pos;
    const fr = Math.max(pathFraction(pos, geom.fracs), intro.v);
    const len = fr * L;
    act.style.strokeDashoffset = `${L - len}`;
    hl.style.strokeDashoffset = `${L - len}`;
    const pt = point(len);
    marker.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
    trail.forEach((c, i) => {
      const tp = point(Math.max(0, len - (i + 1) * L * 0.014));
      c.setAttribute('cx', tp.x.toFixed(1));
      c.setAttribute('cy', tp.y.toFixed(1));
      c.setAttribute('opacity', len > 2 ? String(0.7 - i * 0.11) : '0');
    });
    const states = nodeStates(pos);
    const key = states.join();
    if (key !== lastStates) {
      const prevActive = lastStates.split(',').indexOf('active');
      lastStates = key;
      nodes.forEach((n, i) => (n.dataset.state = states[i]));
      const now = states.indexOf('active');
      if (movie && ripple && now !== prevActive && prevActive !== -1) {
        const nd = geom.nodes[now];
        gsap.fromTo(ripple, { attr: { cx: nd.x, cy: nd.y, r: rippleR * 0.7 }, opacity: 0.45 }, { attr: { r: rippleR * 1.6 }, opacity: 0, duration: 0.7, ease: 'power2.out', overwrite: true });
      }
    }
    for (const d of decor) {
      const on = fr >= d.at - 0.002;
      if (on !== d.on) {
        d.on = on;
        d.el.classList.toggle('on', on);
      }
    }
  };

  const introduce = () => {
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
    const lis = q<HTMLElement>('.zr-nodes li');
    base.style.strokeDashoffset = `${L}`;
    tl.to(base, { strokeDashoffset: 0, duration: 0.75, ease: 'power2.inOut' }, 0.4)
      .from(decor.map((d) => d.el), { opacity: 0, duration: 0.6, stagger: 0.02, clearProps: 'opacity' }, 0.6)
      .from(lis, { opacity: 0, scale: 0.6, duration: 0.4, stagger: 0.12, ease: 'back.out(1.5)', clearProps: 'transform,opacity' }, 0.7)
      // a short pass of light shows the direction of the journey, then settles on the first milestone
      .to(intro, { v: 0.3, duration: 0.55, ease: 'power2.inOut', onUpdate: () => apply(lastPos) }, 1.1)
      .to(intro, { v: 0, duration: 0.5, ease: 'power2.inOut', onUpdate: () => apply(lastPos) }, 1.7);
    return tl;
  };

  const sweep = () => {
    if (!movie) return;
    sweepEl.style.strokeDasharray = `${L * 0.22} ${L * 2}`;
    gsap.fromTo(sweepEl, { strokeDashoffset: L * 0.22, opacity: 1 }, { strokeDashoffset: -L, duration: 1.4, ease: 'power2.inOut', onComplete: () => void (sweepEl.style.opacity = '0') });
  };

  apply(0);
  return {
    apply,
    introduce,
    sweep,
    dispose: () => {
      gsap.killTweensOf([intro, sweepEl, base, ...nodes.map((n) => n.parentElement)]);
    },
  };
}
