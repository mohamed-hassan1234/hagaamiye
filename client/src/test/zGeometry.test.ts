import { describe, expect, it } from 'vitest';
import { ARCH, archContour, buildZ, offsetPolyline, samplePolyline, toPath } from '../intro/zGeometry';

describe('Z geometry', () => {
  it('builds a four-point Z inside the 800×1000 portrait viewBox', () => {
    const z = buildZ();
    expect(z.pts).toHaveLength(4);
    for (const [x, y] of z.pts) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(800);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(1000);
    }
    // top bar runs left → right, bottom bar left → right, diagonal goes back
    expect(z.pts[1][0]).toBeGreaterThan(z.pts[0][0]);
    expect(z.pts[2][0]).toBeLessThan(z.pts[1][0]);
    expect(z.pts[3][0]).toBeGreaterThan(z.pts[2][0]);
  });

  it('samples a polyline evenly with the requested count', () => {
    const pts = samplePolyline([[0, 0], [100, 0], [100, 100]], 21);
    expect(pts).toHaveLength(21);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[20][0]).toBeCloseTo(100);
    expect(pts[20][1]).toBeCloseTo(100);
    expect(pts[10][0]).toBeCloseTo(100);
    expect(pts[10][1]).toBeCloseTo(0);
  });

  it('offsets a straight segment perpendicular to its direction', () => {
    const o = offsetPolyline([[0, 0], [100, 0]], 10);
    expect(Math.abs(o[0][1])).toBeCloseTo(10);
    expect(o[0][0]).toBeCloseTo(0);
  });

  it('keeps arch contours symmetric around the arch centre', () => {
    const c = archContour(20, 41);
    const cx = (ARCH.x0 + ARCH.x1) / 2;
    expect(c[0][0] + c[40][0]).toBeCloseTo(cx * 2);
    expect(c[0][1]).toBeCloseTo(c[40][1]);
    expect(c[20][0]).toBeCloseTo(cx);
  });

  it('serialises to an SVG path', () => {
    expect(toPath([[0, 0], [1.234, 5]])).toBe('M0.0 0.0L1.2 5.0');
  });
});
