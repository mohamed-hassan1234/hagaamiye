import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Picture } from '../components/Picture';
import { Modal } from '../components/Modal';
import { api } from '../lib/api';
import { useL } from '../lib/bootstrap';
import type { L, Media } from '../lib/types';

export default function GalleryPage() {
  const { t } = useTranslation();
  const L = useL();
  const q = useQuery({ queryKey: ['gallery'], queryFn: () => api<{ items: { id: string; caption: L; media: Media }[] }>('/public/gallery') });
  const items = q.data?.items ?? [];
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setOpen((i) => (i === null ? i : (i + 1) % items.length));
      if (e.key === 'ArrowLeft') setOpen((i) => (i === null ? i : (i - 1 + items.length) % items.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items.length]);

  const cur = open !== null ? items[open] : null;
  return (
    <div className="flex min-h-[100svh] flex-col">
      <Header back="auto" />
      <main id="main" className="container-page flex-1 min-h-[calc(100svh-var(--header-h))] pb-12 pt-[clamp(16px,3svh,36px)]">
        <h1 className="h1 text-center">{t('gallery')}</h1>
        {q.isLoading && <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-brand-mint" />)}</div>}
        {q.isError && <p className="mt-6 text-center">{t('error')}</p>}
        <ul className="mt-6 columns-2 gap-3 md:columns-3">
          {items.map((it, i) => (
            <li key={it.id} className="mb-3 break-inside-avoid">
              <button type="button" onClick={() => setOpen(i)} className="block w-full overflow-hidden rounded-2xl bg-brand-mint focus-ring">
                <Picture media={it.media} sizes="(min-width: 768px) 33vw, 50vw" className="h-auto w-full transition duration-500 hover:scale-[1.03]" alt={L(it.caption) || L(it.media.alt)} />
              </button>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
      <Modal open={!!cur} onClose={() => setOpen(null)} labelledBy="lightbox-caption" wide>
        {cur && (
          <div className="relative">
            <button type="button" onClick={() => setOpen(null)} className="btn-ghost absolute right-1 top-1 z-10 h-10 w-10 min-h-0 bg-white/90 p-0" aria-label={t('close')}><X className="h-5 w-5" /></button>
            <Picture media={cur.media} sizes="90vw" className="max-h-[75svh] w-full rounded-2xl object-contain" alt={L(cur.caption) || L(cur.media.alt)} />
            <div className="mt-3 flex items-center justify-between gap-3">
              <button type="button" className="btn-secondary" onClick={() => setOpen((open! - 1 + items.length) % items.length)} aria-label={t('previous')}><ChevronLeft className="h-4 w-4" /></button>
              <p id="lightbox-caption" className="text-center text-sm text-ink-muted">{L(cur.caption) || `${open! + 1} / ${items.length}`}</p>
              <button type="button" className="btn-secondary" onClick={() => setOpen((open! + 1) % items.length)} aria-label={t('next')}><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
