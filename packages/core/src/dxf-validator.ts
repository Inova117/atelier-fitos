import { polygonAreaCm2, type PatternBlueprint, type Point2D } from './pattern-geometry.js';

export interface DxfValidationReport {
  valid: boolean;
  acadVersion: string | null;
  units: number | null;
  hasHeaderSection: boolean;
  hasTablesSection: boolean;
  hasEntitiesSection: boolean;
  hasEofTerminator: boolean;
  layersFound: string[];
  missingLayers: string[];
  entityCount: number;
  closedPolylineCount: number;
  lineCount: number;
  textCount: number;
  nanCoordinateCount: number;
  parsedCutAreaM2: number;
  expectedCutAreaM2: number;
  areaDeltaPct: number;
  errors: string[];
}

const REQUIRED_CAD_LAYERS = ['SEAM_LINE', 'CUT_LINE_15MM', 'DARTS', 'GRAINLINE', 'ANNOTATIONS'];

interface ParsedPolyline {
  layer: string;
  closed: boolean;
  pointsMm: Point2D[];
}

/**
 * Industrial AutoCAD R12 ASCII DXF round-trip parser & geometric integrity verifier.
 * Independently parses raw DXF group-code/value pairs, checks sections, CAD layers,
 * closed polylines, NaN-free coordinates, and verifies cut-line area within ±1% of the 2D block.
 */
