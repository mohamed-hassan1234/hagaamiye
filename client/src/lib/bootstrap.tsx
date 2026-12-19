import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from './api';
import { applyOverrides } from './i18n';
import type { Bootstrap, L, Lang, Media } from './types';

declare global {
  interface Window {
    __BOOTSTRAP__?: Bootstrap;
  }
}

/** Preview mode = draft content, only honoured by the API for signed-in CMS users. */
export function isPreviewMode() {
  if (typeof window === 'undefined') return false;
  const q = new URLSearchParams(window.location.search).get('preview');
  if (q === '1') sessionStorage.setItem('zk_preview', '1');
  if (q === '0') sessionStorage.removeItem('zk_preview');
  return sessionStorage.getItem('zk_preview') === '1';
}

const Ctx = createContext<Bootstrap | null>(null);

export function BootstrapProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const preview = isPreviewMode();
  const qc = useQueryClient();
  const embedded = !preview ? window.__BOOTSTRAP__ : undefined;
  const q = useQuery({
    queryKey: ['bootstrap', preview],
    queryFn: () => api<Bootstrap>(`/public/bootstrap${preview ? '?preview=1' : ''}`),
    initialData: embedded,
    staleTime: preview ? 0 : 60_000,
    retry: 2,
  });

  // Live preview: the admin editor posts a message after saving a draft.
  useEffect(() => {
    if (!preview) return;
    const onMsg = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'zk:refresh') void qc.invalidateQueries({ queryKey: ['bootstrap'] });
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [preview, qc]);

  useEffect(() => {
    if (q.data) applyOverrides(q.data.translations);
  }, [q.data]);

  if (!q.data) return <>{fallback}</>;
  return <Ctx.Provider value={q.data}>{children}</Ctx.Provider>;
}

export function useBoot() {
  const b = useContext(Ctx);
  if (!b) throw new Error('useBoot outside BootstrapProvider');
  return b;
}

/** Localize a {so,en} value with Somali fallback. */
export function useL() {
  const { i18n } = useTranslation();
  const lang = (i18n.language === 'en' ? 'en' : 'so') as Lang;
  const fn = useCallback((v: L | undefined | null) => (v ? v[lang] || v.so || v.en || '' : ''), [lang]);
  return Object.assign(fn, { lang });
}

export function useMedia(id: string | null | undefined): Media | null {
  const b = useBoot();
  return useMemo(() => (id ? b.media[id] ?? null : null), [b.media, id]);
}

export function usePortrait() {
  const b = useBoot();
  const id = b.vision.portraitMediaId || b.candidate.portraitMediaId;
  return useMedia(id);
}
