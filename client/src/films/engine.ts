import { gsap } from 'gsap';
import type { ComponentType } from 'react';
import { applyPose, bindRig, BASE_POSE, POSES, walkDistance, type Pose, type Rig } from './rig';

/**
 * Declarative scene scripts. `at` and `d` are fractions of the scene's duration, so an editor can
 * lengthen or shorten a scene in the CMS and every action keeps its place in the story.
 */
export type Fx = 'fade' | 'pop' | 'rise' | 'drop' | 'draw' | 'grow' | 'growX' | 'out' | 'pulse' | 'spin' | 'float' | 'glow';
export type Gesture = 'wave' | 'nod' | 'talk' | 'cheer' | 'clap';
export type Act =
  | { at: number; d?: number; who: string; walk: number; ease?: string }
  | { at: number; d?: number; who: string; pose: keyof typeof POSES | Partial<Pose>; ease?: string }
  | { at: number; d?: number; who: string; gesture: Gesture; times?: number }
  | { at: number; d?: number; el: string; fx: Fx; stagger?: number; ease?: string }
  | { at: number; d?: number; el: string; to: gsap.TweenVars };

export interface ArtworkProps {
  name: string;
  number: number;
  line: string;
}

export interface FilmModule {
  /** Every scene's artwork; each scene is a `<g data-scene="key">` (see `Scene`). */
  Artwork: ComponentType<ArtworkProps>;
  /** Cast per scene: student id → initial pose. */
  cast: Record<string, Record<string, Partial<Pose>>>;
  scripts: Record<string, Act[]>;
}

export interface SceneSpec {
  key: string;
  duration: number;
}

export interface BuiltFilm {
  tl: gsap.core.Timeline;
  starts: number[];
  total: number;
  sceneAt: (t: number) => number;
  render: () => void;
  dispose: () => void;
}

const sel = (scope: Element, key: string) => Array.from(scope.querySelectorAll<SVGElement>(`[data-k~="${key}"]`));

export interface FilmCallbacks {
  onScene?: (i: number) => void;
  onTick?: (t: number) => void;
  onComplete?: () => void;
}

export function buildFilm(svg: SVGSVGElement, mod: FilmModule, scenes: SceneSpec[], cb: FilmCallbacks = {}): BuiltFilm {
  const tl = gsap.timeline({ paused: true });
  const rigs: Rig[] = [];
  const starts: number[] = [];
  const groups: (SVGGElement | null)[] = [];
  let t = 0;

  for (const sc of scenes) {
    starts.push(t);
    const g = svg.querySelector<SVGGElement>(`[data-scene="${sc.key}"]`);
    groups.push(g);
    const D = sc.duration;
    if (g) {
      const sceneRigs = new Map<string, Rig>();
      for (const [id, init] of Object.entries(mod.cast[sc.key] ?? {})) {
        const r = bindRig(g, id, sc.key, init);
        if (r) {
          sceneRigs.set(id, r);
          rigs.push(r);
          applyPose(r);
        }
      }
      // slow camera push gives every scene a little cinematic movement
      const cam = g.querySelector('[data-cam]');
      if (cam) tl.fromTo(cam, { scale: 1, svgOrigin: '500 420' }, { scale: 1.045, svgOrigin: '500 420', duration: D, ease: 'none', immediateRender: true }, t);
      addActs(tl, g, mod.scripts[sc.key] ?? [], t, D, sceneRigs);
    }
    t += D;
  }
  tl.set({}, {}, t); // make the timeline end exactly at the last scene's end
  const total = t;

  const sceneAt = (time: number) => {
    let i = 0;
    for (let k = 0; k < starts.length; k++) if (time >= starts[k] - 1e-6) i = k;
    return i;
  };

  const all = Array.from(svg.querySelectorAll<SVGGElement>('[data-scene]'));
  let shown = -2;
  const render = () => {
    const i = Math.min(sceneAt(tl.time()), scenes.length - 1);
    if (i !== shown) {
      all.forEach((el) => (el.style.display = 'none'));
      if (groups[i]) groups[i]!.style.display = '';
      shown = i;
      cb.onScene?.(i);
    }
    const key = scenes[i]?.key;
    for (const r of rigs) if (r.scene === key) applyPose(r);
    cb.onTick?.(tl.time());
  };
  tl.eventCallback('onUpdate', render);
  tl.eventCallback('onComplete', () => cb.onComplete?.());
  render();

  return {
    tl,
    starts,
    total,
    sceneAt,
    render,
    dispose: () => {
      tl.eventCallback('onUpdate', null);
      tl.eventCallback('onComplete', null);
      tl.kill();
    },
  };
}

