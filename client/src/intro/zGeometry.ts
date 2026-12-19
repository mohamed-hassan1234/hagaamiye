/**
 * Geometry for the Z reveal. Everything lives in an 800×1000 viewBox (the portrait's 4:5 frame).
 * The Z is a stroked centre-line (P0→P1→P2→P3); its outline, the portrait mask and the
 * flowing "strands" are all derived from the same line so every stage stays aligned.
 */
export type Pt = [number, number];

export const VB_W = 800;
export const VB_H = 1000;
export const Z_WIDTH = 112;

export function buildZ(focalX = 53, focalY = 26) {
  // Place the top bar across the eyes (just above the face focal point) so the face reads in the preview.
  const cx = Math.min(470, Math.max(330, (focalX / 100) * VB_W - 10));
  const top = Math.min(360, Math.max(190, (focalY / 100) * VB_H - 12));
  const half = 215;
  const bottom = top + 520;
  const pts: Pt[] = [
    [cx - half, top],
    [cx + half, top],
    [cx - half, bottom],
    [cx + half, bottom],
  ];
  const d = `M${pts.map((p) => p.join(' ')).join(' L')}`;
  const center: Pt = [cx, (top + bottom) / 2];
  return { pts, d, center, width: Z_WIDTH };
}

const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const len = (a: Pt) => Math.hypot(a[0], a[1]);
const norm = (a: Pt): Pt => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
const normal = (a: Pt, b: Pt): Pt => {
  const [dx, dy] = norm(sub(b, a));
  return [-dy, dx];
};

/** Parallel offset of an open polyline with mitred joins. */
export function offsetPolyline(pts: Pt[], o: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) {
      const n = normal(pts[0], pts[1]);
      out.push([pts[0][0] + n[0] * o, pts[0][1] + n[1] * o]);
    } else if (i === pts.length - 1) {
      const n = normal(pts[i - 1], pts[i]);
      out.push([pts[i][0] + n[0] * o, pts[i][1] + n[1] * o]);
    } else {
      const n1 = normal(pts[i - 1], pts[i]);
      const n2 = normal(pts[i], pts[i + 1]);
      const dot = n1[0] * n2[0] + n1[1] * n2[1];
      const k = 1 / Math.max(0.35, 1 + dot);
      out.push([pts[i][0] + (n1[0] + n2[0]) * k * o, pts[i][1] + (n1[1] + n2[1]) * k * o]);
    }
  }
  return out;
}

/** Uniform arc-length sampling of a polyline into n points. */
export function samplePolyline(pts: Pt[], n: number): Pt[] {
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = len(sub(pts[i], pts[i - 1]));
    segs.push(l);
    total += l;
  }
  const out: Pt[] = [];
  for (let j = 0; j < n; j++) {
    let s = (j / (n - 1)) * total;
    let k = 0;
    while (k < segs.length - 1 && s > segs[k]) {
      s -= segs[k];
      k++;
    }
    const t = segs[k] ? Math.min(1, s / segs[k]) : 0;
    out.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t]);
  }
  return out;
}

/** Arch frame (rounded dome on top) — the same silhouette the vision page uses. */
export const ARCH = { x0: 40, x1: 760, top: 40, bottom: 1000, r: 360 };
export function archPath(inset = 0) {
  const { x0, x1, bottom, r } = ARCH;
  const a = x0 + inset;
  const b = x1 - inset;
  const rr = r - inset;
  const cy = ARCH.top + r;
  return `M${a} ${bottom} L${a} ${cy} A${rr} ${rr} 0 0 1 ${b} ${cy} L${b} ${bottom} Z`;
}

/** Points along the dome contour, pushed outward by `off` (used for the strands' final resting place). */
export function archContour(off: number, n: number, span = 0.82): Pt[] {
  const cx = (ARCH.x0 + ARCH.x1) / 2;
  const cy = ARCH.top + ARCH.r;
  const r = ARCH.r + off;
  const out: Pt[] = [];
  // from lower-left, over the dome, to lower-right; straight sides below the dome
  const sideLen = 260 * span;
  const arcLen = Math.PI * r;
  const total = sideLen * 2 + arcLen;
  for (let j = 0; j < n; j++) {
    const s = (j / (n - 1)) * total;
    if (s < sideLen) out.push([cx - r, cy + sideLen - s]);
    else if (s < sideLen + arcLen) {
      const a = Math.PI - ((s - sideLen) / arcLen) * Math.PI;
      out.push([cx + Math.cos(a) * r, cy - Math.sin(a) * r]);
    } else out.push([cx + r, cy + (s - sideLen - arcLen)]);
  }
  return out;
}

export function toPath(pts: Pt[]) {
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) d += `L${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
  return d;
}

/* ---------------- V3: the question mark ---------------- */
/**
 * Centre-line of the custom question mark (hook + descending stem) and its dot, in the same viewBox.
 * The hook starts lower-left, arcs over the top and descends into the stem, so it maps naturally onto
 * the Z: hook → top bar, stem → diagonal, dot → traces the bottom bar.
 */
export function buildQuestion(cx = 400, cy = 330, r = 105) {
  const pts: Pt[] = [];
  const a0 = (160 * Math.PI) / 180;
  const a1 = (395 * Math.PI) / 180;
  for (let i = 0; i <= 48; i++) {
    const a = a0 + ((a1 - a0) * i) / 48;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  const [ex, ey] = pts[pts.length - 1];
  const tan: Pt = [-Math.sin(a1), Math.cos(a1)];
  const c1: Pt = [ex + tan[0] * 50, ey + tan[1] * 50];
  const end: Pt = [cx + 2, cy + 230];
  const c2: Pt = [end[0], end[1] - 60];
  for (let i = 1; i <= 24; i++) {
    const t = i / 24;
    const u = 1 - t;
    pts.push([
      u * u * u * ex + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * end[0],
      u * u * u * ey + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * end[1],
    ]);
  }
  const dot: Pt = [end[0], end[1] + 80];
  return { pts, dot, width: 58, d: toPath(pts) };
}

/** Linear interpolation between two equally sampled polylines. */
export function lerpPts(a: Pt[], b: Pt[], t: number): Pt[] {
  return a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
}

/** Smooth harmonic voice-wave height at x∈[0,1] (tapered by an envelope). Deterministic: no randomness. */
export function voiceWave(x: number, time: number, k: { a: number; f: number; p: number; s: number }) {
  const env = Math.pow(Math.sin(Math.PI * x), 1.6);
  return (
    env *
    k.a *
    (0.62 * Math.sin(2 * Math.PI * k.f * x + k.p + time * k.s) +
      0.28 * Math.sin(2 * Math.PI * (k.f * 2.1) * x - k.p * 0.7 - time * k.s * 1.35) +
      0.1 * Math.sin(2 * Math.PI * (k.f * 3.7) * x + k.p * 1.9 + time * k.s * 0.6))
  );
}
