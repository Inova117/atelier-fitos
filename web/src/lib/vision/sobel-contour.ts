import { rgbToHex, rgbToLab } from '@atelier/core';
import { solveMeasurementsFromCalipers, type VisionScanResult } from './anthropometry';

/**
 * Compute grayscale horizontal Sobel gradient magnitude |Gx| to locate outer torso edges.
 */
export function findOuterEdgesWithSobel(
  imgData: Uint8ClampedArray,
  W: number,
  H: number,
  yPx: number,
  innerLeftPx: number,
  innerRightPx: number,
  maxExpandPx: number,
): { leftPx: number; rightPx: number; edgeStrength: number } {
  const lum = (x: number, y: number): number => {
    const cx = Math.max(0, Math.min(W - 1, x));
    const cy = Math.max(0, Math.min(H - 1, y));
    const i = (cy * W + cx) * 4;
    return 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
  };

  const sobelX = (x: number, y: number): number =>
    Math.abs(
      -lum(x - 1, y - 1) +
        lum(x + 1, y - 1) -
        2 * lum(x - 1, y) +
        2 * lum(x + 1, y) -
        lum(x - 1, y + 1) +
        lum(x + 1, y + 1),
    );

  let bestLeft = innerLeftPx;
  let bestLeftScore = 0;
  for (let x = Math.max(2, innerLeftPx - maxExpandPx); x <= innerLeftPx + 4; x++) {
    const s = sobelX(x, yPx);
    if (s > bestLeftScore) {
      bestLeftScore = s;
      bestLeft = x;
    }
  }

  let bestRight = innerRightPx;
  let bestRightScore = 0;
  for (let x = innerRightPx - 4; x <= Math.min(W - 3, innerRightPx + maxExpandPx); x++) {
    const s = sobelX(x, yPx);
    if (s > bestRightScore) {
      bestRightScore = s;
      bestRight = x;
    }
  }

  return {
    leftPx: bestLeft,
    rightPx: bestRight,
    edgeStrength: Math.min(1, (bestLeftScore + bestRightScore) / 260),
  };
}

/**
 * Extract dominant human skin tone hex from a bounding box around face/neck (Fitzpatrick I–VI).
 */
export function extractSkinHexFromBox(
  imgData: Uint8ClampedArray,
  W: number,
  H: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): string {
  const skinPixels: Array<{ r: number; g: number; b: number }> = [];
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y += 2) {
    for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x += 2) {
      const idx = (y * W + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      if (r > 52 && g > 30 && b > 18 && r >= g && g >= b * 0.84 && r - b >= 10) {
        skinPixels.push({ r, g, b });
      }
    }
  }

  if (skinPixels.length < 5) return '#C6997B';
  const avg = skinPixels.reduce(
    (a, p) => ({
      r: a.r + p.r / skinPixels.length,
      g: a.g + p.g / skinPixels.length,
      b: a.b + p.b / skinPixels.length,
    }),
    { r: 0, g: 0, b: 0 },
  );
  return rgbToHex(avg);
}

/**
 * Deterministic Stage 2 CIELAB Perimeter + Sobel Edge Silhouette Analyzer.
 */
