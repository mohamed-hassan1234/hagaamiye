import { gsap } from 'gsap';
import { addActs, type Act } from '../films/engine';
import { applyPose, bindRig, type Pose, type Rig } from '../films/rig';
import type { ComponentType } from 'react';

export type Q = (key: string) => SVGElement[];

export interface SceneDef {
  Art: ComponentType;
  /** Characters of the scene and their starting poses. */
  cast: Record<string, Partial<Pose>>;
  /** Declarative script; `at` and `d` are fractions of `dur`. */
  script: Act[];
  /** Hand-written tweens (pivots, physics) placed on the same timeline. Times are seconds. */
  extra?: (tl: gsap.core.Timeline, q: Q, dur: number) => void;
  dur: number;
}

export interface SceneModule {
  scenes: SceneDef[];
}

export interface BuiltScene {
  tl: gsap.core.Timeline;
  dispose: () => void;
}

/**
 * Builds the timeline of one scene. The timeline is built paused at its start; the roadmap plays it once when the
 * stage becomes active and leaves it at its finished frame afterwards.
 */
export function buildScene(svg: SVGSVGElement, def: SceneDef, speed = 1): BuiltScene {
  const tl = gsap.timeline({ paused: true });
  const rigs = new Map<string, Rig>();
  for (const [id, init] of Object.entries(def.cast)) {
    const r = bindRig(svg, id, 's', init);
    if (r) {
      rigs.set(id, r);
      applyPose(r);
    }
  }
  const dur = def.dur / speed;
  addActs(tl, svg, def.script, 0, dur, rigs);
  const q: Q = (key) => Array.from(svg.querySelectorAll<SVGElement>(`[data-k~="${key}"]`));
  def.extra?.(tl, q, dur);
  tl.set({}, {}, dur);
  const render = () => rigs.forEach((r) => applyPose(r));
  tl.eventCallback('onUpdate', render);
  tl.progress(0, false);
  render();
  return {
    tl,
    dispose: () => {
      tl.eventCallback('onUpdate', null);
      tl.kill();
    },
  };
}

/**
 * Tweens a number through `keys` (sine-eased, equal spans) and hands every value to `set`; used for pivots
 * (compass needle, balance beam) whose transform is written directly so the pivot point is exact.
 */
export function swing(tl: gsap.core.Timeline, keys: number[], at: number, dur: number, set: (a: number) => void, ease = 'sine.inOut') {
  const o = { a: keys[0] };
  set(keys[0]);
  const span = dur / (keys.length - 1);
  for (let i = 1; i < keys.length; i++) {
    tl.fromTo(o, { a: keys[i - 1] }, { a: keys[i], duration: span, ease, immediateRender: false, onUpdate: () => set(o.a) }, at + (i - 1) * span);
  }
}

export const rotAround = (el: Element | undefined, cx: number, cy: number) => (a: number) => el?.setAttribute('transform', `rotate(${a.toFixed(2)} ${cx} ${cy})`);

/** Setter for the balance scale built by `Scale`: the beam rotates about its pivot and both pans hang from the ends. */
export function scaleSetter(q: Q, cx: number, cy: number, arm: number) {
  const beam = q('sc-beam')[0];
  const pl = q('sc-panL')[0];
  const pr = q('sc-panR')[0];
  return (a: number) => {
    const r = (a * Math.PI) / 180;
    const dx = arm * (Math.cos(r) - 1);
    const dy = arm * Math.sin(r);
    beam?.setAttribute('transform', `rotate(${a.toFixed(2)} ${cx} ${cy})`);
    pr?.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`);
    pl?.setAttribute('transform', `translate(${(-dx).toFixed(2)} ${(-dy).toFixed(2)})`);
  };
}
