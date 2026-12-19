export type Quality = 'high' | 'balanced' | 'lite' | 'reduced';

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Adaptive motion quality. Uses only passive signals (no permissions):
 * reduced-motion preference, Save-Data, network type, CPU cores, memory and screen size.
 */
export function detectQuality(setting: 'auto' | 'high' | 'balanced' | 'lite' = 'auto'): Quality {
  if (prefersReducedMotion()) return 'reduced';
  const forced = new URLSearchParams(location.search).get('motion');
  if (forced === 'high' || forced === 'balanced' || forced === 'lite' || forced === 'reduced') return forced;
  if (setting !== 'auto') return setting;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  if (nav.connection?.saveData) return 'lite';
  const et = nav.connection?.effectiveType;
  if (et === 'slow-2g' || et === '2g') return 'lite';
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 4;
  if (cores <= 2 || mem <= 1) return 'lite';
  if (cores <= 4 || mem <= 2 || et === '3g') return 'balanced';
  return 'high';
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
