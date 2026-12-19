/**
 * Articulated 2D student character for the campaign films.
 *
 * Joints are nested SVG groups so every limb rotates around its real pivot (hip → knee → ankle,
 * shoulder → elbow → hand, neck → head). The character is drawn facing right; `face: -1` mirrors it.
 * Poses are plain number objects tweened by GSAP; `applyPose` writes them to the DOM, so seeking the
 * film timeline backwards or forwards always produces the same frame.
 */

export interface Look {
  kind: 'f' | 'm';
  skin: string;
  top: string; // dress / abaya or shirt
  bottom: string; // trousers (m) or under-dress (f)
  scarf: string; // hijab (f) or hair (m)
  shoe: string;
  bag?: string;
}

export const SKIN = ['#8A5636', '#A06B47', '#6E422A', '#94603F', '#5E3823'];

export const LOOKS: Record<string, Look> = {
  amina: { kind: 'f', skin: SKIN[0], top: '#075B38', bottom: '#063D2C', scarf: '#1F2A44', shoe: '#2B2B2B', bag: '#D7B66B' },
  hodan: { kind: 'f', skin: SKIN[1], top: '#2B4C7E', bottom: '#1E3558', scarf: '#E9F8F0', shoe: '#3A2A20' },
  sagal: { kind: 'f', skin: SKIN[2], top: '#7B2E3A', bottom: '#5B1F29', scarf: '#D7B66B', shoe: '#2B2B2B' },
  ifrah: { kind: 'f', skin: SKIN[3], top: '#3E4A3D', bottom: '#2C362B', scarf: '#109C55', shoe: '#2B2B2B', bag: '#28A5D5' },
  abdi: { kind: 'm', skin: SKIN[2], top: '#F4F7F5', bottom: '#2A3B4D', scarf: '#1B1B1B', shoe: '#3A2A20', bag: '#109C55' },
  yusuf: { kind: 'm', skin: SKIN[0], top: '#28A5D5', bottom: '#263238', scarf: '#151515', shoe: '#222' },
  omar: { kind: 'm', skin: SKIN[4], top: '#D7B66B', bottom: '#3B3A36', scarf: '#121212', shoe: '#2B2B2B' },
  khalid: { kind: 'm', skin: SKIN[1], top: '#109C55', bottom: '#2A3B4D', scarf: '#1A1A1A', shoe: '#3A2A20', bag: '#7B2E3A' },
};

export interface Pose {
  x: number;
  y: number; // ground line under the feet
  s: number;
  face: number; // 1 right, -1 left
  o: number;
  ph: number; // walk phase (radians)
  w: number; // walk blend 0–1
  lean: number;
  head: number;
  aLu: number;
  aLl: number;
  aRu: number;
  aRl: number;
  lLu: number;
  lLl: number;
  lRu: number;
  lRl: number;
  lift: number; // vertical offset (stairs, jumps)
}

export const BASE_POSE: Pose = { x: 0, y: 560, s: 1.3, face: 1, o: 1, ph: 0, w: 0, lean: 0, head: 0, aLu: 7, aLl: -10, aRu: -5, aRl: -12, lLu: 0, lLl: 0, lRu: 0, lRl: 0, lift: 0 };

/** Named poses (partial overrides). Angles in degrees; negative = forward for a right-facing figure. */
export const POSES: Record<string, Partial<Pose>> = {
  rest: { lean: 0, head: 0, aLu: 7, aLl: -10, aRu: -5, aRl: -12 },
  raise: { aRu: -168, aRl: -8, head: -8 },
  raiseBoth: { aRu: -160, aRl: -10, aLu: -150, aLl: -15, head: -10 },
  point: { aRu: -78, aRl: -6 },
  reach: { aRu: -60, aRl: -20, lean: 4 },
  hold: { aRu: -38, aRl: -78, aLu: -30, aLl: -80 },
  read: { aRu: -45, aRl: -95, aLu: -40, aLl: -95, head: 14 },
  listen: { lean: 5, head: 10, aRu: -12, aRl: -60 },
  think: { aRu: -25, aRl: -140, head: -6 },
  lookUp: { head: -14 },
  open: { aRu: -55, aRl: -30, aLu: 40, aLl: -20 },
  carry: { aRu: -70, aRl: -70, aLu: -65, aLl: -75, lean: 3 },
  hand: { aRu: -55, aRl: -5 },
};

