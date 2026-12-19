import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Gauge, PictureInPicture2, Play, Settings2 } from 'lucide-react';
import type { VideoItem } from '../lib/types';
import { useL } from '../lib/bootstrap';
import { track } from '../lib/analytics';
import { srcSet } from './Picture';

export function formatDuration(s: number) {
  if (!s || !isFinite(s)) return '';
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

function autoSource(v: VideoItem) {
  const conn = (navigator as any).connection;
  const slow = conn?.saveData || ['slow-2g', '2g', '3g'].includes(conn?.effectiveType);
  const short = (x: { width: number; height: number }) => Math.min(x.width, x.height);
  const target = slow ? 360 : window.innerWidth < 700 ? 480 : window.innerWidth < 1400 ? 720 : 1080;
  const sorted = [...v.sources].sort((a, b) => short(a) - short(b));
  return [...sorted].reverse().find((s) => short(s) <= target) ?? sorted[0];
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

/**
 * Video player: nothing is downloaded until the visitor presses play (preload="none" + poster),
 * no autoplay with sound, native fullscreen/volume/captions, plus quality, speed and PiP controls.
 */
export function VideoPlayer({ video, autoPlay = false, className = '' }: { video: VideoItem; autoPlay?: boolean; className?: string }) {
  const { t } = useTranslation();
  const L = useL();
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(autoPlay);
  const [quality, setQuality] = useState<string>('auto');
  const [speed, setSpeed] = useState(1);
  const [menu, setMenu] = useState<null | 'q' | 's'>(null);
  const counted = useRef(false);
  const canHls = useMemo(() => !!video.hls && typeof document !== 'undefined' && document.createElement('video').canPlayType('application/vnd.apple.mpegurl') !== '', [video.hls]);
  const src = useMemo(() => {
    if (!video.sources.length) return '';
    if (quality === 'auto') return canHls && video.hls ? video.hls : autoSource(video).url;
    return video.sources.find((s) => s.label === quality)?.url ?? video.sources[0].url;
  }, [quality, video, canHls]);

  useEffect(() => {
    setStarted(autoPlay);
    setQuality('auto');
    counted.current = false;
  }, [video.id, autoPlay]);

  // Switching quality keeps the playback position.
  const switchQuality = (q: string) => {
    const el = ref.current;
    const time = el?.currentTime ?? 0;
    const playing = el && !el.paused;
    setQuality(q);
    setMenu(null);
    requestAnimationFrame(() => {
      const v = ref.current;
      if (!v) return;
      const restore = () => {
        v.currentTime = time;
        if (playing) void v.play().catch(() => {});
        v.removeEventListener('loadedmetadata', restore);
      };
      v.addEventListener('loadedmetadata', restore);
    });
  };

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = speed;
  }, [speed, src]);

  const onPlay = () => {
    if (counted.current) return;
    counted.current = true;
    track('video_play', `/videos/${video.slug}`);
    void fetch(`/api/v1/public/videos/${video.slug}/view`, { method: 'POST' }).catch(() => {});
  };

  const aspect = video.width && video.height ? `${video.width} / ${video.height}` : '16 / 9';
  const vertical = video.orientation === 'vertical';
  const poster = video.thumbnail?.src;

  if (!video.sources.length) {
    return (
      <div className={`grid place-items-center rounded-2xl bg-brand-dark text-white/80 ${className}`} style={{ aspectRatio: aspect }}>
        <p className="p-6 text-center text-sm">{video.status === 'processing' ? 'Processing…' : t('error')}</p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-brand-dark ${className}`} style={{ aspectRatio: aspect, maxHeight: vertical ? '78svh' : undefined, marginInline: vertical ? 'auto' : undefined }}>
      {!started ? (
        <button type="button" onClick={() => setStarted(true)} className="group absolute inset-0 h-full w-full focus-ring" aria-label={`${t('play')}: ${L(video.title)}`}>
          {video.thumbnail && (
            <img
              src={poster}
              srcSet={srcSet(video.thumbnail.variants, 'webp') || undefined}
              sizes="(min-width: 1024px) 900px, 100vw"
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              width={video.width || 1280}
              height={video.height || 720}
            />
          )}
          <span className="absolute inset-0 bg-gradient-to-t from-brand-dark/70 via-brand-dark/10 to-transparent" />
          <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-brand-ink shadow-soft transition group-hover:scale-105">
            <Play className="ml-1 h-7 w-7 fill-current" aria-hidden />
          </span>
          {video.duration > 0 && <span className="absolute bottom-3 right-3 rounded-md bg-black/60 px-2 py-0.5 text-xs font-bold text-white">{formatDuration(video.duration)}</span>}
        </button>
      ) : (
        <>
          <video
            ref={ref}
            key={src}
            src={src}
            poster={poster}
            controls
            playsInline
            autoPlay
            preload="metadata"
            className="absolute inset-0 h-full w-full bg-black object-contain"
            onPlay={onPlay}
            crossOrigin={undefined}
          >
            {video.captions.map((c) => (
              <track key={c.lang} kind="subtitles" src={c.url} srcLang={c.lang} label={c.label} default={c.lang === L.lang} />
            ))}
          </video>
          <div className="absolute right-2 top-2 flex gap-1.5">
            {video.sources.length > 1 && (
              <div className="relative">
                <button type="button" onClick={() => setMenu(menu === 'q' ? null : 'q')} className="grid h-9 min-w-9 place-items-center rounded-full bg-black/55 px-2 text-xs font-bold text-white backdrop-blur hover:bg-black/75 focus-ring" aria-label={t('quality')} aria-expanded={menu === 'q'}>
                  <span className="flex items-center gap-1">
                    <Settings2 className="h-4 w-4" aria-hidden />
                    {quality === 'auto' ? t('auto') : quality}
                  </span>
                </button>
                {menu === 'q' && (
                  <ul role="menu" className="absolute right-0 top-full mt-1 w-28 overflow-hidden rounded-xl bg-brand-dark/95 py-1 text-sm text-white shadow-soft">
                    {['auto', ...video.sources.map((s) => s.label)].map((q) => (
                      <li key={q}>
                        <button role="menuitemradio" aria-checked={quality === q} type="button" onClick={() => switchQuality(q)} className={`w-full px-3 py-1.5 text-left hover:bg-white/10 ${quality === q ? 'font-bold text-brand-fresh' : ''}`}>
                          {q === 'auto' ? t('auto') : q}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="relative">
              <button type="button" onClick={() => setMenu(menu === 's' ? null : 's')} className="grid h-9 place-items-center rounded-full bg-black/55 px-2.5 text-xs font-bold text-white backdrop-blur hover:bg-black/75 focus-ring" aria-label={t('speed')} aria-expanded={menu === 's'}>
                <span className="flex items-center gap-1">
                  <Gauge className="h-4 w-4" aria-hidden />
                  {speed}×
                </span>
              </button>
              {menu === 's' && (
                <ul role="menu" className="absolute right-0 top-full mt-1 w-24 overflow-hidden rounded-xl bg-brand-dark/95 py-1 text-sm text-white shadow-soft">
                  {SPEEDS.map((s) => (
                    <li key={s}>
                      <button role="menuitemradio" aria-checked={speed === s} type="button" onClick={() => { setSpeed(s); setMenu(null); }} className={`w-full px-3 py-1.5 text-left hover:bg-white/10 ${speed === s ? 'font-bold text-brand-fresh' : ''}`}>
                        {s}×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {typeof document !== 'undefined' && (document as any).pictureInPictureEnabled && (
              <button
                type="button"
                onClick={() => {
                  const v = ref.current as any;
                  if (!v) return;
                  if ((document as any).pictureInPictureElement) void (document as any).exitPictureInPicture();
                  else void v.requestPictureInPicture?.().catch(() => {});
                }}
                className="grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/75 focus-ring"
                aria-label={t('pip')}
              >
                <PictureInPicture2 className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
