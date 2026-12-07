import { lazy, Suspense, useEffect, useState } from 'react';
import {
  analyzeSkinColorimetry,
  type AnthropometricProfile,
  type GarmentSpec,
  type PostureMode,
} from '@atelier/core';
import { AlertTriangle, Camera, CheckCircle2 } from 'lucide-react';
import type { ProfileWithColorimetry } from '../lib/api';
import { useFittingStudio } from '../hooks/useFittingStudio';
import { BodySilhouetteCanvas } from './BodySilhouetteCanvas';
import { ErrorBoundary } from './ErrorBoundary';
import { CollectionSidebar } from './fitting/CollectionSidebar';
import { FitPhysicsPanel } from './fitting/FitPhysicsPanel';
import { ViewportToolbar } from './fitting/ViewportToolbar';
import { WebcamCaptureOverlay } from './fitting/WebcamCaptureOverlay';

const Parametric3DViewport = lazy(() => import('./Parametric3DViewport'));
const TechPackImporterModal = lazy(() =>
  import('./TechPackImporterModal').then((m) => ({ default: m.TechPackImporterModal })),
);
const PatternBlueprintModal = lazy(() =>
  import('./fitting/PatternBlueprintModal').then((m) => ({ default: m.PatternBlueprintModal })),
);

interface Props {
  catalog: GarmentSpec[];
  profiles: ProfileWithColorimetry[];
  activeProfile: ProfileWithColorimetry;
  selectedGarment: GarmentSpec;
  byokClothsyKey: string;
  clothsyLiveConfigured: boolean;
  onSelectGarment: (g: GarmentSpec) => void;
  onGarmentImported: (g: GarmentSpec) => void;
  onSelectProfile: (id: string) => void;
  onProfileUpdated: (p: AnthropometricProfile) => void;
  onOpenByokModal: () => void;
  tourPostureCmd?: { mode: PostureMode; seq: number } | null;
  tourImpulseSeq?: number;
  tourOpenPatternSeq?: number;
}

