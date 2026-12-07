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
  neckDrop: number;
  neckW: number;
  waistY: number;
  sideHemY: number;
  cfX: number;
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

  const cfX = isFront && isTailoredLapel ? 2.0 : 0.0;
  const neckW = Number((halfShoulder * 0.36).toFixed(2));
  const neckDrop = isFront ? 8.0 : 2.5;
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

  const pNeckSh: Point2D = { x: cfX + neckW, y: 0 };
  const pShoulderTip: Point2D = { x: cfX + halfShoulder, y: shoulderDrop };
  const pUnderarm: Point2D = { x: cfX + quarterChest, y: armscyeY };
  const pWaistSide: Point2D = { x: cfX + quarterWaist + 2.2, y: waistY };
  const pHemSide: Point2D = { x: cfX + quarterHip, y: sideHemY };
  const pHemCenter: Point2D = { x: 0, y: centerHemY };

  const shoulderSeamCm = Number(
    Math.hypot(pShoulderTip.x - pNeckSh.x, pShoulderTip.y - pNeckSh.y).toFixed(2),
  );

  const armholeCurve = sampleCubicBezier(
    pShoulderTip,
    { x: cfX + halfShoulder - (isFront ? 2.1 : 1.0), y: armscyeY * 0.56 },
    { x: cfX + quarterChest - (isFront ? 3.8 : 2.5), y: armscyeY },
    pUnderarm,
    14,
  );
  const armholeArcCm = polylineLengthCm([pShoulderTip, ...armholeCurve]);

  const lapelContour: Point2D[] | undefined =
    isFront && isTailoredLapel
      ? [
          { x: 0, y: waistY - 5.5 },
          { x: 0.35, y: neckDrop + 4.8 },
          { x: cfX + 1.8, y: neckDrop + 2.6 },
          { x: cfX + 0.3, y: neckDrop + 0.8 },
          pNeckSh,
          { x: cfX + neckW - 1.5, y: 0.8 },
          { x: cfX, y: waistY - 5.5 },
        ]
      : undefined;

  const topFrontEdge: Point2D[] =
    isFront && isTailoredLapel
      ? [
          { x: 0, y: waistY - 5.5 },
          { x: 0.35, y: neckDrop + 4.8 },
          { x: cfX + 1.8, y: neckDrop + 2.6 },
          { x: cfX + 0.3, y: neckDrop + 0.8 },
          ...sampleCubicBezier(
            { x: cfX + 0.3, y: neckDrop + 0.8 },
            { x: cfX + neckW * 0.58, y: neckDrop * 0.95 },
            { x: cfX + neckW, y: neckDrop * 0.5 },
            pNeckSh,
            8,
          ),
        ]
      : [
          { x: 0, y: neckDrop },
          ...sampleCubicBezier(
            { x: 0, y: neckDrop },
            { x: neckW * 0.58, y: neckDrop },
            { x: neckW, y: neckDrop * 0.55 },
            pNeckSh,
            8,
          ),
        ];

  const sideUpperCurve = sampleCubicBezier(
    pUnderarm,
    { x: cfX + quarterChest - 0.6, y: (armscyeY + waistY) * 0.5 },
    { x: pWaistSide.x + 0.4, y: waistY - 4 },
    pWaistSide,
    8,
  );
  const sideLowerCurve = sampleCubicBezier(
    pWaistSide,
    { x: cfX + quarterHip - 0.5, y: (waistY + sideHemY) * 0.45 },
    { x: cfX + quarterHip, y: sideHemY - 6 },
    pHemSide,
    8,
  );
  const sideSeamCm = polylineLengthCm([pUnderarm, ...sideUpperCurve, ...sideLowerCurve]);

  const hemCurve: Point2D[] =
    !isFront && seatedMode
      ? sampleCubicBezier(
          pHemSide,
          { x: cfX + quarterHip * 0.65, y: sideHemY },
          { x: cfX + quarterHip * 0.3, y: centerHemY },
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

  const dartX = Number((cfX + quarterWaist * 0.46).toFixed(2));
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
        { x: cfX, y: neckDrop + 1 },
        { x: cfX, y: sideHemY },
      ],
      [
        { x: cfX + neckW - 1.5, y: 0.8 },
        { x: cfX, y: waistY - 5.5 },
      ],
      [
        { x: cfX + quarterWaist * 0.28, y: waistY + 8.5 },
        { x: cfX + quarterWaist * 0.78, y: waistY + 8.5 },
      ],
    );
    drillPoints.push({ x: cfX, y: waistY - 5.5 }, { x: cfX, y: waistY + 2.5 });
  }

  const maxW = Number((cfX + Math.max(quarterChest, quarterHip, halfShoulder)).toFixed(1));
  const grainX = Number((cfX + (maxW - cfX) * 0.34).toFixed(1));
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
    ],
    callouts: [
      { label: `CH/4 ${quarterChest.toFixed(1)}cm`, x: cfX + quarterChest * 0.44, y: armscyeY + 2.5 },
      { label: `SIDE ${sideSeamCm.toFixed(1)}cm`, x: cfX + quarterWaist * 0.42, y: waistY - 1.5 },
      { label: `CB ${centerHemY.toFixed(1)}cm`, x: cfX + 1.5, y: centerHemY - 3.0 },
    ],
    seamMetrics: {
      sideSeamCm,
      shoulderSeamCm,
      armholeArcCm,
      centerBackLengthCm: centerHemY,
    },
    lapelContour,
    offsetX: 0,
    offsetY: 0,
  };

  return { piece, armholeArcCm, neckDrop, neckW, waistY, sideHemY, cfX };
}
