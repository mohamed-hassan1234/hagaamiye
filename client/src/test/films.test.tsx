import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import films from '@shared/films.json';
import { buildFilm, type FilmModule } from '../films/engine';
import { BASE_POSE, legAngles, walkDistance } from '../films/rig';
import midnimo from '../films/midnimo';
import horumar from '../films/horumar';
import hoggaan from '../films/hoggaan';
import cadaalad from '../films/cadaalad';

const MODULES: Record<string, FilmModule> = { midnimo, horumar, hoggaan, cadaalad };
const scenesOf = (slug: string) => (films as unknown as Record<string, { key: string; duration: number }[]>)[slug].map((s) => ({ key: s.key, duration: s.duration }));

function mount(slug: string) {
  const mod = MODULES[slug];
  const { container } = render(<mod.Artwork name="TEST" number={1} line="LINE" />);
  const svg = container.querySelector('svg') as SVGSVGElement;
  const seen: number[] = [];
  const film = buildFilm(svg, mod, scenesOf(slug), { onScene: (i) => seen.push(i) });
  return { svg, film, seen };
}

/** Every transform and opacity in the scene that is on screen (hidden scenes are never seen). */
const snapshot = (svg: SVGSVGElement) =>
  Array.from(svg.querySelectorAll<SVGGElement>('[data-scene]'))
    .filter((g) => g.style.display !== 'none')
    .flatMap((g) => Array.from(g.querySelectorAll('[data-student], [data-j], [data-k], [data-cam]')))
    .map((el) => `${el.getAttribute('transform')}|${(el as SVGElement).style.opacity || '1'}`)
    .join(';');

describe('campaign films', () => {
  it.each(Object.keys(MODULES))('%s: every scene in the defaults has artwork, a cast and a script', (slug) => {
    const { svg, film } = mount(slug);
    for (const s of scenesOf(slug)) {
      expect(svg.querySelector(`[data-scene="${s.key}"]`), s.key).not.toBeNull();
      expect(MODULES[slug].scripts[s.key]?.length, s.key).toBeGreaterThan(0);
    }
    expect(film.total).toBeCloseTo(scenesOf(slug).reduce((a, s) => a + s.duration, 0));
    film.dispose();
  });

  it('shows exactly one scene at a time and reports scene changes', () => {
    const { svg, film, seen } = mount('midnimo');
    film.tl.seek(12, false);
    const visible = Array.from(svg.querySelectorAll<SVGGElement>('[data-scene]')).filter((g) => g.style.display !== 'none');
    expect(visible.map((g) => g.dataset.scene)).toEqual(['s3']);
    expect(seen.at(-1)).toBe(2);
    film.dispose();
  });

  it('renders identical frames for the same time whichever way it is reached (safe seeking)', () => {
    const { svg, film } = mount('hoggaan');
    film.tl.seek(20.3, false);
    const a = snapshot(svg);
    film.tl.seek(29, false);
    film.tl.seek(2, false);
    film.tl.seek(20.3, false);
    const b = snapshot(svg);
    const da = a.split(';');
    const db = b.split(';');
    const diffs = da.map((x, i) => (x === db[i] ? null : `${i}: ${x} vs ${db[i]}`)).filter(Boolean);
    expect(diffs).toEqual([]);
    film.dispose();
  });

  it('honours edited durations and order without changing the artwork', () => {
    const mod = MODULES.cadaalad;
    const { container } = render(<mod.Artwork name="T" number={4} line="" />);
    const film = buildFilm(container.querySelector('svg')!, mod, [
      { key: 's3', duration: 10 },
      { key: 's1', duration: 3 },
    ]);
    expect(film.starts).toEqual([0, 10]);
    expect(film.total).toBe(13);
    expect(film.sceneAt(11)).toBe(1);
    film.dispose();
  });

  it('walk cycle: the stance foot stays planted while the body moves forward', () => {
    // foot position relative to the ground, sampled during a stance half-cycle, must barely move
    const D = walkDistance(BASE_POSE.s);
    const L = 76 * BASE_POSE.s;
    const footX = (ph: number) => {
      const x = (ph / (Math.PI * 2)) * D; // body advance tied to phase (as the engine does)
      const { thigh, knee } = legAngles(ph); // left leg (positive thigh angle = foot behind the hip)
      const t = (thigh * Math.PI) / 180;
      const k = ((thigh + knee) * Math.PI) / 180;
      return x - (L / 2) * Math.sin(t) - (L / 2) * Math.sin(k);
    };
    // the left leg is the stance leg while its thigh swings backwards: phase −π/2 … π/2
    const xs = [-1.5, -1.1, -0.7, -0.3, 0, 0.3, 0.7, 1.1, 1.5].map((p) => footX(p));
    const drift = Math.max(...xs) - Math.min(...xs);
    expect(drift).toBeLessThan(D * 0.03); // a sliding foot would drift about D/2 (≈73 units) per step
  });
});