export function addActs(tl: gsap.core.Timeline, scope: Element, acts: Act[], t0: number, D: number, rigs: Map<string, Rig>) {
  // the planned pose of every character is tracked while the script is read, so each tween can be a
  // deterministic fromTo (identical frames when seeking in any direction)
  const plan = new Map<string, Pose>();
  rigs.forEach((r, id) => plan.set(id, { ...r.pose }));
  const sorted = [...acts].sort((a, b) => a.at - b.at);

  for (const a of sorted) {
    const at = t0 + a.at * D;
    const dur = Math.max(0.05, (a.d ?? 0.15) * D);

    if ('who' in a) {
      const r = rigs.get(a.who);
      const p = plan.get(a.who);
      if (!r || !p) continue;
      if ('walk' in a) {
        const dist = a.walk - p.x;
        const face = dist === 0 ? p.face : Math.sign(dist);
        const cycles = Math.abs(dist) / walkDistance(p.s);
        const from = { x: p.x, ph: 0 };
        const to = { x: a.walk, ph: cycles * Math.PI * 2 };
        tl.set(r.pose, { face }, at);
        tl.fromTo(r.pose, { w: 0 }, { w: 1, duration: Math.min(0.25, dur / 4), ease: 'power1.out', immediateRender: false }, at);
        tl.fromTo(r.pose, from, { ...to, duration: dur, ease: 'none', immediateRender: false }, at);
        tl.fromTo(r.pose, { w: 1 }, { w: 0, duration: Math.min(0.25, dur / 4), ease: 'power1.in', immediateRender: false }, at + dur - Math.min(0.25, dur / 4));
        tl.set(r.pose, { ph: 0 }, at + dur);
        Object.assign(p, { x: a.walk, face, ph: 0, w: 0 });
      } else if ('pose' in a) {
        const target = typeof a.pose === 'string' ? POSES[a.pose] : a.pose;
        const from: Record<string, number> = {};
        const to: Record<string, number> = {};
        for (const [k, v] of Object.entries(target)) {
          from[k] = (p as unknown as Record<string, number>)[k] ?? (BASE_POSE as unknown as Record<string, number>)[k];
          to[k] = v as number;
        }
        if (to.face !== undefined) {
          tl.set(r.pose, { face: to.face }, at);
          delete from.face;
          delete to.face;
        }
        tl.fromTo(r.pose, from, { ...to, duration: dur, ease: a.ease ?? 'power2.inOut', immediateRender: false }, at);
        Object.assign(p, target);
      } else if ('gesture' in a) {
        const n = a.times ?? 2;
        const step = dur / (n * 2);
        const g = gestureFrames(a.gesture, p);
        for (let i = 0; i < n * 2; i++) {
          const fromF = i === 0 ? g.base : i % 2 ? g.a : g.b;
          const toF = i === n * 2 - 1 ? g.base : i % 2 ? g.b : g.a;
          tl.fromTo(r.pose, { ...fromF }, { ...toF, duration: step, ease: 'sine.inOut', immediateRender: false }, at + i * step);
        }
      }
      continue;
    }

    const els = sel(scope, a.el);
    if (!els.length) continue;
    if ('to' in a) {
      tl.to(els, { duration: dur, ease: 'power2.inOut', ...a.to }, at);
      continue;
    }
    const st = a.stagger ? a.stagger * D : 0;
    const ease = a.ease;
    switch (a.fx) {
      case 'fade':
        tl.fromTo(els, { opacity: 0 }, { opacity: 1, duration: dur, stagger: st, ease: ease ?? 'power1.out' }, at);
        break;
      case 'pop':
        tl.fromTo(els, { opacity: 0, scale: 0.2, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: dur, stagger: st, ease: ease ?? 'back.out(1.8)' }, at);
        break;
      case 'rise':
        tl.fromTo(els, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: dur, stagger: st, ease: ease ?? 'power3.out' }, at);
        break;
      case 'drop':
        tl.fromTo(els, { opacity: 0, y: -40 }, { opacity: 1, y: 0, duration: dur, stagger: st, ease: ease ?? 'bounce.out' }, at);
        break;
      case 'draw':
        tl.fromTo(els, { strokeDashoffset: 100, opacity: 1 }, { strokeDashoffset: 0, duration: dur, stagger: st, ease: ease ?? 'power2.inOut' }, at);
        break;
      case 'grow':
        tl.fromTo(els, { scaleY: 0, opacity: 1, transformOrigin: '50% 100%' }, { scaleY: 1, duration: dur, stagger: st, ease: ease ?? 'power3.out' }, at);
        break;
      case 'growX':
        tl.fromTo(els, { scaleX: 0, opacity: 1, transformOrigin: '0% 50%' }, { scaleX: 1, duration: dur, stagger: st, ease: ease ?? 'power3.out' }, at);
        break;
      case 'out':
        tl.to(els, { opacity: 0, duration: dur, stagger: st, ease: ease ?? 'power1.in' }, at);
        break;
      case 'pulse':
        tl.to(els, { scale: 1.14, transformOrigin: '50% 50%', duration: dur / 2, yoyo: true, repeat: 1, stagger: st, ease: 'sine.inOut' }, at);
        break;
      case 'spin':
        tl.to(els, { rotation: '+=180', transformOrigin: '50% 50%', duration: dur, stagger: st, ease: ease ?? 'none' }, at);
        break;
      case 'float':
        tl.to(els, { y: '-=10', duration: dur / 2, yoyo: true, repeat: 1, stagger: st, ease: 'sine.inOut' }, at);
        break;
      case 'glow':
        tl.fromTo(els, { opacity: 0 }, { opacity: 1, duration: dur / 2, yoyo: true, repeat: 1, stagger: st, ease: 'sine.inOut' }, at);
        break;
    }
  }
}

function gestureFrames(g: Gesture, p: Pose) {
  const base = { aRu: p.aRu, aRl: p.aRl, aLu: p.aLu, aLl: p.aLl, head: p.head };
  switch (g) {
    case 'wave':
      return { base, a: { ...base, aRu: -150, aRl: -40 }, b: { ...base, aRu: -150, aRl: 10 } };
    case 'nod':
      return { base, a: { ...base, head: 12 }, b: { ...base, head: -2 } };
    case 'talk':
      return { base, a: { ...base, aRu: -60, aRl: -50, head: -4 }, b: { ...base, aRu: -40, aRl: -70, head: 2 } };
    case 'cheer':
      return { base, a: { ...base, aRu: -165, aRl: -10, aLu: -155, aLl: -10 }, b: { ...base, aRu: -140, aRl: -30, aLu: -130, aLl: -30 } };
    case 'clap':
      return { base, a: { ...base, aRu: -70, aRl: -60, aLu: -60, aLl: -70 }, b: { ...base, aRu: -55, aRl: -80, aLu: -50, aLl: -85 } };
  }
}
