import {
  offsetClosedPolyline,
  polylineLengthCm,
  sampleCubicBezier,
  type PatternDart,
  type PatternPiece,
  type Point2D,
} from './pattern-geometry.js';
import { makeNotch } from './pattern-pieces-couture.js';

export function buildBodicePiece(params: {
  id: string;
  title: string;
  isFront: boolean;
  isTailoredLapel: boolean;
  halfShoulder: number;
  quarterChest: number;
  quarterWaist: number;
  quarterHip: number;
  armscyeDepthCm: number;
  lengthCm: number;
  seamAllowanceCm: number;
  grainAngleDeg: number;
  seatedBackHemReductionCm: number;
  seatedMode: boolean;
}): {
  piece: PatternPiece;
  armholeArcCm: number;
  necklineArcCm: number;
  frontEdgeForFacing: Point2D[];
  pNeckSh: Point2D;
  pBreak: Point2D;
  pRollTop: Point2D;
  cfLineX: number;
  buttonStandX: number;
  neckDrop: number;
  neckW: number;
  waistY: number;
  sideHemY: number;
} {
  const {
    id,
    title,
    isFront,
    isTailoredLapel,
    halfShoulder,
    quarterChest,
    quarterWaist,
    quarterHip,
    armscyeDepthCm,
    lengthCm,
    seamAllowanceCm,
    grainAngleDeg,
    seatedBackHemReductionCm,
    seatedMode,
  } = params;

  // On tailored lapel fronts, place Center-Front line at x = 6.0 cm so the size-graded notched lapel (~8.6 cm at Size M)
  // extends cleanly outward past the roll line in positive pattern coordinates (x >= 0.5 cm).
  const cfLineX = isFront && isTailoredLapel ? 6.0 : 0.0;
  const buttonStandX = isFront && isTailoredLapel ? cfLineX - 2.0 : 0.0;
  const neckW = Number((halfShoulder * 0.36).toFixed(2));
  const neckDrop = isFront ? 8.2 : 2.5;
  const shoulderDrop = 2.8;
  const armscyeY = Number(armscyeDepthCm.toFixed(2));
  const waistY = Number((lengthCm * 0.57).toFixed(2));

  // Seated wheelchair biomechanics: front & back side-seam hem meet at IDENTICAL sideHemY,
  // while Back CB hem curves smoothly upward (-4 to -6 cm) so wearer never sits on bunched wool!
  const sideHemY = Number((seatedMode ? Math.max(46, lengthCm - 2.5) : lengthCm).toFixed(2));
  const centerHemY = Number(
    (
      seatedMode
        ? isFront
          ? sideHemY
          : Math.max(45, lengthCm - seatedBackHemReductionCm)
        : lengthCm
    ).toFixed(2),
  );

  // Realistic Savile Row back-shoulder fullness (+0.8 cm eased into front shoulder seam for scapular contour)
  const shoulderEaseCm = !isFront ? 0.8 : 0.0;
  const pNeckSh: Point2D = { x: cfLineX + neckW, y: 0 };
  const pShoulderTip: Point2D = { x: Number((cfLineX + halfShoulder + shoulderEaseCm).toFixed(2)), y: shoulderDrop };
  const pUnderarm: Point2D = { x: cfLineX + quarterChest, y: armscyeY };
  const pWaistSide: Point2D = { x: cfLineX + quarterWaist + 2.2, y: waistY };
  const pHemSide: Point2D = { x: cfLineX + quarterHip, y: sideHemY };
  const pHemCenter: Point2D = { x: buttonStandX, y: centerHemY };

  const shoulderSeamCm = Number(
    Math.hypot(pShoulderTip.x - pNeckSh.x, pShoulderTip.y - pNeckSh.y).toFixed(2),
  );

  const armholeCurve = sampleCubicBezier(
    pShoulderTip,
    { x: cfLineX + halfShoulder + shoulderEaseCm * 0.5 - (isFront ? 2.1 : 1.0), y: armscyeY * 0.56 },
    { x: cfLineX + quarterChest - (isFront ? 3.8 : 2.5), y: armscyeY },
    pUnderarm,
    14,
  );
  const armholeArcCm = polylineLengthCm([pShoulderTip, ...armholeCurve]);

  const pBreak: Point2D = { x: buttonStandX, y: Number((waistY - 5.5).toFixed(2)) };
  const pRollTop: Point2D = { x: Number((cfLineX + neckW - 1.4).toFixed(2)), y: 0.8 };
  const pGorgeNeck: Point2D = { x: Number((cfLineX + 0.3).toFixed(2)), y: Number((neckDrop + 0.6).toFixed(2)) };

  // Front or Back neckline curve measured directly for exact collar matching (< 0.2 cm!)
  const neckStart: Point2D = isFront && isTailoredLapel ? pGorgeNeck : { x: 0, y: neckDrop };
  const neckCurve = sampleCubicBezier(
    neckStart,
    { x: neckStart.x + (pNeckSh.x - neckStart.x) * 0.58, y: neckStart.y * 0.96 },
    { x: pNeckSh.x, y: neckStart.y * 0.52 },
    pNeckSh,
    10,
  );
  const necklineArcCm = polylineLengthCm([neckStart, ...neckCurve]);

  // Size-graded notched lapel (~8.6 cm at Size M, scaling proportionally with shoulder & waist grade)
  const sizeScale = Math.max(0.86, Math.min(1.18, halfShoulder / 21.75));
  const pLapelPeak: Point2D = {
    x: Number(Math.max(0.2, cfLineX - 5.4 * sizeScale).toFixed(2)),
    y: Number((neckDrop + 5.6 * sizeScale).toFixed(2)),
  };
  const pNotchInner: Point2D = {
    x: Number((cfLineX - 2.7 * sizeScale).toFixed(2)),
    y: Number((neckDrop + 3.2 * sizeScale).toFixed(2)),
  };
  const pGorgeOuter: Point2D = {
    x: Number((cfLineX - 3.5 * sizeScale).toFixed(2)),
    y: Number((neckDrop + 0.9 * sizeScale).toFixed(2)),
  };

  // Measure perpendicular distance from pLapelPeak to roll line (pRollTop -> pBreak) for exact lapel width
  const rdx = pBreak.x - pRollTop.x;
  const rdy = pBreak.y - pRollTop.y;
  const rLen = Math.hypot(rdx, rdy) || 1;
  const lapelWidthCm =
    isFront && isTailoredLapel
      ? Number((Math.abs((pLapelPeak.x - pRollTop.x) * rdy - (pLapelPeak.y - pRollTop.y) * rdx) / rLen).toFixed(2))
      : undefined;

  const lapelContour: Point2D[] | undefined =
    isFront && isTailoredLapel
      ? [pBreak, pLapelPeak, pNotchInner, pGorgeOuter, pGorgeNeck, pNeckSh, pRollTop]
      : undefined;

  const frontEdgeForFacing: Point2D[] =
    isFront && isTailoredLapel
      ? [
          { x: buttonStandX, y: sideHemY },
          pBreak,
          pLapelPeak,
          pNotchInner,
          pGorgeOuter,
          pGorgeNeck,
          ...neckCurve,
        ]
      : [neckStart, ...neckCurve];

  const topFrontEdge: Point2D[] =
    isFront && isTailoredLapel
      ? [pBreak, pLapelPeak, pNotchInner, pGorgeOuter, pGorgeNeck, ...neckCurve]
      : [neckStart, ...neckCurve];

  const sideUpperCurve = sampleCubicBezier(
    pUnderarm,
    { x: cfLineX + quarterChest - 0.6, y: (armscyeY + waistY) * 0.5 },
    { x: pWaistSide.x + 0.4, y: waistY - 4 },
    pWaistSide,
    8,
  );
  const sideLowerCurve = sampleCubicBezier(
    pWaistSide,
    { x: cfLineX + quarterHip - 0.5, y: (waistY + sideHemY) * 0.45 },
    { x: cfLineX + quarterHip, y: sideHemY - 6 },
    pHemSide,
    8,
  );
  const sideSeamCm = polylineLengthCm([pUnderarm, ...sideUpperCurve, ...sideLowerCurve]);

  const hemCurve: Point2D[] =
    !isFront && seatedMode
      ? sampleCubicBezier(
          pHemSide,
          { x: cfLineX + quarterHip * 0.65, y: sideHemY },
          { x: cfLineX + quarterHip * 0.3, y: centerHemY },
          pHemCenter,
          10,
        )
      : [pHemCenter];

  const outline: Point2D[] = [
    ...topFrontEdge,
    pShoulderTip,
    ...armholeCurve,
    ...sideUpperCurve,
    ...sideLowerCurve,
    ...hemCurve,
  ];

  const dartX = Number((cfLineX + quarterWaist * 0.46).toFixed(2));
  const dartApex: Point2D = { x: dartX, y: Number((armscyeY + 4.5).toFixed(2)) };
  const darts: PatternDart[] = [
    {
      label: isFront ? 'FRONT WAIST DART (2.2 cm)' : 'BACK CONTOUR DART (2.0 cm)',
      leftLeg: { x: dartX - 1.1, y: waistY },
      apex: dartApex,
      rightLeg: { x: dartX + 1.1, y: waistY },
    },
  ];

  const internalLines: Array<[Point2D, Point2D]> = [];
  const drillPoints: Point2D[] = [dartApex];
  if (isFront && isTailoredLapel) {
    internalLines.push(
      [
        { x: cfLineX, y: neckDrop + 0.8 },
        { x: cfLineX, y: sideHemY },
      ],
      [pRollTop, pBreak],
      [
        { x: cfLineX + quarterWaist * 0.28, y: waistY + 8.5 },
        { x: cfLineX + quarterWaist * 0.78, y: waistY + 8.5 },
      ],
    );
    drillPoints.push({ x: cfLineX, y: pBreak.y }, { x: cfLineX, y: waistY + 2.5 });
  }

  const maxW = Number((cfLineX + Math.max(quarterChest, quarterHip, halfShoulder)).toFixed(1));
  const grainX = Number((cfLineX + (maxW - cfLineX) * 0.36).toFixed(1));
  const armNotchPt = armholeCurve[Math.floor(armholeCurve.length * 0.58)];

  const piece: PatternPiece = {
    id,
    title,
    cutQuantity: isFront ? 'CUT 2 (MIRRORED)' : 'CUT 1 ON FOLD',
    widthCm: maxW,
    heightCm: sideHemY,
    seamAllowanceCm,
    grainAngleDeg,
    grainline:
      grainAngleDeg === 45
        ? [
            { x: grainX - 4, y: armscyeY + 6 },
            { x: grainX + 10, y: armscyeY + 20 },
          ]
        : [
            { x: grainX, y: armscyeY + 4 },
            { x: grainX, y: centerHemY - 10 },
          ],
    seamOutline: outline,
    cutOutline: offsetClosedPolyline(outline, seamAllowanceCm),
    darts,
    internalLines,
    drillPoints,
    notches: [
      makeNotch(armNotchPt.x, armNotchPt.y, -0.7, 0.0, isFront ? 'FRONT_ARMSCYE' : 'BACK_ARMSCYE'),
      makeNotch(pWaistSide.x, pWaistSide.y, -0.7, 0.0, 'WAIST_BALANCE'),
      makeNotch(pNeckSh.x, pNeckSh.y, 0.0, 0.7, 'NECK_SHOULDER'),
      ...(isFront && isTailoredLapel ? [makeNotch(pBreak.x, pBreak.y, 0.7, 0.0, 'LAPEL_BREAK')] : []),
    ],
    callouts: [
      { label: `CH/4 ${quarterChest.toFixed(1)}cm`, x: cfLineX + quarterChest * 0.4, y: armscyeY + 2.5 },
      { label: `SIDE ${sideSeamCm.toFixed(1)}cm`, x: cfLineX + quarterWaist * 0.38, y: waistY - 1.5 },
      ...(lapelWidthCm ? [{ label: `LAPEL ${lapelWidthCm.toFixed(1)}cm`, x: 1.5, y: neckDrop + 11.0 }] : []),
      { label: `CB ${centerHemY.toFixed(1)}cm`, x: cfLineX + 1.5, y: centerHemY - 3.0 },
    ],
    seamMetrics: {
      sideSeamCm,
      shoulderSeamCm,
      armholeArcCm,
      necklineArcCm,
      lapelWidthCm,
      centerBackLengthCm: centerHemY,
    },
    lapelContour,
    offsetX: 0,
    offsetY: 0,
  };

  return {
    piece,
    armholeArcCm,
    necklineArcCm,
    frontEdgeForFacing,
    pNeckSh,
    pBreak,
    pRollTop,
    cfLineX,
    buttonStandX,
    neckDrop,
    neckW,
    waistY,
    sideHemY,
  };
}
