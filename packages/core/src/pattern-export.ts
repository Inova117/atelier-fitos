import type { PatternBlueprint, PatternPiece, Point2D } from './pattern-blocks.js';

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

export function makeAamaBlockName(bp: PatternBlueprint, piece: PatternPiece): string {
  const sku = bp.sku.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const sz = bp.size.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const pid = piece.id.replace(/[^A-Z0-9]/gi, '_').toUpperCase();
  return `${sku}_${sz}_${pid}`;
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
 * Export strict AutoCAD R12 (AC1009) AAMA / ASTM D6673 ASCII DXF (millimeters, pure 7-bit ASCII):
 * - No R2000+ $INSUNITS header variable (strict R12 compliance; units declared in 999 comment & Layer 15).
 * - True AAMA per-piece BLOCK definitions inside SECTION BLOCKS + INSERT placement inside SECTION ENTITIES.
 * - Layer 1  : Piece Cut Boundary (15 mm seam allowance)
 * - Layer 4  : Balance Notches (slit LINE entities)
 * - Layer 7  : Grainline (warp / 45 deg bias)
 * - Layer 8  : Internal Lines, Pleats & Darts
 * - Layer 13 : Drill / Turn Points (POINT entities)
 * - Layer 14 : Net Sew / Seam Line
 * - Layer 15 : AAMA Piece Metadata & Annotations (TEXT)
 */
export function exportPatternToDxfR12(bp: PatternBlueprint): string {
  const lines: string[] = [];
  const toAscii = (v: string | number): string =>
    String(v)
      .replace(/·/g, '-')
      .replace(/°/g, ' DEG')
      .replace(/×/g, 'x')
      .replace(/[^\x20-\x7E]/g, '');
  const push = (code: number, value: string | number) => {
    lines.push(String(code), toAscii(value));
  };

  push(999, 'ATELIER FITOS AAMA/ASTM D6673 AutoCAD R12 DXF - UNITS: MILLIMETERS');
  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1009');
  push(0, 'ENDSEC');

  const aamaLayers: Array<[string, number]> = [
    ['1', 7], // AAMA Piece Boundary / Cut Line (15mm SA)
    ['4', 5], // AAMA Balance Notches
    ['7', 3], // AAMA Grainline
    ['8', 1], // AAMA Internal Lines, Pleats & Darts
    ['13', 6], // AAMA Drill / Turn Points
    ['14', 2], // AAMA Sew / Seam Line
    ['15', 8], // AAMA Piece Name, Quantity & Annotations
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

  const writeClosedPolylineLocal = (layer: string, pts: Point2D[], pieceH: number) => {
    push(0, 'POLYLINE');
    push(8, layer);
    push(66, 1);
    push(70, 1);
    for (const p of pts) {
      push(0, 'VERTEX');
      push(8, layer);
      push(10, (p.x * 10).toFixed(2));
      push(20, ((pieceH - p.y) * 10).toFixed(2));
    }
    push(0, 'SEQEND');
  };

  const writeLineLocal = (layer: string, a: Point2D, b: Point2D, pieceH: number) => {
    push(0, 'LINE');
    push(8, layer);
    push(10, (a.x * 10).toFixed(2));
    push(20, ((pieceH - a.y) * 10).toFixed(2));
    push(11, (b.x * 10).toFixed(2));
    push(21, ((pieceH - b.y) * 10).toFixed(2));
  };

  const writePointLocal = (layer: string, p: Point2D, pieceH: number) => {
    push(0, 'POINT');
    push(8, layer);
    push(10, (p.x * 10).toFixed(2));
    push(20, ((pieceH - p.y) * 10).toFixed(2));
  };

  const writeTextLocal = (layer: string, text: string, xCm: number, yCm: number, pieceH: number, heightMm = 16) => {
    push(0, 'TEXT');
    push(8, layer);
    push(10, (xCm * 10).toFixed(2));
    push(20, ((pieceH - yCm) * 10).toFixed(2));
    push(40, heightMm);
    push(1, text);
  };

  // AAMA / ASTM D6673 BLOCKS Section: one named BLOCK per pattern piece
  push(0, 'SECTION');
  push(2, 'BLOCKS');
  for (const piece of bp.pieces) {
    const blockName = makeAamaBlockName(bp, piece);
    const pieceH = piece.heightCm;
    push(0, 'BLOCK');
    push(8, '0');
    push(2, blockName);
    push(70, 0);
    push(10, '0.00');
    push(20, '0.00');
    push(30, '0.00');

    writeClosedPolylineLocal('1', piece.cutOutline, pieceH);
    writeClosedPolylineLocal('14', piece.seamOutline, pieceH);
    writeLineLocal('7', piece.grainline[0], piece.grainline[1], pieceH);

    for (const d of piece.darts) {
      writeLineLocal('8', d.leftLeg, d.apex, pieceH);
      writeLineLocal('8', d.apex, d.rightLeg, pieceH);
    }
    for (const [a, b] of piece.internalLines) {
      writeLineLocal('8', a, b, pieceH);
    }
    for (const n of piece.notches) {
      writeLineLocal('4', n.position, n.inwardTip, pieceH);
    }
    for (const dp of piece.drillPoints) {
      writePointLocal('13', dp, pieceH);
    }

    writeTextLocal('15', `Piece Name: ${piece.title}`, 1.5, 4.0, pieceH, 18);
    writeTextLocal('15', `Size: ${bp.size} | Quantity: ${piece.cutQuantity}`, 1.5, 6.5, pieceH, 14);
    for (const c of piece.callouts) {
      writeTextLocal('15', c.label, c.x, c.y, pieceH, 12);
    }

    push(0, 'ENDBLK');
    push(8, '0');
  }
  push(0, 'ENDSEC');

  // AAMA / ASTM D6673 ENTITIES Section: instantiate each piece BLOCK via INSERT on the nesting sheet
  push(0, 'SECTION');
  push(2, 'ENTITIES');
  for (const piece of bp.pieces) {
    const blockName = makeAamaBlockName(bp, piece);
    const insertXMm = (piece.offsetX * 10).toFixed(2);
    const insertYMm = ((bp.sheetHeightCm - (piece.offsetY + piece.heightCm)) * 10).toFixed(2);
    push(0, 'INSERT');
    push(8, '0');
    push(2, blockName);
    push(10, insertXMm);
    push(20, insertYMm);
    push(30, '0.00');
    push(41, '1.00');
    push(42, '1.00');
    push(50, '0.00');
  }
  push(0, 'ENDSEC');

  push(0, 'EOF');
  return `${lines.join('\n')}\n`;
}
