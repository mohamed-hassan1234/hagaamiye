import { openCampaignValue } from '../lib/openValue';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { gsap } from 'gsap';
import { ArrowUpRight, Play, UserRound, ChevronRight } from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Icon } from '../components/Icon';
import { Picture } from '../components/Picture';
import { useBoot, useL, usePortrait } from '../lib/bootstrap';
import { prefersReducedMotion } from '../lib/motion';
import { runValueTransition, isTransitioning } from '../components/transition';
import { track } from '../lib/analytics';
import { AboutModal } from './About';
import { useImageMapper } from '../lib/imageAnchors';
import type { Anchor, CampaignValue } from '../lib/types';

const DEFAULT_ANCHORS: Anchor[] = [
  { x: -16, y: 30, tx: 30, ty: 50 },
  { x: 116, y: 30, tx: 70, ty: 50 },
  { x: -16, y: 66, tx: 24, ty: 70 },
  { x: 116, y: 66, tx: 76, ty: 70 },
];

/** Phone layout: numbered buttons around the photo, in % of the portrait image (clear of the face). */
const DEFAULT_MOBILE_ANCHORS = [
  { x: 12, y: 40 },
  { x: 88, y: 40 },
  { x: 12, y: 67 },
  { x: 88, y: 67 },
];
const LAST_VALUE = 'zk_last_value';

/** Background: faint abstract Z + flowing contour lines. Pure SVG, animated with CSS only on capable devices. */
function VisionBackdrop({ showZ, showContours }: { showZ: boolean; showContours: boolean }) {
  return (
    <svg data-bg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="vg" cx="50%" cy="42%" r="55%">
          <stop offset="0" stopColor="#E9F8F0" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#F7FCF9" stopOpacity="0.6" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="900" fill="url(#vg)" />
      {showZ && <path d="M330 170 H870 L330 760 H870" fill="none" stroke="#109C55" strokeOpacity="0.035" strokeWidth="120" strokeLinejoin="miter" />}
      {showContours &&
        Array.from({ length: 7 }).map((_, i) => (
          <path
            key={i}
            className="contour-flow"
            d={`M-40 ${520 + i * 34} C 220 ${430 + i * 30}, 420 ${640 + i * 20}, 600 ${560 + i * 26} S 980 ${470 + i * 30}, 1240 ${560 + i * 30}`}
            fill="none"
            stroke={i % 3 === 0 ? '#28A5D5' : '#109C55'}
            strokeOpacity={0.07 + (i % 3) * 0.02}
            strokeWidth="1.4"
            style={{ animationDuration: `${26 + i * 4}s` }}
          />
        ))}
    </svg>
  );
}

