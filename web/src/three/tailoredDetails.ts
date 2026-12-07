import * as THREE from 'three';
import type { FitSimulationResult, GarmentSpec, PatternBlueprint } from '@atelier/core';
import type { ViewportRenderMode } from './garmentMesh';
import type { GpuResourceTracker, StockmanMetrics } from './stockmanGeometry';

/**
 * Builds crisp 3D haute-couture architectural tailoring details derived directly from
 * the drafted PatternBlueprint (`front-bodice.lapelContour` & `top-collar` dimensions):
 * seamlessly matched wool-twill folded notched lapels, low folded collar hugging the neck,
 * jetted welt pockets, sculpted horn buttons, matching trouser waistband & front-pleat folds.
 */
export function buildTailoredCoutureDetails(params: {
  garment: GarmentSpec;
  simulation: FitSimulationResult | null;
  blueprint: PatternBlueprint;
  metrics: StockmanMetrics;
  renderMode: ViewportRenderMode;
  albedoMap: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  tracker: GpuResourceTracker;
}): { group: THREE.Group; materials: THREE.MeshPhysicalMaterial[] } {
  const { garment, simulation, blueprint, metrics, renderMode, albedoMap, normalMap, roughnessMap, tracker } = params;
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
    return Math.max(0.008, Math.min(0.024, 0.009 + Math.max(-1.5, e) / (Math.PI * 240)));
  };

  // Match the garment's exact woven wool twill albedo & normal PBR map with subtle brushed-satin
  // sheen contrast so folded notched lapels & rolled collar read crisply against dark charcoal wool.
  const lapelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: albedoMap,
      color: new THREE.Color('#F2EFE8'),
      normalMap,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughnessMap,
      roughness: 0.7,
      metalness: 0.03,
      sheen: 0.95,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(garment.colorHex).lerp(new THREE.Color('#E8E2D6'), 0.52),
      side: THREE.DoubleSide,
      wireframe: renderMode === 'wireframe',
    }),
  );

  // Refined satin-silk pick-stitch & jetted welt trim catchlight
  const pipingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(garment.colorHex).lerp(new THREE.Color('#9E988C'), 0.34),
      roughness: 0.52,
      metalness: 0.08,
      sheen: 0.75,
      wireframe: renderMode === 'wireframe',
    }),
  );

  const hornMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#3B3026',
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      wireframe: renderMode === 'wireframe',
    }),
  );

  const isTrouser = garment.category === 'trouser';
  const isTailoredLapel =
    garment.croquisType === 'blazer' || garment.croquisType === 'coat' || garment.croquisType === 'trench';

  if (isTrouser) {
    // Seamlessly matched wool gabardine waistband + horn button + 4 subtle vertical front-pleat folds!
    const waistY = formBottomY + torsoH * 0.5;
    const wbRx = waistAxes.rx + easeM('waist') + 0.004;
    const wbRz = waistAxes.rz + easeM('waist') + 0.004;
    const waistband = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(wbRx, wbRx * 1.01, 0.044, 48, 1, true)),
      lapelMat,
    );
    waistband.scale.set(1, 1, wbRz / Math.max(0.05, wbRx));
    waistband.position.y = waistY - 0.014;
    waistband.castShadow = true;
    group.add(waistband);

    const wbRim = new THREE.Mesh(
      trackGeom(new THREE.TorusGeometry(wbRx, 0.0024, 10, 48)),
      pipingMat,
    );
    wbRim.rotation.x = Math.PI / 2;
    wbRim.scale.set(1, wbRz / Math.max(0.05, wbRx), 1);
    wbRim.position.y = waistY + 0.008;
    group.add(wbRim);

    const wbBtn = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.008, 0.008, 0.0038, 20)), hornMat);
    wbBtn.rotation.x = Math.PI / 2;
    wbBtn.position.set(0.012, waistY - 0.012, wbRz + 0.005);
    group.add(wbBtn);

    // Sculpt 2 subtle double front-pleat fold creases per leg descending cleanly from the waistband
    for (const side of [-1, 1]) {
      for (const offsetFrac of [0.34, 0.56]) {
        const pleatCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * wbRx * offsetFrac, waistY - 0.036, wbRz * 0.94),
          new THREE.Vector3(side * hipAxes.rx * (offsetFrac + 0.04), waistY - 0.14, (hipAxes.rz + easeM('hip')) * 0.96),
          new THREE.Vector3(side * hipAxes.rx * (offsetFrac + 0.06), waistY - 0.24, (hipAxes.rz + easeM('hip')) * 0.88),
        ]);
        const pleatMesh = new THREE.Mesh(
          trackGeom(new THREE.TubeGeometry(pleatCurve, 16, 0.0032, 8, false)),
          lapelMat,
        );
        pleatMesh.castShadow = true;
        group.add(pleatMesh);
      }
    }

    return { group, materials: detailMats };
  }

  const shoulderY = formBottomY + torsoH * 0.87;
  const chestZ = chestAxes.rz + easeM('chest') + 0.028;
  const waistZ = waistAxes.rz + easeM('waist') + 0.014;
  const hipZ = hipAxes.rz + easeM('hip') + 0.016;
  const waistY = formBottomY + torsoH * 0.45;

  if (isTailoredLapel) {
    // 1. Low Folded Collar Stand & Softly Rolled Collar Fall hugging the neck & shoulders (NO tall funnel!)
    const collarPiece = blueprint.pieces.find((p) => p.id === 'top-collar');
    const neckR = collarPiece ? Math.max(0.062, Math.min(0.078, (collarPiece.widthCm / 100) / 3.05)) : 0.068;

    const collarStand = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(neckR * 1.0, neckR * 1.14, 0.022, 40, 1, true, -Math.PI * 0.68, Math.PI * 1.36)),
      lapelMat,
    );
    collarStand.rotation.y = Math.PI;
    collarStand.position.set(0, shoulderY + 0.02, -0.003);
    collarStand.castShadow = true;
    group.add(collarStand);

    const collarFall = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(neckR * 1.06, neckR * 1.5, 0.038, 40, 1, true, -Math.PI * 0.66, Math.PI * 1.32)),
      lapelMat,
    );
    collarFall.rotation.y = Math.PI;
    collarFall.position.set(0, shoulderY + 0.008, -0.005);
    collarFall.castShadow = true;
    group.add(collarFall);

    // 2. Sculpted Left & Right Folded Notched Lapels cleanly proud of the XPBD bodice surface
    const frontPiece = blueprint.pieces.find((p) => p.id === 'front-bodice');
    const draftedLapel = frontPiece?.lapelContour;
    const lapelHeightM =
      draftedLapel && draftedLapel.length >= 6
        ? Math.max(0.175, Math.min(0.23, ((draftedLapel[0].y - draftedLapel[5].y) / 100) * 0.62))
        : 0.21;
    const lapelWidthM = Math.max(0.058, Math.min(0.076, ((frontPiece?.seamMetrics.lapelWidthCm ?? 8.6) / 100) * 0.8));

    for (const side of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(0.0, 0.0);
      shape.lineTo(side * lapelWidthM, lapelHeightM * 0.68);
      shape.lineTo(side * (lapelWidthM * 0.6), lapelHeightM * 0.75);
      shape.lineTo(side * (lapelWidthM * 0.84), lapelHeightM * 0.88);
      shape.lineTo(side * (lapelWidthM * 0.5), lapelHeightM);
      shape.lineTo(side * (lapelWidthM * 0.18), lapelHeightM * 0.55);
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
      lapelMesh.position.set(side * 0.004, waistY + 0.052, chestZ - 0.003);
      lapelMesh.rotation.y = side * 0.32;
      lapelMesh.rotation.x = -0.11;
      lapelMesh.castShadow = true;
      group.add(lapelMesh);

      // Crisp pick-stitched lapel edge highlight following the exact notched contour
      const edgeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.005, waistY + 0.053, chestZ + 0.004),
        new THREE.Vector3(side * (lapelWidthM * 0.94), waistY + 0.053 + lapelHeightM * 0.66, chestZ - 0.013),
        new THREE.Vector3(side * (lapelWidthM * 0.61), waistY + 0.053 + lapelHeightM * 0.73, chestZ - 0.011),
        new THREE.Vector3(side * (lapelWidthM * 0.82), waistY + 0.053 + lapelHeightM * 0.86, chestZ - 0.019),
      ]);
      const edgeLine = new THREE.Mesh(
        trackGeom(new THREE.TubeGeometry(edgeCurve, 24, 0.002, 8, false)),
        pipingMat,
      );
      group.add(edgeLine);
    }

    // 3. Sculpted Horn Buttons with Brass Rim proud of the front closure
    for (const dy of [0.05, -0.028]) {
      const btn = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.0105, 0.0105, 0.005, 24)), hornMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0.006, waistY + dy, waistZ + 0.012);
      btn.castShadow = true;
      group.add(btn);

      const rim = new THREE.Mesh(trackGeom(new THREE.TorusGeometry(0.0108, 0.0014, 8, 24)), brassMat);
      rim.position.set(0.006, waistY + dy, waistZ + 0.0145);
      group.add(rim);
    }

    // 4. Jetted Hip Welt Pockets + Left Chest Barchetta Welt Pocket cleanly proud of the cloth
    for (const side of [-1, 1]) {
      const welt = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.088, 0.011, 0.006)), pipingMat);
      welt.position.set(side * 0.084, waistY - 0.088, hipZ * 0.94);
      welt.rotation.y = side * 0.42;
      welt.rotation.z = side * -0.05;
      group.add(welt);
    }
    const chestWelt = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.064, 0.009, 0.0055)), pipingMat);
    chestWelt.position.set(0.082, waistY + 0.142, chestZ * 0.92);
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
