import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { VB_H, VB_W, archContour, archPath, buildQuestion, buildZ, lerpPts, offsetPolyline, samplePolyline, toPath, voiceWave, type Pt } from './zGeometry';
import { clamp, easeInOut, type Quality } from '../lib/motion';
import type { Media } from '../lib/types';
import { bestUrl } from '../components/Picture';

/** Deterministic state machine of the cinematic intro (exposed as data-phase for tests and CSS). */
export type Phase =
  | 'INITIAL'
  | 'VOICE_SEED'
  | 'VOICE_WAVES'
  | 'RIGHT_SWEEP'
  | 'QUESTION_MARK'
  | 'QUESTION_TEXT'
  | 'QUESTION_TRANSFORM'
  | 'Z_FORMATION'
  | 'Z_PORTRAIT_MASK'
  | 'PORTRAIT_REVEAL'
  | 'IDENTITY_REVEAL'
  | 'COMPLETE'
  | 'EXITING';

export interface IntroTiming {
  voice: number;
  question: number;
  z: number;
  reveal: number;
}

export interface RevealSceneProps {
  /** animate = full choreography, static = final composition immediately, fade = short crossfade (reduced motion) */
  mode: 'animate' | 'static' | 'fade';
  quality: Quality;
  portrait: Media | null;
  focalX: number;
  focalY: number;
  name: string;
  eyebrow: string;
  waveText: string;
  showWaveText: boolean;
  showWaves?: boolean;
  showQuestionMark?: boolean;
  question?: string;
  headline: string;
  buttonLabel: string;
  supporting: string;
  replayLabel?: string;
  durationScale: number;
  timing?: Partial<IntroTiming>;
  intensity: number;
  colors: { zA: string; zB: string; waveA: string; waveB: string; accent: string };
  waveDensity: number;
  onPhase?: (p: Phase) => void;
  onComplete?: () => void;
  onExplore: () => void;
  onReplay?: () => void;
}

function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) + ((((pb >> s) & 255) - ((pa >> s) & 255)) * t));
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** Base choreography (seconds at speed 1) is split into acts whose speed the CMS can change. */
const ACT_BREAKS = [0, 2.3, 5.3, 6.8, 8.9, 10.4];
function makeTimeMap(t: IntroTiming) {
  const f = [t.voice, t.question, t.z, t.reveal, 1].map((v) => clamp(v || 1, 0.5, 2));
  const starts = [0];
  for (let i = 0; i < f.length; i++) starts.push(starts[i] + (ACT_BREAKS[i + 1] - ACT_BREAKS[i]) * f[i]);
  const T = (base: number) => {
    let i = ACT_BREAKS.length - 2;
    for (let k = 0; k < ACT_BREAKS.length - 1; k++) if (base < ACT_BREAKS[k + 1]) { i = k; break; }
    return starts[i] + (base - ACT_BREAKS[i]) * f[i];
  };
  const D = (base: number, dur: number) => T(base + dur) - T(base);
  return { T, D, total: starts[starts.length - 1] };
}

/**
 * ZakiyaRevealScene — "the voice, the question, the answer".
 * A voice seed becomes layered harmonic waves, sweeps right, folds into a vector question mark,
 * asks the campaign question, then the question mark straightens into the Z, whose dot traces the
 * bottom stroke. The portrait appears through the Z and the mask opens into the arch portrait.
 * One master GSAP timeline drives everything; the final composition is the default DOM state, so the
 * page is complete even if animation cannot start.
 */
