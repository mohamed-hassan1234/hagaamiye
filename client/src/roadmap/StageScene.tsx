import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import { buildScene, type BuiltScene, type SceneDef } from './sceneRunner';
import type { Quality } from '../lib/motion';

interface Props {
  def: SceneDef | null;
  entered: boolean;
  /** Canvas mode only: when false the scene is not the current one, so a running timeline jumps to its finished frame. */
  active?: boolean;
  quality: Quality;
}

/**
 * One stage illustration. Its timeline is built paused; it plays once, automatically, when the stage first comes
 * into view (never blocking scroll) and then rests on its finished frame. Stages the visitor jumped past are
 * shown finished at once. Reduced motion shows the finished still.
 */
export const StageScene = memo(function StageScene({ def, entered, active, quality }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const built = useRef<BuiltScene | null>(null);
  const played = useRef(false);

  useLayoutEffect(() => {
    const svg = box.current?.querySelector('svg');
    if (!def || !svg) return;
    const b = buildScene(svg as SVGSVGElement, def, quality === 'lite' ? 1.3 : 1);
    built.current = b;
    played.current = false;
    if (quality === 'reduced') {
      b.tl.progress(1, false);
      played.current = true;
    }
    return () => {
      b.dispose();
      built.current = null;
    };
  }, [def, quality]);

  useEffect(() => {
    const b = built.current;
    if (!entered || !b || played.current || !box.current) return;
    played.current = true;
    const r = box.current.getBoundingClientRect();
    const onScreen = r.bottom > 0 && r.top < window.innerHeight;
    if (onScreen) b.tl.play(0);
    else b.tl.progress(1, false);
  }, [entered, def]);

  useEffect(() => {
    // interruption safety: never leave a stale half-played scene behind when the visitor scrolls on
    if (active === false && built.current?.tl.isActive()) built.current.tl.progress(1, false);
  }, [active]);

  return (
    <div ref={box} className="zr-scene" data-ready={def ? 'true' : 'false'}>
      {def ? <def.Art /> : <div className="zr-scene-ph" />}
    </div>
  );
});
