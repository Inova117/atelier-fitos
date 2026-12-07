import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  AnthropometricProfile,
  FitSimulationResult,
  GarmentSpec,
  XpbdTelemetry,
} from '@atelier/core';
import { RotateCcw, RotateCw, Wind } from 'lucide-react';
import { buildXpbdGarmentHandle, type XpbdGarmentHandle } from '../three/clothPhysics';
import type { ViewportRenderMode } from '../three/garmentMesh';
import { createSoftShadowTexture, createStudioBackdropTexture } from '../three/pbrTextures';
import {
  buildStockmanDressForm,
  createResourceTracker,
  disposeResourceTracker,
  type GpuResourceTracker,
} from '../three/stockmanGeometry';

interface Props {
  profile: AnthropometricProfile;
  garment: GarmentSpec;
  simulation: FitSimulationResult | null;
  compact?: boolean;
  impulseSeq?: number;
}

type CameraPreset = 'front' | 'three-quarter' | 'side' | 'back';

export function Parametric3DViewport({
  profile,
  garment,
  simulation,
  compact = false,
  impulseSeq = 0,
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  // Flagship Default: Couture PBR (authentic luxury textile sheen, zero zebra clutter!)
  const [renderMode, setRenderMode] = useState<ViewportRenderMode>('editorial');
  const [autoRotate, setAutoRotate] = useState(true);
  const [drapeLive, setDrapeLive] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('three-quarter');
  const [xpbdTelemetry, setXpbdTelemetry] = useState<XpbdTelemetry | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const dynamicTrackerRef = useRef<GpuResourceTracker>(createResourceTracker());
  const xpbdHandleRef = useRef<XpbdGarmentHandle | null>(null);
  const drapeLiveRef = useRef(true);
  const renderModeRef = useRef<ViewportRenderMode>('editorial');

  const viewportHeight = compact ? 440 : 540;

  // Initialize Editorial Cyclorama WebGL Studio once with strict resource tracking
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL context unavailable in this browser environment.');
      return;
    }

    const staticTracker = createResourceTracker();
    const width = container.clientWidth || 420;
    renderer.setSize(width, viewportHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const backdropTex = createStudioBackdropTexture();
    staticTracker.textures.push(backdropTex);
    scene.background = backdropTex;

    const camera = new THREE.PerspectiveCamera(31, width / viewportHeight, 0.1, 25);
    camera.position.set(0.86, 1.06, 2.66);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.88, 0);
    controls.minDistance = 1.25;
    controls.maxDistance = 4.2;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.75;
    controlsRef.current = controls;

    // Soft Parisian Studio Daylight 3-Point Rig
    scene.add(new THREE.HemisphereLight('#FFFDF8', '#B8B0A2', 0.98));

    const keyLight = new THREE.DirectionalLight('#FFF7EB', 1.48);
    keyLight.position.set(2.3, 3.8, 2.9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#DEE8F2', 0.78);
    rimLight.position.set(-2.4, 2.5, -2.3);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#F6EAE0', 0.48);
    fillLight.position.set(-1.7, 1.1, 2.1);
    scene.add(fillLight);

    // Subtle Travertine Plinth + Soft Projected Floor Shadow
    const plinthGeom = new THREE.CylinderGeometry(0.54, 0.58, 0.036, 72);
    const plinthMat = new THREE.MeshStandardMaterial({ color: '#E3DDD2', roughness: 0.88, metalness: 0.02 });
    staticTracker.geometries.push(plinthGeom);
    staticTracker.materials.push(plinthMat);
    const plinth = new THREE.Mesh(plinthGeom, plinthMat);
    plinth.position.y = -0.018;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const shadowTex = createSoftShadowTexture();
    const shadowGeom = new THREE.PlaneGeometry(0.95, 0.95);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    staticTracker.textures.push(shadowTex);
    staticTracker.geometries.push(shadowGeom);
    staticTracker.materials.push(shadowMat);
    const shadowPlane = new THREE.Mesh(shadowGeom, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.002;
    scene.add(shadowPlane);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    let rafId = 0;
    let frameTick = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const handle = xpbdHandleRef.current;
      if (handle && drapeLiveRef.current) {
        const telemetry = handle.stepAndSync(1 / 60, 3);
        frameTick += 1;
        if (frameTick % 18 === 0) {
          setXpbdTelemetry(telemetry);
        }
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      camera.aspect = w / viewportHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(w, viewportHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      disposeResourceTracker(dynamicTrackerRef.current);
      disposeResourceTracker(staticTracker);
      controls.dispose();
      renderer.dispose();
    };
  }, [viewportHeight]);

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const isSeated = (simulation?.postureMode ?? profile.postureMode) === 'seated';
    const targetY = isSeated ? 0.82 : 0.88;
    ctrl.target.set(0, targetY, 0);

    if (cameraPreset === 'front') cam.position.set(0, targetY + 0.14, 2.74);
    else if (cameraPreset === 'three-quarter') cam.position.set(0.86, targetY + 0.18, 2.66);
    else if (cameraPreset === 'back') cam.position.set(0, targetY + 0.14, -2.74);
    else cam.position.set(2.68, targetY + 0.12, 0.15);
    ctrl.update();
  }, [cameraPreset, profile.postureMode, simulation?.postureMode]);

  useEffect(() => {
    drapeLiveRef.current = drapeLive;
  }, [drapeLive]);

  useEffect(() => {
    renderModeRef.current = renderMode;
    if (xpbdHandleRef.current) {
      xpbdHandleRef.current.setRenderMode(renderMode);
    }
  }, [renderMode]);

  useEffect(() => {
    if (impulseSeq > 0 && xpbdHandleRef.current) {
      setDrapeLive(true);
      setXpbdTelemetry(xpbdHandleRef.current.triggerMotionImpulse(1.25));
    }
  }, [impulseSeq]);

  // Rebuild Stockman Dress-Form & Live Multi-Panel XPBD Cloth Garment with strict GPU disposal
  useEffect(() => {
    const group = dynamicGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    disposeResourceTracker(dynamicTrackerRef.current);
    xpbdHandleRef.current = null;

    const tracker = dynamicTrackerRef.current;
    const isSeated = (simulation?.postureMode ?? profile.postureMode) === 'seated';
    const { group: formGroup, metrics } = buildStockmanDressForm(profile, isSeated, tracker);
    group.add(formGroup);

    const handle = buildXpbdGarmentHandle({
      profile,
      garment,
      simulation,
      metrics,
      isSeated,
      renderMode: renderModeRef.current,
      tracker,
    });
    xpbdHandleRef.current = handle;
    group.add(handle.group);
    setXpbdTelemetry(handle.solver.computeTelemetry());
  }, [profile, garment, simulation]);

  if (webglError) {
    return (
      <div className="panel-inset" style={{ padding: 28, textAlign: 'center' }}>
        <div className="kicker">3D WEBGL UNAVAILABLE</div>
        <p style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{webglError}</p>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', background: '#EBE6DD', overflow: 'hidden' }}>
      <div ref={mountRef} style={{ width: '100%', height: viewportHeight, cursor: 'grab' }} />

      {/* Quiet Editorial Corner Telemetry */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          left: 16,
          right: 16,
          display: 'flex',
          justifyContent: 'space-between',
          pointerEvents: 'none',
          fontFamily: 'var(--font-mono)',
          fontSize: 9.5,
          letterSpacing: '0.13em',
          color: 'var(--ink-secondary)',
        }}
      >
        <span>
          {garment.sku} · SIZE {simulation?.size ?? 'M'} · {(simulation?.postureMode ?? profile.postureMode).toUpperCase()}
        </span>
        <span>
          {xpbdTelemetry
            ? `XPBD ${xpbdTelemetry.panelCount}P · ${xpbdTelemetry.vertexCount}V · MAX ε ${xpbdTelemetry.maxStrainPct}% · `
            : ''}
          {profile.heightCm} CM · {profile.chestCm}/{profile.waistCm}/{profile.hipCm}
        </span>
      </div>

      {/* Minimal Translucent Floating Dock inside bottom of 3D Stage (Zero Button Soup!) */}
      <div className="viewport-floating-dock">
        <div className="dock-group">
          {(
            [
              ['editorial', 'Couture'],
              ['heatmap', 'Tension'],
              ['wireframe', 'Mesh'],
            ] as Array<[ViewportRenderMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={`dock-link ${renderMode === mode ? 'active' : ''}`}
              onClick={() => setRenderMode(mode)}
            >
              {label}
            </button>
          ))}
        </div>

        <span className="dock-divider" />
        <div className="dock-group">
          <button
            type="button"
            className={`dock-link ${drapeLive ? 'active' : ''}`}
            onClick={() => setDrapeLive((v) => !v)}
            title="Toggle Live XPBD Cloth Physics Simulation"
          >
            {drapeLive ? 'Drape Live' : 'Paused'}
          </button>
          <button
            type="button"
            className="dock-link"
            onClick={() => {
              const h = xpbdHandleRef.current;
              if (h) {
                setDrapeLive(true);
                setXpbdTelemetry(h.triggerMotionImpulse(1.2));
              }
            }}
            title="Apply Runway Stride / Breeze Motion Impulse (GSM-scaled)"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <Wind size={11} />
            Impulse
          </button>
          <button
            type="button"
            className="dock-link"
            onClick={() => {
              const h = xpbdHandleRef.current;
              if (h) {
                setDrapeLive(true);
                setXpbdTelemetry(h.resetDrop());
              }
            }}
            title="Reset XPBD Gravity Drop"
            aria-label="Reset cloth drop"
          >
            <RotateCcw size={11} />
          </button>
        </div>

        <span className="dock-divider" />

        <div className="dock-group">
          {(
            [
              ['front', 'Front'],
              ['three-quarter', '3/4'],
              ['side', 'Side'],
              ['back', 'Back'],
            ] as Array<[CameraPreset, string]>
          ).map(([preset, label]) => (
            <button
              key={preset}
              type="button"
              className={`dock-link ${cameraPreset === preset ? 'active' : ''}`}
              onClick={() => setCameraPreset(preset)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className={`dock-link ${autoRotate ? 'active' : ''}`}
            onClick={() => setAutoRotate((v) => !v)}
            title="Toggle 360° Turntable"
            aria-label="Toggle turntable"
          >
            <RotateCw size={11} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default Parametric3DViewport;
