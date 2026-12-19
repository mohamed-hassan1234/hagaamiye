/**
 * The Living Z: pure geometry. A Z is built from five normalised waypoints with rounded corners at the
 * upper-right and lower-left turns. Lengths are measured once (flattened polyline, cached) so that
 * milestone positions are fractions of the real path; the browser's getTotalLength/getPointAtLength are
 * used at run time for the stroke and the marker, scaled by these fractions.
 */
export interface Pt {
  x: number;
  y: number;
}

export const Z_POINTS: Pt[] = [
  { x: 0.2, y: 0.14 },
  { x: 0.8, y: 0.14 },
  { x: 0.5, y: 0.5 },
  { x: 0.2, y: 0.86 },
  { x: 0.8, y: 0.86 },
];

export interface ZGeometry {
  w: number;
  h: number;
  d: string;
  total: number;
  /** Length along the path of each milestone. */
  marks: number[];
  /** Same, as a 0–1 fraction of the path. */
  fracs: number[];
  /** Milestone coordinates in viewBox units (on the drawn path). */
  nodes: Pt[];
  at: (len: number) => Pt & { angle: number };
}

const cache = new Map<string, ZGeometry>();

const f = (n: number) => Math.round(n * 100) / 100;

/**
 * One analytic centreline: top bar → circular arc → straight diagonal → circular arc → bottom bar.
 * - Both bars are exactly horizontal and the same length; the figure is symmetric under a 180° rotation.
 * - The two turns are true circular arcs of equal radius, tangent to the bar and to the diagonal (no kinks).
 * - The vertices are pushed outwards so that the outermost points of the two arcs sit on the same verticals as the
 *   bar ends (x = xL / xR), which makes the Z read as a clean rectangle-bounded letter.
 * - Milestones 2 and 4 sit on the outermost point of each arc, 3 at the centre, 1 and 5 at the bar ends.
 */
