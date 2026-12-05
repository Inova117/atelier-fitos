import * as THREE from 'three';
import type { GarmentSpec } from '@atelier/core';

/**
 * Generates a soft studio photography cyclorama gradient backdrop texture (#EFECE6 -> #E2DDD3).
 */
export function createStudioBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 190, 40, 256, 280, 400);
  grad.addColorStop(0, '#F3F0EA');
  grad.addColorStop(0.55, '#ECE7DE');
  grad.addColorStop(1, '#DFD9CE');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a soft contact shadow disc texture for the studio cyclorama floor.
 */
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

/**
 * High-resolution procedural French Ecru Linen Canvas texture with authentic Stockman
 * couture black style-tape guidelines (center front/back, princess seams, bust, waist, hip).
 */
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

  // Authentic Stockman couture style-tape lines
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

/**
 * Fine micro-scale procedural couture fabric weave bump map (wool gabardine, cashmere rib,
 * silk charmeuse bias, crisp Supima cotton poplin).
 */
export function createCoutureFabricBump(
  construction: GarmentSpec['fabric']['construction'],
): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);

  if (construction === 'knit') {
    for (let x = 0; x < S; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? '#9c9c9c' : '#646464';
      ctx.fillRect(x, 0, 3, S);
      for (let y = 0; y < S; y += 8) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x, y, 2, 4);
      }
    }
  } else if (construction === 'bias-cut') {
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    for (let i = -S; i < S * 2; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + S, S);
      ctx.stroke();
    }
  } else if (construction === 'structured-tailoring') {
    for (let y = 0; y < S; y += 3) {
      for (let x = 0; x < S; x += 3) {
        const diag = (x + y) % 9 === 0 ? 148 : (x + y) % 9 === 3 ? 128 : 110;
        ctx.fillStyle = `rgb(${diag},${diag},${diag})`;
        ctx.fillRect(x, y, 3, 3);
      }
    }
  } else {
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        const v = (x + y) % 4 === 0 ? 138 : 118;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 8);
  return tex;
}