export function analyzePortraitContourSync(
  imgData: Uint8ClampedArray,
  W: number,
  H: number,
  heightCm: number,
): VisionScanResult {
  const bgSamples: Array<{ L: number; a: number; b: number }> = [];
  for (let x = 0; x < W; x += 2) {
    for (const y of [2, 5, H - 6, H - 3]) {
      const idx = (y * W + x) * 4;
      bgSamples.push(rgbToLab({ r: imgData[idx], g: imgData[idx + 1], b: imgData[idx + 2] }));
    }
  }
  for (let y = 0; y < H; y += 2) {
    for (const x of [2, 5, W - 6, W - 3]) {
      const idx = (y * W + x) * 4;
      bgSamples.push(rgbToLab({ r: imgData[idx], g: imgData[idx + 1], b: imgData[idx + 2] }));
    }
  }

  const meanBg = bgSamples.reduce(
    (acc, p) => ({
      L: acc.L + p.L / bgSamples.length,
      a: acc.a + p.a / bgSamples.length,
      b: acc.b + p.b / bgSamples.length,
    }),
    { L: 0, a: 0, b: 0 },
  );

  const bgStd = Math.sqrt(
    bgSamples.reduce((acc, p) => {
      const d = Math.hypot(p.L - meanBg.L, p.a - meanBg.a, p.b - meanBg.b);
      return acc + d * d;
    }, 0) / Math.max(1, bgSamples.length),
  );
  const threshold = Math.max(11, Math.min(28, 12 + bgStd * 1.45));

  const rawMask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4;
      const lab = rgbToLab({ r: imgData[idx], g: imgData[idx + 1], b: imgData[idx + 2] });
      const dist = Math.hypot(lab.L - meanBg.L, (lab.a - meanBg.a) * 1.3, (lab.b - meanBg.b) * 1.3);
      if (dist > threshold) rawMask[y * W + x] = 1;
    }
  }

  const mask = new Uint8Array(W * H);
  let fgCount = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) neighbors += rawMask[(y + dy) * W + (x + dx)];
      }
      if (neighbors >= 5) {
        mask[y * W + x] = 1;
        fgCount++;
      }
    }
  }

  const fgCoveragePct = Number(((fgCount / (W * H)) * 100).toFixed(1));
  const clutteredBg = bgStd > 14 || fgCoveragePct < 10 || fgCoveragePct > 72;

  let topY = Math.round(H * 0.08);
  let bottomY = Math.round(H * 0.92);
  let foundTop = false;
  let sumX = 0;
  let sumXCount = 0;

  for (let y = Math.round(H * 0.04); y < Math.round(H * 0.96); y++) {
    let rowFg = 0;
    for (let x = Math.round(W * 0.12); x < Math.round(W * 0.88); x++) {
      if (mask[y * W + x]) {
        rowFg++;
        sumX += x;
        sumXCount++;
      }
    }
    if (rowFg >= 8) {
      if (!foundTop) {
        topY = y;
        foundTop = true;
      }
      bottomY = y;
    }
  }

  const centerX = sumXCount > 20 ? Math.round(sumX / sumXCount) : Math.round(W / 2);
  const bodyH = Math.max(Math.round(H * 0.55), bottomY - topY);
  const topYNorm = topY / H;
  const bottomYNorm = Math.min(0.96, (topY + bodyH) / H);
  const centerXNorm = centerX / W;

  const scanRowSpan = (ratioFromTop: number, defaultWidthFrac: number) => {
    const yCenter = Math.min(H - 4, Math.max(4, Math.round(topY + bodyH * ratioFromTop)));
    const spans: Array<[number, number]> = [];

    for (let dy = -2; dy <= 2; dy++) {
      const y = Math.max(1, Math.min(H - 2, yCenter + dy));
      let l = centerX;
      let gap = 0;
      for (let x = centerX; x >= Math.round(W * 0.1); x--) {
        if (mask[y * W + x]) {
          l = x;
          gap = 0;
        } else if (++gap > 4) break;
      }
      let r = centerX;
      gap = 0;
      for (let x = centerX; x <= Math.round(W * 0.9); x++) {
        if (mask[y * W + x]) {
          r = x;
          gap = 0;
        } else if (++gap > 4) break;
      }
      if (r - l >= W * 0.14 && r - l <= W * 0.62) spans.push([l / W, r / W]);
    }

    if (spans.length > 0 && !clutteredBg) {
      const avgL = spans.reduce((s, p) => s + p[0], 0) / spans.length;
      const avgR = spans.reduce((s, p) => s + p[1], 0) / spans.length;
      return { left: avgL, right: avgR, yNorm: yCenter / H, conf: 0.9 };
    }

    const estL = Math.round((centerXNorm - defaultWidthFrac / 2) * W);
    const estR = Math.round((centerXNorm + defaultWidthFrac / 2) * W);
    const sobel = findOuterEdgesWithSobel(imgData, W, H, yCenter, estL, estR, 14);
    return {
      left: sobel.leftPx / W,
      right: sobel.rightPx / W,
      yNorm: yCenter / H,
      conf: clutteredBg ? Number(Math.max(0.42, 0.45 + sobel.edgeStrength * 0.25).toFixed(2)) : 0.78,
    };
  };

  const rawCalipers = [
    { zone: 'shoulder' as const, ...scanRowSpan(0.19, 0.34) },
    { zone: 'chest' as const, ...scanRowSpan(0.285, 0.29) },
    { zone: 'waist' as const, ...scanRowSpan(0.415, 0.23) },
    { zone: 'hip' as const, ...scanRowSpan(0.525, 0.31) },
  ].map((s) => ({
    zone: s.zone,
    yNorm: s.yNorm,
    leftXNorm: Number(s.left.toFixed(3)),
    rightXNorm: Number(s.right.toFixed(3)),
    landmarkConfidence: s.conf,
  }));

  const extractedSkinHex = extractSkinHexFromBox(
    imgData,
    W,
    H,
    Math.round(centerX - W * 0.09),
    Math.round(centerX + W * 0.09),
    Math.round(topY + bodyH * 0.04),
    Math.round(topY + bodyH * 0.16),
  );

  const solved = solveMeasurementsFromCalipers(rawCalipers, heightCm, topYNorm, bottomYNorm, W / H);
  const avgConf = Number((solved.calipers.reduce((s, c) => s + c.landmarkConfidence, 0) / 4).toFixed(2));

  return {
    engineUsed: 'sobel-cielab-contour',
    topYNorm,
    bottomYNorm,
    centerXNorm,
    calipers: solved.calipers,
    estimated: solved.estimated,
    extractedSkinHex,
    foregroundCoveragePct: fgCoveragePct,
    confidence: avgConf,
    methodSummary: `CIELAB + Sobel Edge Silhouette (${fgCoveragePct}% fg, bg σ=${bgStd.toFixed(1)}) + Ramanujan ellipse solver calibrated to ${heightCm} cm.`,
    calibrationAdvisory: clutteredBg
      ? `Complex background detected (σ=${bgStd.toFixed(1)}). Confidence reduced to ${Math.round(avgConf * 100)}% — refine pins with the 2.5× magnifier loupe.`
      : null,
  };
}
