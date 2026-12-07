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
import { createCoutureFabricPbrSet } from './pbrTextures';
import type { GpuResourceTracker, StockmanMetrics } from './stockmanGeometry';
import { buildTailoredCoutureDetails } from './tailoredDetails';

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

export function createStockmanBodySdf(metrics: StockmanMetrics): BodySdfSampler {
  const { formBottomY, torsoH, asymmetryShiftX, sampleFormAxes, hipAxes } = metrics;
  return (y: number) => {
    const tRaw = (y - formBottomY) / Math.max(0.1, torsoH);
    const tNorm = Math.max(0, Math.min(1, tRaw));
    if (tRaw < 0) {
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
 * Builds a live WebGL Three.js sewn multi-panel garment driven by our real-time XPBD solver,
 * featuring procedural woven wool twill normal/roughness PBR maps, sculpted 3D notched lapels,
 * collar stand/fall, jetted welt pockets, horn buttons, and live strain heatmap coloring.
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
  const { formBottomY, torsoH } = metrics;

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

  // Seated wheelchair biomechanics shorten outerwear back/front hem cleanly (no bunched seat fabric)
  const hemY = isTrouser
    ? formBottomY + 0.015
    : isSeated
      ? formBottomY + 0.045
      : isLong
        ? Math.max(0.24, formBottomY - 0.34)
        : formBottomY - 0.045;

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
    vNeckDepth: isTrouser ? 0 : isTailoredLapel ? 0.185 : garment.croquisType === 'dress' ? 0.11 : 0.04,
    hemFlare: isLong ? 0.058 * (1 - garment.fabric.drapeCoefficient * 0.35) : 0.01,
  });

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

  const pbr = createCoutureFabricPbrSet(garment.colorHex, garment.fabric.construction);
  tracker.textures.push(pbr.map, pbr.normalMap, pbr.roughnessMap);

  const baseColor = new THREE.Color(garment.colorHex);
  const baseRgb: [number, number, number] = [baseColor.r, baseColor.g, baseColor.b];

  const isSilk = garment.fabric.construction === 'bias-cut';
  const isWoolOrKnit =
    garment.fabric.construction === 'structured-tailoring' || garment.fabric.construction === 'knit';

  const clothMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: params.renderMode === 'heatmap' ? null : pbr.map,
      color: new THREE.Color('#FFFFFF'),
      vertexColors: params.renderMode === 'heatmap',
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(isWoolOrKnit ? 0.72 : 0.42, isWoolOrKnit ? 0.72 : 0.42),
      roughnessMap: pbr.roughnessMap,
      roughness: isSilk ? 0.42 : isWoolOrKnit ? 0.84 : 0.72,
      metalness: isSilk ? 0.08 : 0.02,
      sheen: isSilk ? 0.48 : isWoolOrKnit ? 0.78 : 0.34,
      sheenRoughness: isSilk ? 0.34 : 0.56,
      sheenColor: new THREE.Color(garment.colorHex).lerp(new THREE.Color('#EDE8DD'), 0.48),
      side: THREE.DoubleSide,
      wireframe: params.renderMode === 'wireframe',
    }),
  );

  const clothMesh = new THREE.Mesh(clothGeom, clothMat);
  clothMesh.castShadow = true;
  clothMesh.receiveShadow = true;
  group.add(clothMesh);

  // Sculpted 3D tailored lapels, collar stand/fall, welt pockets, horn buttons & trouser waistband
  // directly derived from solver.blueprint drafted 2D lapelContour & collar piece dimensions!
  const details = buildTailoredCoutureDetails({
    garment,
    simulation,
    blueprint: solver.blueprint,
    metrics,
    renderMode: params.renderMode,
    albedoMap: pbr.map,
    normalMap: pbr.normalMap,
    roughnessMap: pbr.roughnessMap,
    tracker,
  });
  group.add(details.group);

  const syncGpuBuffers = () => {
    (posAttr.array as Float32Array).set(solver.positions);
    posAttr.needsUpdate = true;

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
      clothMat.map = mode === 'heatmap' ? null : pbr.map;
      clothMat.vertexColors = mode === 'heatmap';
      clothMat.wireframe = mode === 'wireframe';
      clothMat.needsUpdate = true;
      for (const m of details.materials) {
        m.wireframe = mode === 'wireframe';
        m.needsUpdate = true;
      }
    },
  };
}
