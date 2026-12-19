import { useLayoutEffect, useState, type RefObject } from 'react';

/**
 * Maps points stored relative to an image (0–100 % of its natural width/height) to positions inside a
 * container that shows the image with object-fit: cover and an object-position (focal point).
 * Re-computed with ResizeObserver so nodes stay locked to the photo at every size.
 */
export function useImageMapper(ref: RefObject<HTMLElement | null>, imgW: number, imgH: number, focalX = 50, focalY = 50) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [ref]);

  const map = (x: number, y: number) => {
    const { w, h } = box;
    if (!w || !h || !imgW || !imgH) return { left: x, top: y };
    const s = Math.max(w / imgW, h / imgH);
    const dw = imgW * s;
    const dh = imgH * s;
    const ox = (w - dw) * (focalX / 100);
    const oy = (h - dh) * (focalY / 100);
    return { left: ((ox + (x / 100) * dw) / w) * 100, top: ((oy + (y / 100) * dh) / h) * 100 };
  };
  return { map, width: box.w, height: box.h };
}
