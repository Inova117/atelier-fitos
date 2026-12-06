import * as THREE from 'three';
import {
  XpbdClothSolver,
  type AnthropometricProfile,
  type BodySdfSampler,
  type FitSimulationResult,
  type GarmentSpec,
  type XpbdTelemetry,
} from '@atelier/core';
import type { ViewportRenderMode } from './garmentMesh';
import { createCoutureFabricBump } from './pbrTextures';
import type { GpuResourceTracker, StockmanMetrics } from './stockmanGeometry';

export interface XpbdGarmentHandle {
  group: THREE.Group;
  solver: XpbdClothSolver;
  stepAndSync: (dtSec: number, substeps?: number) => XpbdTelemetry;
  resetDrop: () => XpbdTelemetry;
  triggerMotionImpulse: (strength?: number) => XpbdTelemetry;
  setRenderMode: (mode: ViewportRenderMode) => void;
}

const SAGE_RGB: [number, number, number] = [0.34, 0.51, 0.42];
const AMBER_RGB: [number, number, number] = [0.83, 0.56, 0.22];
const CARMINE_RGB: [number, number, number] = [0.82, 0.22, 0.18];

function mix3(
  a: [number, number, number],
  b: [number, number, number],
  f: number,
): [number, number, number] {
  const t = Math.max(0, Math.min(1, f));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Exact continuous Stockman Dress-Form SDF matching the rendered spline torso.
 */
export function createStockmanBodySdf(metrics: StockmanMetrics): BodySdfSampler {
  const { formBottomY, torsoH, asymmetryShiftX, sampleFormAxes, hipAxes } = metrics;
  return (y: number) => {
    const tRaw = (y - formBottomY) / Math.max(0.1, torsoH);
    const tNorm = Math.max(0, Math.min(1, tRaw));
    if (tRaw < 0) {
      // Below dress-form base: taper smoothly inward so long coat/dress hems drape freely under gravity
      const below = Math.min(0.45, -tRaw);
      return {
        rx: Math.max(0.06, hipAxes.rx * (0.86 - below * 0.4)),
        rz: Math.max(0.05, hipAxes.rz * (0.84 - below * 0.4)),
        asymX: 0,
        tNorm: 0,
      };
    }
    const { rx, rz } = sampleFormAxes(tNorm);
    const asymX = asymmetryShiftX * Math.sin(tNorm * Math.PI) * 0.5;
    return { rx, rz, asymX, tNorm };
  };
}

/**
 * Builds a live WebGL Three.js cloth mesh driven by our real-time XPBD physics solver.
 * Updates vertex positions, smooth normals, and true mechanical strain vertex colors every frame.
 */
export function buildXpbdGarmentHandle(params: {
  profile: AnthropometricProfile;
  garment: GarmentSpec;
  simulation: FitSimulationResult | null;
  metrics: StockmanMetrics;
  isSeated: boolean;
  renderMode: ViewportRenderMode;
  tracker: GpuResourceTracker;
}): XpbdGarmentHandle {
  const { profile, garment, simulation, metrics, isSeated, tracker } = params;
  const { formBottomY, torsoH, chestAxes, waistAxes, brassMat, castIronMat } = metrics;

  const group = new THREE.Group();
  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    tracker.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    tracker.materials.push(m);
    return m;
  };

  const isTrouser = garment.category === 'trouser';
  const isLong =
    garment.category === 'dress' || garment.croquisType === 'trench' || garment.croquisType === 'coat';
  const isTailoredLapel =
    garment.croquisType === 'blazer' || garment.croquisType === 'coat' || garment.croquisType === 'trench';

  const shoulderY = formBottomY + torsoH * 0.855;
  const hemY = isTrouser
    ? formBottomY - 0.015
    : isSeated
      ? garment.category === 'adaptive'
        ? formBottomY + 0.035
        : formBottomY - 0.02
      : isLong
        ? Math.max(0.24, formBottomY - 0.34)
        : formBottomY - 0.055;

  const topY = isTrouser ? formBottomY + torsoH * 0.5 : formBottomY + torsoH * 0.905;

  const solver = new XpbdClothSolver({
    garment,
    profile,
    simulation,
    yStart: hemY,
    yEnd: topY,
    radialSegs: isTrouser ? 36 : 44,
    heightSegs: isTrouser ? 12 : 28,
    bodySdf: createStockmanBodySdf(metrics),
    vNeckDepth: isTrouser ? 0 : isTailoredLapel ? 0.135 : garment.croquisType === 'dress' ? 0.095 : 0.036,
    hemFlare: isLong ? 0.058 * (1 - garment.fabric.drapeCoefficient * 0.35) : 0.016,
  });

  // Dynamic GPU BufferGeometry bound directly to XPBD solver arrays
  const posAttr = new THREE.BufferAttribute(new Float32Array(solver.positions), 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);

  const colorArray = new Float32Array(solver.vertexCount * 3);
  const colorAttr = new THREE.BufferAttribute(colorArray, 3);
  colorAttr.setUsage(THREE.DynamicDrawUsage);

  const clothGeom = trackGeom(new THREE.BufferGeometry());
  clothGeom.setAttribute('position', posAttr);
  clothGeom.setAttribute('color', colorAttr);
  clothGeom.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(solver.uvs), 2));
  clothGeom.setIndex(new THREE.BufferAttribute(new Uint32Array(solver.indices), 1));
  clothGeom.computeVertexNormals();

  const baseColor = new THREE.Color(garment.colorHex);
  const baseRgb: [number, number, number] = [baseColor.r, baseColor.g, baseColor.b];
  const bumpTex = createCoutureFabricBump(garment.fabric.construction);
  tracker.textures.push(bumpTex);

  const isSilk = garment.fabric.construction === 'bias-cut';
  const isWoolOrKnit =
    garment.fabric.construction === 'structured-tailoring' || garment.fabric.construction === 'knit';

  const clothMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: params.renderMode === 'heatmap' ? new THREE.Color('#FFFFFF') : baseColor,
      vertexColors: params.renderMode === 'heatmap',
      roughness: isSilk ? 0.42 : isWoolOrKnit ? 0.86 : 0.74,
      metalness: isSilk ? 0.08 : 0.01,
      sheen: isSilk ? 0.45 : isWoolOrKnit ? 0.62 : 0.28,
      sheenRoughness: isSilk ? 0.35 : 0.72,
      sheenColor: new THREE.Color(garment.colorHex).lerp(new THREE.Color('#F5F2EB'), 0.35),
      bumpMap: bumpTex,
      bumpScale: garment.fabric.construction === 'knit' ? 0.0055 : 0.0028,
      side: THREE.DoubleSide,
      wireframe: params.renderMode === 'wireframe',
    }),
  );

  const clothMesh = new THREE.Mesh(clothGeom, clothMat);
  clothMesh.castShadow = true;
  clothMesh.receiveShadow = true;
  group.add(clothMesh);

  // Tailored architectural accents (lapel collar, trench belt, magnetic closures)
  const accentMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(garment.secondaryHex || garment.colorHex).multiplyScalar(0.92),
      roughness: 0.78,
      metalness: 0.02,
      sheen: 0.45,
      sheenRoughness: 0.68,
      bumpMap: bumpTex,
      bumpScale: 0.0025,
      wireframe: params.renderMode === 'wireframe',
    }),
  );

  const zoneMap = new Map(simulation?.zones.map((z) => [z.zone, z]) ?? []);
  const easeM = (z: 'chest' | 'waist') => {
    const e = zoneMap.get(z)?.easeDeltaCm ?? 5;
    return Math.max(0.006, 0.009 + Math.max(-1.5, e) / (Math.PI * 210));
  };

  if (isTailoredLapel) {
    const chestZ = chestAxes.rz + easeM('chest') + 0.015;
    const waistZ = waistAxes.rz + easeM('waist') + 0.012;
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
      trackGeom(new THREE.TubeGeometry(lapelCurve, 56, 0.0115, 12, false)),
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
      trackGeom(new THREE.TorusGeometry(waistAxes.rx + easeM('waist') + 0.007, 0.014, 12, 52)),
      accentMat,
    );
    belt.scale.set(1, 0.78, 1);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = beltY;
    group.add(belt);
  }

  if (garment.fabric.magneticOrAdaptiveClosure) {
    const frontZ = chestAxes.rz + easeM('chest') + 0.016;
    for (let k = 0; k < 4; k++) {
      const node = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 18)), brassMat);
      node.rotation.x = Math.PI / 2;
      node.position.set(0, shoulderY - 0.12 - k * 0.078, frontZ);
      group.add(node);
    }
  }

  const syncGpuBuffers = () => {
    (posAttr.array as Float32Array).set(solver.positions);
    posAttr.needsUpdate = true;

    // Map real per-vertex spring elongation strain ε = (L - L0)/L0 into smooth editorial colors
    for (let i = 0; i < solver.vertexCount; i++) {
      const s = solver.vertexStrain[i];
      let tint: [number, number, number];
      let weight: number;
      if (s < 0.012) {
        tint = SAGE_RGB;
        weight = 0.28 + (s / 0.012) * 0.14;
      } else if (s < 0.04) {
        tint = mix3(SAGE_RGB, AMBER_RGB, (s - 0.012) / 0.028);
        weight = 0.46;
      } else {
        tint = mix3(AMBER_RGB, CARMINE_RGB, Math.min(1, (s - 0.04) / 0.045));
        weight = 0.68;
      }
      const c3 = i * 3;
      colorArray[c3] = baseRgb[0] * (1 - weight) + tint[0] * weight;
      colorArray[c3 + 1] = baseRgb[1] * (1 - weight) + tint[1] * weight;
      colorArray[c3 + 2] = baseRgb[2] * (1 - weight) + tint[2] * weight;
    }
    colorAttr.needsUpdate = true;
    clothGeom.computeVertexNormals();
  };

  // Warm-up 14 sub-frames so cloth starts visibly settled with organic gravity folds
  for (let w = 0; w < 14; w++) {
    solver.step(1 / 60, 4);
  }
  syncGpuBuffers();

  return {
    group,
    solver,
    stepAndSync(dtSec: number, substeps = 4): XpbdTelemetry {
      const telemetry = solver.step(dtSec, substeps);
      syncGpuBuffers();
      return telemetry;
    },
    resetDrop(): XpbdTelemetry {
      solver.reset();
      const telemetry = solver.step(1 / 60, 4);
      syncGpuBuffers();
      return telemetry;
    },
    triggerMotionImpulse(strength = 1.15): XpbdTelemetry {
      solver.applyMotionImpulse(strength);
      const telemetry = solver.step(1 / 60, 4);
      syncGpuBuffers();
      return telemetry;
    },
    setRenderMode(mode: ViewportRenderMode): void {
      clothMat.vertexColors = mode === 'heatmap';
      clothMat.color.copy(mode === 'heatmap' ? new THREE.Color('#FFFFFF') : baseColor);
      clothMat.wireframe = mode === 'wireframe';
      clothMat.needsUpdate = true;
      accentMat.wireframe = mode === 'wireframe';
      accentMat.needsUpdate = true;
    },
  };
}
