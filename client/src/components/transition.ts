import { gsap } from 'gsap';
import { prefersReducedMotion } from '../lib/motion';

/**
 * Value-node → chapter transition: a mint disc grows out of the selected node until it fills
 * the viewport, the route changes underneath, then the chapter page dissolves it.
 */
let overlay: HTMLDivElement | null = null;
let busy = false;

export function isTransitioning() {
  return busy;
}

export function runValueTransition(from: DOMRect, navigate: () => void) {
  if (busy) return;
  if (prefersReducedMotion()) {
    navigate();
    return;
  }
  busy = true;
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;
  const r = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
  overlay?.remove();
  overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  Object.assign(overlay.style, {
    position: 'fixed',
    left: `${cx - 24}px`,
    top: `${cy - 24}px`,
    width: '48px',
    height: '48px',
    borderRadius: '999px',
    background: 'radial-gradient(circle, #ffffff 0%, #E9F8F0 60%, #D8F3E5 100%)',
    zIndex: '65',
    pointerEvents: 'none',
    willChange: 'transform',
  } as CSSStyleDeclaration);
  document.body.appendChild(overlay);
  gsap.fromTo(
    overlay,
    { scale: 0.4, opacity: 0.6 },
    {
      scale: (r * 2.1) / 48,
      opacity: 1,
      duration: 0.55,
      ease: 'power3.in',
      onComplete: () => {
        navigate();
        window.scrollTo(0, 0);
        // safety: if the destination never calls finish, clear after a moment
        window.setTimeout(finishValueTransition, 1500);
      },
    },
  );
}

export function finishValueTransition() {
  if (!overlay) {
    busy = false;
    return;
  }
  const el = overlay;
  overlay = null;
  gsap.to(el, {
    opacity: 0,
    duration: 0.45,
    ease: 'power2.out',
    onComplete: () => {
      el.remove();
      busy = false;
    },
  });
}