const CYCLE = 112; // forward distance per walk cycle at scale 1
const LEG = 76; // hip → sole
const HALF_STEP = CYCLE / 4; // stance foot travels ±HALF_STEP relative to the hip
const TH_MAX = (Math.asin(HALF_STEP / LEG) * 180) / Math.PI;
export const walkDistance = (s: number) => CYCLE * s;

/**
 * Leg angles for walk phase `ph` (left leg; the right leg is half a cycle later).
 * During stance the thigh angle is solved from the body's travel, so the planted foot does not slide;
 * during swing the leg swings forward with a bent knee.
 */
export function legAngles(ph: number) {
  const u = Math.atan2(Math.sin(ph), Math.cos(ph)); // −π … π
  if (Math.abs(u) <= Math.PI / 2) {
    const rel = (u / (Math.PI / 2)) * HALF_STEP; // hip ahead of the foot by `rel`
    return { thigh: (Math.asin(rel / LEG) * 180) / Math.PI, knee: 3 };
  }
  const p = u > 0 ? (u - Math.PI / 2) / Math.PI : (u + (3 * Math.PI) / 2) / Math.PI; // swing progress 0 … 1
  return { thigh: TH_MAX * Math.cos(Math.PI * p), knee: 3 + 38 * Math.sin(Math.PI * p) };
}

export interface Rig {
  id: string;
  scene: string;
  pose: Pose;
  els: Record<string, SVGGElement>;
}

const JOINTS = ['root', 'torso', 'head', 'aLu', 'aLl', 'aRu', 'aRl', 'lLu', 'lLl', 'lRu', 'lRl'] as const;

export function bindRig(scope: Element, id: string, scene: string, init: Partial<Pose>): Rig | null {
  const root = scope.querySelector<SVGGElement>(`[data-student="${id}"]`);
  if (!root) return null;
  const els: Record<string, SVGGElement> = { root };
  for (const j of JOINTS) if (j !== 'root') els[j] = root.querySelector<SVGGElement>(`[data-j="${j}"]`)!;
  return { id, scene, pose: { ...BASE_POSE, ...init }, els };
}

const f = (n: number) => Math.round(n * 100) / 100;

export function applyPose(r: Rig) {
  const p = r.pose;
  const { els } = r;
  const w = p.w;
  const s = Math.sin(p.ph);
  // walk cycle (blended with the base pose)
  const left = legAngles(p.ph);
  const right = legAngles(p.ph + Math.PI);
  const thL = left.thigh;
  const thR = right.thigh;
  const knL = left.knee;
  const knR = right.knee;
  const bob = w * -2.4 * Math.cos(2 * p.ph);
  const mix = (a: number, b: number) => a + (b - a) * w;

  els.root.setAttribute('transform', `translate(${f(p.x)} ${f(p.y + bob - p.lift)}) scale(${f(p.face * p.s)} ${f(p.s)})`);
  els.root.style.opacity = String(p.o);
  els.torso.setAttribute('transform', `rotate(${f(p.lean + w * 3)})`);
  els.head.setAttribute('transform', `translate(0 -64) rotate(${f(p.head)})`);
  els.aLu.setAttribute('transform', `translate(-2 -56) rotate(${f(mix(p.aLu, -18 * s))})`);
  els.aLl.setAttribute('transform', `translate(0 27) rotate(${f(mix(p.aLl, -14))})`);
  els.aRu.setAttribute('transform', `translate(2 -56) rotate(${f(mix(p.aRu, 18 * s))})`);
  els.aRl.setAttribute('transform', `translate(0 27) rotate(${f(mix(p.aRl, -14))})`);
  els.lLu.setAttribute('transform', `translate(-3 0) rotate(${f(mix(p.lLu, thL))})`);
  els.lLl.setAttribute('transform', `translate(0 38) rotate(${f(mix(p.lLl, knL))})`);
  els.lRu.setAttribute('transform', `translate(3 0) rotate(${f(mix(p.lRu, thR))})`);
  els.lRl.setAttribute('transform', `translate(0 38) rotate(${f(mix(p.lRl, knR))})`);
}

