import { describe, expect, it } from 'vitest';
import {
  analyzeSkinColorimetry,
  deltaE2000,
  evaluateGarmentColorPair,
  hexToLab,
  hexToRgb,
  isNeutralLab,
  rgbToHex,
  scoreGarmentSkinHarmony,
} from '../src/colorimetry.js';

describe('CIELAB & CIEDE2000 Colorimetry Engine', () => {
  it('matches published Sharma et al. (2005) CIEDE2000 reference pair #1', () => {
    // Reference Pair #1 from Gaurav Sharma et al., Color Research & Application 2005:
    // (50.0, 2.6772, -79.7751) vs (50.0, 0.0, -82.7485) -> ΔE00 = 2.0425
    const dE = deltaE2000(
      { L: 50.0, a: 2.6772, b: -79.7751 },
      { L: 50.0, a: 0.0, b: -82.7485 },
    );
    expect(dE).toBeCloseTo(2.0425, 3);
  });

  it('matches published Sharma et al. (2005) CIEDE2000 reference pair #2', () => {
    // Pair #2: (50.0, 3.1571, -77.2803) vs (50.0, 0.0, -82.7485) -> ΔE00 = 2.8615
    const dE = deltaE2000(
      { L: 50.0, a: 3.1571, b: -77.2803 },
      { L: 50.0, a: 0.0, b: -82.7485 },
    );
    expect(dE).toBeCloseTo(2.8615, 3);
  });

  it('returns zero ΔE00 for identical hex colors', () => {
    const lab = hexToLab('#232321');
    expect(deltaE2000(lab, lab)).toBe(0);
  });

  it('classifies warm vs cool skin undertones accurately', () => {
    const warmSkin = analyzeSkinColorimetry('#C9935B');
    const coolSkin = analyzeSkinColorimetry('#D8B5B8');
    expect(warmSkin.undertone).toBe('warm');
    expect(warmSkin.recommendedMetal).toBe('gold');
    expect(coolSkin.undertone).toBe('cool');
    expect(coolSkin.recommendedMetal).toBe('silver');
  });

  it('rewards architectural tonal neutral pairings and flags chromatic clashes', () => {
    const neutralPair = evaluateGarmentColorPair('#232321', '#EFECE6');
    expect(neutralPair.relation).toBe('tonal_neutral');
    expect(neutralPair.score).toBeGreaterThanOrEqual(90);

    const skinHarmony = scoreGarmentSkinHarmony('#232321', '#C9935B');
    expect(skinHarmony).toBeGreaterThanOrEqual(85);
  });

  it('matches Sharma et al. (2005) CIEDE2000 reference pair #3', () => {
    // Pair #3: (50.0, 2.8361, -74.0200) vs (50.0, 0.0, -82.7485) -> ΔE00 = 3.4412
    const dE = deltaE2000(
      { L: 50.0, a: 2.8361, b: -74.0200 },
      { L: 50.0, a: 0.0, b: -82.7485 },
    );
    expect(dE).toBeCloseTo(3.4412, 3);
  });

  it('parses 3-digit hex codes and round-trips sRGB cleanly', () => {
    const rgb = hexToRgb('#F0A');
    expect(rgb).toEqual({ r: 255, g: 0, b: 170 });
    expect(rgbToHex(rgb)).toBe('#FF00AA');
  });

  it('identifies neutral architectural greys vs saturated chromatic tones', () => {
    expect(isNeutralLab(hexToLab('#232321'))).toBe(true);
    expect(isNeutralLab(hexToLab('#EFECE6'))).toBe(true);
    expect(isNeutralLab(hexToLab('#C83228'))).toBe(false);
  });

  it('penalizes high-saturation chromatic color clashes', () => {
    const clash = evaluateGarmentColorPair('#CC2233', '#22AA44');
    expect(clash.score).toBeLessThan(70);
  });
});
