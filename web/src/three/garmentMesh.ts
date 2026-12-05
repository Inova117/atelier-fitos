import * as THREE from 'three';
import type {
  AnthropometricProfile,
  FitSimulationResult,
  GarmentSpec,
  ZoneStatus,
} from '@atelier/core';
import { createCoutureFabricBump } from './pbrTextures';
import {
  buildSculptedTorsoGeometry,
  buildSplineSampler,
  type GpuResourceTracker,
  type StockmanMetrics,
} from './stockmanGeometry';

export type ViewportRenderMode = 'editorial' | 'heatmap' | 'wireframe';

/**
 * Smooth, editorial heatmap palette (NO zebra stripes):
 * - Optimal drape stays calm cool-stone/sage tint
 * - Elastic snugness glows warm raw amber
 * - Critical tension glows Venetian carmine
 * - Surplus ease shifts softly to muted slate-blue
 */
const TENSION_RGB: Record<ZoneStatus, [number, number, number]> = {
  optimal_drape: [0.34, 0.51, 0.42],
  snug_stretch: [0.83, 0.56, 0.22],
  oversized_excess: [0.36, 0.49, 0.61],
  critical_tension: [0.82, 0.22, 0.18],
};

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  f: number,
): [number, number, number] {
  const s = f * f * (3 - 2 * f);
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
}

/**
 * Builds the sculpted 3D couture garment shell draped onto the Stockman Dress-Form
 * using MeshPhysicalMaterial with authentic wool/silk/cashmere sheen & smooth tension gradients.
 */
