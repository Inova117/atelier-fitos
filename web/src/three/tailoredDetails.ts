import * as THREE from 'three';
import type { FitSimulationResult, GarmentSpec, PatternBlueprint } from '@atelier/core';
import type { ViewportRenderMode } from './garmentMesh';
import type { GpuResourceTracker, StockmanMetrics } from './stockmanGeometry';

/**
 * Builds crisp 3D haute-couture architectural tailoring details derived directly from
 * the drafted PatternBlueprint (`front-bodice.lapelContour` & `top-collar` dimensions):
 * folded notched lapels with roll-line catchlight, collar stand & fall, welt pockets,
 * sculpted horn buttons, and trouser waistband.
 */
export function buildTailoredCoutureDetails(params: {
  garment: GarmentSpec;
  simulation: FitSimulationResult | null;
  blueprint: PatternBlueprint;
  metrics: StockmanMetrics;
  renderMode: ViewportRenderMode;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  tracker: GpuResourceTracker;
}): { group: THREE.Group; materials: THREE.MeshPhysicalMaterial[] } {
  const { garment, simulation, blueprint, metrics, renderMode, normalMap, roughnessMap, tracker } = params;
  const { formBottomY, torsoH, chestAxes, waistAxes, hipAxes, brassMat } = metrics;

  const group = new THREE.Group();
  const detailMats: THREE.MeshPhysicalMaterial[] = [];

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    tracker.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.MeshPhysicalMaterial>(m: T): T => {
    tracker.materials.push(m);
    detailMats.push(m);
    return m;
  };

  const zoneMap = new Map(simulation?.zones.map((z) => [z.zone, z]) ?? []);
  const easeM = (z: 'chest' | 'waist' | 'hip') => {
    const e = zoneMap.get(z)?.easeDeltaCm ?? 5;
    return Math.max(0.008, Math.min(0.026, 0.01 + Math.max(-1.5, e) / (Math.PI * 220)));
  };

  // Slightly lifted satin-sheen wool trim color so lapels, collar fall & pocket welts pop clearly
  const lapelColor = new THREE.Color(garment.colorHex);
  const lum = 0.2126 * lapelColor.r + 0.7152 * lapelColor.g + 0.0722 * lapelColor.b;
  lapelColor.offsetHSL(0, 0, lum < 0.08 ? 0.1 : 0.04);

  const lapelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: lapelColor,
      normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap,
      roughness: 0.62,
      metalness: 0.03,
      sheen: 0.85,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color('#DDD8CE'),
      side: THREE.DoubleSide,
      wireframe: renderMode === 'wireframe',
    }),
  );

  const pipingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(garment.colorHex).lerp(new THREE.Color('#B5AEA1'), 0.24),
      roughness: 0.5,
      metalness: 0.08,
      sheen: 0.7,
      wireframe: renderMode === 'wireframe',
    }),
  );

  const hornMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#42362B',
      roughness: 0.24,
      metalness: 0.2,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      wireframe: renderMode === 'wireframe',
    }),
  );

  const isTrouser = garment.category === 'trouser';
  const isTailoredLapel =
    garment.croquisType === 'blazer' || garment.croquisType === 'coat' || garment.croquisType === 'trench';

  if (isTrouser) {
    // Sculpted high-waistband + subtle horn closure + double front pleat crease ridges
    const waistY = formBottomY + torsoH * 0.5;
    const wbRx = waistAxes.rx + easeM('waist') + 0.005;
    const wbRz = waistAxes.rz + easeM('waist') + 0.005;
    const waistband = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(wbRx, wbRx * 1.01, 0.044, 48, 1, true)),
      lapelMat,
    );
    waistband.scale.set(1, 1, wbRz / Math.max(0.05, wbRx));
    waistband.position.y = waistY - 0.015;
    waistband.castShadow = true;
    group.add(waistband);

    // Waistband top edge piping & sculpted horn button
    const wbRim = new THREE.Mesh(
      trackGeom(new THREE.TorusGeometry(wbRx, 0.0032, 10, 48)),
      pipingMat,
    );
    wbRim.rotation.x = Math.PI / 2;
    wbRim.scale.set(1, wbRz / Math.max(0.05, wbRx), 1);
    wbRim.position.y = waistY + 0.007;
    group.add(wbRim);

    const wbBtn = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 20)), hornMat);
    wbBtn.rotation.x = Math.PI / 2;
    wbBtn.position.set(0.012, waistY - 0.012, wbRz + 0.006);
    group.add(wbBtn);

    return { group, materials: detailMats };
  }

  const shoulderY = formBottomY + torsoH * 0.87;
  const chestZ = chestAxes.rz + easeM('chest') + 0.025;
  const waistZ = waistAxes.rz + easeM('waist') + 0.018;
  const hipZ = hipAxes.rz + easeM('hip') + 0.016;
  const waistY = formBottomY + torsoH * 0.45;

  if (isTailoredLapel) {
    // 1. Structured 3D Collar Stand & Folded Fall sized directly from drafted top-collar piece
    const collarPiece = blueprint.pieces.find((p) => p.id === 'top-collar');
    const collarFallH = collarPiece ? Math.max(0.036, Math.min(0.054, (collarPiece.heightCm - 3.0) / 100)) : 0.044;
    const neckR = collarPiece ? Math.max(0.066, Math.min(0.084, (collarPiece.widthCm / 100) / 2.9)) : 0.072;
    const collarStand = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(neckR * 1.04, neckR * 1.18, 0.032, 40, 1, true, -Math.PI * 0.72, Math.PI * 1.44)),
      lapelMat,
    );
    collarStand.rotation.y = Math.PI;
    collarStand.position.set(0, shoulderY + 0.034, -0.004);
    collarStand.castShadow = true;
    group.add(collarStand);

    const collarFall = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(neckR * 1.08, neckR * 1.36, collarFallH, 40, 1, true, -Math.PI * 0.7, Math.PI * 1.4)),
      lapelMat,
    );
    collarFall.rotation.y = Math.PI;
    collarFall.position.set(0, shoulderY + 0.024, -0.008);
    collarFall.castShadow = true;
    group.add(collarFall);

    // 2. Sculpted Left & Right Folded Notched Lapels derived directly from front-bodice.lapelContour!
    const frontPiece = blueprint.pieces.find((p) => p.id === 'front-bodice');
    const draftedLapel = frontPiece?.lapelContour;
    const lapelHeightM = draftedLapel && draftedLapel.length >= 6
      ? Math.max(0.16, Math.min(0.24, (draftedLapel[0].y - draftedLapel[4].y) / 100 * 0.62))
      : 0.21;
    const lapelWidthM = draftedLapel && draftedLapel.length >= 6
      ? Math.max(0.056, Math.min(0.082, (draftedLapel[4].x - draftedLapel[0].x) / 100 * 0.72))
      : 0.068;

    for (const side of [-1, 1]) {
      const shape = new THREE.Shape();
      // Folded 2D lapel polygon scaled directly from the drafted front-bodice lapel dimensions
      shape.moveTo(0.0, 0.0); // Break button point
      shape.lineTo(side * lapelWidthM, lapelHeightM * 0.68); // Outer lapel peak
      shape.lineTo(side * (lapelWidthM * 0.62), lapelHeightM * 0.75); // Notch inner step
      shape.lineTo(side * (lapelWidthM * 0.85), lapelHeightM * 0.87); // Collar-gorge meeting tip
      shape.lineTo(side * (lapelWidthM * 0.52), lapelHeightM); // Neck shoulder gorge
      shape.lineTo(side * (lapelWidthM * 0.2), lapelHeightM * 0.56); // Inner roll line curve
      shape.closePath();

      const lapelGeom = trackGeom(
        new THREE.ExtrudeGeometry(shape, {
          depth: 0.0052,
          bevelEnabled: true,
          bevelThickness: 0.002,
          bevelSize: 0.0018,
          bevelSegments: 2,
        }),
      );
      const lapelMesh = new THREE.Mesh(lapelGeom, lapelMat);
      lapelMesh.position.set(side * 0.004, waistY + 0.055, chestZ - 0.014);
      lapelMesh.rotation.y = side * 0.34;
      lapelMesh.rotation.x = -0.14;
      lapelMesh.castShadow = true;
      group.add(lapelMesh);

      // Subtle pick-stitched lapel edge highlight following the exact notched profile
      const edgeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.005, waistY + 0.056, chestZ - 0.006),
        new THREE.Vector3(side * (lapelWidthM * 0.96), waistY + 0.056 + lapelHeightM * 0.66, chestZ - 0.024),
        new THREE.Vector3(side * (lapelWidthM * 0.64), waistY + 0.056 + lapelHeightM * 0.73, chestZ - 0.022),
        new THREE.Vector3(side * (lapelWidthM * 0.84), waistY + 0.056 + lapelHeightM * 0.85, chestZ - 0.03),
      ]);
      const edgeLine = new THREE.Mesh(
        trackGeom(new THREE.TubeGeometry(edgeCurve, 24, 0.002, 8, false)),
        pipingMat,
      );
      group.add(edgeLine);
    }

    // 3. Tailored Center-Front Button Overlap Line + 2 Sculpted Horn Buttons with Brass Rim
    for (const dy of [0.052, -0.025]) {
      const btn = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.0105, 0.0105, 0.005, 24)), hornMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0.006, waistY + dy, waistZ + 0.007);
      btn.castShadow = true;
      group.add(btn);

      const rim = new THREE.Mesh(trackGeom(new THREE.TorusGeometry(0.0108, 0.0014, 8, 24)), brassMat);
      rim.position.set(0.006, waistY + dy, waistZ + 0.0095);
      group.add(rim);
    }

    // 4. Jetted Hip Welt Pockets (Left & Right) + Left Chest Barchetta Welt Pocket
    for (const side of [-1, 1]) {
      const welt = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.088, 0.012, 0.006)), pipingMat);
      welt.position.set(side * 0.085, waistY - 0.088, hipZ * 0.88);
      welt.rotation.y = side * 0.42;
      welt.rotation.z = side * -0.05;
      group.add(welt);
    }
    const chestWelt = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.064, 0.009, 0.005)), pipingMat);
    chestWelt.position.set(0.082, waistY + 0.145, chestZ * 0.84);
    chestWelt.rotation.y = 0.44;
    chestWelt.rotation.z = 0.08;
    group.add(chestWelt);
  }

  if (garment.croquisType === 'trench') {
    const belt = new THREE.Mesh(
      trackGeom(new THREE.TorusGeometry(waistAxes.rx + easeM('waist') + 0.007, 0.014, 12, 52)),
      lapelMat,
    );
    belt.scale.set(1, 0.78, 1);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = formBottomY + torsoH * 0.47;
    group.add(belt);
  }

  if (garment.fabric.magneticOrAdaptiveClosure) {
    for (let k = 0; k < 4; k++) {
      const node = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 18)), brassMat);
      node.rotation.x = Math.PI / 2;
      node.position.set(0, shoulderY - 0.12 - k * 0.078, chestZ);
      group.add(node);
    }
  }

  return { group, materials: detailMats };
}
