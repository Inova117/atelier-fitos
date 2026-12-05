import { describe, expect, it, vi } from 'vitest';
import {
  buildSculptedTorsoGeometry,
  buildSplineSampler,
  circToAxesMeters,
  createResourceTracker,
  disposeResourceTracker,
} from '../src/three/stockmanGeometry.js';

describe('Stockman 3D Parametric Geometry & GPU Resource Hygiene', () => {
  it('converts anatomical circumferences (cm) into physically scaled meter semi-axes', () => {
    const chest = circToAxesMeters(96, 0.72);
    const waist = circToAxesMeters(76, 0.74);
    expect(chest.rx).toBeGreaterThan(waist.rx);
    expect(chest.rz / chest.rx).toBeCloseTo(0.72, 3);
    // Circumference back-check via Ramanujan approximation
    const approxCircCm = Math.PI * (chest.rx + chest.rz) * 100;
    expect(approxCircCm).toBeCloseTo(96, 1);
  });

  it('evaluates smooth monotonic Catmull-Rom splines across anatomical control anchors', () => {
    const sampler = buildSplineSampler([
      { t: 0.0, rx: 0.16, rz: 0.11 },
      { t: 0.5, rx: 0.12, rz: 0.09 },
      { t: 1.0, rx: 0.19, rz: 0.12 },
    ]);
    const mid = sampler(0.5);
    const top = sampler(1.0);
    expect(mid.rx).toBeCloseTo(0.12, 2);
    expect(top.rx).toBeCloseTo(0.19, 2);
    // Clamping outside [0,1] should never produce NaN
    expect(Number.isFinite(sampler(-0.2).rx)).toBe(true);
    expect(Number.isFinite(sampler(1.4).rz)).toBe(true);
  });

  it('builds valid indexed BufferGeometry with normals, UVs, and optional vertex colors', () => {
    const sampler = buildSplineSampler([
      { t: 0, rx: 0.17, rz: 0.12 },
      { t: 0.5, rx: 0.13, rz: 0.1 },
      { t: 1, rx: 0.18, rz: 0.12 },
    ]);
    const geom = buildSculptedTorsoGeometry({
      yStart: 0.68,
      yEnd: 1.45,
      radialSegs: 24,
      heightSegs: 16,
      sampleAxes: sampler,
      vNeckDepth: 0.09,
      hemFlare: 0.02,
      colorFn: () => [0.2, 0.3, 0.4],
    });
    expect(geom.getAttribute('position').count).toBe((24 + 1) * (16 + 1));
    expect(geom.getAttribute('normal').count).toBe((24 + 1) * (16 + 1));
    expect(geom.getAttribute('color').count).toBe((24 + 1) * (16 + 1));
    expect(geom.getIndex()?.count).toBe(24 * 16 * 6);
    geom.dispose();
  });

  it('disposes every tracked GPU geometry, material, and texture and empties arrays cleanly', () => {
    const tracker = createResourceTracker();
    const gDispose = vi.fn();
    const mDispose = vi.fn();
    const tDispose = vi.fn();

    tracker.geometries.push({ dispose: gDispose } as never);
    tracker.materials.push({ dispose: mDispose } as never);
    tracker.textures.push({ dispose: tDispose } as never);

    disposeResourceTracker(tracker);
    expect(gDispose).toHaveBeenCalledTimes(1);
    expect(mDispose).toHaveBeenCalledTimes(1);
    expect(tDispose).toHaveBeenCalledTimes(1);
    expect(tracker.geometries.length).toBe(0);
    expect(tracker.materials.length).toBe(0);
    expect(tracker.textures.length).toBe(0);
  });
});
