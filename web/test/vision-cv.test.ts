import { describe, expect, it } from 'vitest';
import {
  ramanujanEllipsePerimeter,
  solveMeasurementsFromCalipers,
} from '../src/lib/vision-cv.js';

describe('Browser CV Anthropometric Caliper & Ramanujan Solver', () => {
  it('computes accurate Ramanujan ellipse perimeter for a circle (ratio = 1.0)', () => {
    const diameter = 30;
    const circumference = ramanujanEllipsePerimeter(diameter, 1.0);
    expect(circumference).toBeCloseTo(Math.PI * diameter, 4);
  });

  it('converts normalized silhouette calipers into calibrated cm measurements proportional to stature', () => {
    const calipers = [
      { zone: 'shoulder' as const, yNorm: 0.19, leftXNorm: 0.34, rightXNorm: 0.66 },
      { zone: 'chest' as const, yNorm: 0.29, leftXNorm: 0.36, rightXNorm: 0.64 },
      { zone: 'waist' as const, yNorm: 0.41, leftXNorm: 0.39, rightXNorm: 0.61 },
      { zone: 'hip' as const, yNorm: 0.53, leftXNorm: 0.35, rightXNorm: 0.65 },
    ];

    const resShort = solveMeasurementsFromCalipers(calipers, 160, 0.08, 0.92, 340 / 480);
    const resTall = solveMeasurementsFromCalipers(calipers, 185, 0.08, 0.92, 340 / 480);

    expect(resTall.estimated.shoulderWidthCm).toBeGreaterThan(resShort.estimated.shoulderWidthCm);
    expect(resTall.estimated.chestCm).toBeGreaterThan(resShort.estimated.chestCm);
    expect(resTall.estimated.inseamCm).toBeGreaterThan(resShort.estimated.inseamCm);
    expect(resShort.calipers.length).toBe(4);
  });

  it('preserves explicit per-landmark confidence metadata and clamps extreme caliper spans safely', () => {
    const extreme = [
      { zone: 'shoulder' as const, yNorm: 0.19, leftXNorm: 0.48, rightXNorm: 0.52, landmarkConfidence: 0.62 },
      { zone: 'chest' as const, yNorm: 0.29, leftXNorm: 0.05, rightXNorm: 0.95, landmarkConfidence: 0.96 },
      { zone: 'waist' as const, yNorm: 0.41, leftXNorm: 0.4, rightXNorm: 0.6, landmarkConfidence: 0.88 },
      { zone: 'hip' as const, yNorm: 0.53, leftXNorm: 0.35, rightXNorm: 0.65, landmarkConfidence: 0.91 },
    ];
    const solved = solveMeasurementsFromCalipers(extreme, 175, 0.08, 0.92, 340 / 480);
    expect(solved.calipers[0].landmarkConfidence).toBe(0.62);
    expect(solved.estimated.shoulderWidthCm).toBeGreaterThanOrEqual(33);
    expect(solved.estimated.chestCm).toBeLessThanOrEqual(148);
  });
});
