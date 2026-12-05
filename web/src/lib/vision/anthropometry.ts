import type { AnthropometricProfile } from '@atelier/core';

export interface CaliperBand {
  zone: 'shoulder' | 'chest' | 'waist' | 'hip';
  yNorm: number;
  leftXNorm: number;
  rightXNorm: number;
  widthCm: number;
  circumferenceCm: number;
  landmarkConfidence: number;
}

export interface VisionScanResult {
  engineUsed: 'mediapipe-pose-33pt' | 'sobel-cielab-contour';
  topYNorm: number;
  bottomYNorm: number;
  centerXNorm: number;
  calipers: CaliperBand[];
  estimated: {
    shoulderWidthCm: number;
    chestCm: number;
    waistCm: number;
    hipCm: number;
    inseamCm: number;
    armLengthCm: number;
  };
  extractedSkinHex: string;
  foregroundCoveragePct: number;
  confidence: number;
  methodSummary: string;
  calibrationAdvisory: string | null;
}

/**
 * Ramanujan's second approximation for ellipse perimeter given breadth and depth-to-breadth ratio.
 */
export function ramanujanEllipsePerimeter(breadthCm: number, depthToBreadthRatio: number): number {
  const a = breadthCm / 2;
  const b = (breadthCm * depthToBreadthRatio) / 2;
  const h = (a - b) ** 2 / (a + b) ** 2;
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
}

/**
 * Convert normalized caliper coordinates into anthropometric widths & circumferences
 * calibrated against the user's known stature (`heightCm`).
 */
export function solveMeasurementsFromCalipers(
  calipers: Array<{
    zone: 'shoulder' | 'chest' | 'waist' | 'hip';
    yNorm: number;
    leftXNorm: number;
    rightXNorm: number;
    landmarkConfidence?: number;
  }>,
  heightCm: number,
  topYNorm: number,
  bottomYNorm: number,
  canvasAspect = 340 / 480,
): {
  calipers: CaliperBand[];
  estimated: VisionScanResult['estimated'];
} {
  const bodyHeightNorm = Math.max(0.35, bottomYNorm - topYNorm);
  const cmPerYNorm = heightCm / bodyHeightNorm;
  const cmPerXNorm = cmPerYNorm * canvasAspect;

  const depthRatios: Record<'shoulder' | 'chest' | 'waist' | 'hip', number> = {
    shoulder: 0.42,
    chest: 0.72,
    waist: 0.74,
    hip: 0.68,
  };

  const solvedBands: CaliperBand[] = calipers.map((c) => {
    const spanX = Math.max(0.08, c.rightXNorm - c.leftXNorm);
    const widthCm = Number((spanX * cmPerXNorm).toFixed(1));
    const circumferenceCm = Number(
      ramanujanEllipsePerimeter(widthCm, depthRatios[c.zone]).toFixed(1),
    );
    return {
      zone: c.zone,
      yNorm: c.yNorm,
      leftXNorm: c.leftXNorm,
      rightXNorm: c.rightXNorm,
      widthCm,
      circumferenceCm,
      landmarkConfidence: c.landmarkConfidence ?? 0.94,
    };
  });

  const byZone = new Map(solvedBands.map((b) => [b.zone, b]));
  return {
    calipers: solvedBands,
    estimated: {
      shoulderWidthCm: Number(Math.max(33, Math.min(58, byZone.get('shoulder')?.widthCm ?? 42)).toFixed(1)),
      chestCm: Number(Math.max(72, Math.min(148, byZone.get('chest')?.circumferenceCm ?? 94)).toFixed(1)),
      waistCm: Number(Math.max(56, Math.min(138, byZone.get('waist')?.circumferenceCm ?? 76)).toFixed(1)),
      hipCm: Number(Math.max(76, Math.min(156, byZone.get('hip')?.circumferenceCm ?? 98)).toFixed(1)),
      inseamCm: Number((heightCm * 0.462).toFixed(1)),
      armLengthCm: Number((heightCm * 0.352).toFixed(1)),
    },
  };
}