export function FittingRoomStudio({
  catalog,
  profiles,
  activeProfile,
  selectedGarment,
  byokClothsyKey,
  clothsyLiveConfigured,
  onSelectGarment,
  onGarmentImported,
  onSelectProfile,
  onProfileUpdated,
  onOpenByokModal,
  tourPostureCmd = null,
  tourImpulseSeq = 0,
  tourOpenPatternSeq = 0,
}: Props) {
  const [showImporter, setShowImporter] = useState(false);
  const [showPatternModal, setShowPatternModal] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('modal') === 'pattern';
  });
  const [showHeatmap2D, setShowHeatmap2D] = useState(true);
  const [showDrape2D, setShowDrape2D] = useState(true);
  const [showCalipers2D, setShowCalipers2D] = useState(true);

  const studio = useFittingStudio({
    activeProfile,
    selectedGarment,
    byokClothsyKey,
    onProfileUpdated,
  });

  useEffect(() => {
    if (tourPostureCmd) {
      studio.setStageMode('3d-webgl');
      studio.setPostureMode(tourPostureCmd.mode);
    }
  }, [tourPostureCmd?.seq]);

  useEffect(() => {
    if (tourOpenPatternSeq > 0) {
      setShowPatternModal(true);
    }
  }, [tourOpenPatternSeq]);

  const sim = studio.simResult?.simulation ?? null;
  const skinProfile = analyzeSkinColorimetry(activeProfile.skinHex || '#C6997B');

  return (
    <div className="fitting-atelier-grid">
      {/* 1. LEFT: MINIMALIST COLLECTION ARCHIVE */}
      <CollectionSidebar
        catalog={catalog}
        selectedGarment={selectedGarment}
        onSelectGarment={onSelectGarment}
        onOpenImporter={() => setShowImporter(true)}
      />

      {/* 2. CENTER: HERO COUTURE STAGE (STOCKMAN 3D PBR / EDITORIAL SPLIT / 2D PHOTO TRY-ON) */}
      <section className="stage-col">
        <ViewportToolbar
          profiles={profiles}
          activeProfile={activeProfile}
          stageMode={studio.stageMode}
          webcamActive={studio.webcamActive}
          onSelectProfile={(id) => {
            studio.setUploadedImageUrl(null);
            onSelectProfile(id);
          }}
          onStageModeChange={studio.setStageMode}
          onPhotoSelected={studio.handlePhotoFile}
          onToggleWebcam={() => (studio.webcamActive ? studio.stopWebcam() : void studio.startWebcam())}
        />

        {studio.webcamError && (
          <div style={{ fontSize: 11.5, color: 'var(--strain-critical)', padding: '6px 0' }}>
            {studio.webcamError}
          </div>
        )}

        <ErrorBoundary fallbackTitle="3D / VISION VIEWPORT">
          {studio.webcamActive ? (
            <WebcamCaptureOverlay
              videoRef={studio.videoRef}
              onCapture={() => void studio.captureWebcamFrame()}
              onClose={studio.stopWebcam}
            />
          ) : studio.stageMode === '3d-webgl' ? (
            <Suspense fallback={<div className="stage-placeholder">INITIALIZING 3D STOCKMAN ATELIER...</div>}>
              <Parametric3DViewport
                profile={{ ...activeProfile, postureMode: studio.postureMode }}
                garment={selectedGarment}
                simulation={sim}
                impulseSeq={tourImpulseSeq}
              />
            </Suspense>
          ) : studio.stageMode === 'split' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'start' }}>
              <Suspense fallback={<div className="stage-placeholder">LOADING 3D...</div>}>
                <Parametric3DViewport
                  profile={{ ...activeProfile, postureMode: studio.postureMode }}
                  garment={selectedGarment}
                  simulation={sim}
                  compact
                />
              </Suspense>
              <BodySilhouetteCanvas
                profile={{ ...activeProfile, postureMode: studio.postureMode }}
                garment={selectedGarment}
                simulation={sim}
                uploadedImageUrl={studio.uploadedImageUrl}
                clothsyResultUrl={studio.tryOnResult?.vton.resultUrl ?? null}
                calipers={studio.calipers}
                showHeatmap={showHeatmap2D}
                showDrape={showDrape2D}
                showCalipers={showCalipers2D}
                onCaliperChange={studio.handleCaliperChange}
              />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="text-filter-bar" style={{ padding: '4px 0 8px', borderBottom: 'none' }}>
                <button
                  type="button"
                  className={`text-filter ${showDrape2D ? 'active' : ''}`}
                  onClick={() => setShowDrape2D((v) => !v)}
                >
                  Mesh-Warp
                </button>
                <button
                  type="button"
                  className={`text-filter ${showHeatmap2D ? 'active' : ''}`}
                  onClick={() => setShowHeatmap2D((v) => !v)}
                >
                  Strain Bands
                </button>
                <button
                  type="button"
                  className={`text-filter ${showCalipers2D ? 'active' : ''}`}
                  onClick={() => setShowCalipers2D((v) => !v)}
                >
                  2.5× Calipers
                </button>
                {studio.uploadedImageUrl && (
                  <button
                    type="button"
                    className="text-filter"
                    onClick={() => studio.setUploadedImageUrl(null)}
                  >
                    Reset Photo
                  </button>
                )}
              </div>

              <BodySilhouetteCanvas
                profile={{ ...activeProfile, postureMode: studio.postureMode }}
                garment={selectedGarment}
                simulation={sim}
                uploadedImageUrl={studio.uploadedImageUrl}
                clothsyResultUrl={studio.tryOnResult?.vton.resultUrl ?? null}
                calipers={studio.calipers}
                showHeatmap={showHeatmap2D}
                showDrape={showDrape2D}
                showCalipers={showCalipers2D}
                onCaliperChange={studio.handleCaliperChange}
              />
            </div>
          )}
        </ErrorBoundary>

        {/* Quiet Single-Line CV Telemetry & Clothsy VTON Action Bar */}
        <div className="stage-footer">
          {studio.visionScan && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="kicker">
                {studio.scanningCv
                  ? 'EXTRACTING MEDIAPIPE 33-PT POSE...'
                  : studio.visionScan.engineUsed === 'mediapipe-pose-33pt'
                    ? 'MEDIAPIPE POSE 33-PT + SOBEL'
                    : 'CIELAB + SOBEL SILHOUETTE'}
                {' · '}
                {sim
                  ? `${sim.confidenceScore}% · ${sim.measurementProvenanceLabel ?? 'PROVENANCE'}`
                  : `${Math.round(activeProfile.calibrationConfidence * 100)}% CALIBRATION`}
              </span>
              <span className="font-mono" style={{ fontSize: 10, color: 'var(--ink-secondary)', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <span>SH {activeProfile.shoulderWidthCm}</span>
                <span>CH {activeProfile.chestCm}</span>
                <span>WA {activeProfile.waistCm}</span>
                <span>HI {activeProfile.hipCm}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span className="swatch-dot" style={{ background: skinProfile.hex, width: 9, height: 9 }} />
                  {skinProfile.undertone.toUpperCase()}
                </span>
              </span>
            </div>
          )}

          {studio.visionScan?.calibrationAdvisory && (
            <div style={{ fontSize: 11, color: 'var(--strain-snug)' }}>
              ⚠ {studio.visionScan.calibrationAdvisory}
            </div>
          )}

          {/* Restrained Clothsy AI Try-On Bar */}
          <div className="pattern-rule" style={{ paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11.5, color: 'var(--ink-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={studio.consentChecked}
                  onChange={(e) => studio.setConsentChecked(e.target.checked)}
                />
                <span>Biometric consent (Clothsy AI v1 · 24h TTL · audited in SQLite)</span>
              </label>
              <button type="button" className="editorial-text-action" onClick={onOpenByokModal}>
                {clothsyLiveConfigured ? 'Clothsy Live Key ✓' : 'Configure BYOK Key'}
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={studio.runningTryOn || !studio.consentChecked}
              onClick={() => void studio.handleRunTryOn()}
            >
              <Camera size={13} />
              {studio.runningTryOn
                ? 'DISPATCHING TO CLOTHSY AI...'
                : clothsyLiveConfigured
                  ? `RENDER CLOTHSY PHOTOREAL TRY-ON · SIZE ${studio.selectedSize ?? sim?.recommendedSize ?? 'M'}`
                  : `ANATOMICAL FIT & TENSION OVERLAY (LOCAL CV) · SIZE ${studio.selectedSize ?? sim?.recommendedSize ?? 'M'}`}
            </button>

            {studio.tryOnError && (
              <div style={{ color: 'var(--strain-critical)', fontSize: 11.5, display: 'flex', gap: 6 }}>
                <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{studio.tryOnError}</span>
              </div>
            )}

            <div aria-live="polite">
              {studio.tryOnResult && (
                <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="strain-badge strain-optimal_drape">
                      <CheckCircle2 size={11} /> {studio.tryOnResult.vton.engine.toUpperCase()}
                    </span>
                    <span className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                      {studio.tryOnResult.session.id} · {studio.tryOnResult.vton.elapsedMs}ms
                    </span>
                  </div>
                  <div>{studio.tryOnResult.vton.message}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. RIGHT: AIRY TECHNICAL PATTERN SHEET */}
      <FitPhysicsPanel
        garment={selectedGarment}
        simResult={studio.simResult}
        loading={studio.loadingSim}
        lengthVariant={studio.lengthVariant}
        postureMode={studio.postureMode}
        onSelectSize={studio.setSelectedSize}
        onSelectLength={studio.setLengthVariant}
        onSelectPosture={studio.setPostureMode}
        onOpenPatternCad={() => setShowPatternModal(true)}
      />

      {showImporter && (
        <Suspense fallback={null}>
          <TechPackImporterModal
            onClose={() => setShowImporter(false)}
            onImported={(g) => {
              onGarmentImported(g);
              setShowImporter(false);
            }}
          />
        </Suspense>
      )}

      {showPatternModal && (
        <Suspense fallback={null}>
          <PatternBlueprintModal
            garment={selectedGarment}
            profile={{ ...activeProfile, postureMode: studio.postureMode }}
            size={studio.selectedSize ?? sim?.recommendedSize ?? 'M'}
            lengthVariant={studio.lengthVariant}
            postureMode={studio.postureMode}
            simulation={sim}
            sustainability={studio.simResult?.sustainability ?? null}
            onClose={() => setShowPatternModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
