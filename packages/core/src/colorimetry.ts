import type { ContrastLevel, LabColor, RgbColor, SkinColorimetryProfile, Undertone } from './types.js';

/**
 * Parse a 3- or 6-digit hex color string into sRGB [0..255].
 */
export function hexToRgb(hex: string): RgbColor {
  const cleaned = hex.trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.padEnd(6, '0').slice(0, 6);

  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 128, g: 128, b: 128 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Convert sRGB [0..255] to CIE L*a*b* (D65 illuminant, 2° observer).
 */
export function rgbToLab({ r, g, b }: RgbColor): LabColor {
  const toLinear = (channel: number): number => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };

  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);

  // sRGB -> XYZ (D65)
  const x = (lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375) / 0.95047;
  const y = (lr * 0.2126729 + lg * 0.7151522 + lb * 0.072175) / 1.0;
  const z = (lr * 0.0193339 + lg * 0.119192 + lb * 0.9503041) / 1.08883;

  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function hexToLab(hex: string): LabColor {
  return rgbToLab(hexToRgb(hex));
}

/**
 * Exact Sharma, Wu & Dalal (2005) CIEDE2000 perceptual color difference (ΔE00).
 * Validated against official CIEDE2000 reference test pairs.
 */
export function deltaE2000(lab1: LabColor, lab2: LabColor): number {
  const { L: L1, a: a1, b: b1 } = lab1;
  const { L: L2, a: a2, b: b2 } = lab2;

  const kL = 1;
  const kC = 1;
  const kH = 1;

  const rad = (deg: number) => (deg * Math.PI) / 180;
  const deg = (r: number) => (r * 180) / Math.PI;

  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const Cbar = (C1 + C2) / 2;

  const Cbar7 = Cbar ** 7;
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 25 ** 7)));

  const a1Prime = (1 + G) * a1;
  const a2Prime = (1 + G) * a2;

  const C1Prime = Math.sqrt(a1Prime * a1Prime + b1 * b1);
  const C2Prime = Math.sqrt(a2Prime * a2Prime + b2 * b2);

  const hueAngle = (bVal: number, aVal: number): number => {
    if (bVal === 0 && aVal === 0) return 0;
    const h = deg(Math.atan2(bVal, aVal));
    return h >= 0 ? h : h + 360;
  };

  const h1Prime = hueAngle(b1, a1Prime);
  const h2Prime = hueAngle(b2, a2Prime);

  const dLPrime = L2 - L1;
  const dCPrime = C2Prime - C1Prime;

  let dhPrime = 0;
  if (C1Prime * C2Prime !== 0) {
    const diff = h2Prime - h1Prime;
    if (Math.abs(diff) <= 180) {
      dhPrime = diff;
    } else if (diff > 180) {
      dhPrime = diff - 360;
    } else {
      dhPrime = diff + 360;
    }
  }

  const dHPrime = 2 * Math.sqrt(C1Prime * C2Prime) * Math.sin(rad(dhPrime / 2));

  const LbarPrime = (L1 + L2) / 2;
  const CbarPrime = (C1Prime + C2Prime) / 2;

  let hbarPrime = h1Prime + h2Prime;
  if (C1Prime * C2Prime !== 0) {
    if (Math.abs(h1Prime - h2Prime) <= 180) {
      hbarPrime = (h1Prime + h2Prime) / 2;
    } else if (h1Prime + h2Prime < 360) {
      hbarPrime = (h1Prime + h2Prime + 360) / 2;
    } else {
      hbarPrime = (h1Prime + h2Prime - 360) / 2;
    }
  }

  const T =
    1 -
    0.17 * Math.cos(rad(hbarPrime - 30)) +
    0.24 * Math.cos(rad(2 * hbarPrime)) +
    0.32 * Math.cos(rad(3 * hbarPrime + 6)) -
    0.2 * Math.cos(rad(4 * hbarPrime - 63));

  const dTheta = 30 * Math.exp(-(((hbarPrime - 275) / 25) ** 2));
  const CbarPrime7 = CbarPrime ** 7;
  const RC = 2 * Math.sqrt(CbarPrime7 / (CbarPrime7 + 25 ** 7));

  const LbarMinus50Sq = (LbarPrime - 50) ** 2;
  const SL = 1 + (0.015 * LbarMinus50Sq) / Math.sqrt(20 + LbarMinus50Sq);
  const SC = 1 + 0.045 * CbarPrime;
  const SH = 1 + 0.015 * CbarPrime * T;
  const RT = -Math.sin(rad(2 * dTheta)) * RC;

  const termL = dLPrime / (kL * SL);
  const termC = dCPrime / (kC * SC);
  const termH = dHPrime / (kH * SH);

  return Math.sqrt(termL * termL + termC * termC + termH * termH + RT * termC * termH);
}

/**
 * Determine if a color behaves as an architectural wardrobe neutral (low chroma).
 */
export function isNeutralLab(lab: LabColor): boolean {
  const chroma = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  return chroma < 14;
}

