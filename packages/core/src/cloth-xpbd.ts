import {
  anatomicalZOffset,
  buildMultiPanelClothMesh,
  resolveCapsuleCollision,
  type BodySdfSample,
  type BodySdfSampler,
  type CapsuleSdf,
  type ClothTopologyKind,
  type XpbdConstraint,
} from './cloth-panels.js';
import type { AnthropometricProfile, FitSimulationResult, GarmentSpec } from './types.js';

export type { BodySdfSample, BodySdfSampler, CapsuleSdf, ClothTopologyKind, XpbdConstraint };

export interface XpbdTelemetry {
  stepCount: number;
  topology: ClothTopologyKind;
  panelCount: number;
  seamConstraintCount: number;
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

/**
 * Multi-Panel Extended Position-Based Dynamics (XPBD — Macklin, Müller & Chentanez 2016)
 * Simulates torso + articulated sleeves (with armscye seam constraints & arm capsule SDFs),
 * bifurcated trouser legs (with thigh/calf capsule SDFs), and bias-cut dresses with
 * GSM-scaled vertex mass, aerodynamic motion impulse response, and real mechanical strain.
 */
export class XpbdClothSolver {
  public readonly radialSegs: number;
  public readonly heightSegs: number;
  public readonly topology: ClothTopologyKind;
  public readonly panelCount: number;
  public readonly seamConstraintCount: number;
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
  public readonly capsules: CapsuleSdf[];

  private readonly useTorsoSdf: Uint8Array;
  private readonly lambdas: Float32Array;
  private readonly bodySdf: BodySdfSampler;
  private readonly gsm: number;
  private readonly skinOffsetM = 0.0065;
  private readonly airDragPerSubstep = 0.945;

  private stepCount = 0;
  private impulsePhase = 0;

  constructor(config: XpbdClothConfig) {
    this.radialSegs = config.radialSegs ?? 36;
    this.heightSegs = config.heightSegs ?? 24;
    this.bodySdf = config.bodySdf;
    this.gsm = Math.max(80, config.garment.fabric.gsm);

    const built = buildMultiPanelClothMesh({
      garment: config.garment,
      profile: config.profile,
      simulation: config.simulation,
      yStart: config.yStart,
      yEnd: config.yEnd,
      radialSegs: this.radialSegs,
      heightSegs: this.heightSegs,
      bodySdf: config.bodySdf,
      vNeckDepth: config.vNeckDepth ?? 0.075,
      hemFlare: config.hemFlare ?? 0.018,
      skinOffsetM: this.skinOffsetM,
    });

    this.topology = built.topology;
    this.panelCount = built.panelCount;
    this.seamConstraintCount = built.seamConstraintCount;
    this.vertexCount = built.vertexCount;
    this.positions = built.positions;
    this.prevPositions = new Float32Array(built.positions);
    this.initialPositions = new Float32Array(built.positions);
    this.velocities = new Float32Array(this.vertexCount * 3);
    this.invMass = built.invMass;
    this.vertexStrain = new Float32Array(this.vertexCount);
    this.uvs = built.uvs;
    this.indices = built.indices;
    this.constraints = built.constraints;
    this.capsules = built.capsules;
    this.useTorsoSdf = built.useTorsoSdfForVertex;
    this.lambdas = new Float32Array(this.constraints.length);
  }

  public reset(): void {
    this.positions.set(this.initialPositions);
    this.prevPositions.set(this.initialPositions);
    this.velocities.fill(0);
    this.vertexStrain.fill(0);
    this.lambdas.fill(0);
    this.stepCount = 0;
    this.impulsePhase = 0;
  }

