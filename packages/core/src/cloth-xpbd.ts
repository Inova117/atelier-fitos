import type { AnthropometricProfile, FitSimulationResult, GarmentSpec } from './types.js';

export interface BodySdfSample {
  rx: number;
  rz: number;
  asymX: number;
  tNorm: number;
}
export type BodySdfSampler = (y: number) => BodySdfSample;

export interface XpbdConstraint {
  i: number;
  j: number;
  restLength: number;
  compliance: number;
  kind: 'weft' | 'warp' | 'shear' | 'bend';
}

export interface XpbdTelemetry {
  stepCount: number;
  vertexCount: number;
  constraintCount: number;
  maxStrainPct: number;
  avgStrainPct: number;
  kineticEnergy: number;
  isStable: boolean;
}

export interface XpbdClothConfig {
  garment: GarmentSpec;
  profile: AnthropometricProfile;
  simulation: FitSimulationResult | null;
  yStart: number;
  yEnd: number;
  radialSegs?: number;
  heightSegs?: number;
  bodySdf: BodySdfSampler;
  vNeckDepth?: number;
  hemFlare?: number;
}

const GRAVITY = -9.81;

function anatomicalZOffset(tNorm: number, sinT: number, bustScale: number): number {
  const bust = Math.exp(-(((tNorm - 0.71) / 0.13) ** 2)) * Math.max(0, sinT) ** 2.2 * bustScale;
  const lumbar = -Math.exp(-(((tNorm - 0.48) / 0.14) ** 2)) * Math.max(0, -sinT) ** 3 * 0.015;
  const glute = Math.exp(-(((tNorm - 0.2) / 0.13) ** 2)) * Math.max(0, -sinT) ** 2 * 0.019;
  return bust + lumbar + glute;
}

/**
 * Extended Position-Based Dynamics (XPBD — Macklin, Müller & Chentanez 2016 Algorithm 1)
 * Real-time anisotropic cloth physics solver with GSM-derived vertex mass,
 * warp/weft/shear/bending constraints, continuous body SDF collision, and
 * true spring-elongation mechanical strain telemetry.
 */
export class XpbdClothSolver {
  public readonly radialSegs: number;
  public readonly heightSegs: number;
  public readonly vertexCount: number;

  public readonly positions: Float32Array;
  public readonly prevPositions: Float32Array;
  public readonly velocities: Float32Array;
  public readonly initialPositions: Float32Array;
  public readonly invMass: Float32Array;
  public readonly vertexStrain: Float32Array;
  public readonly uvs: Float32Array;
  public readonly indices: Uint32Array;

  public readonly constraints: XpbdConstraint[];
  private readonly lambdas: Float32Array;
  private readonly bodySdf: BodySdfSampler;
  private readonly skinOffsetM = 0.0065;
  private readonly airDragPerSubstep = 0.945;

  private stepCount = 0;

