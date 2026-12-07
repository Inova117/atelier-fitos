import * as THREE from 'three';
import type { GarmentSpec } from '@atelier/core';

export function createStudioBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 190, 40, 256, 280, 400);
  grad.addColorStop(0, '#F4F1EB');
  grad.addColorStop(0.55, '#ECE7DE');
  grad.addColorStop(1, '#DFD9CE');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0, 'rgba(20, 19, 17, 0.24)');
  grad.addColorStop(0.5, 'rgba(20, 19, 17, 0.09)');
  grad.addColorStop(1, 'rgba(20, 19, 17, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  return new THREE.CanvasTexture(canvas);
}

export function createStockmanLinenTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const W = 512;
  const H = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#E8E0CD';
  cCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 2) {
    const shade = (y % 4 === 0 ? 1 : -1) * 4;
    cCtx.fillStyle = `rgba(${200 + shade}, ${190 + shade}, ${166 + shade}, 0.24)`;
    cCtx.fillRect(0, y, W, 1);
    bCtx.fillStyle = y % 4 === 0 ? '#909090' : '#707070';
    bCtx.fillRect(0, y, W, 1);
  }
  for (let x = 0; x < W; x += 2) {
    const shade = (x % 6 === 0 ? -1 : 1) * 3;
    cCtx.fillStyle = `rgba(${198 + shade}, ${188 + shade}, ${164 + shade}, 0.2)`;
    cCtx.fillRect(x, 0, 1, H);
    bCtx.fillStyle = x % 4 === 0 ? '#8a8a8a' : '#767676';
    bCtx.fillRect(x, 0, 1, H);
  }

  cCtx.strokeStyle = 'rgba(24, 23, 20, 0.48)';
  cCtx.lineWidth = 2;
  for (const u of [0.0, 0.25, 0.5, 0.75]) {
    const x = Math.round(u * W);
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, H);
    cCtx.stroke();
  }

  cCtx.strokeStyle = 'rgba(24, 23, 20, 0.2)';
  cCtx.lineWidth = 1.1;
  cCtx.setLineDash([4, 4]);
  for (const u of [0.14, 0.36, 0.64, 0.86]) {
    const x = Math.round(u * W);
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, H);
    cCtx.stroke();
  }
  cCtx.setLineDash([]);

  cCtx.strokeStyle = 'rgba(24, 23, 20, 0.42)';
  cCtx.lineWidth = 1.8;
  for (const v of [0.22, 0.46, 0.72]) {
    const y = Math.round((1 - v) * H);
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(W, y);
    cCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, bumpMap };
}

export interface CouturePbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates procedural woven double-faced wool twill / gabardine / rib knit / bias silk
 * albedo, tangent-space normal, and roughness CanvasTextures so dark couture textiles
 * reveal rich tactile weave structure under studio 3-point lighting (never a flat black blob).
 */
export function createCoutureFabricPbrSet(
  colorHex: string,
  construction: GarmentSpec['fabric']['construction'],
): CouturePbrTextureSet {
  const S = 256;
  const colCanvas = document.createElement('canvas');
  const normCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colCanvas.width = normCanvas.width = roughCanvas.width = S;
  colCanvas.height = normCanvas.height = roughCanvas.height = S;

  const cCtx = colCanvas.getContext('2d')!;
  const nCtx = normCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const base = new THREE.Color(colorHex);
  // Lift dark wool/gabardine slightly so diagonal twill weave & lapel fold shadows stay legible under ACESFilmic
  const lum = 0.2126 * base.r + 0.7152 * base.g + 0.0722 * base.b;
  if (lum < 0.12) {
    base.offsetHSL(0, 0, lum < 0.05 ? 0.06 : 0.08);
  }
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);

  const cImg = cCtx.createImageData(S, S);
  const nImg = nCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let weave = 0;
      let nx = 0;
      let ny = 0;
      if (construction === 'structured-tailoring') {
        // Authentic 2/2 diagonal wool twill weave + subtle melange heather
        const phase = ((x + y * 1.0) % 8) / 8;
        const rib = Math.sin(phase * Math.PI * 2);
        const cross = Math.cos(((x - y) % 6) * (Math.PI / 3)) * 0.25;
        const heather = Math.sin(x * 1.7 + y * 3.1) * 0.16;
        weave = rib * 0.65 + cross + heather;
        nx = Math.cos(phase * Math.PI * 2) * 0.34;
        ny = Math.cos(phase * Math.PI * 2) * 0.34;
      } else if (construction === 'knit') {
        const rib = Math.sin((x / 6) * Math.PI * 2);
        const loop = Math.sin((y / 8) * Math.PI * 2) * 0.35;
        weave = rib * 0.7 + loop;
        nx = Math.cos((x / 6) * Math.PI * 2) * 0.45;
        ny = Math.cos((y / 8) * Math.PI * 2) * 0.2;
      } else if (construction === 'bias-cut') {
        const sheen = Math.sin(((x + y) / 10) * Math.PI * 2) * 0.35;
        weave = sheen;
        nx = Math.cos(((x + y) / 10) * Math.PI * 2) * 0.14;
        ny = nx;
      } else {
        // Crisp woven gabardine / poplin
        const warp = Math.sin((x / 4) * Math.PI * 2) * 0.4;
        const weft = Math.sin((y / 4) * Math.PI * 2) * 0.4;
        weave = warp + weft;
        nx = Math.cos((x / 4) * Math.PI * 2) * 0.24;
        ny = Math.cos((y / 4) * Math.PI * 2) * 0.24;
      }

      const delta = Math.round(weave * 15);
      const idx = (y * S + x) * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, br + delta));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, bg + delta));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, bb + delta));
      cImg.data[idx + 3] = 255;

      // Tangent-space normal RGB (128, 128, 255 = flat +Z)
      nImg.data[idx] = Math.max(0, Math.min(255, Math.round(128 + nx * 120)));
      nImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + ny * 120)));
      nImg.data[idx + 2] = 235;
      nImg.data[idx + 3] = 255;

      // Roughness map variation (wool ~0.78–0.90, silk ~0.35–0.46)
      const baseRough = construction === 'bias-cut' ? 102 : construction === 'structured-tailoring' ? 205 : 185;
      const rv = Math.max(60, Math.min(245, baseRough - Math.round(weave * 18)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.CanvasTexture(normCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  for (const t of [map, normalMap, roughnessMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(7, 9);
  }

  return { map, normalMap, roughnessMap };
}

export function createCoutureFabricBump(
  construction: GarmentSpec['fabric']['construction'],
): THREE.CanvasTexture {
  return createCoutureFabricPbrSet('#808080', construction).normalMap;
}