function ValueNode({ v, index, anchor, active, dim, onHover, onSelect }: { v: CampaignValue; index: number; anchor: Anchor; active: boolean; dim: boolean; onHover: (s: string | null) => void; onSelect: (e: MouseEvent<HTMLAnchorElement>, v: CampaignValue) => void }) {
  const L = useL();
  const { t } = useTranslation();
  const left = anchor.x < 50;
  return (
    <a
      href={`/vision/${v.slug}`}
      data-node={v.slug}
      onClick={(e) => onSelect(e, v)}
      onMouseEnter={() => onHover(v.slug)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(v.slug)}
      onBlur={() => onHover(null)}
      className="vnode group absolute z-10 hidden w-[clamp(150px,17vw,196px)] -translate-x-1/2 -translate-y-1/2 md:block focus-ring rounded-2xl"
      style={{ left: `${anchor.x}%`, top: `${anchor.y}%` }}
    >
      <span className={`block transition-opacity duration-300 ${dim ? 'opacity-60' : 'opacity-100'}`}>
      <span className={`flex items-center gap-2 rounded-2xl border bg-white/95 p-2 shadow-node lg:gap-3 lg:p-2.5 backdrop-blur transition duration-300 ease-out ${active ? 'scale-[1.05] border-brand ring-4 ring-brand/10' : 'border-brand/15'} ${left ? 'flex-row' : 'flex-row-reverse text-right'}`}>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition duration-300 lg:h-11 lg:w-11 ${active ? 'bg-brand-ink text-white' : 'bg-brand-mint text-brand-ink'}`}>
          <Icon name={v.icon} className={`h-5 w-5 transition-transform duration-500 ${active ? 'scale-110 -rotate-6' : ''}`} />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-[clamp(13px,0.55rem+0.6vw,15px)] font-extrabold tracking-wide text-brand-dark">{L(v.name)}</span>
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            <span className="mr-1 font-display font-extrabold text-brand-ink">{String(index + 1).padStart(2, '0')}</span>
            <span className="sr-only">— </span>
            {t('valueN', { n: index + 1 })}
          </span>
        </span>
      </span>
      <span className={`mt-1.5 block overflow-hidden rounded-xl bg-white/95 px-3 text-[12.5px] leading-snug text-ink-muted shadow-sm transition-all duration-300 ${active ? 'max-h-24 py-2 opacity-100' : 'max-h-0 py-0 opacity-0'} ${left ? 'text-left' : 'text-right'}`}>
        {L(v.core)}
      </span>
      </span>
    </a>
  );
}

export default function VisionPage({ aboutOpen = false }: { aboutOpen?: boolean }) {
  const b = useBoot();
  const L = useL();
  const { t } = useTranslation();
  const nav = useNavigate();
  const loc = useLocation();
  const portrait = usePortrait();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const mapper = useImageMapper(stage, portrait?.width ?? 1600, portrait?.height ?? 2000, portrait?.focalX ?? b.candidate.focalX, portrait?.focalY ?? b.candidate.focalY);
  const values = b.values.slice(0, 4);
  const more = b.values.slice(4);
  const anchors = values.map((v, i) => ({ ...DEFAULT_ANCHORS[i % 4], ...(b.vision.anchors?.[v.slug] ?? {}) }));
  const aboutAnchor = b.vision.anchors?.about ?? { x: 50, y: 84 };
  const mobileAnchors = values.map((v, i) => {
    const a = { ...DEFAULT_MOBILE_ANCHORS[i % 4], ...(b.vision.mobileAnchors?.[v.slug] ?? {}) };
    const m = mapper.map(a.x, a.y);
    // keep the whole 48px button (+ label) inside the stage on very narrow phones
    const padX = mapper.width ? (34 / mapper.width) * 100 : 10;
    return { left: Math.min(100 - padX, Math.max(padX, m.left)), top: Math.min(95, Math.max(8, m.top)) };
  });

  /* Coming back from a value: restore context by highlighting and focusing the node that was opened. */
  useEffect(() => {
    const last = sessionStorage.getItem(LAST_VALUE);
    if (!last || !values.some((v) => v.slug === last)) return;
    setSelected(last);
    const t = window.setTimeout(() => setSelected(null), 1600);
    const el = root.current?.querySelector<HTMLAnchorElement>(window.matchMedia('(min-width: 768px)').matches ? `a.vnode[data-node="${last}"]` : `a[data-mobile-node="${last}"]`);
    el?.focus({ preventScroll: true });
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Entrance choreography (~1.6s): backdrop → portrait → connectors → nodes → actions */
  useLayoutEffect(() => {
    if (!root.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const fast = (loc.state as any)?.fromIntro ? 0.85 : 1;
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.timeScale(1 / fast);
      // fromTo with explicit end states: never depends on whatever computed value happens to be current
      tl.fromTo('[data-bg]', { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'none' }, 0)
        .fromTo('[data-head] > *', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.07 }, 0.05)
        .fromTo('[data-portrait]', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.75, ease: 'power3.inOut', clearProps: 'clipPath' }, 0.15)
        .fromTo('[data-connector]', { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.08, ease: 'power2.out' }, 0.6)
        .fromTo('[data-target]', { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, stagger: 0.06 }, 0.75)
        .fromTo('.vnode, [data-mnode], [data-mobile-node]', { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: 0.45, stagger: 0.08 }, 0.8)
        .fromTo('[data-about]', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 }, 1.15)
        .fromTo('[data-video]', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 }, 1.25);
    }, root);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (e: MouseEvent<HTMLAnchorElement>, v: CampaignValue) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (isTransitioning()) return;
    track('value_open', `/vision/${v.slug}`);
    sessionStorage.setItem(LAST_VALUE, v.slug);
    // 1. activate the node and quiet everything else, 2. outline pulse + icon turn, 3. radial expansion → route
    setSelected(v.slug);
    setHover(v.slug);
    const icon = (e.currentTarget.querySelector('[data-node-icon]') ?? e.currentTarget.querySelector('.rounded-full') ?? e.currentTarget) as HTMLElement;
    gsap.fromTo(icon, { rotate: 0 }, { rotate: 360, duration: 0.5, ease: 'power2.inOut' });
    gsap.fromTo(e.currentTarget, { boxShadow: '0 0 0 0 rgba(16,156,85,0.45)' }, { boxShadow: '0 0 0 14px rgba(16,156,85,0)', duration: 0.5, ease: 'power2.out', clearProps: 'boxShadow' });
    runValueTransition(icon.getBoundingClientRect(), () => openCampaignValue(v.slug));
  };

  const nameWords = L(b.candidate.name);

  return (
    <div ref={root} className="flex min-h-[100svh] flex-col">
      <Header />
      <main id="main" className="relative flex-1">
        <section className="relative overflow-hidden pb-10" aria-labelledby="vision-title">
          <VisionBackdrop showZ={b.vision.background?.showZ !== false} showContours={b.vision.background?.showContours !== false && !prefersReducedMotion()} />
          <div data-head className="relative mx-auto flex max-w-3xl flex-col items-center px-4 pt-[clamp(18px,4svh,44px)] text-center">
            <p className="eyebrow">{L(b.vision.eyebrow)}</p>
            <h1 id="vision-title" className="h1 mt-2 text-balance">
              {nameWords}
            </h1>
            <p className="mt-2 font-display text-[clamp(0.9rem,0.8rem+0.5vw,1.1rem)] font-semibold text-brand-ink">{L(b.vision.supporting)}</p>
          </div>

          {/* Composition: portrait is the anchor, nodes positioned in portrait-relative coordinates */}
          <div className="relative mx-auto mt-[clamp(14px,3svh,32px)] flex justify-center px-4">
            <div ref={stage} data-stage className="relative w-[min(78vw,340px,max(240px,calc((100svh-300px)*0.8)))] md:w-[min(40vw,420px,max(280px,calc((100svh-330px)*0.8)))]" style={{ aspectRatio: '4 / 5' }}>
              <div data-portrait className="arch absolute inset-0 overflow-hidden bg-gradient-to-b from-brand-mint via-[#F3FBF7] to-white ring-1 ring-brand/10">
                {portrait && <Picture media={portrait} sizes="(min-width: 1024px) 420px, (min-width: 768px) 40vw, 78vw" priority className="h-full w-full object-cover mix-blend-multiply" useFocal />}
              </div>

              {/* connectors (percent space, non-scaling strokes) */}
              <svg className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible md:block" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                {values.map((v, i) => {
                  const a = anchors[i];
                  const tx = a.tx ?? 50;
                  const ty = a.ty ?? 50;
                  const sx = a.x < 50 ? a.x + 9 : a.x - 9;
                  const midX = (sx + tx) / 2;
                  const on = hover === v.slug;
                  return (
                    <path
                      key={v.slug}
                      data-connector
                      d={`M${sx} ${a.y} C ${midX} ${a.y}, ${midX} ${ty}, ${tx} ${ty}`}
                      fill="none"
                      stroke={on ? '#109C55' : '#109C55'}
                      strokeOpacity={hover && !on ? 0.18 : on ? 0.9 : 0.45}
                      strokeWidth={on ? 2 : 1.3}
                      vectorEffect="non-scaling-stroke"
                      style={{ transition: 'stroke-opacity .3s, stroke-width .3s' }}
                    />
                  );
                })}
              </svg>
              {values.map((v, i) => (
                <a
                  key={v.slug}
                  href={`/vision/${v.slug}`}
                  data-target
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={(e) => select(e, v)}
                  onMouseEnter={() => setHover(v.slug)}
                  onMouseLeave={() => setHover(null)}
                  className={`absolute z-[5] hidden h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white font-display text-[11px] font-extrabold text-white shadow-sm transition-colors md:grid ${hover === v.slug ? 'bg-brand-deep' : 'bg-brand-ink'}`}
                  style={{ left: `${anchors[i].tx ?? 50}%`, top: `${anchors[i].ty ?? 50}%` }}
                >
                  {i + 1}
                </a>
              ))}

              {/* Phones: the portrait stays the navigation stage — four numbered buttons around the photo */}
              <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible md:hidden" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                {values.map((v, i) => {
                  const m = mobileAnchors[i];
                  const tx = anchors[i].tx ?? 50;
                  const ty = anchors[i].ty ?? 50;
                  return <path key={v.slug} data-connector d={`M${m.left} ${m.top} Q ${(m.left + tx) / 2} ${m.top}, ${tx} ${ty}`} fill="none" stroke="#109C55" strokeOpacity={selected === v.slug ? 0.9 : 0.5} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />;
                })}
              </svg>
              {values.map((v, i) => (
                <span key={v.slug} aria-hidden="true" className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand-ink shadow-sm md:hidden" style={{ left: `${anchors[i].tx ?? 50}%`, top: `${anchors[i].ty ?? 50}%` }} />
              ))}
              {values.map((v, i) => {
                const m = mobileAnchors[i];
                const on = selected === v.slug;
                return (
                  <a
                    key={v.slug}
                    href={`/vision/${v.slug}`}
                    data-mobile-node={v.slug}
                    onClick={(e) => select(e, v)}
                    className={`group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-full outline-none md:hidden ${selected && !on ? 'opacity-60' : ''}`}
                    style={{ left: `${m.left}%`, top: `${m.top}%`, transition: 'opacity .3s' }}
                  >
                    <span
                      className={`relative grid h-12 w-12 place-items-center rounded-full border-2 bg-white font-display text-[17px] font-extrabold text-brand-dark shadow-node ring-[5px] transition duration-200 group-active:scale-95 group-focus-visible:ring-brand/40 ${on ? 'scale-110 border-brand-ink ring-brand/30' : 'border-brand ring-brand/15'}`}
                    >
                      {String(i + 1).padStart(2, '0')}
                      <span data-node-icon className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 border-white bg-brand-ink text-white">
                        <Icon name={v.icon} className="h-3 w-3" />
                      </span>
                    </span>
                    <span className="mt-1 whitespace-nowrap rounded-full bg-white/95 px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wide text-brand-dark shadow-sm">{L(v.name)}</span>
                  </a>
                );
              })}

              {values.map((v, i) => (
                <ValueNode key={v.slug} v={v} index={i} anchor={anchors[i]} active={hover === v.slug} dim={!!hover && hover !== v.slug} onHover={setHover} onSelect={select} />
              ))}

              <Link
                to={b.vision.aboutHref || '/about'}
                data-about
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2 focus-ring rounded-full max-md:!top-[92%]"
                style={{ left: `${aboutAnchor.x}%`, top: `${aboutAnchor.y}%` }}
              >
                <span className="flex items-center gap-2 whitespace-nowrap rounded-full border border-brand/20 bg-white/95 py-1.5 pl-1.5 pr-4 font-display text-[13px] font-extrabold tracking-wide text-brand-dark shadow-node backdrop-blur transition hover:-translate-y-0.5 hover:border-brand">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-ink text-white">
                    <UserRound className="h-4 w-4" aria-hidden />
                  </span>
                  {L(b.vision.aboutLabel)}
                </span>
              </Link>
            </div>
          </div>

          {/* Mobile: labelled nodes reflow into a balanced 2-column grid under the portrait */}
          <ul className="relative mx-auto mt-5 grid max-w-md grid-cols-2 gap-2.5 px-4 md:hidden">
            {values.map((v, i) => (
              <li key={v.slug} data-mnode>
                <a href={`/vision/${v.slug}`} onClick={(e) => select(e, v)} className="flex h-full items-center gap-2.5 rounded-2xl border border-brand/15 bg-white p-2.5 shadow-node active:scale-[0.97] active:bg-brand-mint focus-ring transition">
                  <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-mint text-brand-ink">
                    <Icon name={v.icon} className="h-5 w-5" />
                    <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-brand-ink text-[9px] font-extrabold text-white">{i + 1}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-display text-[14px] font-extrabold text-brand-dark">{L(v.name)}</span>
                    <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">{t('valueN', { n: i + 1 })}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <div className="relative mt-6 flex justify-center px-4">
            <Link to={b.vision.videoHref || '/videos'} data-video className="btn h-12 bg-brand-dark px-6 text-[0.9rem] tracking-wider text-white shadow-node hover:bg-brand-deep">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-white/15">
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
              </span>
              {L(b.vision.videoLabel)}
            </Link>
          </div>
        </section>

        {/* Secondary, conventional navigation */}
        <section className="container-page" aria-labelledby="explore-title">
          <h2 id="explore-title" className="eyebrow text-center">
            {L(b.vision.secondaryTitle)}
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[...values, ...more].map((v, i) => (
              <li key={v.slug}>
                <a href={`/vision/${v.slug}`} onClick={(e) => select(e, v)} className="card group flex h-full flex-col p-4 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-soft focus-ring">
                  <span className="flex items-center justify-between">
                    <span className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-mint text-brand-ink">
                        <Icon name={v.icon} className="h-[18px] w-[18px]" />
                      </span>
                      <span className="font-display text-xs font-bold text-ink-muted">0{i + 1}</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-brand-ink transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                  </span>
                  <span className="mt-3 font-display text-lg font-extrabold tracking-wide text-brand-dark">{L(v.name)}</span>
                  <span className="mt-1 text-sm leading-relaxed text-ink-muted">{L(v.core)}</span>
                  <span className="mt-auto pt-3 text-[11px] font-bold uppercase tracking-wider text-brand-ink">
                    {v.stages.length} {t('stages').toLowerCase()}
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <nav aria-label={t('moreContent')} className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-2">
            {b.site.navigation
              .filter((n) => n.visible)
              .map((n) => (
                <Link key={n.key} to={n.href} className="btn-secondary h-10 min-h-0">
                  <Icon name={n.icon} className="h-4 w-4" />
                  {L(n.label)}
                  <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden />
                </Link>
              ))}
          </nav>

          <p className="mt-10 text-center font-display text-[clamp(1.2rem,1rem+1vw,1.8rem)] font-extrabold tracking-wide text-brand-ink">{L(b.vision.closing)}</p>
        </section>
      </main>
      <Footer />
      <AboutModal open={aboutOpen} onClose={() => nav('/vision')} />
    </div>
  );
}