  constructor(config: XpbdClothConfig) {
    this.radialSegs = config.radialSegs ?? 36;
    this.heightSegs = config.heightSegs ?? 24;
    this.bodySdf = config.bodySdf;

    const cols = this.radialSegs;
    const rows = this.heightSegs + 1;
    this.vertexCount = cols * rows;

    this.positions = new Float32Array(this.vertexCount * 3);
    this.prevPositions = new Float32Array(this.vertexCount * 3);
    this.velocities = new Float32Array(this.vertexCount * 3);
    this.initialPositions = new Float32Array(this.vertexCount * 3);
    this.invMass = new Float32Array(this.vertexCount);
    this.vertexStrain = new Float32Array(this.vertexCount);
    this.uvs = new Float32Array(this.vertexCount * 2);

    const { garment, simulation, yStart, yEnd } = config;
    const zoneMap = new Map(simulation?.zones.map((z) => [z.zone, z]) ?? []);

    const easeOffsetM = (t: number): number => {
      const zName = t > 0.78 ? 'shoulder' : t > 0.54 ? 'chest' : t > 0.32 ? 'waist' : 'hip';
      const easeCm = zoneMap.get(zName)?.easeDeltaCm ?? 6;
      return Math.max(this.skinOffsetM + 0.003, 0.011 + easeCm / (Math.PI * 200));
    };

    const hemFlare = config.hemFlare ?? 0.018;
    const vNeckDepth = config.vNeckDepth ?? 0.075;

    // Physical vertex mass derived directly from fabric GSM (g/m²) and mesh patch area
    const approxSurfaceArea = Math.max(0.35, (yEnd - yStart) * 0.95);
    const patchArea = approxSurfaceArea / Math.max(1, this.vertexCount);
    const fabricKgPerM2 = Math.max(0.08, garment.fabric.gsm / 1000);
    const vertexMassKg = Math.max(0.00025, fabricKgPerM2 * patchArea);
    const baseInvMass = 1 / vertexMassKg;

    for (let iy = 0; iy < rows; iy++) {
      const t = iy / this.heightSegs;
      const baseY = yStart + (yEnd - yStart) * t;
      const radialEase = easeOffsetM(t);
      const flare = (1 - t) ** 2.1 * hemFlare;

      for (let ix = 0; ix < cols; ix++) {
        const idx = iy * cols + ix;
        const u = ix / cols;
        const theta = u * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        let y = baseY;
        if (vNeckDepth > 0 && t > 0.76) {
          const topF = ((t - 0.76) / 0.24) ** 1.35;
          // Crisp narrow tailored V-neck aligned inside the lapel roll (no wide scoop)
          y -= vNeckDepth * topF * Math.max(0, sinT) ** 14;
        }

        // Sample body SDF at actual vertex elevation y so every vertex starts cleanly outside the SDF
        const sdf = this.bodySdf(y);
        const zBio = anatomicalZOffset(sdf.tNorm, sinT, 0.022);
        const isShoulderYoke = iy >= this.heightSegs - 2;
        const dropLiftY = isShoulderYoke ? 0 : (1 - t) * 0.012;
        const collarFade = t > 0.88 ? 1 - (t - 0.88) / 0.12 : 1;
        const effEase = this.skinOffsetM + 0.004 + (radialEase - (this.skinOffsetM + 0.004)) * collarFade;
        const rx = sdf.rx + effEase + flare;
        const rz = sdf.rz + effEase * 0.96 + flare * 0.85 + zBio;

        const x = rx * cosT + sdf.asymX;
        const z = rz * sinT;
        const p3 = idx * 3;
        this.positions[p3] = this.prevPositions[p3] = this.initialPositions[p3] = x;
        this.positions[p3 + 1] = this.prevPositions[p3 + 1] = this.initialPositions[p3 + 1] = y + dropLiftY;
        this.positions[p3 + 2] = this.prevPositions[p3 + 2] = this.initialPositions[p3 + 2] = z;

        this.uvs[idx * 2] = u;
        this.uvs[idx * 2 + 1] = t;
        this.invMass[idx] = isShoulderYoke ? 0 : baseInvMass;
      }
    }

    const triIndices: number[] = [];
    for (let iy = 0; iy < this.heightSegs; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const nextX = (ix + 1) % cols;
        const a = iy * cols + ix;
        const b = (iy + 1) * cols + ix;
        const c = (iy + 1) * cols + nextX;
        const d = iy * cols + nextX;
        triIndices.push(a, b, d, b, c, d);
      }
    }
    this.indices = new Uint32Array(triIndices);

    // Physical XPBD compliances scaled cleanly to patch invMass so stiffness matches textile mechanics
    const weftStretch = Math.max(0.8, garment.fabric.weftStretchPct);
    const warpStretch = Math.max(0.6, garment.fabric.warpStretchPct);
    const massScale = baseInvMass * 1e-6;
    const weftCompliance = massScale * 0.004 * (weftStretch / 2.5) ** 1.35;
    const warpCompliance = massScale * 0.002 * (warpStretch / 2.0) ** 1.25;
    const shearCompliance =
      massScale *
      (garment.fabric.construction === 'bias-cut'
        ? 0.65
        : garment.fabric.construction === 'knit'
          ? 0.45
          : 0.08);
    const stiffnessScale = Math.max(0.25, garment.fabric.drapeCoefficient * (garment.fabric.gsm / 220));
    const bendCompliance = (massScale * 1.4) / stiffnessScale;

    this.constraints = [];
    const addConstraint = (
      i: number,
      j: number,
      compliance: number,
      kind: XpbdConstraint['kind'],
      restScale = 1.0,
    ) => {
      if (this.invMass[i] === 0 && this.invMass[j] === 0) return;
      const dist = Math.hypot(
        this.positions[i * 3] - this.positions[j * 3],
        this.positions[i * 3 + 1] - this.positions[j * 3 + 1],
        this.positions[i * 3 + 2] - this.positions[j * 3 + 2],
      );
      if (dist > 1e-5) this.constraints.push({ i, j, restLength: dist * restScale, compliance, kind });
    };

