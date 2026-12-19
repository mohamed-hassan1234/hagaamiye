import type { CSSProperties, ImgHTMLAttributes } from 'react';
import type { Media, MediaVariant } from '../lib/types';
import { useL } from '../lib/bootstrap';

export function srcSet(variants: MediaVariant[], format: string) {
  return variants
    .filter((v) => v.f === format)
    .sort((a, b) => a.w - b.w)
    .map((v) => `${v.url} ${v.w}w`)
    .join(', ');
}

export function bestUrl(media: Pick<Media, 'variants' | 'src'>, targetWidth: number, format = 'webp') {
  const list = media.variants.filter((v) => v.f === format).sort((a, b) => a.w - b.w);
  return (list.find((v) => v.w >= targetWidth) ?? list[list.length - 1])?.url ?? media.src;
}

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet'> & {
  media: Media;
  sizes: string;
  priority?: boolean;
  useFocal?: boolean;
  imgStyle?: CSSProperties;
};

/** Responsive AVIF/WebP picture with explicit dimensions (prevents layout shift). */
export function Picture({ media, sizes, priority, useFocal, className, imgStyle, alt, ...rest }: Props) {
  const L = useL();
  const avif = srcSet(media.variants, 'avif');
  const webp = srcSet(media.variants, 'webp');
  return (
    <picture>
      {avif && <source type="image/avif" srcSet={avif} sizes={sizes} />}
      {webp && <source type="image/webp" srcSet={webp} sizes={sizes} />}
      <img
        src={media.src}
        width={media.width}
        height={media.height}
        alt={alt ?? L(media.alt)}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        {...(priority ? { fetchPriority: 'high' } : {})}
        className={className}
        style={{ ...(useFocal ? { objectPosition: `${media.focalX}% ${media.focalY}%` } : {}), ...imgStyle }}
        {...rest}
      />
    </picture>
  );
}
