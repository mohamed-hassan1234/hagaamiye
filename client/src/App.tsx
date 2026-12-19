import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import IntroPage from './pages/IntroPage';
import VisionPage from './pages/VisionPage';
import { track } from './lib/analytics';

const ChapterPage = lazy(() => import('./pages/ChapterPage'));
const VideosPage = lazy(() => import('./pages/VideosPage'));
const VideoPage = lazy(() => import('./pages/VideoPage'));
const GalleryPage = lazy(() => import('./pages/GalleryPage'));
const PostersPage = lazy(() => import('./pages/PostersPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

export function PageFallback() {
  const { t } = useTranslation();
  return (
    <div className="grid min-h-[100svh] place-items-center" role="status">
      <span className="flex flex-col items-center gap-3 text-sm font-semibold text-ink-muted">
        <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-brand-light border-t-brand" aria-hidden="true" />
        {t('loading')}
      </span>
    </div>
  );
}

/** One video at a time: starting playback pauses any other playing video on the page. */
function useSingleVideo() {
  useEffect(() => {
    const onPlay = (e: Event) => {
      document.querySelectorAll('video').forEach((v) => {
        if (v !== e.target && !v.paused) v.pause();
      });
    };
    document.addEventListener('play', onPlay, true);
    return () => document.removeEventListener('play', onPlay, true);
  }, []);
}

export default function App() {
  const loc = useLocation();
  useSingleVideo();
  useEffect(() => {
    track('pageview', loc.pathname);
  }, [loc.pathname]);

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<IntroPage />} />
        <Route path="/vision" element={<VisionPage />} />
        <Route path="/about" element={<VisionPage aboutOpen />} />
        <Route path="/vision/:slug" element={<ChapterPage />} />
        <Route path="/videos" element={<VideosPage />} />
        <Route path="/videos/:slug" element={<VideoPage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/posters" element={<PostersPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
