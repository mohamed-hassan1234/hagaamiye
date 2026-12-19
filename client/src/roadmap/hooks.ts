import { useEffect, useState } from 'react';
import type { SceneModule } from './sceneRunner';

export function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;
  const [m, setM] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}

export const useReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)');

/** Each value's illustrations are a separate chunk, loaded only for that value's page. */
const LOADERS: Record<string, () => Promise<{ default: SceneModule }>> = {
  midnimo: () => import('./scenes/midnimo'),
  horumar: () => import('./scenes/horumar'),
  hoggaan: () => import('./scenes/hoggaan'),
  cadaalad: () => import('./scenes/cadaalad'),
};

export function useSceneModule(slug: string): SceneModule | null {
  const [state, setState] = useState<{ slug: string; mod: SceneModule } | null>(null);
  useEffect(() => {
    let live = true;
    const load = LOADERS[slug] ?? LOADERS.midnimo;
    void load().then((m) => live && setState({ slug, mod: m.default }));
    return () => {
      live = false;
    };
  }, [slug]);
  return state && state.slug === slug ? state.mod : null;
}

const KEY = 'zk_roadmap_done';
export function readDone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
/** Local only: which journeys this browser has finished. Never sent anywhere and never a vote. */
export function markDone(slug: string): string[] {
  const all = new Set(readDone());
  all.add(slug);
  const out = [...all];
  try {
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch {
    /* private mode */
  }
  return out;
}
