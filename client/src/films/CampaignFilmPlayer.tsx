import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, BookOpen, FastForward, Maximize, Minimize, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useBoot, useL } from '../lib/bootstrap';
import { prefersReducedMotion } from '../lib/motion';
import type { CampaignValue, FilmScene } from '../lib/types';
import { buildFilm, type BuiltFilm, type FilmModule } from './engine';

export type FilmState = 'LOADING' | 'READY' | 'PLAYING' | 'PAUSED' | 'SEEKING' | 'COMPLETED' | 'ERROR' | 'REDUCED_MOTION';

/** Each film is its own chunk: only the film being watched is downloaded. */
const LOADERS: Record<string, () => Promise<{ default: FilmModule }>> = {
  midnimo: () => import('./midnimo'),
  horumar: () => import('./horumar'),
  hoggaan: () => import('./hoggaan'),
  cadaalad: () => import('./cadaalad'),
};
const BY_ILLUSTRATION: Record<string, string> = { community: 'midnimo', growth: 'horumar', compass: 'hoggaan', balance: 'cadaalad' };
export const filmFor = (v: CampaignValue) => (LOADERS[v.slug] ? v.slug : BY_ILLUSTRATION[v.illustration]);

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const stageOf = (key: string | undefined) => (key && /^s\d$/.test(key) ? Number(key.slice(1)) - 1 : -1);
const SPEEDS = [1, 1.25, 1.5, 0.75];

interface Props {
  value: CampaignValue;
  number: number;
  nextValue: CampaignValue;
  /** The page's current stage (0-based); the film follows it when the visitor picks a stage. */
  stage: number;
  onStage: (stage: number) => void;
  onReadMore: () => void;
  /** Static illustration used when the film cannot load. */
  fallback: ReactNode;
}