export function buildCoutureGarmentGroup(params: {
  profile: AnthropometricProfile;
  garment: GarmentSpec;
  simulation: FitSimulationResult | null;
  metrics: StockmanMetrics;
  isSeated: boolean;
  renderMode: ViewportRenderMode;
  tracker: GpuResourceTracker;
}): THREE.Group {
  const { profile, garment, simulation, metrics, isSeated, renderMode, tracker } = params;
  const { formBottomY, torsoH, shoulderHalfM, chestAxes, waistAxes, hipAxes, brassMat, castIronMat } =
    metrics;

  const group = new THREE.Group();
  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    tracker.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    tracker.materials.push(m);
    return m;
  };

  const zoneMap = new Map(simulation?.zones.map((z) => [z.zone, z]) ?? []);
  const getStatus = (z: 'shoulder' | 'chest' | 'waist' | 'hip'): ZoneStatus =>
    zoneMap.get(z)?.status ?? 'optimal_drape';
  const getEaseM = (z: 'shoulder' | 'chest' | 'waist' | 'hip'): number => {
    const easeCm = zoneMap.get(z)?.easeDeltaCm ?? 5;
    return Math.max(0.0055, 0.009 + Math.max(-1.5, easeCm) / (Math.PI * 210));
  };

  const baseColor = new THREE.Color(garment.colorHex);
  const bumpTex = createCoutureFabricBump(garment.fabric.construction);
  tracker.textures.push(bumpTex);

  // Precompute smooth zone colors for zebra-free vertical tension gradient
  const zoneBlend = (z: 'shoulder' | 'chest' | 'waist' | 'hip'): [number, number, number] => {
    const st = getStatus(z);
    const tCol = TENSION_RGB[st];
    // Preserve authentic luxury textile undertone while smoothly tinting strained zones
    const weight =
      st === 'critical_tension' ? 0.68 : st === 'snug_stretch' ? 0.5 : st === 'oversized_excess' ? 0.38 : 0.28;
    return [
      baseColor.r * (1 - weight) + tCol[0] * weight,
      baseColor.g * (1 - weight) + tCol[1] * weight,
      baseColor.b * (1 - weight) + tCol[2] * weight,
    ];
  };

  const cHip = zoneBlend('hip');
  const cWaist = zoneBlend('waist');
  const cChest = zoneBlend('chest');
  const cShoulder = zoneBlend('shoulder');

  const colorFn =
    renderMode === 'heatmap'
      ? (t: number): [number, number, number] => {
          if (t < 0.34) return lerp3(cHip, cWaist, t / 0.34);
          if (t < 0.68) return lerp3(cWaist, cChest, (t - 0.34) / 0.34);
          return lerp3(cChest, cShoulder, (t - 0.68) / 0.32);
        }
      : undefined;

  const isSilk = garment.fabric.construction === 'bias-cut';
  const isWoolOrKnit =
    garment.fabric.construction === 'structured-tailoring' || garment.fabric.construction === 'knit';

  // Physical Couture Textile Material (real wool/cashmere/silk sheen + matte roughness)
  const garmentMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: renderMode === 'heatmap' ? new THREE.Color('#FFFFFF') : baseColor,
      vertexColors: renderMode === 'heatmap',
      roughness: isSilk ? 0.42 : isWoolOrKnit ? 0.86 : 0.74,
      metalness: isSilk ? 0.08 : 0.01,
      sheen: isSilk ? 0.45 : isWoolOrKnit ? 0.62 : 0.28,
      sheenRoughness: isSilk ? 0.35 : 0.72,
      sheenColor: new THREE.Color(garment.colorHex).lerp(new THREE.Color('#F5F2EB'), 0.35),
      bumpMap: bumpTex,
      bumpScale: garment.fabric.construction === 'knit' ? 0.0055 : 0.0028,
      side: THREE.DoubleSide,
      wireframe: renderMode === 'wireframe',
    }),
  );

  const isTrouser = garment.category === 'trouser';
  const isLong =
    garment.category === 'dress' || garment.croquisType === 'trench' || garment.croquisType === 'coat';

  if (isTrouser) {
    const waistY = formBottomY + torsoH * 0.5;
    const yokeSampler = buildSplineSampler([
      { t: 0.0, rx: hipAxes.rx + getEaseM('hip') * 1.05, rz: hipAxes.rz + getEaseM('hip') },
      { t: 0.42, rx: hipAxes.rx + getEaseM('hip') * 1.08, rz: hipAxes.rz + getEaseM('hip') * 1.04 },
      { t: 1.0, rx: waistAxes.rx + getEaseM('waist'), rz: waistAxes.rz + getEaseM('waist') },
    ]);
    const yokeGeom = trackGeom(
      buildSculptedTorsoGeometry({
        yStart: formBottomY - 0.01,
        yEnd: waistY,
        radialSegs: 64,
        heightSegs: 28,
        sampleAxes: yokeSampler,
        drapeWaveAmp: 0.0045,
        colorFn,
      }),
    );
    const yokeMesh = new THREE.Mesh(yokeGeom, garmentMat);
    yokeMesh.castShadow = true;
    group.add(yokeMesh);

    if (!isSeated) {
      const legEase = Math.max(0.014, getEaseM('hip') * 1.15);
      for (const side of [-1, 1]) {
        const legSampler = buildSplineSampler([
          { t: 0.0, rx: 0.072 + legEase * 1.1, rz: 0.076 + legEase },
          { t: 0.5, rx: 0.078 + legEase * 1.05, rz: 0.082 + legEase },
          { t: 1.0, rx: 0.088 + legEase, rz: 0.092 + legEase },
        ]);
        const legGeom = trackGeom(
          buildSculptedTorsoGeometry({
            yStart: 0.14,
            yEnd: formBottomY + 0.02,
            radialSegs: 36,
            heightSegs: 22,
            sampleAxes: legSampler,
            drapeWaveAmp: 0.003,
            colorFn,
          }),
        );
        const legMesh = new THREE.Mesh(legGeom, garmentMat);
        legMesh.position.x = side * hipAxes.rx * 0.49;
        legMesh.castShadow = true;
        group.add(legMesh);
      }
    }
    return group;
  }

  const shoulderY = formBottomY + torsoH * 0.855;
  const hemY = isSeated
    ? garment.category === 'adaptive'
      ? formBottomY + 0.035
      : formBottomY - 0.02
    : isLong
      ? Math.max(0.22, formBottomY - 0.36)
      : formBottomY - 0.055;

  const shellSampler = buildSplineSampler([
    { t: 0.0, rx: hipAxes.rx + getEaseM('hip') * 1.14, rz: hipAxes.rz + getEaseM('hip') * 1.08 },
    { t: 0.26, rx: hipAxes.rx + getEaseM('hip') * 1.04, rz: hipAxes.rz + getEaseM('hip') },
    { t: 0.52, rx: waistAxes.rx + getEaseM('waist'), rz: waistAxes.rz + getEaseM('waist') * 0.96 },
    { t: 0.76, rx: chestAxes.rx + getEaseM('chest'), rz: chestAxes.rz + getEaseM('chest') * 0.98 },
    {
      t: 0.93,
      rx: shoulderHalfM + getEaseM('shoulder') * 0.88,
      rz: chestAxes.rz * 0.79 + getEaseM('shoulder') * 0.72,
    },
    { t: 1.0, rx: 0.078, rz: 0.072 },
  ]);

  const isTailoredLapel =
    garment.croquisType === 'blazer' || garment.croquisType === 'coat' || garment.croquisType === 'trench';

  const shellGeom = trackGeom(
    buildSculptedTorsoGeometry({
      yStart: hemY,
      yEnd: shoulderY + 0.022,
      radialSegs: 72,
      heightSegs: 52,
      sampleAxes: shellSampler,
      asymmetryShiftX: (profile.asymmetryOffsetCm / 100) * 0.38,
      vNeckDepth: isTailoredLapel ? 0.092 : garment.croquisType === 'dress' ? 0.095 : 0.035,
      frontOpeningGap: isTailoredLapel || garment.croquisType === 'adaptive-jacket' ? 0.045 : 0,
      hemFlare: isLong ? 0.065 * (1 - garment.fabric.drapeCoefficient * 0.35) : 0.016,
      drapeWaveAmp: (1 - garment.fabric.drapeCoefficient) * (isLong ? 0.011 : 0.005),
      colorFn,
      wrinkleFn: (t, theta) => {
        let amp = 0;
        if (t > 0.62 && t < 0.86 && getStatus('chest') === 'critical_tension') amp = 0.0055;
        if (t > 0.38 && t < 0.6 && getStatus('waist') === 'critical_tension') amp = 0.005;
        if (t < 0.36 && getStatus('hip') === 'critical_tension') amp = 0.0045;
        return amp * Math.sin(t * 54) * Math.cos(theta * 2);
      },
    }),
  );

  const shellMesh = new THREE.Mesh(shellGeom, garmentMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  group.add(shellMesh);

  const accentMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(garment.secondaryHex || garment.colorHex).multiplyScalar(0.92),
      roughness: 0.78,
      metalness: 0.02,
      sheen: 0.45,
      sheenRoughness: 0.68,
      bumpMap: bumpTex,
      bumpScale: 0.0025,
      wireframe: renderMode === 'wireframe',
    }),
  );

  if (isTailoredLapel) {
    const chestZ = chestAxes.rz + getEaseM('chest') + 0.015;
    const waistZ = waistAxes.rz + getEaseM('waist') + 0.012;

    const lapelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, shoulderY - 0.175, chestZ + 0.004),
      new THREE.Vector3(0.054, shoulderY - 0.064, chestZ * 0.94),
      new THREE.Vector3(0.08, shoulderY + 0.018, 0.024),
      new THREE.Vector3(0.054, shoulderY + 0.032, -0.056),
      new THREE.Vector3(0, shoulderY + 0.036, -0.07),
      new THREE.Vector3(-0.054, shoulderY + 0.032, -0.056),
      new THREE.Vector3(-0.08, shoulderY + 0.018, 0.024),
      new THREE.Vector3(-0.054, shoulderY - 0.064, chestZ * 0.94),
      new THREE.Vector3(0, shoulderY - 0.175, chestZ + 0.004),
    ]);
    const lapelTube = new THREE.Mesh(
      trackGeom(new THREE.TubeGeometry(lapelCurve, 64, 0.0115, 14, false)),
      accentMat,
    );
    lapelTube.castShadow = true;
    group.add(lapelTube);

    for (const offset of [0.22, 0.3]) {
      const btn = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 20)), castIronMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, shoulderY - offset, waistZ + 0.008);
      group.add(btn);
    }
  }

  if (garment.croquisType === 'trench') {
    const beltY = formBottomY + torsoH * 0.47;
    const belt = new THREE.Mesh(
      trackGeom(new THREE.TorusGeometry(waistAxes.rx + getEaseM('waist') + 0.006, 0.015, 12, 56)),
      accentMat,
    );
    belt.scale.set(1, 0.78, 1);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = beltY;
    group.add(belt);
  }

  if (garment.fabric.magneticOrAdaptiveClosure) {
    const frontZ = chestAxes.rz + getEaseM('chest') + 0.015;
    for (let k = 0; k < 4; k++) {
      const node = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 18)), brassMat);
      node.rotation.x = Math.PI / 2;
      node.position.set(0, shoulderY - 0.12 - k * 0.078, frontZ);
      group.add(node);
    }
  }

  return group;
}