    const weftRestScale = (iy: number): number => {
      const t = iy / this.heightSegs;
      const z = zoneMap.get(t > 0.78 ? 'shoulder' : t > 0.54 ? 'chest' : t > 0.32 ? 'waist' : 'hip');
      return !z || z.easeDeltaCm >= 0 ? 1.0 : Math.max(0.86, z.garmentCm / Math.max(1, z.bodyEffectiveCm));
    };

    for (let iy = 0; iy < rows; iy++) {
      const wScale = weftRestScale(iy);
      for (let ix = 0; ix < cols; ix++) {
        const idx = iy * cols + ix;
        addConstraint(idx, iy * cols + ((ix + 1) % cols), weftCompliance, 'weft', wScale);
        if (iy < this.heightSegs) {
          addConstraint(idx, (iy + 1) * cols + ix, warpCompliance, 'warp', 1.0);
          addConstraint(idx, (iy + 1) * cols + ((ix + 1) % cols), shearCompliance, 'shear', 1.0);
          addConstraint(idx, (iy + 1) * cols + ((ix - 1 + cols) % cols), shearCompliance, 'shear', 1.0);
        }
        addConstraint(idx, iy * cols + ((ix + 2) % cols), bendCompliance, 'bend', 1.0);
        if (iy + 2 < rows) addConstraint(idx, (iy + 2) * cols + ix, bendCompliance, 'bend', 1.0);
      }
    }