export function buildZ(w: number, h: number, radius = 0.09): ZGeometry {
  const key = `${w}x${h}x${radius}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const xL = Z_POINTS[0].x * w;
  const xR = Z_POINTS[1].x * w;
  const yT = Z_POINTS[0].y * h;
  const yB = Z_POINTS[3].y * h;
  const r = radius * Math.min(w, h);

  // find the vertex x (vx) so that the arc's rightmost point lands on xR
  let vx = xR;
  let theta = 0;
  let T = 0;
  for (let i = 0; i < 12; i++) {
    const v = { x: w - 2 * vx, y: yB - yT }; // vertex P1 -> P3 (P3 = P1 rotated 180° about the centre)
    const L = Math.hypot(v.x, v.y);
    theta = Math.acos(Math.min(1, Math.max(-1, -v.x / L))); // interior angle between "back along the bar" (-1,0) and the diagonal
    T = r / Math.tan(theta / 2);
    const bis = { x: -1 + v.x / L, y: v.y / L };
    const bl = Math.hypot(bis.x, bis.y);
    const d = r / Math.sin(theta / 2);
    const cx = vx + (bis.x / bl) * d; // arc centre
    const next = xR - (cx + r - vx); // vertex x such that cx + r == xR
    if (Math.abs(next - vx) < 0.01) break;
    vx = next;
  }
  const vxL = w - vx; // mirrored vertex of the lower-left turn
  const dir = { x: (vxL - vx) / Math.hypot(vxL - vx, yB - yT), y: (yB - yT) / Math.hypot(vxL - vx, yB - yT) };
  const turn = Math.PI - theta; // angle the path turns through in each arc
  const arcLen = r * turn;

  const P1 = { x: vx, y: yT };
  const P3 = { x: vxL, y: yB };
  const e1 = { x: P1.x - T, y: yT }; // top arc entry
  const x1 = { x: P1.x + dir.x * T, y: P1.y + dir.y * T }; // top arc exit (on the diagonal)
  const e3 = { x: P3.x - dir.x * T, y: P3.y - dir.y * T }; // bottom arc entry
  const x3 = { x: P3.x + T, y: yB }; // bottom arc exit
  const start = { x: xL, y: yT };
  const end = { x: xR, y: yB };

  const d =
    `M${f(start.x)} ${f(start.y)} L${f(e1.x)} ${f(e1.y)} A${f(r)} ${f(r)} 0 0 1 ${f(x1.x)} ${f(x1.y)} ` +
    `L${f(e3.x)} ${f(e3.y)} A${f(r)} ${f(r)} 0 0 0 ${f(x3.x)} ${f(x3.y)} L${f(end.x)} ${f(end.y)}`;

  // pieces with cumulative lengths
  const barTop = e1.x - start.x;
  const diag = Math.hypot(e3.x - x1.x, e3.y - x1.y);
  const barBot = end.x - x3.x;
  const c1 = barTop;
  const c2 = c1 + arcLen;
  const c3 = c2 + diag;
  const c4 = c3 + arcLen;
  const total = c4 + barBot;
  // arc centres
  const ctr1 = { x: e1.x, y: yT + r };
  const ctr3 = { x: x3.x, y: yB - r };
  const marks = [0, 0, (c2 + c3) / 2, c3 + (turn - Math.PI / 2) * r, total];
  marks[1] = c1 + (Math.PI / 2) * r; // outermost point of the upper arc

  const at = (len: number) => {
    const L = Math.min(total, Math.max(0, len));
    if (L <= c1) return { x: start.x + L, y: yT, angle: 0 };
    if (L <= c2) {
      const phi = (L - c1) / r; // sweep from the top of the circle, clockwise
      return { x: ctr1.x + r * Math.sin(phi), y: ctr1.y - r * Math.cos(phi), angle: (phi * 180) / Math.PI };
    }
    if (L <= c3) {
      const t = L - c2;
      return { x: x1.x + dir.x * t, y: x1.y + dir.y * t, angle: (Math.atan2(dir.y, dir.x) * 180) / Math.PI };
    }
    if (L <= c4) {
      const phi = (L - c3) / r; // counter-clockwise, starting heading along the diagonal
      const a0 = Math.atan2(dir.y, dir.x);
      const heading = a0 - phi; // screen coordinates: turning left reduces the heading angle
      // centre lies to the left of travel: rotate heading by -90°
      const cx = e3.x + Math.sin(a0) * r;
      const cy = e3.y - Math.cos(a0) * r;
      return { x: cx - Math.sin(heading) * r, y: cy + Math.cos(heading) * r, angle: (heading * 180) / Math.PI };
    }
    return { x: x3.x + (L - c4), y: yB, angle: 0 };
  };

  const g: ZGeometry = { w, h, d, total, marks, fracs: marks.map((m) => m / total), nodes: marks.map((m) => at(m)), at };
  cache.set(key, g);
  return g;
}

/**
 * Scroll → journey position. `anchors[i]` is the scroll offset at which stage i is centred. Returns a float
 * 0…n-1 (the stage index with the fraction towards the next stage).
 */
export function stagePosition(y: number, anchors: number[]): number {
  const n = anchors.length;
  if (n === 0) return 0;
  if (y <= anchors[0]) return 0;
  if (y >= anchors[n - 1]) return n - 1;
  let i = 0;
  while (i < n - 2 && y > anchors[i + 1]) i++;
  const span = anchors[i + 1] - anchors[i] || 1;
  return i + (y - anchors[i]) / span;
}

/** Position along the path (0–1 fraction) for a journey position. */
export function pathFraction(pos: number, fracs: number[]): number {
  const n = fracs.length;
  const p = Math.min(n - 1, Math.max(0, pos));
  const i = Math.min(n - 2, Math.floor(p));
  return fracs[i] + (fracs[i + 1] - fracs[i]) * (p - i);
}

export type NodeState = 'inactive' | 'approaching' | 'active' | 'completed';

/** State of every milestone for a journey position (the nearest stage is active). */
export function nodeStates(pos: number, n = 5): NodeState[] {
  const active = Math.min(n - 1, Math.max(0, Math.round(pos)));
  return Array.from({ length: n }, (_, i) => {
    if (i === active) return 'active';
    if (i < active) return 'completed';
    if (i === active + 1 && pos > active + 0.1) return 'approaching';
    return 'inactive';
  });
}

/** Dedicated Z designs per size class (viewBox, corner radius, ribbon width in viewBox units). */
export type ZSize = 'desktop' | 'tablet' | 'mobile' | 'compact';
export const Z_SIZES: Record<ZSize, { w: number; h: number; radius: number; ribbon: number }> = {
  desktop: { w: 1100, h: 700, radius: 0.085, ribbon: 46 },
  tablet: { w: 760, h: 620, radius: 0.095, ribbon: 36 },
  mobile: { w: 360, h: 340, radius: 0.09, ribbon: 26 },
  compact: { w: 320, h: 310, radius: 0.09, ribbon: 24 },
};
export const zFor = (size: ZSize) => buildZ(Z_SIZES[size].w, Z_SIZES[size].h, Z_SIZES[size].radius);
