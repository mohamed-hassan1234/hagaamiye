import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { buildZ, nodeStates, pathFraction, stagePosition } from '../roadmap/geometry';
import { THEMES } from '../roadmap/themes';
import { buildScene, type SceneModule } from '../roadmap/sceneRunner';
import midnimo from '../roadmap/scenes/midnimo';
import horumar from '../roadmap/scenes/horumar';
import hoggaan from '../roadmap/scenes/hoggaan';
import cadaalad from '../roadmap/scenes/cadaalad';

const MODS: Record<string, SceneModule> = { midnimo, horumar, hoggaan, cadaalad };

describe('Z geometry', () => {
  for (const [w, h] of [
    [520, 600],
    [200, 200],
  ]) {
    const g = buildZ(w, h);
    it(`${w}×${h}: five milestones in Z order on the drawn path`, () => {
      expect(g.nodes).toHaveLength(5);
      const [p1, p2, p3, p4, p5] = g.nodes;
      expect(p1.x).toBeLessThan(w * 0.25); // upper-left end
      expect(Math.abs(p1.y - p2.y)).toBeLessThan(h * 0.14); // the corner milestone sits on the rounded turn
      expect(p2.x).toBeCloseTo(w * 0.8, 0); // outermost point of the upper turn is level with the bar end below
      expect(p3.x).toBeCloseTo(w / 2, 0); // diagonal centre
      expect(p3.y).toBeCloseTo(h / 2, 0);
      expect(p4.x).toBeCloseTo(w * 0.2, 0); // outermost point of the lower turn is level with the bar end above
      expect(p5.x).toBeCloseTo(w * 0.8, 0); // lower-right end
      expect(Math.abs(p4.y - p5.y)).toBeLessThan(h * 0.14);
      expect(p2.y).toBeLessThan(p3.y);
      expect(p3.y).toBeLessThan(p4.y);
    });
    it(`${w}×${h}: bars are parallel and equal, the figure is point-symmetric, the path is tangent-continuous`, () => {
      const a = g.at(2), b = g.at(g.total - 2);
      expect(a.angle).toBeCloseTo(0);
      expect(b.angle).toBeCloseTo(0);
      expect(g.at(0).y).toBeCloseTo(g.at(g.total * 0.0 + 30).y);
      for (const f of [0.1, 0.25, 0.4, 0.5]) {
        const p = g.at(g.total * f), q = g.at(g.total * (1 - f));
        expect(p.x + q.x).toBeCloseTo(w, 0);
        expect(p.y + q.y).toBeCloseTo(h, 0);
      }
      // heading never jumps by more than a hair between neighbouring samples (no kinks)
      let prev = g.at(0).angle;
      for (let i = 1; i <= 400; i++) {
        const ang = g.at((g.total * i) / 400).angle;
        expect(Math.abs(ang - prev)).toBeLessThan(12);
        prev = ang;
      }
    });
    it(`${w}×${h}: marks increase, fractions span 0–1 and points lie on the path`, () => {
      expect(g.fracs[0]).toBe(0);
      expect(g.fracs[4]).toBeCloseTo(1);
      for (let i = 1; i < 5; i++) expect(g.fracs[i]).toBeGreaterThan(g.fracs[i - 1]);
      // the diagonal centre is reached between the two corners, symmetric about the middle
      expect(g.fracs[2]).toBeGreaterThan(0.4);
      expect(g.fracs[2]).toBeLessThan(0.6);
      expect(g.at(0).x).toBeCloseTo(g.nodes[0].x);
      expect(g.at(g.total).x).toBeCloseTo(g.nodes[4].x);
    });
  }
  it('is cached', () => expect(buildZ(520, 600)).toBe(buildZ(520, 600)));
  it('the path is a Z, never an S: the diagonal runs from upper-right to lower-left', () => {
    const g = buildZ(520, 600);
    const a = g.at(g.marks[1] + 40);
    const b = g.at(g.marks[3] - 40);
    expect(a.x).toBeGreaterThan(b.x);
    expect(a.y).toBeLessThan(b.y);
  });
});

describe('scroll → journey position', () => {
  const anchors = [1000, 1800, 2600, 3400, 4200];
  it('clamps before the first and after the last stage', () => {
    expect(stagePosition(0, anchors)).toBe(0);
    expect(stagePosition(9999, anchors)).toBe(4);
  });
  it('interpolates between stages and is monotonic (scrolling back restores earlier values)', () => {
    expect(stagePosition(1400, anchors)).toBeCloseTo(0.5);
    expect(stagePosition(2600, anchors)).toBeCloseTo(2);
    let prev = -1;
    for (let y = 900; y <= 4300; y += 50) {
      const p = stagePosition(y, anchors);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    expect(stagePosition(1400, anchors)).toBe(stagePosition(1400, anchors));
  });
  it('maps to path fractions and node states', () => {
    const g = buildZ(520, 600);
    expect(pathFraction(0, g.fracs)).toBe(0);
    expect(pathFraction(4, g.fracs)).toBeCloseTo(1);
    expect(pathFraction(2, g.fracs)).toBeCloseTo(g.fracs[2]);
    expect(nodeStates(0)).toEqual(['active', 'inactive', 'inactive', 'inactive', 'inactive']);
    expect(nodeStates(2.3)).toEqual(['completed', 'completed', 'active', 'approaching', 'inactive']);
    expect(nodeStates(4)).toEqual(['completed', 'completed', 'completed', 'completed', 'active']);
  });
});

describe('themes and illustrations', () => {
  it('every value has its own art direction', () => {
    expect(new Set(Object.values(THEMES).map((t) => t.decor)).size).toBe(4);
  });
  it.each(Object.keys(MODS))('%s: five distinct scenes, each with art and a script', (slug) => {
    const { scenes } = MODS[slug];
    expect(scenes).toHaveLength(5);
    for (const s of scenes) {
      expect(s.script.length).toBeGreaterThan(3);
      expect(s.dur).toBeGreaterThan(4);
    }
  });
  it.each(Object.keys(MODS))('%s: scenes build and reach a finished frame, replaying identically', (slug) => {
    for (const def of MODS[slug].scenes) {
      const { container } = render(<def.Art />);
      const svg = container.querySelector('svg') as SVGSVGElement;
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      for (const id of Object.keys(def.cast)) expect(svg.querySelector(`[data-student="${id}"]`), id).not.toBeNull();
      const built = buildScene(svg, def);
      built.tl.progress(1, false);
      const end1 = svg.innerHTML;
      built.tl.progress(0.4, false);
      built.tl.progress(1, false);
      expect(svg.innerHTML).toBe(end1);
      built.dispose();
    }
  });
});
