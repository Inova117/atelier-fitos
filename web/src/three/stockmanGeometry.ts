import * as THREE from 'three';
import type { AnthropometricProfile } from '@atelier/core';
import { createStockmanLinenTexture } from './pbrTextures';

export interface GpuResourceTracker {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

export function createResourceTracker(): GpuResourceTracker {
  return { geometries: [], materials: [], textures: [] };
}

export function disposeResourceTracker(tracker: GpuResourceTracker): void {
  for (const g of tracker.geometries) g.dispose();
  for (const m of tracker.materials) m.dispose();
  for (const t of tracker.textures) t.dispose();
  tracker.geometries.length = 0;
  tracker.materials.length = 0;
  tracker.textures.length = 0;
}

export function circToAxesMeters(circCm: number, depthRatio: number): { rx: number; rz: number } {
  const sum = circCm / (Math.PI * 100);
  const rx = sum / (1 + depthRatio);
  const rz = rx * depthRatio;
  return { rx, rz };
}

export function buildSplineSampler(anchors: Array<{ t: number; rx: number; rz: number }>) {
  const curve = new THREE.CatmullRomCurve3(
    anchors.map((a) => new THREE.Vector3(a.rx, a.t, a.rz)),
    false,
    'centripetal',
    0.5,
  );
  const samples = curve.getPoints(160);
  return (t: number): { rx: number; rz: number } => {
    const clamped = Math.max(0, Math.min(1, t));
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      if (clamped >= a.y && clamped <= b.y) {
        const f = (clamped - a.y) / Math.max(0.00001, b.y - a.y);
        return { rx: a.x + (b.x - a.x) * f, rz: a.z + (b.z - a.z) * f };
      }
    }
    const last = samples[samples.length - 1];
    return { rx: last.x, rz: last.z };
  };
}

