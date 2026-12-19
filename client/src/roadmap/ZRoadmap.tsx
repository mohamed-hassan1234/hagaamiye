import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowLeft, ArrowRight, Check, MessageSquarePlus, RotateCcw } from 'lucide-react';
import { Icon } from '../components/Icon';
import { ShareMenu } from '../components/Share';
import { useBoot, useL } from '../lib/bootstrap';
import { detectQuality } from '../lib/motion';
import type { CampaignValue } from '../lib/types';
import { valueHref } from '../lib/openValue';
import { stagePosition, zFor } from './geometry';
import { useZLayout } from './layout';
import { createMapController, type MapController } from './mapController';
import { markDone, readDone, useSceneModule } from './hooks';
import { StageScene } from './StageScene';
import { themeFor } from './themes';
import { ZMap } from './ZMap';

let registered = false;
/** ScrollTrigger needs matchMedia; register on first use so environments without it (unit tests) can still import this file. */
function ensureScrollTrigger() {
  if (!registered && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
  return registered;
}

type Phase = 'entering' | 'exploring' | 'final' | 'completed' | 'releasing' | 'completion';
const pad = (n: number) => String(n).padStart(2, '0');
const hashStage = (total: number) => {
  const m = /^#stage-(\d+)$/.exec(window.location.hash);
  const n = m ? Number(m[1]) - 1 : -1;
  return n >= 0 && n < total ? n : -1;
};

interface Props {
  value: CampaignValue;
  index: number;
  nextValue: CampaignValue;
}

/**
 * THE LIVING Z CANVAS. The Z is the page's hero, navigation and progress indicator. Natural document scrolling is
 * the single source of progress (scroll → journey position → stroke, light, milestones). On large screens the
 * Z, the active illustration and the active text are one sticky composition (illustration and text use the two
 * open triangles of the Z); below that a large centred Z opens the page and the stages follow in normal flow with
 * a compact centred progress strip.
 */
export function ZRoadmap({ value, index, nextValue }: Props) {
  const b = useBoot();
  const L = useL();
  const { t } = useTranslation();
  const theme = themeFor(value.slug);
  const stages = value.stages;
  const total = stages.length;
  const quality = useMemo(() => detectQuality(b.animation.quality), [b.animation.quality]);
  const reduced = quality === 'reduced';
  const layout = useZLayout();
  const canvas = layout.mode !== 'flow';
  const geom = useMemo(() => zFor(layout.size), [layout.size]);
    const scenes = useSceneModule(value.slug);

  const startHash = useRef(typeof window === 'undefined' ? -1 : hashStage(total));
  const [active, setActive] = useState(Math.max(0, startHash.current));
  const [entered, setEntered] = useState<boolean[]>(() => stages.map((_, i) => i <= startHash.current));
  const [complete, setComplete] = useState(false);
  const [phase, setPhase] = useState<Phase>('entering');
  const [done, setDone] = useState<string[]>(readDone);

  const rootRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef({ anchors: [] as number[], tops: [] as number[], finale: 0, viewTop: 0 });
  const activeRef = useRef(active);
  const completeRef = useRef(false);

  const scrollToStage = useCallback(
    (i: number, instant = false) => {
      const { anchors, viewTop } = layoutRef.current;
      if (!anchors.length) return;
      const centre = viewTop + (window.innerHeight - viewTop) / 2;
      window.scrollTo({ top: Math.max(0, anchors[i] - centre), behavior: instant || reduced ? 'auto' : 'smooth' });
      if (window.location.hash !== `#stage-${i + 1}`) window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#stage-${i + 1}`);
    },
    [reduced],
  );

  // map controllers + the one scroll source ---------------------------------------------------------------
  useLayoutEffect(() => {
    const root = rootRef.current;
    const flow = flowRef.current;
    if (!root || !flow || !ensureScrollTrigger()) return;
    const maps = Array.from(root.querySelectorAll<HTMLElement>('.zr-mapbox'));
    const ctrls: MapController[] = maps.map((m) => createMapController(m, geom, quality));
    const stageEls = Array.from(flow.querySelectorAll<HTMLElement>('[data-stage]'));
    const finaleEl = flow.querySelector<HTMLElement>('[data-finale]');
    const dwell = flow.querySelector<HTMLElement>('[data-dwell]');

    const measure = () => {
      const sy = window.scrollY;
      const mid = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.top + sy + r.height / 2;
      };
      const header = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
      layoutRef.current = {
        anchors: stageEls.map(mid),
        tops: stageEls.map((el) => el.getBoundingClientRect().top + sy),
        finale: finaleEl ? mid(finaleEl) : Infinity,
        viewTop: header,
      };
    };

    const update = () => {
      const { anchors, tops, finale, viewTop } = layoutRef.current;
      if (!anchors.length) return;
      const sy = window.scrollY;
      const vh = window.innerHeight;
      const probe = sy + viewTop + (vh - viewTop) / 2;
      const pos = stagePosition(probe, anchors);
      ctrls.forEach((c) => c.apply(pos));
      const idx = Math.min(total - 1, Math.max(0, Math.round(pos)));
      if (idx !== activeRef.current) {
        activeRef.current = idx;
        setActive(idx);
        const h = `#stage-${idx + 1}`;
        if (window.location.hash !== h) window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${h}`);
      }
      setEntered((prev) => {
        let changed = false;
        const next = prev.map((v, i) => {
          const now = v || (canvas ? i === idx : tops[i] - sy < vh * 0.78);
          if (now !== v) changed = true;
          return now;
        });
        return changed ? next : prev;
      });
      // explicit lifecycle from measured boundaries: entering → exploring → final stage → completed → releasing → completion section
      const releaseAt = dwell ? dwell.getBoundingClientRect().top + sy - (vh - viewTop) : Infinity; // scrollY at which the pinned stage starts to leave
      const doneAt = anchors[total - 1] + vh * 0.06;
      let ph: Phase = 'exploring';
      if (sy < tops[0] - vh * 0.5) ph = 'entering';
      else if (finale - vh * 0.5 < sy + vh) ph = sy + viewTop >= finale - vh * 0.5 ? 'completion' : 'releasing';
      else if (sy >= releaseAt) ph = 'releasing';
      else if (probe > doneAt) ph = 'completed';
      else if (idx === total - 1) ph = 'final';
      setPhase((prev) => (prev === ph ? prev : ph));
      if (!completeRef.current && probe > doneAt) {
        completeRef.current = true;
        setComplete(true);
        setDone(markDone(value.slug));
        ctrls.forEach((c) => c.sweep());
      } else if (completeRef.current && probe < anchors[total - 1]) {
        completeRef.current = false;
        setComplete(false);
      }
    };

    const st = ScrollTrigger.create({
      trigger: flow,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: update,
      onRefresh: () => {
        measure();
        update();
      },
    });
    measure();
    update();

    let t0 = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t0);
      t0 = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    });
    ro.observe(flow);
    void document.fonts?.ready.then(() => ScrollTrigger.refresh());

    // signature entrance: label → masked title → light traces the Z → route → milestones → first scene and text
    let intro: gsap.core.Timeline | null = null;
    const skipIntro = reduced || startHash.current >= 0 || window.scrollY > 40;
    if (!skipIntro && ctrls[0]) {
      intro = ctrls[0].introduce();
      intro.from(root.querySelectorAll('[data-intro]'), { y: 18, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power3.out', clearProps: 'transform,opacity' }, 0);
      intro.from(root.querySelectorAll('[data-mask]'), { yPercent: 110, duration: 0.75, ease: 'power3.out', clearProps: 'transform' }, 0.12);
      intro.from(root.querySelectorAll('[data-first]'), { opacity: 0, y: 16, duration: 0.7, ease: 'power2.out', clearProps: 'transform,opacity' }, 1.5);
    }

    return () => {
      window.clearTimeout(t0);
      ro.disconnect();
      st.kill();
      intro?.kill();
      ctrls.forEach((c) => c.dispose());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geom, quality, value.slug, total, canvas, layout.size]);

  // deep link: #stage-n opens at that milestone (instantly) and follows hash changes (back / forward) -----------
  useEffect(() => {
    if (startHash.current > 0) {
      const id = window.setTimeout(() => {
        ScrollTrigger.refresh();
        scrollToStage(startHash.current, true);
      }, 60);
      return () => window.clearTimeout(id);
    }
  }, [scrollToStage, scenes]);
  useEffect(() => {
    const on = () => {
      const n = hashStage(total);
      if (n >= 0 && n !== activeRef.current) scrollToStage(n);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [scrollToStage, total]);

  const stageLabel = (i: number) => `${t('stage')} ${i + 1} ${t('of')} ${total}`;
  const mapStages = stages.map((s) => ({ title: L(s.title) }));
  const state = (i: number) => (i < active ? 'done' : i === active ? 'active' : 'todo');
  const mapProps = { theme, stages: mapStages, active, stageLabel, completedLabel: t('roadmapDone'), onSelect: (i: number) => scrollToStage(i) };

  const copy = (i: number) => (
    <>
      <p className="zr-kicker">
        <span className="zr-kicker-n">
          {pad(i + 1)}
          <span> / {pad(total)}</span>
        </span>
        <span className="sr-only">{stageLabel(i)}: </span>
        <span className="zr-kicker-t">{L(stages[i].title)}</span>
      </p>
      <h2 id={`stage-h-${i}`} className="zr-h2">
        {L(stages[i].heading)}
      </h2>
      <p className="zr-body">{L(stages[i].body)}</p>
    </>
  );

  const intro = (
    <header className="zr-intro">
      <p className="eyebrow flex items-center justify-center gap-2" data-intro>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-ink text-white">
          <Icon name={value.icon} className="h-3.5 w-3.5" />
        </span>
        {t('valueN', { n: index + 1 })}
      </p>
      <h1 id="chapter-title" className="zr-title">
        <span className="zr-mask">
          <span data-mask>{L(value.name)}</span>
        </span>
      </h1>
      <p className="zr-tag" data-intro>
        {t(theme.tagKey)}
      </p>
      <p className="zr-message" data-intro>
        {L(value.mainMessage)}
      </p>
    </header>
  );

  const finale = (
    <section data-finale className="zr-finale" aria-labelledby="zr-finale-h" data-reached={complete || undefined}>
      <span className="zr-finale-badge" aria-hidden="true">
        <Check className="h-6 w-6" strokeWidth={3.4} />
      </span>
      <h2 id="zr-finale-h" className="zr-h2">
        {t('roadmapComplete', { name: L(value.name) })}
      </h2>
      <p className="zr-body">{L(value.core)}</p>
      <p className="zr-explored">{t('roadmapExplored', { n: done.filter((s) => b.values.some((v) => v.slug === s)).length, total: b.values.length })}</p>
      <div className="zr-actions">
        <a href={valueHref(nextValue.slug)} className="btn-primary">
          {t('nextValue')}: {L(nextValue.name)} <ArrowRight className="h-4 w-4" aria-hidden />
        </a>
        <div className="zr-actions-row">
          <Link to="/vision" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden /> {t('backToVision')}
          </Link>
          <button type="button" className="btn-secondary" onClick={() => document.getElementById('feedback')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })}>
            <MessageSquarePlus className="h-4 w-4" aria-hidden /> {t('feedbackTitle')}
          </button>
        </div>
        <div className="zr-actions-row">
          <button type="button" className="btn-ghost" onClick={() => scrollToStage(0)}>
            <RotateCcw className="h-4 w-4" aria-hidden /> {t('roadmapRestart')}
          </button>
          <ShareMenu compact title={`${L(value.name)} — ${L(b.candidate.name)}`} text={L(value.core)} url={`${window.location.origin}/vision/${value.slug}`} />
        </div>
      </div>
    </section>
  );

  const live = (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {stageLabel(active)}: {L(stages[active].title)}
    </div>
  );

  return (
    <div ref={rootRef} className="zr" data-theme={theme.slug} data-mode={layout.mode} data-size={layout.size} data-quality={quality} data-complete={complete || undefined} data-phase={phase}>
      {canvas ? (
        <div ref={flowRef} className="zr-flow">
          {intro}
          {live}
          <div className="zr-track">
            <div className="zr-sticky">
              <div className="zr-stagebox" data-mode={layout.mode} data-slot={active <= 2 ? 'a' : 'b'} data-hero>
                <ZMap geom={geom} size={layout.size} {...mapProps} />
                <div className="zr-art">
                  {stages.map((_, i) => (
                    <div key={i} className="zr-art-item" data-on={i === active || undefined} aria-hidden="true">
                      <StageScene def={scenes?.scenes[i] ?? null} entered={entered[i]} active={i === active} quality={quality} />
                    </div>
                  ))}
                </div>
                <div className="zr-text" data-first>
                  {stages.map((_, i) => (
                    <article key={i} className="zr-copy" data-on={i === active || undefined} aria-labelledby={`stage-h-${i}`}>
                      {copy(i)}
                    </article>
                  ))}
                </div>
              </div>
            </div>
            <div className="zr-steps">
              {stages.map((s, i) => (
                <section key={s.key} id={`stage-${i + 1}`} data-stage={i} className="zr-spacer" aria-hidden="true" />
              ))}
              <div className="zr-dwell" data-dwell aria-hidden="true" />
            </div>
          </div>
          {finale}
        </div>
      ) : (
        <div ref={flowRef} className="zr-flow">
          {intro}
          {live}
          <div className="zr-hero" data-hero>
            <ZMap geom={geom} size={layout.size} {...mapProps} />
          </div>
          <div className="zr-start" data-intro>
            <button type="button" className="btn-primary" onClick={() => scrollToStage(0)}>
              {t('roadmapStart')} <ArrowDown className="h-4 w-4" aria-hidden />
            </button>
          </div>
          {stages.map((s, i) => (
            <section key={s.key} id={`stage-${i + 1}`} data-stage={i} data-state={state(i)} data-layout={'abcde'[i % 5]} className="zr-stage" aria-labelledby={`stage-h-${i}`}>
              <StageScene def={scenes?.scenes[i] ?? null} entered={entered[i]} quality={quality} />
              <div className="zr-copy" data-on={i === active || undefined}>
                {copy(i)}
              </div>
            </section>
          ))}
          {finale}
        </div>
      )}
    </div>
  );
}
