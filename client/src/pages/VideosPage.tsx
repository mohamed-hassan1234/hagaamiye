import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Search, Play, Clapperboard } from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { VideoCard, VideoThumb } from '../components/VideoCard';
import { formatDuration } from '../components/VideoPlayer';
import { api } from '../lib/api';
import { isPreviewMode, useL } from '../lib/bootstrap';
import type { L, VideoItem } from '../lib/types';

interface ListResponse {
  items: VideoItem[];
  total: number;
  page: number;
  pages: number;
  featured: VideoItem | null;
  categories: { slug: string; name: L }[];
}

export default function VideosPage() {
  const { t } = useTranslation();
  const L = useL();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const orientation = params.get('orientation') ?? '';
  const [q, setQ] = useState(params.get('q') ?? '');
  const [page, setPage] = useState(1);

  // debounce search into the URL
  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = new URLSearchParams(params);
      if (q.trim()) p.set('q', q.trim());
      else p.delete('q');
      if (p.toString() !== params.toString()) setParams(p, { replace: true });
    }, 300);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  useEffect(() => setPage(1), [category, orientation, params]);

  const setFilter = (key: string, val: string) => {
    const p = new URLSearchParams(params);
    if (val) p.set(key, val);
    else p.delete(key);
    setParams(p, { replace: true });
  };

  const qs = new URLSearchParams();
  if (params.get('q')) qs.set('q', params.get('q')!);
  if (category) qs.set('category', category);
  if (orientation) qs.set('orientation', orientation);
  qs.set('page', String(page));
  if (isPreviewMode()) qs.set('preview', '1');
  const query = useQuery({ queryKey: ['videos', qs.toString()], queryFn: () => api<ListResponse>(`/public/videos?${qs}`), placeholderData: keepPreviousData });
  const unfiltered = useQuery({ queryKey: ['videos', 'shorts', isPreviewMode()], queryFn: () => api<ListResponse>(`/public/videos?orientation=vertical&limit=12${isPreviewMode() ? '&preview=1' : ''}`) });

  const data = query.data;
  const filtering = !!(params.get('q') || category || orientation);
  const featured = !filtering ? data?.featured : null;
  const shorts = !filtering ? unfiltered.data?.items ?? [] : [];
  const grid = (data?.items ?? []).filter((v) => v.id !== featured?.id && (filtering || v.orientation !== 'vertical'));

  return (
    <div className="flex min-h-[100svh] flex-col">
      <Header back="auto" />
      <main id="main" className="flex-1 min-h-[calc(100svh-var(--header-h))] pb-12">
        <section className="container-page pt-[clamp(16px,3svh,36px)] text-center" aria-labelledby="videos-title">
          <p className="eyebrow">CODKA ZAKIYA</p>
          <h1 id="videos-title" className="h1 mt-2">{t('videosTitle')}</h1>
        </section>

        {featured && (
          <section className="container-page mt-6" aria-label={t('featured')}>
            <Link to={`/videos/${featured.slug}`} className="group grid overflow-hidden rounded-[28px] bg-brand-dark text-white shadow-soft focus-ring md:grid-cols-[1.4fr_1fr]">
              <span className="relative block aspect-video overflow-hidden">
                <VideoThumb v={featured} sizes="(min-width: 768px) 60vw, 100vw" className="h-full w-full transition duration-700 group-hover:scale-[1.03]" />
                <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
                  <span className="grid h-16 w-16 place-items-center rounded-full bg-white text-brand-ink shadow-lg transition group-hover:scale-110">
                    <Play className="h-6 w-6 translate-x-0.5 fill-current" />
                  </span>
                </span>
              </span>
              <span className="flex flex-col justify-center p-6 md:p-8">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-brand-fresh">{t('featured')}</span>
                <span className="mt-2 font-display text-2xl font-extrabold leading-tight">{L(featured.title)}</span>
                {L(featured.description) && <span className="mt-2 line-clamp-3 text-sm text-white/75">{L(featured.description)}</span>}
                <span className="mt-4 text-xs font-semibold text-white/60">{[featured.category && L(featured.category.name), formatDuration(featured.duration)].filter(Boolean).join(' · ')}</span>
              </span>
            </Link>
          </section>
        )}

        <section className="container-page mt-8" aria-label={t('search')}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Categories">
              <button type="button" aria-pressed={!category} onClick={() => setFilter('category', '')} className={`pill shrink-0 ${!category ? 'bg-brand-ink text-white' : ''}`}>{t('all')}</button>
              {(data?.categories ?? []).map((c) => (
                <button key={c.slug} type="button" aria-pressed={category === c.slug} onClick={() => setFilter('category', c.slug)} className={`pill shrink-0 ${category === c.slug ? 'bg-brand-ink text-white' : ''}`}>{L(c.name)}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <label className="relative flex-1 md:w-64">
                <span className="sr-only">{t('search')}</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchVideos')} className="h-11 w-full rounded-full border border-brand/20 bg-white pl-9 pr-4 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" />
              </label>
              <select aria-label="Orientation" value={orientation} onChange={(e) => setFilter('orientation', e.target.value)} className="h-11 rounded-full border border-brand/20 bg-white px-3 text-sm font-semibold">
                <option value="">{t('all')}</option>
                <option value="horizontal">{t('horizontal')}</option>
                <option value="vertical">{t('vertical')}</option>
              </select>
            </div>
          </div>
        </section>

        {shorts.length > 0 && (
          <section className="container-page mt-8" aria-labelledby="shorts-title">
            <h2 id="shorts-title" className="eyebrow">{t('shorts')}</h2>
            <ul className="-mx-1 mt-3 flex gap-3 overflow-x-auto px-1 pb-2">
              {shorts.map((v) => (
                <li key={v.id} className="w-[150px] shrink-0 sm:w-[180px]"><VideoCard v={v} vertical /></li>
              ))}
            </ul>
          </section>
        )}

        <section className="container-page mt-8" aria-live="polite" aria-busy={query.isFetching}>
          {query.isError ? (
            <div className="card mx-auto max-w-md p-6 text-center">
              <p>{t('error')}</p>
              <button type="button" className="btn-secondary mt-3" onClick={() => query.refetch()}>{t('retry')}</button>
            </div>
          ) : query.isLoading ? (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <li key={i} className="aspect-video animate-pulse rounded-2xl bg-brand-mint" />)}
            </ul>
          ) : grid.length === 0 && !featured && shorts.length === 0 ? (
            <div className="mx-auto max-w-md py-10 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-mint text-brand-ink"><Clapperboard className="h-7 w-7" aria-hidden /></span>
              <p className="mt-4 font-display text-lg font-bold">{filtering ? t('noResults') : t('noVideos')}</p>
              {!filtering && <p className="mt-1 text-sm text-ink-muted">{t('noVideosHint')}</p>}
            </div>
          ) : (
            <>
              <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                {grid.map((v) => <li key={v.id}><VideoCard v={v} vertical={v.orientation === 'vertical' && filtering} /></li>)}
              </ul>
              {data && data.pages > 1 && (
                <div className="mt-8 flex justify-center gap-2">
                  <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('previous')}</button>
                  <span className="self-center text-sm font-semibold text-ink-muted">{page} / {data.pages}</span>
                  <button type="button" className="btn-secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>{t('next')}</button>
                </div>
              )}
            </>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