export function ZakiyaRevealScene(p: RevealSceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [phase, setPhaseState] = useState<Phase>(p.mode === 'animate' ? 'INITIAL' : 'COMPLETE');
  const phaseRef = useRef<Phase>(phase);
  const ids = useMemo(() => `zk${Math.random().toString(36).slice(2, 7)}`, []);
  const setPhase = (ph: Phase) => {
    if (phaseRef.current === ph) return;
    phaseRef.current = ph;
    setPhaseState(ph);
    p.onPhase?.(ph);
  };

  const Z = useMemo(() => buildZ(p.focalX, p.focalY), [p.focalX, p.focalY]);
  const Q = useMemo(() => buildQuestion(400, 300, 105), []);
  const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
  const density = clamp(p.waveDensity || 18, 8, 32);
  const strandCount =
    p.quality === 'high' ? (narrow ? Math.min(16, density) : Math.max(18, density)) : p.quality === 'balanced' ? (narrow ? 12 : 14) : 7;
  const N = p.quality === 'high' ? 64 : p.quality === 'balanced' ? 48 : 32;
  const M = 72; // samples of the solid question-mark → Z morph path
  const waveY = 440;

  /* Pre-computed geometry for every strand (cached; nothing is allocated per frame except path strings). */
  const strands = useMemo(() => {
    const out = [];
    const qBase = samplePolyline(Q.pts, N);
    void qBase;
    for (let i = 0; i < strandCount; i++) {
      const u = strandCount === 1 ? 0.5 : i / (strandCount - 1);
      const centre = 1 - Math.abs(u - 0.5) * 2;
      const zPts = samplePolyline(offsetPolyline(Z.pts, (u - 0.5) * Z.width * 0.84), N);
      const qPts = samplePolyline(offsetPolyline(Q.pts, (u - 0.5) * 120), N);
      const rest = archContour(14 + i * (strandCount > 12 ? 7 : 11), N, 0.78);
      const blue = i % 5 === 2;
      out.push({
        u,
        zPts,
        qPts,
        rest,
        restD: toPath(rest),
        // coherent phases + gently varying frequency → layered silk ribbon rather than tangled noise
        k: { a: 60 + 170 * Math.pow(centre, 1.2), f: 1.05 + u * 0.3, p: u * 2.4, s: 1.6 + u * 0.5 },
        yOff: (u - 0.5) * 34,
        color: blue ? '#28A5D5' : mixHex(p.colors.waveA, p.colors.zB, Math.abs(u - 0.5) * 1.6),
        width: 1.1 + centre * 1.9,
      });
    }
    return out;
  }, [strandCount, N, Z, Q, p.colors.waveA, p.colors.zB]);

  /* Solid morph: question-mark centre-line → first two strokes of the Z (top bar + diagonal). */
  const morph = useMemo(() => {
    const q = samplePolyline(Q.pts, M);
    const z = samplePolyline([Z.pts[0], Z.pts[1], Z.pts[2]], M);
    return { q, z };
  }, [Q, Z]);

  const portraitUrl = useMemo(() => (p.portrait ? bestUrl(p.portrait, 1280) : ''), [p.portrait]);
  const nameWords = p.name.trim().split(/\s+/);
  const nameLines = nameWords.length > 2 ? [nameWords.slice(0, Math.ceil(nameWords.length / 2)).join(' '), nameWords.slice(Math.ceil(nameWords.length / 2)).join(' ')] : [p.name];
  const qWords = (p.question || '').trim().split(/\s+/).filter(Boolean);
  const qLines = qWords.length > 1 ? [qWords[0], qWords.slice(1).join(' ')] : qWords;
  const showQ = p.showQuestionMark !== false;
  const showWaves = p.showWaves !== false;

  /* ---------------- choreography ---------------- */
  useLayoutEffect(() => {
    const el = root.current;
    const s = svg.current;
    if (!el || !s) return;
    if (p.mode === 'static') {
      p.onComplete?.();
      return;
    }
    if (p.mode === 'fade') {
      const ctx = gsap.context(() => {
        gsap.fromTo('[data-fade]', { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'none', stagger: 0.05, onComplete: () => p.onComplete?.() });
      }, el);
      return () => ctx.revert();
    }

    let tl: gsap.core.Timeline | null = null;
    let ticking = false;
    let failsafe = 0;
    let disposed = false;
    // all animated scalars live here; GSAP tweens them, render() reads them
    const st = { spread: 0, amp: 0, shift: 0, curl: 0, q: 0, z: 0, disperse: 0, solidW: Q.width };
    const paths = Array.from(s.querySelectorAll<SVGPathElement>('[data-strand]'));
    const solid = s.querySelector<SVGPathElement>('[data-morph]');
    const ampScale = Math.max(0.2, p.intensity);
    let active = paths.length;
    let frames = 0;
    let firstFrame = 0;

    const render = (time: number) => {
      for (let i = 0; i < active; i++) {
        const sd = strands[i];
        let d = '';
        for (let j = 0; j < N; j++) {
          const t = j / (N - 1);
          // 1. voice wave (with the right-hand sweep and curl)
          let x = 400 + (t - 0.5) * 660 * st.spread + st.shift * (0.55 + 0.45 * t);
          let y = waveY + sd.yOff * st.spread + st.amp * ampScale * voiceWave(t, time, sd.k) + st.curl * Math.sin(Math.PI * t * 1.2) * (60 + 40 * sd.u) * -1;
          // 2. fold into the question mark (staggered along the strand and across strands → ribbon trail)
          if (st.q > 0) {
            const m = easeInOut(clamp(st.q * 1.7 - 0.55 * t - 0.15 * sd.u));
            const qx = sd.qPts[j][0] + st.shift * (1 - m) * 0.0;
            x += (qx - x) * m;
            y += (sd.qPts[j][1] - y) * m;
          }
          // 3. straighten into the Z
          if (st.z > 0) {
            const m = easeInOut(clamp(st.z * 1.5 - 0.5 * t));
            x += (sd.zPts[j][0] - x) * m;
            y += (sd.zPts[j][1] - y) * m;
          }
          // 4. open out into contour lines around the arch
          if (st.disperse > 0) {
            const k = easeInOut(clamp(st.disperse * 1.4 - 0.4 * t));
            x += (sd.rest[j][0] - x) * k;
            y += (sd.rest[j][1] - y) * k;
          }
          d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        }
        paths[i].setAttribute('d', d);
      }
      if (solid && st.z > 0) {
        const pts = lerpPts(morph.q, morph.z, easeInOut(st.z));
        solid.setAttribute('d', toPath(pts));
        solid.setAttribute('stroke-width', String(st.solidW));
      }
    };
    const tick = (time: number) => {
      // adaptive quality: if the first ~40 frames are slow, halve the number of rendered strands
      if (frames < 40) {
        if (!frames) firstFrame = performance.now();
        frames++;
        if (frames === 40 && (performance.now() - firstFrame) / 39 > 26 && active > 6) {
          active = Math.ceil(active / 2);
          paths.slice(active).forEach((pa) => (pa.style.display = 'none'));
        }
      }
      render(time);
    };
    const startTicker = () => {
      if (!ticking) gsap.ticker.add(tick);
      ticking = true;
    };
    const stopTicker = () => {
      if (ticking) gsap.ticker.remove(tick);
      ticking = false;
    };

    // The photo must be decoded before it appears inside the Z (never block longer than 2.5s).
    let decoded = !portraitUrl;
    const decodePromise = portraitUrl
      ? Promise.race([
          (() => {
            const img = new Image();
            img.src = portraitUrl;
            return img.decode().catch(() => undefined);
          })(),
          new Promise((r) => setTimeout(r, 2500)),
        ]).then(() => {
          decoded = true;
        })
      : Promise.resolve();

    const timing: IntroTiming = { voice: 1, question: 1, z: 1, reveal: 1, ...(p.timing ?? {}) };
    const { T, D, total } = makeTimeMap(timing);

    const ctx = gsap.context(() => {
      try {
        const q = gsap.utils.selector(el);
        const sc = Math.min(2, Math.max(0.5, p.durationScale));
        // initial (hidden) states — applied only when animating
        gsap.set(q('[data-dot]'), { attr: { r: 0 }, opacity: 1 });
        gsap.set(q('[data-ring]'), { attr: { r: 6 }, opacity: 0 });
        gsap.set(q('[data-zfill]'), { opacity: 0 });
        gsap.set(q('[data-zring]'), { opacity: 0 });
        gsap.set(q('[data-sheen]'), { attr: { x: -420 } });
        gsap.set(q('[data-portrait]'), { opacity: 0 });
        gsap.set(q('[data-mask]'), { attr: { 'stroke-width': Z.width } });
        gsap.set(q('[data-archbg]'), { opacity: 0 });
        gsap.set(q('[data-strands]'), { opacity: showWaves ? 1 : 0 });
        gsap.set(paths, { attr: { stroke: (i: number) => strands[i].color, 'stroke-width': (i: number) => strands[i].width }, opacity: 0.9 });
        gsap.set(q('[data-qdraw]'), { strokeDashoffset: 100, opacity: 0 });
        gsap.set(q('[data-qdot]'), { attr: { cx: Q.dot[0], cy: Q.dot[1] - 160, r: 0 }, opacity: 0 });
        gsap.set(q('[data-morph]'), { opacity: 0 });
        gsap.set(q('[data-zbottom]'), { strokeDashoffset: 100, opacity: 0 });
        gsap.set(q('[data-qword]'), { yPercent: 115 });
        gsap.set(q('[data-qline]'), { scaleX: 0 });
        gsap.set(q('[data-question]'), { opacity: 0 });
        gsap.set(q('[data-nameline]'), { yPercent: 110, opacity: 0 });
        gsap.set(q('[data-ribbon]'), { scaleX: 0, opacity: 0 });
        gsap.set(q('[data-actions]'), { y: 14, opacity: 0 });
        gsap.set(q('[data-wavetext]'), { opacity: 0, y: 6 });
        gsap.set(q('[data-eyebrow]'), { opacity: 0, y: -6 });
        render(0);

        tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: () => finish() });
        tl.timeScale(1 / sc);
        if (import.meta.env.DEV) (window as any).__zkIntro = { tl, render: () => render(performance.now() / 1000) };
        const at = (base: number) => T(base);

        /* 01 — the first voice (0–0.8) */
        tl.call(() => setPhase('VOICE_SEED'), [], 0)
          .to(q('[data-eyebrow]'), { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0)
          .to(q('[data-dot]'), { attr: { r: 8 }, duration: D(0.05, 0.45), ease: 'back.out(2.2)' }, at(0.05))
          .fromTo(q('[data-ring]'), { attr: { r: 8 }, opacity: 0.5 }, { attr: { r: 70 }, opacity: 0, duration: D(0.2, 0.8), ease: 'power2.out', stagger: D(0.2, 0.18) }, at(0.2))
          .call(() => startTicker(), [], at(0.55));

        /* 02 — layered harmonic voice waves (0.8–2.5) */
        tl.call(() => setPhase('VOICE_WAVES'), [], at(0.8))
          .to(st, { spread: 1, amp: 1, duration: D(0.8, 1.1), ease: 'power3.out' }, at(0.75))
          .to(q('[data-dot]'), { attr: { r: 0 }, opacity: 0, duration: 0.35 }, at(0.85));
        if (p.showWaveText) tl.to(q('[data-wavetext]'), { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, at(1.0)).to(q('[data-wavetext]'), { opacity: 0, y: -6, duration: 0.4 }, at(2.2));

        /* 03 — sweep to the right, curling like a guided ribbon (2.3–3.2) */
        tl.call(() => setPhase('RIGHT_SWEEP'), [], at(2.3))
          .to(st, { shift: 150, curl: 1, duration: D(2.3, 0.75), ease: 'power2.inOut' }, at(2.3))
          .to(st, { amp: 0.35, duration: D(2.6, 0.7), ease: 'power1.inOut' }, at(2.6));

        if (showQ) {
          /* 04 — the question mark forms and settles at the centre (3.0–4.2) */
          tl.call(() => setPhase('QUESTION_MARK'), [], at(3.0))
            .to(st, { q: 1, duration: D(3.0, 1.1), ease: 'power2.out' }, at(3.0))
            .to(st, { shift: 0, curl: 0, duration: D(3.0, 1.0), ease: 'power3.out' }, at(3.0))
            .to(q('[data-qdraw]'), { opacity: 1, duration: 0.2 }, at(3.45))
            .to(q('[data-qdraw]'), { strokeDashoffset: 0, duration: D(3.45, 0.7), ease: 'power2.inOut' }, at(3.45))
            .to(paths, { opacity: 0.42, duration: D(3.6, 0.5) }, at(3.6))
            .to(q('[data-qdot]'), { opacity: 1, attr: { r: Q.width / 2 }, duration: 0.25, ease: 'power2.out' }, at(3.75))
            .to(q('[data-qdot]'), { attr: { cy: Q.dot[1] }, duration: D(3.75, 0.55), ease: 'bounce.out' }, at(3.75))
            .fromTo(q('[data-qgroup]'), { scale: 1 }, { scale: 1.045, duration: 0.18, yoyo: true, repeat: 1, ease: 'sine.inOut', svgOrigin: '400 440' }, at(4.15));

          /* 05 — the campaign question (3.9–5.5) */
          tl.call(() => setPhase('QUESTION_TEXT'), [], at(3.9))
            .set(q('[data-question]'), { opacity: 1 }, at(3.88))
            .to(q('[data-qword]'), { yPercent: 0, duration: D(3.9, 0.6), ease: 'power3.out', stagger: D(3.9, 0.22) }, at(3.9))
            .to(q('[data-qline]'), { scaleX: 1, duration: D(4.4, 0.55), ease: 'power3.inOut' }, at(4.4))
            .to(q('[data-question]'), { opacity: 0, y: -10, duration: D(5.3, 0.4), ease: 'power2.in' }, at(5.3));

          /* 06 — question mark → Z (5.3–6.8): hook → top bar, stem → diagonal, dot traces the bottom bar */
          tl.call(() => setPhase('QUESTION_TRANSFORM'), [], at(5.3))
            .set(q('[data-qdraw]'), { opacity: 0 }, at(5.35))
            .set(q('[data-morph]'), { opacity: 1 }, at(5.35))
            .to(st, { z: 1, solidW: Z.width, duration: D(5.35, 0.85), ease: 'power2.inOut' }, at(5.35))
            .to(paths, { opacity: 0.55, duration: D(5.35, 0.4) }, at(5.35))
            .to(q('[data-qdot]'), { attr: { cx: Z.pts[2][0], cy: Z.pts[2][1], r: Z.width / 2 }, duration: D(5.45, 0.75), ease: 'power2.inOut' }, at(5.45))
            .call(() => setPhase('Z_FORMATION'), [], at(6.2))
            .set(q('[data-zbottom]'), { opacity: 1 }, at(6.2))
            .to(q('[data-qdot]'), { attr: { cx: Z.pts[3][0] }, duration: D(6.2, 0.5), ease: 'power2.inOut' }, at(6.2))
            .to(q('[data-zbottom]'), { strokeDashoffset: 0, duration: D(6.2, 0.5), ease: 'power2.inOut' }, at(6.2))
            .set(q('[data-zfill]'), { opacity: 1 }, at(6.72))
            .set(q('[data-morph], [data-zbottom]'), { opacity: 0 }, at(6.72))
            .to(q('[data-qdot]'), { attr: { r: 0 }, opacity: 0, duration: 0.2 }, at(6.72))
            .to(q('[data-sheen]'), { attr: { x: VB_W + 200 }, duration: D(6.75, 0.6), ease: 'power1.inOut' }, at(6.75))
            .to(paths, { attr: { stroke: '#ffffff' }, opacity: 0.5, duration: D(6.7, 0.3) }, at(6.7));
        } else {
          // question mark disabled: waves straighten straight into the Z
          tl.call(() => setPhase('Z_FORMATION'), [], at(3.2))
            .to(st, { shift: 0, curl: 0, z: 1, duration: D(3.2, 1.6) }, at(3.2))
            .to(q('[data-zfill]'), { opacity: 1, duration: 0.5 }, at(6.2))
            .to(q('[data-sheen]'), { attr: { x: VB_W + 200 }, duration: D(6.75, 0.6) }, at(6.75))
            .to(paths, { attr: { stroke: '#ffffff' }, opacity: 0.5, duration: 0.3 }, at(6.7));
        }

        /* 07 — the portrait seen through the Z (6.6–7.8) */
        tl.call(() => {
          setPhase('Z_PORTRAIT_MASK');
          if (!decoded && tl) {
            tl.pause();
            void decodePromise.then(() => {
              if (!disposed) tl?.resume();
            });
          }
        }, [], at(7.0))
          .to(q('[data-zring]'), { opacity: 1, duration: 0.3 }, at(7.0))
          .to(q('[data-portrait]'), { opacity: 1, duration: D(7.02, 0.6), ease: 'power1.out' }, at(7.02))
          .to(q('[data-zfill]'), { opacity: 0, duration: D(7.15, 0.6) }, at(7.15))
          .to(paths, { opacity: 0.3, duration: 0.5 }, at(7.15));

        /* 08 — the Z opens into the full portrait (7.6–8.9) */
        tl.call(() => setPhase('PORTRAIT_REVEAL'), [], at(7.7))
          .to(q('[data-mask]'), { attr: { 'stroke-width': 1800 }, duration: D(7.7, 1.15), ease: 'power3.inOut' }, at(7.7))
          .to(q('[data-zring]'), { opacity: 0, duration: 0.35 }, at(7.7))
          .to(q('[data-archbg]'), { opacity: 1, duration: D(7.9, 0.8) }, at(7.9))
          .to(st, { disperse: 1, duration: D(7.72, 1.1) }, at(7.72))
          .to(paths, { attr: { stroke: p.colors.zA }, opacity: 0.28, duration: D(7.8, 0.8) }, at(7.8))
          .call(() => {
            stopTicker();
            paths.forEach((pa, i) => pa.setAttribute('d', strands[i].restD));
          }, [], at(8.85));

        /* 09 — identity (8.7–10.4) */
        tl.call(() => setPhase('IDENTITY_REVEAL'), [], at(8.7))
          .to(q('[data-nameline]'), { yPercent: 0, opacity: 1, duration: 0.62, stagger: 0.12, ease: 'power3.out' }, at(8.7))
          .to(q('[data-ribbon]'), { scaleX: 1, opacity: 1, duration: 0.5, ease: 'power3.out' }, at(9.1))
          .to(q('[data-actions]'), { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out' }, at(9.5));
      } catch (e) {
        console.warn('[intro] animation failed, showing static scene', e);
        finish(true);
      }
    }, el);

    // Never get stuck: force completion if the timeline stalls.
    failsafe = window.setTimeout(() => {
      if (phaseRef.current !== 'COMPLETE' && phaseRef.current !== 'EXITING') finish(true);
    }, (total * Math.max(0.5, p.durationScale) + 4) * 1000);

    function finish(force = false) {
      if (disposed) return;
      stopTicker();
      if (force) {
        tl?.progress(1).kill();
        ctx.revert(); // drop inline hidden states → final DOM composition
      }
      paths.forEach((pa, i) => pa.setAttribute('d', strands[i].restD));
      setPhase('COMPLETE');
      p.onComplete?.();
    }

    // Deterministic cleanup (StrictMode double-mount, navigation, skip, replay).
    return () => {
      disposed = true;
      window.clearTimeout(failsafe);
      stopTicker();
      tl?.kill();
      ctx.revert();
      if (import.meta.env.DEV && (window as any).__zkIntro?.tl === tl) delete (window as any).__zkIntro;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.mode]);

  useEffect(() => {
    root.current?.setAttribute('data-phase', phase);
  }, [phase]);

  const exit = () => {
    if (phaseRef.current === 'EXITING') return;
    setPhase('EXITING');
    if (p.mode === 'animate' || p.mode === 'static') {
      gsap.to(root.current!.querySelectorAll('[data-exit]'), { opacity: 0, y: -10, duration: 0.28, stagger: 0.04, ease: 'power2.in', onComplete: p.onExplore });
    } else p.onExplore();
  };

  const archD = archPath();
  const ringW = Z.width + 10;
  const zBottom = `M${Z.pts[2][0]} ${Z.pts[2][1]} L${Z.pts[3][0]} ${Z.pts[3][1]}`;

  return (
    <div ref={root} data-phase={phase} className="intro-scene relative flex w-full flex-1 flex-col items-center px-4 pb-4 text-center">
      <p data-exit data-fade data-eyebrow className="eyebrow mt-[clamp(10px,2.2svh,28px)]">
        {p.eyebrow}
      </p>
      <div data-exit data-fade className="relative mt-2 w-full max-w-4xl">
        <h1 className="h1 text-balance uppercase" style={{ fontSize: 'clamp(1.35rem, 0.9rem + 2.4vw, 2.7rem)' }}>
          {nameLines.map((line, i) => (
            <span key={i} className="block overflow-hidden pb-[0.06em]">
              <span data-nameline className="inline-block">
                {line}
              </span>
            </span>
          ))}
        </h1>
        {p.showWaveText && (
          <p data-wavetext aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 font-display text-lg font-semibold text-brand-deep opacity-0 sm:text-2xl">
            {p.waveText}
          </p>
        )}
      </div>

      <div data-exit data-fade className="intro-stage relative mt-[clamp(6px,1.6svh,18px)]">
        <svg ref={svg} viewBox={`0 0 ${VB_W} ${VB_H}`} className="block h-full w-full overflow-visible" role="img" aria-label={p.name}>
          <defs>
            <linearGradient id={`${ids}-z`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={p.colors.zA} />
              <stop offset="1" stopColor={p.colors.zB} />
            </linearGradient>
            <linearGradient id={`${ids}-q`} x1="0" y1="0" x2="0.6" y2="1">
              <stop offset="0" stopColor={p.colors.zA} />
              <stop offset="0.55" stopColor="#109C55" />
              <stop offset="1" stopColor={p.colors.zB} />
            </linearGradient>
            <linearGradient id={`${ids}-sheen`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${ids}-arch`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#E9F8F0" />
              <stop offset="0.7" stopColor="#F3FBF7" />
              <stop offset="1" stopColor="#FFFFFF" />
            </linearGradient>
            <clipPath id={`${ids}-clip`}>
              <path d={archD} />
            </clipPath>
            <mask id={`${ids}-mask`} maskUnits="userSpaceOnUse" x="-200" y="-200" width={VB_W + 400} height={VB_H + 400}>
              <rect x="-200" y="-200" width={VB_W + 400} height={VB_H + 400} fill="#000" />
              <path data-mask d={Z.d} fill="none" stroke="#fff" strokeWidth={1800} strokeLinejoin="miter" strokeMiterlimit={8} />
            </mask>
            <mask id={`${ids}-zonly`} maskUnits="userSpaceOnUse" x="0" y="0" width={VB_W} height={VB_H}>
              <path d={Z.d} fill="none" stroke="#fff" strokeWidth={Z.width} strokeLinejoin="miter" strokeMiterlimit={8} />
            </mask>
          </defs>

          {/* arch frame */}
          <path data-archbg d={archD} fill={`url(#${ids}-arch)`} />
          <path data-archbg d={archPath(-1)} fill="none" stroke="#109C55" strokeOpacity="0.16" strokeWidth="2" />

          <path data-zring d={Z.d} fill="none" stroke={p.colors.zB} strokeWidth={ringW} strokeLinejoin="miter" strokeMiterlimit={8} opacity={0} />

          {/* portrait seen through the Z, expanding into the arch */}
          <g clipPath={`url(#${ids}-clip)`}>
            <g data-portrait mask={`url(#${ids}-mask)`}>
              {portraitUrl && <image href={portraitUrl} x="0" y="0" width={VB_W} height={VB_H} preserveAspectRatio="xMidYMid slice" style={{ mixBlendMode: 'multiply' }} />}
            </g>
          </g>

          {/* solid vector Z (+ light sweep) */}
          <path data-zfill d={Z.d} fill="none" stroke={`url(#${ids}-z)`} strokeWidth={Z.width} strokeLinejoin="miter" strokeMiterlimit={8} opacity={0} />
          <g mask={`url(#${ids}-zonly)`} aria-hidden="true">
            <rect data-sheen x={VB_W + 200} y="0" width="220" height={VB_H} fill={`url(#${ids}-sheen)`} transform="skewX(-18)" />
          </g>

          {/* voice strands: wave → sweep → question mark → Z → contour lines around the arch */}
          <g data-strands fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {strands.map((sd, i) => (
              <path key={i} data-strand d={sd.restD} stroke={p.colors.zA} strokeWidth={2} opacity={0.28} />
            ))}
          </g>

          {/* question mark (drawn stroke), the morphing stroke, and the Z's bottom bar traced by the dot */}
          <g data-qgroup aria-hidden="true">
            <path data-qdraw d={Q.d} pathLength={100} strokeDasharray="100 100" fill="none" stroke={`url(#${ids}-q)`} strokeWidth={Q.width} strokeLinecap="round" strokeLinejoin="round" opacity={0} />
            <path data-morph d={Q.d} fill="none" stroke={`url(#${ids}-z)`} strokeWidth={Q.width} strokeLinecap="butt" strokeLinejoin="miter" strokeMiterlimit={8} opacity={0} />
            <path data-zbottom d={zBottom} pathLength={100} strokeDasharray="100 100" fill="none" stroke={p.colors.zB} strokeWidth={Z.width} opacity={0} />
            <circle data-qdot cx={Q.dot[0]} cy={Q.dot[1]} r={0} fill={p.colors.zB} opacity={0} />
          </g>

          {/* the first voice */}
          <circle data-ring cx={400} cy={waveY} r={0} fill="none" stroke={p.colors.zA} strokeWidth="2" opacity={0} />
          <circle data-ring cx={400} cy={waveY} r={0} fill="none" stroke={p.colors.waveB} strokeWidth="1.2" opacity={0} />
          <circle data-ring cx={400} cy={waveY} r={0} fill="none" stroke={p.colors.zA} strokeWidth="1" opacity={0} />
          <circle data-dot cx={400} cy={waveY} r={0} fill={p.colors.zB} opacity={0} />
        </svg>

        {/* the campaign question (cleared before the Z forms; never over the face) */}
        {showQ && qLines.length > 0 && (
          <div data-question aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[71%] flex flex-col items-center opacity-0">
            {qLines.map((line, i) => (
              <span key={i} className="block overflow-hidden px-2 pb-[0.08em]">
                <span data-qword className="inline-block font-display font-extrabold uppercase leading-[1.05] tracking-[0.04em] text-brand-dark" style={{ fontSize: i === 0 ? 'clamp(1.25rem,0.8rem+2.6vw,2.4rem)' : 'clamp(1rem,0.65rem+2vw,1.9rem)' }}>
                  {line}
                </span>
              </span>
            ))}
            <span data-qline className="mt-2 block h-[3px] w-24 origin-center rounded-full bg-gradient-to-r from-brand-fresh via-brand to-[#28A5D5]" />
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-[6%] flex justify-center px-3">
          <p data-ribbon className="origin-center whitespace-nowrap rounded-full bg-brand-ink px-4 py-2 font-display text-[clamp(0.66rem,0.5rem+0.55vw,0.95rem)] font-extrabold uppercase tracking-wide text-white shadow-node">
            {p.headline}
          </p>
        </div>
      </div>

      <div data-exit data-fade data-actions className="mt-[clamp(10px,2.4svh,26px)] flex flex-col items-center gap-2.5">
        <button type="button" onClick={exit} className="btn-primary h-12 px-8 text-[0.95rem]" data-testid="explore">
          {p.buttonLabel}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        <p className="max-w-md text-sm font-medium text-ink-muted">{p.supporting}</p>
        {p.onReplay && p.mode !== 'fade' && (
          <button type="button" onClick={p.onReplay} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mint focus-ring" data-testid="replay-intro">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {p.replayLabel ?? 'Replay'}
          </button>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {phase === 'QUESTION_TEXT' ? p.question : phase === 'COMPLETE' ? p.headline : ''}
      </span>
    </div>
  );
}