export function CampaignFilmPlayer({ value, number, nextValue, stage, onStage, onReadMore, fallback }: Props) {
  const b = useBoot();
  const L = useL();
  const { t } = useTranslation();
  const scenes: FilmScene[] = useMemo(() => (value.film?.scenes ?? []).filter((s) => s.duration > 0), [value.film]);
  const sceneSpec = useMemo(() => scenes.map((s) => ({ key: s.key, duration: s.duration })), [scenes]);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const autoplay = value.film?.autoplay !== false && !reduced;

  const [mod, setMod] = useState<FilmModule | null>(null);
  const [state, setState] = useState<FilmState>('LOADING');
  const [scene, setScene] = useState(0);
  const [time, setTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [fs, setFs] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [soundBlocked, setSoundBlocked] = useState(false);

  const wrap = useRef<HTMLElement>(null);
  const svgHost = useRef<HTMLDivElement>(null);
  const film = useRef<BuiltFilm | null>(null);
  const fill = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastTick = useRef(0);
  const resumeAfter = useRef(false);
  const inView = useRef(false);
  const started = useRef(false);
  const synced = useRef(false); // scene reports reach the page only after the initial seek
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const onStageRef = useRef(onStage);
  onStageRef.current = onStage;

  const voiceId = value.film?.voiceover?.[L.lang === 'en' ? 'enMediaId' : 'soMediaId'];
  const voice = voiceId ? b.media[voiceId] : null;
  const voiceSrc = voice ? voice.original || voice.src : null;

  /* ---- load the film module ---- */
  useEffect(() => {
    let alive = true;
    const key = filmFor(value);
    setMod(null);
    setState('LOADING');
    if (!key || !scenes.length) {
      setState('ERROR');
      return;
    }
    LOADERS[key]()
      .then((m) => alive && setMod(m.default))
      .catch(() => alive && setState('ERROR'));
    return () => {
      alive = false;
    };
  }, [value, scenes.length]);

  /* ---- audio helpers ---- */
  const syncAudio = useCallback(
    (play: boolean) => {
      const a = audio.current;
      const f = film.current;
      if (!a || !f) return;
      a.playbackRate = speed;
      if (!play || !soundOn) {
        a.pause();
        return;
      }
      if (f.tl.time() >= a.duration) return;
      a.currentTime = f.tl.time();
      a.play().then(
        () => setSoundBlocked(false),
        () => setSoundBlocked(true), // autoplay with sound blocked: visuals continue, sound waits for a click
      );
    },
    [speed, soundOn],
  );

  const play = useCallback(() => {
    const f = film.current;
    if (!f) return;
    if (f.tl.time() >= f.total - 0.01) f.tl.seek(0);
    f.tl.play();
    started.current = true;
    setState('PLAYING');
    syncAudio(true);
  }, [syncAudio]);

  const pause = useCallback(
    (next: FilmState = 'PAUSED') => {
      film.current?.tl.pause();
      audio.current?.pause();
      setState(next);
    },
    [],
  );

  const seek = useCallback(
    (to: number, keepState = true) => {
      const f = film.current;
      if (!f) return;
      const tt = Math.max(0, Math.min(f.total - 0.001, to));
      f.tl.seek(tt, false);
      setTime(tt);
      if (audio.current && !audio.current.paused) audio.current.currentTime = tt;
      if (!keepState && stateRef.current === 'COMPLETED') setState('PAUSED');
    },
    [],
  );

  /** Reduced motion: show each scene as a still, finished composition. */
  const stillFrame = useCallback((i: number) => {
    const f = film.current;
    if (!f) return 0;
    const end = i + 1 < f.starts.length ? f.starts[i + 1] : f.total;
    return Math.max(f.starts[i], end - 0.05);
  }, []);

  /* ---- build the timeline once the artwork is in the DOM ---- */
  useLayoutEffect(() => {
    const svg = svgHost.current?.querySelector('svg');
    if (!mod || !svg) return;
    let built: BuiltFilm;
    try {
      built = buildFilm(svg as SVGSVGElement, mod, sceneSpec, {
        onScene: (i) => {
          setScene(i);
          const st = stageOf(sceneSpec[i]?.key);
          if (synced.current && st >= 0 && st !== stageRef.current && stateRef.current !== 'REDUCED_MOTION') onStageRef.current(st);
        },
        onTick: (tt) => {
          if (fill.current && film.current) fill.current.style.width = `${(tt / film.current.total) * 100}%`;
          const now = performance.now();
          if (now - lastTick.current > 200) {
            lastTick.current = now;
            setTime(tt);
            const a = audio.current;
            if (a && !a.paused && Math.abs(a.currentTime - tt) > 0.35 && tt < a.duration) a.currentTime = tt;
          }
        },
        onComplete: () => {
          setTime(film.current?.total ?? 0);
          audio.current?.pause();
          setState('COMPLETED');
        },
      });
    } catch {
      setState('ERROR');
      return;
    }
    film.current = built;
    synced.current = false;
    built.tl.timeScale(speed);
    if (import.meta.env.DEV) (window as unknown as { __zkFilm?: BuiltFilm }).__zkFilm = built;

    // start at the stage the page asked for (deep link #stage-n)
    const want = sceneSpec.findIndex((s) => stageOf(s.key) === stageRef.current);
    const i = want >= 0 ? want : 0;
    if (reduced) {
      built.tl.seek(stillFrame(i), false);
      setState('REDUCED_MOTION');
    } else {
      built.tl.seek(built.starts[i], false);
      setState('READY');
    }
    setTime(built.tl.time());
    synced.current = true;
    return () => {
      synced.current = false;
      built.dispose();
      film.current = null;
      started.current = false;
    };
    // speed is applied separately
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod, sceneSpec, reduced, stillFrame]);

  /* ---- autoplay when on screen; pause when off screen or the tab is hidden ---- */
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([e]) => {
        inView.current = e.intersectionRatio >= 0.35;
        const s = stateRef.current;
        if (inView.current) {
          if (document.hidden) return;
          if ((s === 'READY' && autoplay && !started.current) || (s === 'PAUSED' && resumeAfter.current)) {
            resumeAfter.current = false;
            play();
          }
        } else if (s === 'PLAYING') {
          resumeAfter.current = true;
          pause();
        }
      },
      { threshold: [0, 0.35, 0.6] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [autoplay, play, pause]);

  // the film may become READY after the observer's first report
  useEffect(() => {
    if (state === 'READY' && autoplay && !started.current && inView.current && !document.hidden) play();
  }, [state, autoplay, play]);

  useEffect(() => {
    const vis = () => {
      if (document.hidden && stateRef.current === 'PLAYING') {
        resumeAfter.current = true;
        pause();
      } else if (!document.hidden && resumeAfter.current && inView.current) {
        resumeAfter.current = false;
        play();
      }
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [play, pause]);

  /* ---- follow the page's stage selector ---- */
  useEffect(() => {
    const f = film.current;
    if (!f) return;
    const cur = stageOf(sceneSpec[f.sceneAt(f.tl.time())]?.key);
    if (cur === stage) return;
    const i = sceneSpec.findIndex((s) => stageOf(s.key) === stage);
    if (i < 0) return;
    if (stateRef.current === 'REDUCED_MOTION') seek(stillFrame(i));
    else {
      seek(f.starts[i], false);
      if (stateRef.current === 'COMPLETED') setState('PAUSED');
    }
  }, [stage, sceneSpec, seek, stillFrame]);

  useEffect(() => {
    film.current?.tl.timeScale(speed);
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const on = () => setFs(document.fullscreenElement === wrap.current);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  /* ---- controls ---- */
  const f = film.current;
  const total = f?.total ?? scenes.reduce((a, s) => a + s.duration, 0);
  const playing = state === 'PLAYING';
  const ready = !!f && state !== 'LOADING' && state !== 'ERROR';
  const toggle = () => (playing ? pause() : play());
  const goScene = (d: number) => {
    if (!f) return;
    const i = Math.max(0, Math.min(sceneSpec.length - 1, f.sceneAt(f.tl.time()) + d));
    seek(state === 'REDUCED_MOTION' ? stillFrame(i) : f.starts[i], false);
  };
  const restart = () => {
    seek(0, false);
    play();
  };
  const skip = () => {
    if (!f) return;
    f.tl.pause();
    f.tl.seek(f.total, false);
    audio.current?.pause();
    setTime(f.total);
    setState('COMPLETED');
  };
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    const a = audio.current;
    if (!a) return;
    if (!next) a.pause();
    else if (playing && f) {
      a.currentTime = f.tl.time();
      a.play().then(() => setSoundBlocked(false), () => setSoundBlocked(true));
    }
  };
  const toggleFs = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrap.current?.requestFullscreen?.();
  };
  const caption = scenes[scene] ? L(scenes[scene].caption) : '';
  const btn = 'grid h-11 w-11 shrink-0 place-items-center rounded-full text-brand-dark transition hover:bg-brand-mint focus-ring disabled:opacity-40';

  if (state === 'ERROR') {
    return (
      <figure className="relative">
        <div className="relative aspect-[64/43] w-full overflow-hidden rounded-[28px] border border-brand/10 bg-white/80 shadow-soft">{fallback}</div>
        <figcaption className="mt-2 text-center text-xs font-semibold text-ink-muted">{t('filmError')}</figcaption>
      </figure>
    );
  }

  const Artwork = mod?.Artwork;
  return (
    <figure ref={wrap} role="group" aria-label={t('filmLabel', { name: L(value.name) })} data-film={value.slug} data-state={state} className={`relative ${fs ? 'flex flex-col justify-center bg-white p-4' : ''}`}>
      <div className="relative aspect-[64/43] w-full overflow-hidden rounded-[28px] border border-brand/10 bg-white shadow-soft">
        <div ref={svgHost} className="absolute inset-0" aria-hidden="true" onClick={ready && state !== 'COMPLETED' ? toggle : undefined}>
          {Artwork ? (
            <Artwork name={L(value.name)} number={number} line="HAL COD · AFAR HALBEEG · HAL MUSTAQBAL" />
          ) : (
            <div className="grid h-full place-items-center">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand/20 border-t-brand" />
            </div>
          )}
        </div>

        {state === 'REDUCED_MOTION' && (
          <p className="absolute inset-x-3 top-3 mx-auto w-fit rounded-full bg-white/95 px-3 py-1 text-center text-[11px] font-semibold text-ink-muted shadow-sm">{t('filmReduced')}</p>
        )}

        {state === 'COMPLETED' && (
          <div data-film-end className="absolute inset-0 grid place-items-center bg-white/85 p-3 backdrop-blur-[2px]">
            <div className="grid w-full max-w-sm grid-cols-2 gap-2">
              <button type="button" className="btn-primary col-span-2 justify-center" onClick={restart}>
                <RotateCcw className="h-4 w-4" aria-hidden /> {t('filmReplay')}
              </button>
              <Link to={`/vision/${nextValue.slug}`} className="btn-secondary justify-center !px-3 text-sm">
                {t('filmNextValue')} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <button type="button" className="btn-secondary justify-center !px-3 text-sm" onClick={onReadMore}>
                <BookOpen className="h-4 w-4" aria-hidden /> {t('filmReadMore')}
              </button>
              <Link to="/vision" className="btn-ghost col-span-2 justify-center text-sm">
                <ArrowLeft className="h-4 w-4" aria-hidden /> {t('filmBackToVision')}
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* subtitles: their own strip so they never cover the characters */}
      <div className="mt-2 flex min-h-[3.25rem] items-center justify-center px-2 text-center" aria-live="polite" aria-atomic="true">
        {caption && state !== 'COMPLETED' && (
          <p key={`${scene}-${L.lang}`} data-film-caption className="animate-[fadeIn_.4s_ease-out] font-display text-[clamp(14px,0.75rem+0.5vw,18px)] font-bold leading-snug text-brand-dark">
            {caption}
          </p>
        )}
      </div>

      {/* controls */}
      <div className="rounded-2xl border border-brand/10 bg-white/90 px-2 py-1.5 shadow-sm">
        <div className="relative mx-2 h-6">
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-brand-light">
            <div ref={fill} className="h-full rounded-full bg-brand" style={{ width: `${total ? (time / total) * 100 : 0}%` }} />
          </div>
          {f?.starts.slice(1).map((s, i) => (
            <span key={i} aria-hidden="true" className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded bg-white" style={{ left: `${(s / total) * 100}%` }} />
          ))}
          <input
            type="range"
            aria-label={t('filmSeek')}
            aria-valuetext={`${fmt(time)} / ${fmt(total)}`}
            min={0}
            max={total}
            step={0.1}
            value={Math.min(time, total)}
            disabled={!ready}
            onPointerDown={() => {
              if (stateRef.current === 'PLAYING') {
                resumeAfter.current = true;
                film.current?.tl.pause();
                audio.current?.pause();
              }
              setState('SEEKING');
            }}
            onChange={(e) => {
              const v = Number(e.target.value);
              seek(v);
              setTime(v);
              if (stateRef.current !== 'SEEKING') setState(stateRef.current === 'PLAYING' ? 'PLAYING' : 'PAUSED');
            }}
            onPointerUp={() => {
              if (resumeAfter.current) {
                resumeAfter.current = false;
                play();
              } else setState('PAUSED');
            }}
            className="film-range absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent"
          />
        </div>
        <div className="flex flex-wrap items-center gap-0.5">
          <button type="button" className={btn} onClick={restart} disabled={!ready} aria-label={t('filmRestart')} title={t('filmRestart')}>
            <RotateCcw className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" className={btn} onClick={() => goScene(-1)} disabled={!ready} aria-label={t('filmPrevScene')} title={t('filmPrevScene')}>
            <SkipBack className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" data-film-toggle className={`${btn} bg-brand-ink !text-white hover:!bg-brand-deep`} onClick={state === 'COMPLETED' ? restart : toggle} disabled={!ready} aria-label={playing ? t('filmPause') : t('filmPlay')} title={playing ? t('filmPause') : t('filmPlay')}>
            {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4 translate-x-px" aria-hidden />}
          </button>
          <button type="button" className={btn} onClick={() => goScene(1)} disabled={!ready} aria-label={t('filmNextScene')} title={t('filmNextScene')}>
            <SkipForward className="h-4 w-4" aria-hidden />
          </button>
          <span className="ml-1 min-w-[72px] font-display text-[12px] font-bold tabular-nums text-ink-muted" aria-hidden="true">
            {fmt(time)} / {fmt(total)}
          </span>
          <span className="flex-1" />
          <button type="button" className={`${btn} hidden w-auto px-2 font-display text-[12px] font-extrabold sm:grid`} onClick={() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length])} aria-label={`${t('filmSpeed')}: ${speed}×`} title={t('filmSpeed')}>
            {speed}×
          </button>
          {voiceSrc && (
            <button type="button" className={btn} onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? t('filmSoundOff') : t('filmSoundOn')} title={soundBlocked ? t('filmSoundBlocked') : soundOn ? t('filmSoundOff') : t('filmSoundOn')}>
              {soundOn && !soundBlocked ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
            </button>
          )}
          {typeof document !== 'undefined' && document.fullscreenEnabled && (
            <button type="button" className={btn} onClick={toggleFs} aria-label={fs ? t('filmExitFullscreen') : t('filmFullscreen')} title={fs ? t('filmExitFullscreen') : t('filmFullscreen')}>
              {fs ? <Minimize className="h-4 w-4" aria-hidden /> : <Maximize className="h-4 w-4" aria-hidden />}
            </button>
          )}
          <button type="button" className={btn} onClick={skip} disabled={!ready || state === 'COMPLETED'} aria-label={t('filmSkip')} title={t('filmSkip')}>
            <FastForward className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
      {voiceSrc && <audio ref={audio} src={voiceSrc} preload="metadata" />}
    </figure>
  );
}
