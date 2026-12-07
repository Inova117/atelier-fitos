import type { PatternBlueprint, Point2D } from './pattern-blocks.js';

function pointsToSvgPathMm(pts: Point2D[], offsetX: number, offsetY: number): string {
  if (pts.length === 0) return '';
  const body = pts
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${((p.x + offsetX) * 10).toFixed(1)} ${((p.y + offsetY) * 10).toFixed(1)}`,
    )
    .join(' ');
  return `${body} Z`;
}

/**
 * Export true 1:1 millimeter-scale SVG blueprint suitable for A0 plotter or projector cutting.
 */
export function exportPatternToSvgMm(bp: PatternBlueprint): string {
  const widthMm = (bp.sheetWidthCm * 10).toFixed(1);
  const heightMm = (bp.sheetHeightCm * 10).toFixed(1);

  const piecesSvg = bp.pieces
    .map((piece) => {
      const ox = piece.offsetX;
      const oy = piece.offsetY;
      const seamPath = pointsToSvgPathMm(piece.seamOutline, ox, oy);
      const cutPath = pointsToSvgPathMm(piece.cutOutline, ox, oy);

      const dartsSvg = piece.darts
        .map(
          (d) =>
            `<polyline points="${((d.leftLeg.x + ox) * 10).toFixed(1)},${((d.leftLeg.y + oy) * 10).toFixed(1)} ${((d.apex.x + ox) * 10).toFixed(1)},${((d.apex.y + oy) * 10).toFixed(1)} ${((d.rightLeg.x + ox) * 10).toFixed(1)},${((d.rightLeg.y + oy) * 10).toFixed(1)}" fill="none" stroke="#9E2A2B" stroke-width="1.6" />`,
        )
        .join('\n');

      const internalsSvg = piece.internalLines
        .map(
          ([a, b]) =>
            `<line x1="${((a.x + ox) * 10).toFixed(1)}" y1="${((a.y + oy) * 10).toFixed(1)}" x2="${((b.x + ox) * 10).toFixed(1)}" y2="${((b.y + oy) * 10).toFixed(1)}" stroke="#5A5852" stroke-width="1.2" stroke-dasharray="6 4" />`,
        )
        .join('\n');

      const g0 = piece.grainline[0];
      const g1 = piece.grainline[1];
      const grainSvg = `<line x1="${((g0.x + ox) * 10).toFixed(1)}" y1="${((g0.y + oy) * 10).toFixed(1)}" x2="${((g1.x + ox) * 10).toFixed(1)}" y2="${((g1.y + oy) * 10).toFixed(1)}" stroke="#2D5A43" stroke-width="1.5" />`;

      const notchesSvg = piece.notches
        .map(
          (n) =>
            `<line x1="${((n.position.x + ox) * 10).toFixed(1)}" y1="${((n.position.y + oy) * 10).toFixed(1)}" x2="${((n.inwardTip.x + ox) * 10).toFixed(1)}" y2="${((n.inwardTip.y + oy) * 10).toFixed(1)}" stroke="#141412" stroke-width="2.2" />`,
        )
        .join('\n');

      const drillsSvg = piece.drillPoints
        .map(
          (pt) =>
            `<circle cx="${((pt.x + ox) * 10).toFixed(1)}" cy="${((pt.y + oy) * 10).toFixed(1)}" r="3.5" fill="none" stroke="#9E2A2B" stroke-width="1.4" />`,
        )
        .join('\n');

      const labelsSvg = piece.callouts
        .map(
          (c) =>
            `<text x="${((c.x + ox) * 10).toFixed(1)}" y="${((c.y + oy) * 10).toFixed(1)}" font-family="monospace" font-size="16" fill="#52504A">${c.label}</text>`,
        )
        .join('\n');

      return `<g id="${piece.id}">
        <path d="${cutPath}" fill="none" stroke="#848077" stroke-width="1.3" stroke-dasharray="8 6" />
        <path d="${seamPath}" fill="#FAF8F4" fill-opacity="0.7" stroke="#141412" stroke-width="2" />
        ${dartsSvg}
        ${internalsSvg}
        ${grainSvg}
        ${notchesSvg}
        ${drillsSvg}
        <text x="${(ox * 10 + 18).toFixed(1)}" y="${(oy * 10 + 48).toFixed(1)}" font-family="monospace" font-size="22" font-weight="bold" fill="#141412">${piece.title}</text>
        <text x="${(ox * 10 + 18).toFixed(1)}" y="${(oy * 10 + 74).toFixed(1)}" font-family="monospace" font-size="16" fill="#52504A">${piece.cutQuantity} · SA ${piece.seamAllowanceCm}cm · ${piece.grainAngleDeg === 45 ? '45° BIAS' : 'STRAIGHT GRAIN'}</text>
        ${labelsSvg}
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${widthMm} ${heightMm}">
  <rect width="100%" height="100%" fill="#F5F2EB" />
  <text x="40" y="38" font-family="monospace" font-size="22" fill="#141412">ATELIER // FITOS AAMA/ASTM D6673 CAD · ${bp.sku} ${bp.garmentName} · SIZE ${bp.size} (${bp.lengthVariant.toUpperCase()} · ${bp.postureMode.toUpperCase()}) · 1:1 MM SCALE</text>
  <text x="40" y="${Number(heightMm) - 24}" font-family="monospace" font-size="18" fill="#52504A">SEAM ALLOWANCE ${bp.seamAllowanceCm} CM · PATTERN AREA ${bp.totalPatternAreaM2} M2 · EST. FABRIC @150CM: ${bp.estimatedBoltMetersAt150Cm} M</text>
  ${piecesSvg}
</svg>`;
}

/**
 * Export industry-standard AAMA / ASTM D6673 AutoCAD R12 ASCII DXF (AC1009, $INSUNITS=4 mm):
 * - Layer 1  : Piece Cut Boundary (15 mm seam allowance)
 * - Layer 4  : Balance Notches (slit LINE entities)
 * - Layer 7  : Grainline (warp / 45° bias)
 * - Layer 8  : Internal Lines & Darts (lapel roll, CF line, waist darts)
 * - Layer 13 : Drill / Turn Points (POINT entities for buttons & dart apexes)
 * - Layer 14 : Net Sew / Seam Line
 * - Layer 15 : Piece Annotations (TEXT)
 */
export function exportPatternToDxfR12(bp: PatternBlueprint): string {
  const lines: string[] = [];
  const push = (code: number, value: string | number) => {
    lines.push(String(code), String(value));
  };

  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1009');
  push(9, '$INSUNITS');
  push(70, 4);
  push(0, 'ENDSEC');

  const aamaLayers: Array<[string, number]> = [
    ['1', 7], // AAMA Piece Boundary / Cut Line (15mm SA)
    ['4', 5], // AAMA Balance Notches
    ['7', 3], // AAMA Grainline
    ['8', 1], // AAMA Internal Lines & Darts
    ['13', 6], // AAMA Drill / Turn Points
    ['14', 2], // AAMA Sew / Seam Line
    ['15', 8], // AAMA Text Annotations
  ];

  push(0, 'SECTION');
  push(2, 'TABLES');
  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, aamaLayers.length);
  for (const [name, color] of aamaLayers) {
    push(0, 'LAYER');
    push(2, name);
    push(70, 0);
    push(62, color);
    push(6, 'CONTINUOUS');
  }
  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  push(0, 'SECTION');
  push(2, 'ENTITIES');

  const writeClosedPolyline = (layer: string, pts: Point2D[], ox: number, oy: number) => {
    push(0, 'POLYLINE');
    push(8, layer);
    push(66, 1);
    push(70, 1);
    for (const p of pts) {
      push(0, 'VERTEX');
      push(8, layer);
      push(10, ((p.x + ox) * 10).toFixed(2));
      push(20, ((bp.sheetHeightCm - (p.y + oy)) * 10).toFixed(2));
    }
    push(0, 'SEQEND');
  };

  const writeLine = (layer: string, a: Point2D, b: Point2D, ox: number, oy: number) => {
    push(0, 'LINE');
    push(8, layer);
    push(10, ((a.x + ox) * 10).toFixed(2));
    push(20, ((bp.sheetHeightCm - (a.y + oy)) * 10).toFixed(2));
    push(11, ((b.x + ox) * 10).toFixed(2));
    push(21, ((bp.sheetHeightCm - (b.y + oy)) * 10).toFixed(2));
  };

  const writePoint = (layer: string, p: Point2D, ox: number, oy: number) => {
    push(0, 'POINT');
    push(8, layer);
    push(10, ((p.x + ox) * 10).toFixed(2));
    push(20, ((bp.sheetHeightCm - (p.y + oy)) * 10).toFixed(2));
  };

  const writeText = (layer: string, text: string, xCm: number, yCm: number, heightMm = 18) => {
    push(0, 'TEXT');
    push(8, layer);
    push(10, (xCm * 10).toFixed(2));
    push(20, ((bp.sheetHeightCm - yCm) * 10).toFixed(2));
    push(40, heightMm);
    push(1, text);
  };

  for (const piece of bp.pieces) {
    const ox = piece.offsetX;
    const oy = piece.offsetY;
    writeClosedPolyline('1', piece.cutOutline, ox, oy);
    writeClosedPolyline('14', piece.seamOutline, ox, oy);
    writeLine('7', piece.grainline[0], piece.grainline[1], ox, oy);

    for (const d of piece.darts) {
      writeLine('8', d.leftLeg, d.apex, ox, oy);
      writeLine('8', d.apex, d.rightLeg, ox, oy);
    }
    for (const [a, b] of piece.internalLines) {
      writeLine('8', a, b, ox, oy);
    }
    for (const n of piece.notches) {
      writeLine('4', n.position, n.inwardTip, ox, oy);
    }
    for (const dp of piece.drillPoints) {
      writePoint('13', dp, ox, oy);
    }

    writeText('15', `${piece.title} (${bp.size}) - ${piece.cutQuantity}`, ox + 1.5, oy + 5.0, 20);
    for (const c of piece.callouts) {
      writeText('15', c.label, ox + c.x, oy + c.y, 14);
    }
  }

  push(0, 'ENDSEC');
  push(0, 'EOF');
  return `${lines.join('\n')}\n`;
}