function Leg({ side, look }: { side: 'L' | 'R'; look: Look }) {
  const m = look.kind === 'm';
  const tone = side === 'L' ? 0.82 : 1;
  return (
    <g data-j={`l${side}u`}>
      <line x1="0" y1="0" x2="0" y2="38" stroke={look.bottom} strokeWidth={m ? 13 : 10} strokeLinecap="round" opacity={tone} />
      <g data-j={`l${side}l`}>
        <line x1="0" y1="0" x2="0" y2="36" stroke={look.bottom} strokeWidth={m ? 12 : 9} strokeLinecap="round" opacity={tone} />
        <path d="M-5 33 h13 c4 0 6 3 6 6 v1 h-19 z" fill={look.shoe} />
      </g>
    </g>
  );
}

function Arm({ side, look }: { side: 'L' | 'R'; look: Look }) {
  const sleeve = side === 'L' ? shade(look.top, 0.85) : look.top;
  return (
    <g data-j={`a${side}u`}>
      <line x1="0" y1="0" x2="0" y2="27" stroke={sleeve} strokeWidth="10" strokeLinecap="round" />
      <g data-j={`a${side}l`}>
        <line x1="0" y1="0" x2="0" y2="22" stroke={sleeve} strokeWidth="9" strokeLinecap="round" />
        <circle cx="0" cy="27" r="5.2" fill={look.skin} />
      </g>
    </g>
  );
}

/** Darken a #rrggbb colour (used for the far-side limbs). */
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0');
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}

/** The character. Place it with a pose; its origin is the point on the ground between the feet. */
export function Student({ id, look }: { id: string; look: Look }) {
  const f = look.kind === 'f';
  return (
    <g data-student={id}>
      <ellipse cx="0" cy="1" rx="26" ry="4.5" fill="#063D2C" opacity="0.12" />
      <g transform="translate(0 -79)">
        <Leg side="L" look={look} />
        <Leg side="R" look={look} />
        <g data-j="torso">
          <Arm side="L" look={look} />
          {look.bag && <rect x="-21" y="-56" width="12" height="30" rx="5" fill={look.bag} />}
          {f ? (
            <>
              {/* long abaya / dress */}
              <path d="M-12 -60 C-16 -36 -20 6 -24 64 Q0 70 24 64 C20 6 16 -36 12 -60 Z" fill={look.top} />
              <path d="M-6 -50 C-8 -20 -10 20 -12 62" stroke={shade(look.top, 0.82)} strokeWidth="2" fill="none" opacity="0.6" />
              {/* hijab drape over the shoulders */}
              <path d="M-15 -70 C-20 -56 -17 -44 1 -40 C17 -44 20 -56 15 -70 Z" fill={look.scarf} />
            </>
          ) : (
            <>
              <rect x="-13" y="-62" width="26" height="66" rx="10" fill={look.top} />
              <path d="M-4 -62 L0 -52 L4 -62" fill="none" stroke={shade(look.top, 0.75)} strokeWidth="2" />
              <rect x="-13" y="-4" width="26" height="6" rx="2" fill={shade(look.bottom, 0.8)} />
              <rect x="-4" y="-68" width="8" height="8" rx="2" fill={look.skin} />
            </>
          )}
          <g data-j="head">
            {f ? (
              <>
                <circle cx="0" cy="-14" r="16.5" fill={look.scarf} />
                <ellipse cx="4.5" cy="-13" rx="9.5" ry="11.5" fill={look.skin} />
                <circle cx="10" cy="-15" r="1.4" fill="#1A1A1A" />
                <path d="M8 -6 q3 1.5 5 0" stroke="#3A2015" strokeWidth="1.2" fill="none" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="0" cy="-14" r="14" fill={look.skin} />
                <path d="M-14 -15 C-14 -30 10 -32 14 -20 C8 -24 0 -23 -4 -19 C-7 -15 -9 -9 -12 -8 Z" fill={look.scarf} />
                <circle cx="-3" cy="-12" r="3" fill={shade(look.skin, 0.85)} />
                <circle cx="8" cy="-15" r="1.4" fill="#1A1A1A" />
                <path d="M6 -6 q3 1.5 5 0" stroke="#3A2015" strokeWidth="1.2" fill="none" strokeLinecap="round" />
              </>
            )}
          </g>
          <Arm side="R" look={look} />
        </g>
      </g>
    </g>
  );
}