/**
 * Generates a studio anatomical silhouette reference portrait accurately scaled to any profile.
 */
export function renderCalibratedStudioPortrait(
  profile: AnthropometricProfile,
  width = 340,
  height = 480,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(width * 0.5, height * 0.36, 30, width * 0.5, height * 0.45, height * 0.65);
  bg.addColorStop(0, '#F7F4EE');
  bg.addColorStop(1, '#E2DDD2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(20, 20, 18, 0.045)';
  ctx.lineWidth = 1;
  for (let x = 20; x < width; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 20; y < height; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const cx = width * 0.5;
  const topY = height * 0.07;
  const bottomY = height * 0.92;
  const bodyH = bottomY - topY;
  const pxPerCm = bodyH / Math.max(140, profile.heightCm);

  const shoulderW = profile.shoulderWidthCm * pxPerCm;
  const chestW = (profile.chestCm / 2.74) * pxPerCm;
  const waistW = (profile.waistCm / 2.76) * pxPerCm;
  const hipW = (profile.hipCm / 2.68) * pxPerCm;

  const headR = bodyH * 0.056;
  const headCy = topY + headR;
  const neckY = topY + bodyH * 0.135;
  const shoulderY = topY + bodyH * 0.185;
  const chestY = topY + bodyH * 0.28;
  const waistY = topY + bodyH * 0.415;
  const hipY = topY + bodyH * 0.53;
  const kneeY = topY + bodyH * 0.74;

  ctx.fillStyle = 'rgba(20, 20, 18, 0.09)';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY + 4, hipW * 0.55, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = profile.skinHex || '#C6997B';
  ctx.beginPath();
  ctx.ellipse(cx, headCy, headR * 0.82, headR * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - headR * 0.34, headCy + headR * 0.75, headR * 0.68, shoulderY - (headCy + headR * 0.65));

  ctx.fillStyle = '#272623';
  ctx.beginPath();
  ctx.moveTo(cx - shoulderW * 0.5, shoulderY);
  ctx.quadraticCurveTo(cx - shoulderW * 0.62, shoulderY + 18, cx - shoulderW * 0.66, waistY + 28);
  ctx.lineTo(cx - shoulderW * 0.51, waistY + 28);
  ctx.lineTo(cx - chestW * 0.49, chestY + 8);
  ctx.bezierCurveTo(cx - waistW * 0.51, waistY - 12, cx - waistW * 0.5, waistY + 10, cx - hipW * 0.5, hipY);
  ctx.quadraticCurveTo(cx - hipW * 0.48, kneeY, cx - hipW * 0.28, bottomY);
  ctx.lineTo(cx - hipW * 0.08, bottomY);
  ctx.lineTo(cx - 4, hipY + 26);
  ctx.lineTo(cx + 4, hipY + 26);
  ctx.lineTo(cx + hipW * 0.08, bottomY);
  ctx.lineTo(cx + hipW * 0.28, bottomY);
  ctx.quadraticCurveTo(cx + hipW * 0.48, kneeY, cx + hipW * 0.5, hipY);
  ctx.bezierCurveTo(cx + waistW * 0.5, waistY + 10, cx + waistW * 0.51, waistY - 12, cx + chestW * 0.49, chestY + 8);
  ctx.lineTo(cx + shoulderW * 0.51, waistY + 28);
  ctx.lineTo(cx + shoulderW * 0.66, waistY + 28);
  ctx.quadraticCurveTo(cx + shoulderW * 0.62, shoulderY + 18, cx + shoulderW * 0.5, shoulderY);
  ctx.quadraticCurveTo(cx, neckY + 10, cx - shoulderW * 0.5, shoulderY);
  ctx.closePath();
  ctx.fill();

  return canvas;
}