export function buildSculptedTorsoGeometry(params: {
  yStart: number;
  yEnd: number;
  radialSegs: number;
  heightSegs: number;
  sampleAxes: (t: number) => { rx: number; rz: number };
  isDressForm?: boolean;
  asymmetryShiftX?: number;
  vNeckDepth?: number;
  frontOpeningGap?: number;
  hemFlare?: number;
  drapeWaveAmp?: number;
  colorFn?: (t: number, theta: number) => [number, number, number];
  wrinkleFn?: (t: number, theta: number) => number;
}): THREE.BufferGeometry {
  const {
    yStart,
    yEnd,
    radialSegs,
    heightSegs,
    sampleAxes,
    isDressForm = false,
    asymmetryShiftX = 0,
    vNeckDepth = 0,
    frontOpeningGap = 0,
    hemFlare = 0,
    drapeWaveAmp = 0,
    colorFn,
    wrinkleFn,
  } = params;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const t = iy / heightSegs;
    const baseY = yStart + (yEnd - yStart) * t;
    const { rx, rz } = sampleAxes(t);
    const flare = (1 - t) ** 2.1 * hemFlare;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const frontMask = Math.max(0, sinT);
      const backMask = Math.max(0, -sinT);

      const bustContour =
        Math.exp(-(((t - 0.71) / 0.13) ** 2)) *
        frontMask ** 2.2 *
        (0.75 + 0.25 * Math.cos((theta - Math.PI / 2) * 3)) *
        (isDressForm ? 0.022 : 0.016);

      const lumbarCurve =
        -Math.exp(-(((t - 0.48) / 0.14) ** 2)) * backMask ** 3.0 * 0.016;

      const gluteContour =
        Math.exp(-(((t - 0.2) / 0.13) ** 2)) * backMask ** 2.0 * 0.02;

      const drapePleat =
        drapeWaveAmp > 0
          ? (1 - t) ** 1.9 * drapeWaveAmp * (Math.sin(theta * 7) * 0.65 + Math.cos(theta * 4) * 0.35)
          : 0;
      const wrinkle = wrinkleFn ? wrinkleFn(t, theta) : 0;

      let y = baseY;
      if (vNeckDepth > 0 && t > 0.72) {
        const topFactor = ((t - 0.72) / 0.28) ** 1.4;
        const neckFront = Math.max(0, sinT) ** 4.5;
        y -= vNeckDepth * topFactor * neckFront;
      }

      const frontStep =
        frontOpeningGap > 0 && frontMask > 0.94 && t < 0.78 ? frontOpeningGap * (frontMask - 0.94) : 0;

      const asym = cosT > 0 ? asymmetryShiftX * Math.sin(t * Math.PI) : 0;
      const effRx = rx + flare + drapePleat + wrinkle;
      const effRz =
        rz +
        flare * 0.85 +
        bustContour +
        lumbarCurve +
        gluteContour +
        drapePleat * 0.7 +
        wrinkle * 0.65 +
        frontStep;

      positions.push(effRx * cosT + asym, y, effRz * sinT);
      uvs.push(u, t);

      if (colorFn) {
        const [r, g, b] = colorFn(t, theta);
        colors.push(r, g, b);
      }
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + radialSegs + 1;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colorFn) {
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export interface StockmanMetrics {
  formBottomY: number;
  formTopY: number;
  torsoH: number;
  shoulderHalfM: number;
  asymmetryShiftX: number;
  chestAxes: { rx: number; rz: number };
  waistAxes: { rx: number; rz: number };
  hipAxes: { rx: number; rz: number };
  sampleFormAxes: (t: number) => { rx: number; rz: number };
  brassMat: THREE.MeshStandardMaterial;
  castIronMat: THREE.MeshStandardMaterial;
}

/**
 * Builds the Parisian Stockman Dress-Form, walnut & brushed-brass couture finial,
 * and either the Standing cast-iron tripod or Seated architectural ergonomic frame.
 */
export function buildStockmanDressForm(
  profile: AnthropometricProfile,
  isSeated: boolean,
  tracker: GpuResourceTracker,
): { group: THREE.Group; metrics: StockmanMetrics } {
  const group = new THREE.Group();

  const H = profile.heightCm / 100;
  const shoulderHalfM = (profile.shoulderWidthCm / 100) * 0.5;
  const chestAxes = circToAxesMeters(profile.chestCm, 0.72);
  const waistAxes = circToAxesMeters(profile.waistCm + (isSeated ? 2.4 : 0), 0.74);
  const hipAxes = circToAxesMeters(profile.hipCm + (isSeated ? 5.2 : 0), 0.68);

  const formBottomY = isSeated ? 0.56 : 0.68;
  const torsoH = H * 0.445;
  const formTopY = formBottomY + torsoH;

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    tracker.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    tracker.materials.push(m);
    return m;
  };

  const formSampler = buildSplineSampler([
    { t: 0.0, rx: hipAxes.rx * 0.88, rz: hipAxes.rz * 0.86 },
    { t: 0.14, rx: hipAxes.rx * 0.99, rz: hipAxes.rz * 0.98 },
    { t: 0.24, rx: hipAxes.rx, rz: hipAxes.rz },
    { t: 0.46, rx: waistAxes.rx, rz: waistAxes.rz },
    { t: 0.68, rx: chestAxes.rx, rz: chestAxes.rz },
    { t: 0.83, rx: shoulderHalfM * 0.96, rz: chestAxes.rz * 0.76 },
    { t: 0.9, rx: 0.068, rz: 0.062 },
    { t: 1.0, rx: 0.056, rz: 0.054 },
  ]);

  const { map: linenMap, bumpMap: linenBump } = createStockmanLinenTexture();
  tracker.textures.push(linenMap, linenBump);

  const dressFormMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: linenMap,
      bumpMap: linenBump,
      bumpScale: 0.0032,
      roughness: 0.9,
      metalness: 0.01,
      sheen: 0.25,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color('#F5EFE2'),
    }),
  );

  const formGeom = trackGeom(
    buildSculptedTorsoGeometry({
      yStart: formBottomY,
      yEnd: formTopY,
      radialSegs: 64,
      heightSegs: 52,
      sampleAxes: formSampler,
      isDressForm: true,
      asymmetryShiftX: (profile.asymmetryOffsetCm / 100) * 0.42,
    }),
  );
  const formMesh = new THREE.Mesh(formGeom, dressFormMat);
  formMesh.castShadow = true;
  formMesh.receiveShadow = true;
  group.add(formMesh);

  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3B2A1E', roughness: 0.4, metalness: 0.08 }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#B79C66', roughness: 0.26, metalness: 0.86 }),
  );
  const castIronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1B1B19', roughness: 0.46, metalness: 0.64 }),
  );

  // Turned walnut collar + brushed-brass atelier finial
  const neckCap = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.058, 0.06, 0.018, 36)), walnutMat);
  neckCap.position.y = formTopY + 0.008;
  group.add(neckCap);

  const brassRing = new THREE.Mesh(trackGeom(new THREE.TorusGeometry(0.056, 0.0038, 12, 36)), brassMat);
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.y = formTopY + 0.017;
  group.add(brassRing);

  const finialStem = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.011, 0.017, 0.044, 24)), walnutMat);
  finialStem.position.y = formTopY + 0.036;
  group.add(finialStem);

  const finialOrb = new THREE.Mesh(trackGeom(new THREE.SphereGeometry(0.024, 28, 22)), brassMat);
  finialOrb.scale.set(1, 1.18, 1);
  finialOrb.position.y = formTopY + 0.066;
  finialOrb.castShadow = true;
  group.add(finialOrb);

  const baseSeal = new THREE.Mesh(
    trackGeom(new THREE.CylinderGeometry(hipAxes.rx * 0.89, hipAxes.rx * 0.85, 0.02, 48)),
    walnutMat,
  );
  baseSeal.scale.set(1, 1, hipAxes.rz / Math.max(0.05, hipAxes.rx));
  baseSeal.position.y = formBottomY - 0.008;
  group.add(baseSeal);

  const armY = formBottomY + torsoH * 0.785;
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 28)), walnutMat);
    cap.rotation.z = Math.PI / 2 - side * 0.18;
    cap.scale.set(0.88, 1, 0.82);
    cap.position.set(side * (shoulderHalfM * 0.91), armY, 0);
    group.add(cap);
  }

  if (isSeated) {
    const seatY = formBottomY - 0.035;
    const leatherMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#272522', roughness: 0.72, metalness: 0.05 }),
    );
    const cushion = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(hipAxes.rx * 2.45, 0.042, 0.36)), leatherMat);
    cushion.position.set(0, seatY, 0.09);
    cushion.castShadow = true;
    group.add(cushion);

    const backrest = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(hipAxes.rx * 2.15, 0.36, 0.028)), leatherMat);
    backrest.position.set(0, seatY + 0.22, -hipAxes.rz - 0.065);
    group.add(backrest);

    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(trackGeom(new THREE.TorusGeometry(0.25, 0.011, 14, 56)), castIronMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(side * (hipAxes.rx * 1.38), 0.26, 0.02);
      group.add(wheel);

      const hub = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 18)), brassMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(side * (hipAxes.rx * 1.38), 0.26, 0.02);
      group.add(hub);
    }

    const lapPlaneMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#3B624C', transparent: true, opacity: 0.14, side: THREE.DoubleSide }),
    );
    const lapPlane = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(hipAxes.rx * 2.55, 0.28)), lapPlaneMat);
    lapPlane.rotation.x = -Math.PI / 2;
    lapPlane.position.set(0, formBottomY + 0.01, 0.18);
    group.add(lapPlane);
  } else {
    const pole = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(0.013, 0.015, formBottomY - 0.05, 24)),
      castIronMat,
    );
    pole.position.y = (formBottomY - 0.05) * 0.5 + 0.05;
    pole.castShadow = true;
    group.add(pole);

    const heightCollar = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.023, 0.023, 0.03, 24)), brassMat);
    heightCollar.position.y = formBottomY * 0.45;
    group.add(heightCollar);

    const hub = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.034, 0.042, 0.072, 24)), castIronMat);
    hub.position.y = 0.072;
    group.add(hub);

    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 + Math.PI / 6;
      const leg = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.022, 0.02, 0.28)), castIronMat);
      leg.position.set(Math.sin(angle) * 0.135, 0.034, Math.cos(angle) * 0.135);
      leg.rotation.y = angle;
      leg.rotation.x = 0.2;
      leg.castShadow = true;
      group.add(leg);
    }
  }

  return {
    group,
    metrics: {
      formBottomY,
      formTopY,
      torsoH,
      shoulderHalfM,
      asymmetryShiftX: (profile.asymmetryOffsetCm / 100) * 0.42,
      chestAxes,
      waistAxes,
      hipAxes,
      sampleFormAxes: formSampler,
      brassMat,
      castIronMat,
    },
  };
}
