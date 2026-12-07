export interface Point2D {
  x: number; // cm
  y: number; // cm
}

export interface PatternDart {
  label: string;
  leftLeg: Point2D;
  apex: Point2D;
  rightLeg: Point2D;
}

export interface PatternNotch {
  position: Point2D;
  inwardTip: Point2D;
  label: string;
}

export interface PatternCallout {
  label: string;
  x: number;
  y: number;
}

export interface PatternSeamMetrics {
  sideSeamCm?: number;
  shoulderSeamCm?: number;
  armholeArcCm?: number;
  necklineArcCm?: number;
  lapelWidthCm?: number;
  sleeveCapArcCm?: number;
  cuffWidthCm?: number;
  forearmSeamCm?: number;
  hindarmSeamCm?: number;
  outseamCm?: number;
  inseamCm?: number;
  waistFinishedCm?: number;
  pleatCount?: number;
  pleatIntakeCm?: number;
  centerBackLengthCm?: number;
  centerBackRiseCm?: number;
}

export interface PatternPiece {
  id: string;
  title: string;
  cutQuantity: string;
  widthCm: number;
  heightCm: number;
  seamAllowanceCm: number;
  grainAngleDeg: number; // 0 = straight grain, 45 = true bias
  grainline: [Point2D, Point2D];
  seamOutline: Point2D[]; // closed polyline (cm)
  cutOutline: Point2D[]; // seamOutline offset outward by seamAllowanceCm
  darts: PatternDart[];
  internalLines: Array<[Point2D, Point2D]>; // lapel roll line, CF line, pocket welt, pleat lines
  drillPoints: Point2D[]; // button marks, dart apex drill points
  notches: PatternNotch[];
  callouts: PatternCallout[];
  seamMetrics: PatternSeamMetrics;
  lapelContour?: Point2D[]; // drafted 2D lapel polygon (cm) for 3D tailored attachment
  offsetX: number;
  offsetY: number;
}

export interface PatternBlueprint {
  sku: string;
  garmentName: string;
  house: string;
  size: string;
  lengthVariant: string;
  postureMode: string;
  seamAllowanceCm: number;
  fabricComposition: string;
  sheetWidthCm: number;
  sheetHeightCm: number;
  totalPatternAreaM2: number;
  estimatedBoltMetersAt150Cm: number;
  armholeArcCm: number | null;
  sleeveCapArcCm: number | null;
  sleeveCapEaseCm: number | null;
  bicepWidthCm: number | null;
  sleeveCapHeightCm: number | null;
  pieces: PatternPiece[];
}

export function sampleCubicBezier(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  steps = 12,
): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push({
      x: Number(
        (mt ** 3 * p0.x + 3 * mt ** 2 * t * p1.x + 3 * mt * t ** 2 * p2.x + t ** 3 * p3.x).toFixed(2),
      ),
      y: Number(
        (mt ** 3 * p0.y + 3 * mt ** 2 * t * p1.y + 3 * mt * t ** 2 * p2.y + t ** 3 * p3.y).toFixed(2),
      ),
    });
  }
  return pts;
}

export function polylineLengthCm(pts: Point2D[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return Number(total.toFixed(2));
}

export function offsetClosedPolyline(points: Point2D[], marginCm: number): Point2D[] {
  const n = points.length;
  if (n < 3) return points;

  let signedArea = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    signedArea += a.x * b.y - b.x * a.y;
  }
  const sign = signedArea >= 0 ? 1 : -1;

  const out: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const e1x = curr.x - prev.x;
    const e1y = curr.y - prev.y;
    const l1 = Math.hypot(e1x, e1y) || 1;
    const n1x = (sign * e1y) / l1;
    const n1y = (-sign * e1x) / l1;

    const e2x = next.x - curr.x;
    const e2y = next.y - curr.y;
    const l2 = Math.hypot(e2x, e2y) || 1;
    const n2x = (sign * e2y) / l2;
    const n2y = (-sign * e2x) / l2;

    let bx = n1x + n2x;
    let by = n1y + n2y;
    const bLen = Math.hypot(bx, by) || 1;
    bx /= bLen;
    by /= bLen;
    const dot = Math.max(0.45, bx * n1x + by * n1y);
    const miter = Math.min(marginCm * 1.6, marginCm / dot);

    out.push({
      x: Number((curr.x + bx * miter).toFixed(2)),
      y: Number((curr.y + by * miter).toFixed(2)),
    });
  }
  return out;
}

export function polygonAreaCm2(pts: Point2D[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) * 0.5;
}