  /**
   * Apply a smooth runway stride / studio air-draft impulse scaled inversely by textile GSM
   * so lightweight 130 GSM mulberry silk ripples far more dynamically than 490 GSM wool overcoat.
   */
  public applyMotionImpulse(strength = 1.0): XpbdTelemetry {
    this.impulsePhase += 1.15;
    const gsmResponsiveness = Math.max(0.28, Math.min(1.85, 220 / this.gsm));
    const amp = 0.72 * strength * gsmResponsiveness;

    for (let i = 0; i < this.vertexCount; i++) {
      if (this.invMass[i] === 0) continue;
      const i3 = i * 3;
      const x = this.positions[i3];
      const y = this.positions[i3 + 1];
      const z = this.positions[i3 + 2];
      // Lower hems, sleeves, and trouser cuffs carry stronger aerodynamic swing than shoulder yoke
      const heightFactor = Math.max(0.2, Math.min(1.25, 1.45 - y));
      const wave = Math.sin(x * 7.5 + y * 5.2 + this.impulsePhase);
      const stride = Math.cos(x * 4.2 + this.impulsePhase * 0.7);
      this.velocities[i3] += amp * heightFactor * (0.55 * wave + 0.35);
      this.velocities[i3 + 1] += amp * heightFactor * 0.12 * Math.abs(wave);
      this.velocities[i3 + 2] += amp * heightFactor * (0.85 * stride + 0.25 * Math.sin(z * 8));
    }

    return this.computeTelemetry();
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

      // 2. XPBD Distance & Seam Constraints (2 Gauss-Seidel passes per substep)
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

      // 3. Continuous Torso Elliptical SDF + Anatomical Arm/Leg Capsule SDF Collisions
      for (let i = 0; i < this.vertexCount; i++) {
        if (this.invMass[i] === 0) continue;
        const i3 = i * 3;
        let collided = false;

        if (this.useTorsoSdf[i] === 1) {
          const x = this.positions[i3];
          const y = this.positions[i3 + 1];
          const z = this.positions[i3 + 2];
          const sdf = this.bodySdf(y);
          const localX = x - sdf.asymX;
          const sinT = Math.sin(Math.atan2(z, localX));
          const minRx = sdf.rx + this.skinOffsetM;
          const minRz = Math.max(0.04, sdf.rz + anatomicalZOffset(sdf.tNorm, sinT, 0.022) + this.skinOffsetM);

          const ellipNorm = Math.hypot(localX / minRx, z / minRz);
          if (ellipNorm < 1.0 && ellipNorm > 1e-5) {
            const push = 1.0 / ellipNorm;
            this.positions[i3] = localX * push + sdf.asymX;
            this.positions[i3 + 2] = z * push;
            collided = true;
          }
        } else {
          for (const cap of this.capsules) {
            if (resolveCapsuleCollision(this.positions, i3, cap, this.skinOffsetM)) {
              collided = true;
            }
          }
        }

        if (this.positions[i3 + 1] < 0.04) {
          this.positions[i3 + 1] = 0.04;
          collided = true;
        }

        const friction = collided ? 0.45 : 1.0;
        let vx = (this.positions[i3] - this.prevPositions[i3]) * invH * friction;
        let vy = (this.positions[i3 + 1] - this.prevPositions[i3 + 1]) * invH * friction;
        let vz = (this.positions[i3 + 2] - this.prevPositions[i3 + 2]) * invH * friction;
        const speed = Math.hypot(vx, vy, vz);
        if (speed > 1.8) {
          const sScale = 1.8 / speed;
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
      if (
        !Number.isFinite(this.positions[i3]) ||
        !Number.isFinite(this.positions[i3 + 1]) ||
        !Number.isFinite(this.positions[i3 + 2])
      ) {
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
      topology: this.topology,
      panelCount: this.panelCount,
      seamConstraintCount: this.seamConstraintCount,
      vertexCount: this.vertexCount,
      constraintCount: this.constraints.length,
      maxStrainPct: Number((maxStrain * 100).toFixed(2)),
      avgStrainPct: Number(((sumStrain / Math.max(1, structuralCount)) * 100).toFixed(2)),
      kineticEnergy: Number(kineticEnergy.toFixed(5)),
      isStable,
    };
  }
}
