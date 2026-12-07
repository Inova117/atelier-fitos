import { hexToRgb, type FitSimulationResult, type GarmentSpec } from '@atelier/core';
import type { CaliperBand } from './vision-cv';

/**
 * REAL 2D Subdivided Bilinear Fabric Mesh-Warp Renderer on HTML5 Canvas.
 * Warps a 16x22 textured textile grid onto the shopper's actual silhouette calipers
 * with cylindrical studio shading, procedural weave grain, drape folds, and tension creases.
 */
export function renderTexturedMeshWarp(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  garment: GarmentSpec,
  simulation: FitSimulationResult | null,
  calipers: CaliperBand[],
  seatedMode: boolean,
): void {
  const byZone = new Map(calipers.map((c) => [c.zone, c]));
  const simMap = new Map(simulation?.zones.map((z) => [z.zone, z]) ?? []);

  const sh = byZone.get('shoulder') ?? { yNorm: 0.19, leftXNorm: 0.32, rightXNorm: 0.68 };
  const ch = byZone.get('chest') ?? { yNorm: 0.29, leftXNorm: 0.34, rightXNorm: 0.66 };
  const wa = byZone.get('waist') ?? { yNorm: 0.42, leftXNorm: 0.37, rightXNorm: 0.63 };
  const hi = byZone.get('hip') ?? { yNorm: 0.54, leftXNorm: 0.33, rightXNorm: 0.67 };

  const easePx = (z: 'shoulder' | 'chest' | 'waist' | 'hip') => {
    const delta = simMap.get(z)?.easeDeltaCm ?? 5;
    return Math.max(-4, Math.min(18, delta * 0.72));
  };

  const isTrouser = garment.category === 'trouser';
  const isLong =
    garment.category === 'dress' || garment.croquisType === 'trench' || garment.croquisType === 'coat';

  const topY = (isTrouser ? wa.yNorm : sh.yNorm) * height;
  const bottomY = isTrouser
    ? height * 0.91
    : isLong
      ? height * 0.83
      : seatedMode && garment.category === 'adaptive'
        ? hi.yNorm * height + 14
        : hi.yNorm * height + 36;

  // Build vertical anchor curve (leftX, rightX) along normalized garment height v ∈ [0..1]
  const anchors = isTrouser
    ? [
        { y: wa.yNorm * height, l: wa.leftXNorm * width - easePx('waist') * 0.5, r: wa.rightXNorm * width + easePx('waist') * 0.5 },
        { y: hi.yNorm * height, l: hi.leftXNorm * width - easePx('hip') * 0.6, r: hi.rightXNorm * width + easePx('hip') * 0.6 },
        { y: bottomY, l: hi.leftXNorm * width - easePx('hip') * 0.5, r: hi.rightXNorm * width + easePx('hip') * 0.5 },
      ]
    : [
        { y: sh.yNorm * height, l: sh.leftXNorm * width - easePx('shoulder') * 0.65, r: sh.rightXNorm * width + easePx('shoulder') * 0.65 },
        { y: ch.yNorm * height, l: ch.leftXNorm * width - easePx('chest') * 0.55, r: ch.rightXNorm * width + easePx('chest') * 0.55 },
        { y: wa.yNorm * height, l: wa.leftXNorm * width - easePx('waist') * 0.5, r: wa.rightXNorm * width + easePx('waist') * 0.5 },
        { y: hi.yNorm * height, l: hi.leftXNorm * width - easePx('hip') * 0.55, r: hi.rightXNorm * width + easePx('hip') * 0.55 },
        {
          y: bottomY,
          l: hi.leftXNorm * width - easePx('hip') * 0.55 - (isLong ? 12 : 2),
          r: hi.rightXNorm * width + easePx('hip') * 0.55 + (isLong ? 12 : 2),
        },
      ];

  const sampleLR = (y: number): { l: number; r: number } => {
    if (y <= anchors[0].y) return { l: anchors[0].l, r: anchors[0].r };
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (y >= a.y && y <= b.y) {
        const t = (y - a.y) / Math.max(1, b.y - a.y);
        const s = t * t * (3 - 2 * t);
        return { l: a.l + (b.l - a.l) * s, r: a.r + (b.r - a.r) * s };
      }
    }
    const last = anchors[anchors.length - 1];
    return { l: last.l, r: last.r };
  };

  const baseRgb = hexToRgb(garment.colorHex);
  const rows = 24;
  const cols = 16;

  const hasChestTension = simMap.get('chest')?.status === 'critical_tension';
  const hasWaistTension = simMap.get('waist')?.status === 'critical_tension';

  ctx.save();

  // Draw subdivided warped quad mesh with cylindrical Lambertian lighting + weave texture + tension pull folds
  for (let r = 0; r < rows; r++) {
    const v0 = r / rows;
    const v1 = (r + 1) / rows;
    const y0 = topY + (bottomY - topY) * v0;
    const y1 = topY + (bottomY - topY) * v1;
    const span0 = sampleLR(y0);
    const span1 = sampleLR(y1);

    // Subtle trouser leg split below crotch
    const isLegSplit = isTrouser && v0 > 0.34;

    for (let c = 0; c < cols; c++) {
      const u0 = c / cols;
      const u1 = (c + 1) / cols;
      if (isLegSplit && u0 >= 0.44 && u1 <= 0.56) continue;

      // Neckline scoop cutout at top center
      if (!isTrouser && v0 < 0.08 && u0 > 0.32 && u1 < 0.68) continue;

      const x00 = span0.l + (span0.r - span0.l) * u0;
      const x10 = span0.l + (span0.r - span0.l) * u1;
      const x01 = span1.l + (span1.r - span1.l) * u0;
      const x11 = span1.l + (span1.r - span1.l) * u1;

      // Cylindrical lighting normal across torso width (u ∈ [0..1])
      const uMid = (u0 + u1) / 2;
      const angle = (uMid - 0.5) * Math.PI;
      const cylLight = 0.72 + 0.34 * Math.cos(angle - 0.25);

      // Vertical fabric drape fold oscillation (stronger on fluid low-drape fabrics)
      const drapeFold =
        (1 - garment.fabric.drapeCoefficient) * 0.08 * Math.sin(uMid * Math.PI * 6 + v0 * 2.2) * v0;

      // Horizontal tension pull lines when critical strain detected
      const inTensionBand =
        (hasChestTension && v0 > 0.14 && v0 < 0.38) || (hasWaistTension && v0 > 0.38 && v0 < 0.62);
      const tensionRipple = inTensionBand ? 0.11 * Math.sin(v0 * 52) : 0;

      // Procedural textile weave micro-grain
      const weaveGrain =
        garment.fabric.construction === 'knit'
          ? ((c % 2 === 0 ? 1 : -1) * 0.045)
          : (((r + c) % 2 === 0 ? 1 : -1) * 0.022);

      const shade = Math.max(0.45, Math.min(1.22, cylLight + drapeFold + tensionRipple + weaveGrain));
      const rr = Math.min(255, Math.round(baseRgb.r * shade));
      const gg = Math.min(255, Math.round(baseRgb.g * shade));
      const bb = Math.min(255, Math.round(baseRgb.b * shade));

      ctx.fillStyle = `rgba(${rr}, ${gg}, ${bb}, 0.87)`;
      ctx.beginPath();
      ctx.moveTo(x00, y0);
      ctx.lineTo(x10, y0);
      ctx.lineTo(x11, y1);
      ctx.lineTo(x01, y1);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Tailored seam & lapel drafting accents over the warped mesh
  const topSpan = sampleLR(topY);
  const cx = (topSpan.l + topSpan.r) / 2;
  ctx.strokeStyle =
    baseRgb.r + baseRgb.g + baseRgb.b > 540 ? 'rgba(20,20,18,0.28)' : 'rgba(255,255,255,0.26)';
  ctx.lineWidth = 1.2;

  if (!isTrouser) {
    // Center placket / closure line
    ctx.beginPath();
    ctx.moveTo(cx, topY + (bottomY - topY) * 0.1);
    ctx.lineTo(cx, bottomY);
    ctx.stroke();

    // Draw articulated sleeves for all sleeved upper garments (blazers, jackets, shirts, knits, coats)
    if (garment.croquisType !== 'dress') {
      const chSpan = sampleLR(ch.yNorm * height);
      const sleeveDrop = hi.yNorm * height + 10;
      const armW = Math.max(20, (topSpan.r - topSpan.l) * 0.21);
      ctx.fillStyle = `rgba(${Math.round(baseRgb.r * 0.86)}, ${Math.round(baseRgb.g * 0.86)}, ${Math.round(baseRgb.b * 0.86)}, 0.84)`;
      ctx.beginPath();
      ctx.moveTo(topSpan.l, topY + 2);
      ctx.lineTo(topSpan.l - armW, sleeveDrop);
      ctx.lineTo(chSpan.l - 4, sleeveDrop);
      ctx.lineTo(chSpan.l + 2, ch.yNorm * height + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(topSpan.r, topY + 2);
      ctx.lineTo(topSpan.r + armW, sleeveDrop);
      ctx.lineTo(chSpan.r + 4, sleeveDrop);
      ctx.lineTo(chSpan.r - 2, ch.yNorm * height + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Lapel notched geometry on blazers/coats/trench
    if (garment.croquisType === 'blazer' || garment.croquisType === 'coat' || garment.croquisType === 'trench') {
      ctx.beginPath();
      ctx.moveTo(cx - (topSpan.r - topSpan.l) * 0.21, topY + 3);
      ctx.lineTo(cx, ch.yNorm * height + 18);
      ctx.lineTo(cx + (topSpan.r - topSpan.l) * 0.21, topY + 3);
      ctx.stroke();
    }
  }

  // Seam-ease contour callout & transparent Local CV Mode banner
  ctx.fillStyle = 'rgba(20, 20, 18, 0.78)';
  ctx.fillRect(8, height - 24, width - 16, 18);
  ctx.fillStyle = '#F5F2EB';
  ctx.font = '600 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LOCAL CV FIT & TENSION OVERLAY · ADD BYOK KEY FOR GENERATIVE VTON', width / 2, height - 12);

  ctx.restore();
}
