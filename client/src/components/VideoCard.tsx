import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import type { VideoItem } from '../lib/types';
import { useL } from '../lib/bootstrap';
import { srcSet } from './Picture';
import { formatDuration } from './VideoPlayer';

export function VideoThumb({ v, sizes, className = '' }: { v: VideoItem; sizes: string; className?: string }) {
  const L = useL();
  if (!v.thumbnail) return <div className={`grid place-items-center bg-gradient-to-br from-brand-deep to-brand-dark ${className}`} aria-hidden="true"><Play className="h-8 w-8 text-white/70" /></div>;
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet(v.thumbnail.variants, 'avif')} sizes={sizes} />
      <img src={v.thumbnail.src} srcSet={srcSet(v.thumbnail.variants, 'webp')} sizes={sizes} alt={L(v.title)} loading="lazy" decoding="async" className={`object-cover ${className}`} />
    </picture>
  );
}

export function VideoCard({ v, vertical }: { v: VideoItem; vertical?: boolean }) {
  const L = useL();
  return (
    <Link to={`/videos/${v.slug}`} className="group block focus-ring rounded-2xl">
      <span className={`relative block overflow-hidden rounded-2xl bg-brand-dark ${vertical ? 'aspect-[9/16]' : 'aspect-video'}`}>
        <VideoThumb v={v} sizes={vertical ? '180px' : '(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw'} className="h-full w-full transition duration-500 group-hover:scale-[1.04]" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" aria-hidden="true" />
        <span className="absolute left-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-brand-ink shadow transition group-hover:scale-110" aria-hidden="true">
          <Play className="h-4 w-4 fill-current" />
        </span>
        {v.duration > 0 && <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-bold text-white">{formatDuration(v.duration)}</span>}
      </span>
      <span className="mt-2 block font-display text-[15px] font-bold leading-snug text-ink group-hover:text-brand-deep">{L(v.title)}</span>
      {v.category && <span className="mt-0.5 block text-xs font-semibold text-brand-ink">{L(v.category.name)}</span>}
    </Link>
  );
}
