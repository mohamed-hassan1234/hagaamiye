import { useMediaQuery } from './hooks';
import type { ZSize } from './geometry';

export interface ZLayout {
  /**
   * wide: the approved desktop canvas (Z with illustration and text in its two open triangles);
   * stack: the same canvas re-composed for narrow screens (Z, illustration, text stacked, all in one sticky stage);
   * flow: very short viewports (phone landscape) where nothing can be pinned; the same large Z, then the stages.
   */
  mode: 'wide' | 'stack' | 'flow';
  size: ZSize;
}

export function useZLayout(): ZLayout {
  const short = useMediaQuery('(max-height: 559px)');
  const wide = useMediaQuery('(min-width: 900px)');
  const tablet = useMediaQuery('(min-width: 600px)');
  const compact = useMediaQuery('(max-width: 359px)');
  if (short) return { mode: 'flow', size: tablet ? 'tablet' : 'mobile' };
  if (wide) return { mode: 'wide', size: 'desktop' };
  if (tablet) return { mode: 'stack', size: 'tablet' };
  return { mode: 'stack', size: compact ? 'compact' : 'mobile' };
}