export function validateDxfR12RoundTrip(
  dxfContent: string,
  blueprint: PatternBlueprint,
): DxfValidationReport {
  const rawLines = dxfContent.replace(/\r\n/g, '\n').trim().split('\n');
  const pairs: Array<{ code: number; value: string }> = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    pairs.push({
      code: Number.parseInt(rawLines[i].trim(), 10),
      value: rawLines[i + 1].trim(),
    });
  }

  let acadVersion: string | null = null;
  let units: number | null = null;
  let hasHeaderSection = false;
  let hasTablesSection = false;
  let hasEntitiesSection = false;
  let hasEofTerminator = false;

  const layersSet = new Set<string>();
  const polylines: ParsedPolyline[] = [];
  let lineCount = 0;
  let textCount = 0;
  let nanCoordinateCount = 0;

  let currentSection: string | null = null;
  let inLayerTable = false;
  let inPolyline = false;
  let inVertex = false;
  let currentPoly: ParsedPolyline | null = null;
  let vx: number | null = null;
  let vy: number | null = null;
  let pendingHeaderVar: string | null = null;

  const flushVertex = () => {
    if (!inVertex || !currentPoly) return;
    if (vx === null || vy === null || !Number.isFinite(vx) || !Number.isFinite(vy)) {
      nanCoordinateCount += 1;
    } else {
      currentPoly.pointsMm.push({ x: vx, y: vy });
    }
    vx = null;
    vy = null;
    inVertex = false;
  };

  for (const { code, value } of pairs) {
    if (code === 0 && value === 'EOF') {
      hasEofTerminator = true;
      break;
    }

    if (code === 0 && value === 'SECTION') {
      currentSection = 'PENDING';
      continue;
    }
    if (currentSection === 'PENDING' && code === 2) {
      currentSection = value;
      if (value === 'HEADER') hasHeaderSection = true;
      if (value === 'TABLES') hasTablesSection = true;
      if (value === 'ENTITIES') hasEntitiesSection = true;
      continue;
    }
    if (code === 0 && value === 'ENDSEC') {
      flushVertex();
      currentSection = null;
      inLayerTable = false;
      continue;
    }

    if (currentSection === 'HEADER') {
      if (code === 9) {
        pendingHeaderVar = value;
      } else if (pendingHeaderVar === '$ACADVER' && code === 1) {
        acadVersion = value;
        pendingHeaderVar = null;
      } else if (pendingHeaderVar === '$INSUNITS' && code === 70) {
        units = Number.parseInt(value, 10);
        pendingHeaderVar = null;
      }
      continue;
    }

    if (currentSection === 'TABLES') {
      if (code === 0 && value === 'LAYER') {
        inLayerTable = true;
      } else if (inLayerTable && code === 2) {
        layersSet.add(value);
        inLayerTable = false;
      }
      continue;
    }

    if (currentSection === 'ENTITIES') {
      if (code === 0) {
        flushVertex();
        if (value === 'POLYLINE') {
          inPolyline = true;
          currentPoly = { layer: '0', closed: false, pointsMm: [] };
        } else if (value === 'VERTEX' && inPolyline) {
          inVertex = true;
          vx = null;
          vy = null;
        } else if (value === 'SEQEND' && inPolyline && currentPoly) {
          polylines.push(currentPoly);
          inPolyline = false;
          currentPoly = null;
        } else if (value === 'LINE') {
          lineCount += 1;
        } else if (value === 'TEXT') {
          textCount += 1;
        }
        continue;
      }

      if (inVertex) {
        if (code === 10) vx = Number.parseFloat(value);
        if (code === 20) vy = Number.parseFloat(value);
      } else if (inPolyline && currentPoly) {
        if (code === 8) currentPoly.layer = value;
        if (code === 70) currentPoly.closed = (Number.parseInt(value, 10) & 1) === 1;
      } else if (code === 10 || code === 20 || code === 11 || code === 21) {
        const parsed = Number.parseFloat(value);
        if (!Number.isFinite(parsed)) nanCoordinateCount += 1;
      }
    }
  }

  const layersFound = Array.from(layersSet);
  const missingLayers = REQUIRED_CAD_LAYERS.filter((l) => !layersSet.has(l));

  // Verify geometric cut-line area from parsed DXF millimeters (mm² -> m²; paired pieces × 2)
  const cutPolylines = polylines.filter((p) => p.layer === 'CUT_LINE_15MM');
  const seamPolylines = polylines.filter((p) => p.layer === 'SEAM_LINE');
  const closedPolylineCount = polylines.filter((p) => p.closed).length;

  let parsedCutAreaMm2 = 0;
  for (const poly of cutPolylines) {
    // Convert mm coords to cm to reuse polygonAreaCm2, then double for paired garment cut pieces
    const ptsCm = poly.pointsMm.map((pt) => ({ x: pt.x / 10, y: pt.y / 10 }));
    parsedCutAreaMm2 += polygonAreaCm2(ptsCm) * 100 * 2;
  }

  const parsedCutAreaM2 = Number((parsedCutAreaMm2 / 1_000_000).toFixed(2));
  const expectedCutAreaM2 = blueprint.totalPatternAreaM2;
  const areaDeltaPct = Number(
    (
      (Math.abs(parsedCutAreaM2 - expectedCutAreaM2) / Math.max(0.01, expectedCutAreaM2)) *
      100
    ).toFixed(2),
  );

  const errors: string[] = [];
  if (!hasHeaderSection || !hasTablesSection || !hasEntitiesSection) {
    errors.push('Missing mandatory DXF sections (HEADER / TABLES / ENTITIES).');
  }
  if (!hasEofTerminator) errors.push('Missing EOF terminator.');
  if (acadVersion !== 'AC1009') errors.push(`Unexpected $ACADVER: ${acadVersion ?? 'none'}`);
  if (units !== 4) errors.push(`Unexpected $INSUNITS (expected 4 mm): ${units ?? 'none'}`);
  if (missingLayers.length > 0) errors.push(`Missing CAD layers: ${missingLayers.join(', ')}`);
  if (nanCoordinateCount > 0) errors.push(`Detected ${nanCoordinateCount} non-finite coordinates.`);
  if (cutPolylines.length !== blueprint.pieces.length || seamPolylines.length !== blueprint.pieces.length) {
    errors.push(
      `Expected ${blueprint.pieces.length} seam & cut polylines, parsed ${seamPolylines.length}/${cutPolylines.length}.`,
    );
  }
  if (cutPolylines.some((p) => !p.closed) || seamPolylines.some((p) => !p.closed)) {
    errors.push('One or more seam/cut polylines are not flagged closed (group 70 bit 1).');
  }
  if (areaDeltaPct > 1.0) {
    errors.push(`Parsed cut area (${parsedCutAreaM2} m²) diverges by ${areaDeltaPct}% from blueprint (${expectedCutAreaM2} m²).`);
  }

  const entityCount = polylines.length + lineCount + textCount;
  return {
    valid: errors.length === 0,
    acadVersion,
    units,
    hasHeaderSection,
    hasTablesSection,
    hasEntitiesSection,
    hasEofTerminator,
    layersFound,
    missingLayers,
    entityCount,
    closedPolylineCount,
    lineCount,
    textCount,
    nanCoordinateCount,
    parsedCutAreaM2,
    expectedCutAreaM2,
    areaDeltaPct,
    errors,
  };
}
