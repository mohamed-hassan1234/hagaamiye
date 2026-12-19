import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { VideoPlayer, formatDuration } from '../components/VideoPlayer';
import { VideoCard } from '../components/VideoCard';
import { ShareMenu } from '../components/Share';
import { api, ApiError } from '../lib/api';
import { isPreviewMode, useBoot, useL } from '../lib/bootstrap';
import type { VideoItem } from '../lib/types';
import NotFound from './NotFound';

interface Detail {
  video: VideoItem;
  related: VideoItem[];
  prev: VideoItem | null;
  next: VideoItem | null;
}

export default function VideoPage() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const L = useL();
  const b = useBoot();
  const q = useQuery({ queryKey: ['video', slug, isPreviewMode()], queryFn: () => api<Detail>(`/public/videos/${encodeURIComponent(slug)}${isPreviewMode() ? '?preview=1' : ''}`), retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2 });

  useEffect(() => {
    if (q.data) document.title = `${L(q.data.video.title)} — ${L(b.site.siteName)}`;
  }, [q.data, L, b.site.siteName]);

  if (q.error instanceof ApiError && q.error.status === 404) return <NotFound />;
  const d = q.data;
  const v = d?.video;
  const vertical = v?.orientation === 'vertical';

  return (
    <div className="flex min-h-[100svh] flex-col">
      <Header back={{ to: '/videos', label: t('videosTitle') }} />
      <main id="main" className="container-page flex-1 min-h-[calc(100svh-var(--header-h))] pb-12 pt-5">
        {q.isLoading && <div className="aspect-video w-full animate-pulse rounded-3xl bg-brand-mint" />}
        {q.isError && !(q.error instanceof ApiError && q.error.status === 404) && (
          <div className="card mx-auto max-w-md p-6 text-center"><p>{t('error')}</p><button type="button" className="btn-secondary mt-3" onClick={() => q.refetch()}>{t('retry')}</button></div>
        )}
        {v && d && (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <article>
              <div className={vertical ? 'mx-auto max-w-[min(100%,420px)]' : ''}>
                <VideoPlayer video={v} />
              </div>
              <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  {v.category && <Link to={`/videos?category=${v.category.slug}`} className="text-xs font-bold uppercase tracking-wider text-brand-ink">{L(v.category.name)}</Link>}
                  <h1 className="mt-1 font-display text-[clamp(1.3rem,1.1rem+1vw,2rem)] font-extrabold leading-tight text-brand-dark">{L(v.title)}</h1>
                  <p className="mt-1 text-sm text-ink-muted">{[formatDuration(v.duration), v.publishedAt && new Date(v.publishedAt).toLocaleDateString()].filter(Boolean).join(' · ')}</p>
                </div>
                <ShareMenu title={L(v.title)} text={L(v.title)} />
              </div>
              {L(v.description) && <p className="mt-4 whitespace-pre-line leading-relaxed text-ink-muted">{L(v.description)}</p>}
              {L(v.transcript) && (
                <details className="card mt-5 p-4">
                  <summary className="cursor-pointer font-display font-bold text-brand-deep">{t('transcript')}</summary>
                  <p className="mt-3 max-h-80 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-ink-muted">{L(v.transcript)}</p>
                </details>
              )}
              <nav className="mt-6 flex justify-between gap-3" aria-label="Video navigation">
                {d.prev ? <Link to={`/videos/${d.prev.slug}`} className="btn-secondary max-w-[48%]"><ArrowLeft className="h-4 w-4 shrink-0" aria-hidden /><span className="truncate">{L(d.prev.title)}</span></Link> : <span />}
                {d.next && <Link to={`/videos/${d.next.slug}`} className="btn-primary max-w-[48%]"><span className="truncate">{L(d.next.title)}</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden /></Link>}
              </nav>
            </article>
            {d.related.length > 0 && (
              <aside aria-labelledby="related-title">
                <h2 id="related-title" className="eyebrow">{t('related')}</h2>
                <ul className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
                  {d.related.map((r) => <li key={r.id}><VideoCard v={r} /></li>)}
                </ul>
              </aside>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