    this.lambdas = new Float32Array(this.constraints.length);
  }

  public reset(): void {
    this.positions.set(this.initialPositions);
    this.prevPositions.set(this.initialPositions);
    this.velocities.fill(0);
    this.vertexStrain.fill(0);
    this.lambdas.fill(0);
    this.stepCount = 0;
  }

  public step(dtSec = 1 / 60, substeps = 4): XpbdTelemetry {
    const safeDt = Math.min(0.025, Math.max(0.002, dtSec));
    const h = safeDt / substeps;
    const h2 = h * h;
    const invH = 1 / h;

    for (let s = 0; s < substeps; s++) {
      // 1. Symplectic Euler prediction with gravity & aerodynamic drag
      for (let i = 0; i < this.vertexCount; i++) {
        if (this.invMass[i] === 0) continue;
        const i3 = i * 3;
        this.prevPositions[i3] = this.positions[i3];
        this.prevPositions[i3 + 1] = this.positions[i3 + 1];
        this.prevPositions[i3 + 2] = this.positions[i3 + 2];

        this.velocities[i3] *= this.airDragPerSubstep;
        this.velocities[i3 + 1] = (this.velocities[i3 + 1] + GRAVITY * h) * this.airDragPerSubstep;
        this.velocities[i3 + 2] *= this.airDragPerSubstep;

        this.positions[i3] += this.velocities[i3] * h;
        this.positions[i3 + 1] += this.velocities[i3 + 1] * h;
        this.positions[i3 + 2] += this.velocities[i3 + 2] * h;
      }

      // 2. XPBD Distance Constraints (2 Gauss-Seidel passes per substep)
      this.lambdas.fill(0);
      for (let iter = 0; iter < 2; iter++) {
        for (let cIdx = 0; cIdx < this.constraints.length; cIdx++) {
          const c = this.constraints[cIdx];
          const w1 = this.invMass[c.i];
          const w2 = this.invMass[c.j];
          const wSum = w1 + w2;
          if (wSum === 0) continue;

          const i3 = c.i * 3;
          const j3 = c.j * 3;
          const dx = this.positions[i3] - this.positions[j3];
          const dy = this.positions[i3 + 1] - this.positions[j3 + 1];
          const dz = this.positions[i3 + 2] - this.positions[j3 + 2];
          const len = Math.hypot(dx, dy, dz);
          if (len < 1e-6) continue;

          const err = len - c.restLength;
          const alphaTilde = c.compliance / h2;
          const dLambda = (-err - alphaTilde * this.lambdas[cIdx]) / (wSum + alphaTilde);
          this.lambdas[cIdx] += dLambda;

          const corr = dLambda / len;
          if (w1 > 0) {
            this.positions[i3] += dx * corr * w1;
            this.positions[i3 + 1] += dy * corr * w1;
            this.positions[i3 + 2] += dz * corr * w1;
          }
          if (w2 > 0) {
            this.positions[j3] -= dx * corr * w2;
            this.positions[j3 + 1] -= dy * corr * w2;
            this.positions[j3 + 2] -= dz * corr * w2;
          }
        }
      }

      // 3. Continuous Elliptical Stockman SDF Collision + Velocity Update
      for (let i = 0; i < this.vertexCount; i++) {
        if (this.invMass[i] === 0) continue;
        const i3 = i * 3;
        const x = this.positions[i3];
        const y = this.positions[i3 + 1];
        const z = this.positions[i3 + 2];

        const sdf = this.bodySdf(y);
        const localX = x - sdf.asymX;
        const sinT = Math.sin(Math.atan2(z, localX));
        const minRx = sdf.rx + this.skinOffsetM;
        const minRz = Math.max(0.04, sdf.rz + anatomicalZOffset(sdf.tNorm, sinT, 0.022) + this.skinOffsetM);

        let collided = false;
        const ellipNorm = Math.hypot(localX / minRx, z / minRz);
        if (ellipNorm < 1.0 && ellipNorm > 1e-5) {
          const push = 1.0 / ellipNorm;
          this.positions[i3] = localX * push + sdf.asymX;
          this.positions[i3 + 2] = z * push;
          collided = true;
        }
        if (this.positions[i3 + 1] < 0.04) {
          this.positions[i3 + 1] = 0.04;
          collided = true;
        }

        // XPBD Velocity Derivation with Coulomb linen friction on body contact
        const friction = collided ? 0.45 : 1.0;
        let vx = (this.positions[i3] - this.prevPositions[i3]) * invH * friction;
        let vy = (this.positions[i3 + 1] - this.prevPositions[i3 + 1]) * invH * friction;
        let vz = (this.positions[i3 + 2] - this.prevPositions[i3 + 2]) * invH * friction;
        const speed = Math.hypot(vx, vy, vz);
        if (speed > 1.6) {
          const sScale = 1.6 / speed;
          vx *= sScale;
          vy *= sScale;
          vz *= sScale;
        }
        this.velocities[i3] = vx;
        this.velocities[i3 + 1] = vy;
        this.velocities[i3 + 2] = vz;
      }
    }

    this.stepCount += 1;
    return this.computeTelemetry();
  }

  public computeTelemetry(): XpbdTelemetry {
    this.vertexStrain.fill(0);
    let maxStrain = 0;
    let sumStrain = 0;
    let structuralCount = 0;

    for (const c of this.constraints) {
      if (c.kind !== 'weft' && c.kind !== 'warp') continue;
      const i3 = c.i * 3;
      const j3 = c.j * 3;
      const len = Math.hypot(
        this.positions[i3] - this.positions[j3],
        this.positions[i3 + 1] - this.positions[j3 + 1],
        this.positions[i3 + 2] - this.positions[j3 + 2],
      );
      const strain = Math.max(0, (len - c.restLength) / Math.max(1e-5, c.restLength));
      if (strain > this.vertexStrain[c.i]) this.vertexStrain[c.i] = strain;
      if (strain > this.vertexStrain[c.j]) this.vertexStrain[c.j] = strain;
      if (strain > maxStrain) maxStrain = strain;
      sumStrain += strain;
      structuralCount += 1;
    }

    let kineticEnergy = 0;
    let isStable = true;
    for (let i = 0; i < this.vertexCount; i++) {
      const i3 = i * 3;
      if (!Number.isFinite(this.positions[i3]) || !Number.isFinite(this.positions[i3 + 1]) || !Number.isFinite(this.positions[i3 + 2])) {
        isStable = false;
        break;
      }
      const vx = this.velocities[i3];
      const vy = this.velocities[i3 + 1];
      const vz = this.velocities[i3 + 2];
      kineticEnergy += 0.5 * (vx * vx + vy * vy + vz * vz);
    }

    return {
      stepCount: this.stepCount,
      vertexCount: this.vertexCount,
      constraintCount: this.constraints.length,
      maxStrainPct: Number((maxStrain * 100).toFixed(2)),
      avgStrainPct: Number(((sumStrain / Math.max(1, structuralCount)) * 100).toFixed(2)),
      kineticEnergy: Number(kineticEnergy.toFixed(5)),
      isStable,
    };
  }
}