/**
 * Analyze a skin hex sample in CIELAB to infer undertone and contrast guidance.
 */
export function analyzeSkinColorimetry(skinHex: string): SkinColorimetryProfile {
  const lab = hexToLab(skinHex);
  // In CIELAB human skin space: higher b* relative to a* indicates golden/warm undertone;
  // lower b* relative to a* indicates rosy/olive-cool undertone.
  const warmthRatio = lab.a !== 0 ? lab.b / Math.max(1, Math.abs(lab.a)) : 1.5;

  let undertone: Undertone = 'neutral';
  if (lab.b >= 16 && warmthRatio > 1.45) {
    undertone = 'warm';
  } else if (lab.b < 13 || warmthRatio < 1.15) {
    undertone = 'cool';
  }

  let contrastLevel: ContrastLevel = 'medium';
  if (lab.L > 72 || lab.L < 38) {
    contrastLevel = 'high';
  } else if (lab.L >= 52 && lab.L <= 66) {
    contrastLevel = 'low';
  }

  const recommendedMetal =
    undertone === 'warm' ? 'gold' : undertone === 'cool' ? 'silver' : 'mixed';

  return {
    hex: skinHex.toUpperCase(),
    lab,
    undertone,
    contrastLevel,
    recommendedMetal,
  };
}

/**
 * Score how harmoniously a garment hex pairs with a user's skin undertone & luminance.
 */
export function scoreGarmentSkinHarmony(garmentHex: string, skinHex?: string): number {
  const skin = analyzeSkinColorimetry(skinHex ?? '#C6997B');
  const gLab = hexToLab(garmentHex);
  const gChroma = Math.sqrt(gLab.a * gLab.a + gLab.b * gLab.b);

  // Neutral architectural garments (ivory, obsidian, charcoal, taupe, stone) flatter almost every skin tone
  if (gChroma < 11) {
    const lumContrast = Math.abs(gLab.L - skin.lab.L);
    // Avoid exact muddying luminance match with very low contrast
    if (lumContrast < 9) return 76;
    return Math.min(97, Math.round(86 + Math.min(11, lumContrast * 0.25)));
  }

  // Chromatic garments: evaluate temperature alignment + luminance separation
  const garmentWarmth = gLab.b - 0.35 * gLab.a;
  let tempScore = 80;
  if (skin.undertone === 'warm') {
    tempScore = garmentWarmth >= -2 ? 93 : 74;
  } else if (skin.undertone === 'cool') {
    tempScore = garmentWarmth <= 6 ? 93 : 75;
  } else {
    tempScore = 88;
  }

  const lumDiff = Math.abs(gLab.L - skin.lab.L);
  const contrastBonus = lumDiff >= 14 ? 5 : lumDiff >= 7 ? 1 : -8;

  return Math.max(58, Math.min(98, Math.round(tempScore + contrastBonus)));
}

export interface ColorPairEvaluation {
  deltaE2000: number;
  relation: 'monochromatic' | 'tonal_neutral' | 'analogous' | 'architectural_contrast' | 'clashing';
  score: number;
}

/**
 * Evaluate editorial pairing harmony between two garment hex colors using CIEDE2000 + hue/chroma geometry.
 */
export function evaluateGarmentColorPair(hexA: string, hexB: string): ColorPairEvaluation {
  const labA = hexToLab(hexA);
  const labB = hexToLab(hexB);
  const dE = Number(deltaE2000(labA, labB).toFixed(2));

  const neutralA = isNeutralLab(labA);
  const neutralB = isNeutralLab(labB);

  // Monochromatic / Tonal dressing (The Row / Lemaire signature)
  if (dE < 14) {
    return { deltaE2000: dE, relation: 'monochromatic', score: dE < 3 ? 84 : 94 };
  }

  // At least one architectural neutral anchor
  if (neutralA || neutralB) {
    const lumSep = Math.abs(labA.L - labB.L);
    const score = lumSep > 18 ? 95 : 88;
    return { deltaE2000: dE, relation: 'tonal_neutral', score };
  }

  // Both chromatic: analyze hue angle difference in a*b* plane
  const hueA = (Math.atan2(labA.b, labA.a) * 180) / Math.PI;
  const hueB = (Math.atan2(labB.b, labB.a) * 180) / Math.PI;
  let hueDiff = Math.abs(hueA - hueB);
  if (hueDiff > 180) hueDiff = 360 - hueDiff;

  if (hueDiff <= 42) {
    return { deltaE2000: dE, relation: 'analogous', score: 87 };
  }
  if (hueDiff >= 145 && hueDiff <= 180) {
    return { deltaE2000: dE, relation: 'architectural_contrast', score: 83 };
  }
  if (hueDiff >= 85 && hueDiff <= 125 && dE > 32) {
    return { deltaE2000: dE, relation: 'clashing', score: 54 };
  }
  return { deltaE2000: dE, relation: 'architectural_contrast', score: 74 };
}
