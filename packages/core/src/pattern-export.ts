import type { PatternBlueprint, Point2D } from './pattern-blocks.js';

function pointsToSvgPath(pts: Point2D[], ox: number, oy: number): string {
  if (pts.length === 0) return '';
  const cmds = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${((p.x + ox) * 10).toFixed(1)} ${((p.y + oy) * 10).toFixed(1)}`);
  return `${cmds.join(' ')} Z`;
}

/**
 * Export industrial 1:1 millimeter scale SVG sewing pattern (1 SVG unit = 1 mm)
 * ready for A0 plotter printing or vector CAD editors.
 */
export function exportPatternToSvgMm(bp: PatternBlueprint): string {
  const widthMm = Math.round(bp.sheetWidthCm * 10);
  const heightMm = Math.round(bp.sheetHeightCm * 10);

  const piecesSvg = bp.pieces
    .map((piece) => {
      const ox = piece.offsetX;
      const oy = piece.offsetY;
      const seamPath = pointsToSvgPath(piece.seamOutline, ox, oy);
      const cutPath = pointsToSvgPath(piece.cutOutline, ox, oy);

      const dartsSvg = piece.darts
        .map(
          (d) =>
            `<path d="M ${((d.leftLeg.x + ox) * 10).toFixed(1)} ${((d.leftLeg.y + oy) * 10).toFixed(1)} L ${((d.apex.x + ox) * 10).toFixed(1)} ${((d.apex.y + oy) * 10).toFixed(1)} L ${((d.rightLeg.x + ox) * 10).toFixed(1)} ${((d.rightLeg.y + oy) * 10).toFixed(1)}" fill="none" stroke="#A6382E" stroke-width="1.4" />`,
        )
        .join('\n');

      const [g0, g1] = piece.grainline;
      const grainSvg = `<line x1="${((g0.x + ox) * 10).toFixed(1)}" y1="${((g0.y + oy) * 10).toFixed(1)}" x2="${((g1.x + ox) * 10).toFixed(1)}" y2="${((g1.y + oy) * 10).toFixed(1)}" stroke="#3B624C" stroke-width="1.3" stroke-dasharray="10 5" />`;

      const notchesSvg = piece.notches
        .map(
          (n) =>
            `<circle cx="${((n.x + ox) * 10).toFixed(1)}" cy="${((n.y + oy) * 10).toFixed(1)}" r="3.5" fill="#141412" />`,
        )
        .join('\n');

      const labelsSvg = piece.callouts
        .map(
          (c) =>
            `<text x="${((c.x + ox) * 10).toFixed(1)}" y="${((c.y + oy) * 10).toFixed(1)}" font-family="monospace" font-size="18" fill="#52504A">${c.label}</text>`,
        )
        .join('\n');

      return `<g id="${piece.id}">
        <path d="${cutPath}" fill="none" stroke="#848077" stroke-width="1.3" stroke-dasharray="8 6" />
        <path d="${seamPath}" fill="#FAF8F4" fill-opacity="0.7" stroke="#141412" stroke-width="2" />
        ${dartsSvg}
        ${grainSvg}
        ${notchesSvg}
        <text x="${(ox * 10 + 18).toFixed(1)}" y="${(oy * 10 + 48).toFixed(1)}" font-family="monospace" font-size="22" font-weight="bold" fill="#141412">${piece.title}</text>
        <text x="${(ox * 10 + 18).toFixed(1)}" y="${(oy * 10 + 74).toFixed(1)}" font-family="monospace" font-size="16" fill="#52504A">${piece.cutQuantity} · SA ${piece.seamAllowanceCm}cm · ${piece.grainAngleDeg === 45 ? '45° BIAS' : 'STRAIGHT GRAIN'}</text>
        ${labelsSvg}
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${widthMm} ${heightMm}">
  <rect width="100%" height="100%" fill="#F5F2EB" />
  <text x="40" y="38" font-family="monospace" font-size="22" fill="#141412">ATELIER // FITOS CAD · ${bp.sku} ${bp.garmentName} · SIZE ${bp.size} (${bp.lengthVariant.toUpperCase()} · ${bp.postureMode.toUpperCase()}) · 1:1 MM SCALE</text>
  <text x="40" y="${heightMm - 24}" font-family="monospace" font-size="18" fill="#52504A">SEAM ALLOWANCE ${bp.seamAllowanceCm} CM · PATTERN AREA ${bp.totalPatternAreaM2} M2 · EST. FABRIC @150CM: ${bp.estimatedBoltMetersAt150Cm} M</text>
  ${piecesSvg}
</svg>`;
}

/**
 * Export authentic AutoCAD R12 ASCII DXF (units = millimeters, $INSUNITS=4)
 * with named industrial layers (SEAM_LINE, CUT_LINE_15MM, DARTS, GRAINLINE, ANNOTATIONS)
 * directly importable in CLO3D, Browzwear, Gerber, Lectra, AutoCAD, and LibreCAD.
 */
export function exportPatternToDxfR12(bp: PatternBlueprint): string {
  const lines: string[] = [];
  const push = (code: number, value: string | number) => {
    lines.push(String(code), String(value));
  };

  // 1. HEADER SECTION
  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1009'); // AutoCAD R12 ASCII universal apparel CAD standard
  push(9, '$INSUNITS');
  push(70, 4); // Millimeters
  push(0, 'ENDSEC');

  // 2. TABLES SECTION (Apparel CAD Layers)
  push(0, 'SECTION');
  push(2, 'TABLES');
  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, 5);

  const layers: Array<[string, number, string]> = [
    ['SEAM_LINE', 7, 'CONTINUOUS'],
    ['CUT_LINE_15MM', 8, 'DASHED'],
    ['DARTS', 1, 'CONTINUOUS'],
    ['GRAINLINE', 3, 'CONTINUOUS'],
    ['ANNOTATIONS', 5, 'CONTINUOUS'],
  ];

  for (const [name, color, ltype] of layers) {
    push(0, 'LAYER');
    push(2, name);
    push(70, 0);
    push(62, color);
    push(6, ltype);
  }
  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  // 3. ENTITIES SECTION
  push(0, 'SECTION');
  push(2, 'ENTITIES');

  const sheetH = bp.sheetHeightCm * 10;
  // Flip Y into standard CAD Cartesian coordinates (Y-up in mm)
  const toDxfX = (xCm: number, ox: number) => Number(((xCm + ox) * 10).toFixed(2));
  const toDxfY = (yCm: number, oy: number) => Number((sheetH - (yCm + oy) * 10).toFixed(2));

  const addClosedPolyline = (layer: string, pts: Point2D[], ox: number, oy: number) => {
    push(0, 'POLYLINE');
    push(8, layer);
    push(66, 1);
    push(70, 1); // closed polyline flag
    for (const p of pts) {
      push(0, 'VERTEX');
      push(8, layer);
      push(10, toDxfX(p.x, ox));
      push(20, toDxfY(p.y, oy));
      push(30, 0);
    }
    push(0, 'SEQEND');
  };

  const addLine = (layer: string, a: Point2D, b: Point2D, ox: number, oy: number) => {
    push(0, 'LINE');
    push(8, layer);
    push(10, toDxfX(a.x, ox));
    push(20, toDxfY(a.y, oy));
    push(30, 0);
    push(11, toDxfX(b.x, ox));
    push(21, toDxfY(b.y, oy));
    push(31, 0);
  };

  const addText = (layer: string, text: string, xCm: number, yCm: number, ox: number, oy: number, heightMm = 14) => {
    push(0, 'TEXT');
    push(8, layer);
    push(10, toDxfX(xCm, ox));
    push(20, toDxfY(yCm, oy));
    push(30, 0);
    push(40, heightMm);
    push(1, text);
  };

  for (const piece of bp.pieces) {
    const ox = piece.offsetX;
    const oy = piece.offsetY;

    addClosedPolyline('SEAM_LINE', piece.seamOutline, ox, oy);
    addClosedPolyline('CUT_LINE_15MM', piece.cutOutline, ox, oy);

    for (const d of piece.darts) {
      addLine('DARTS', d.leftLeg, d.apex, ox, oy);
      addLine('DARTS', d.apex, d.rightLeg, ox, oy);
    }

    addLine('GRAINLINE', piece.grainline[0], piece.grainline[1], ox, oy);
    addText('ANNOTATIONS', `${piece.title} (${bp.sku} ${bp.size})`, 2, 5, ox, oy, 16);
    addText('ANNOTATIONS', piece.cutQuantity, 2, 8.5, ox, oy, 11);

    for (const c of piece.callouts) {
      addText('ANNOTATIONS', c.label, c.x, c.y, ox, oy, 10);
    }
  }

  push(0, 'ENDSEC');
  push(0, 'EOF');

  return `${lines.join('\n')}\n`;
}
