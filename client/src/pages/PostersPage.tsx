import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Picture } from '../components/Picture';
import { api } from '../lib/api';
import { useL } from '../lib/bootstrap';
import { track } from '../lib/analytics';
import type { L, Media } from '../lib/types';

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

export default function PostersPage() {
  const { t } = useTranslation();
  const L = useL();
  const q = useQuery({ queryKey: ['posters'], queryFn: () => api<{ items: { id: string; title: L; media: Media; file: Media | null }[] }>('/public/posters') });
  return (
    <div className="flex min-h-[100svh] flex-col">
      <Header back="auto" />
      <main id="main" className="container-page flex-1 min-h-[calc(100svh-var(--header-h))] pb-12 pt-[clamp(16px,3svh,36px)]">
        <h1 className="h1 text-center">{t('posters')}</h1>
        {q.isError && <p className="mt-6 text-center">{t('error')}</p>}
        <ul className="mt-6 grid gap-6 sm:grid-cols-2">
          {(q.data?.items ?? []).map((p) => {
            const file = p.file ?? p.media;
            return (
              <li key={p.id} className="card overflow-hidden">
                <Picture media={p.media} sizes="(min-width: 640px) 50vw, 100vw" className="w-full bg-brand-mint" alt={L(p.title) || L(p.media.alt)} />
                <div className="flex items-center justify-between gap-3 p-4">
                  <h2 className="font-display font-bold text-brand-dark">{L(p.title)}</h2>
                  <a href={`${file.original}?download=1`} download className="btn-secondary shrink-0" onClick={() => track('poster_download')}>
                    <Download className="h-4 w-4" aria-hidden /> {t('download')}
                    <span className="text-xs font-normal text-ink-muted">{file.mime === 'application/pdf' ? 'PDF' : file.mime.split('/')[1]?.toUpperCase()} · {mb(file.size)}</span>
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </main>
      <Footer />
    </div>
  );
}
