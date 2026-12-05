import { useEffect, useRef, useState } from 'react';
import type { AnthropometricProfile, FitSimulationResult, GarmentSpec } from '@atelier/core';
import { renderTexturedMeshWarp } from '../lib/mesh-warp';
import { renderCalibratedStudioPortrait, type CaliperBand } from '../lib/vision-cv';
import { CaliperOverlaySvg } from './fitting/CaliperOverlaySvg';

interface Props {
  profile: AnthropometricProfile;
  garment: GarmentSpec;
  simulation: FitSimulationResult | null;
  uploadedImageUrl: string | null;
  clothsyResultUrl: string | null;
  calipers: CaliperBand[];
  showHeatmap: boolean;
  showDrape: boolean;
  showCalipers: boolean;
  onCaliperChange: (zone: CaliperBand['zone'], leftXNorm: number, rightXNorm: number) => void;
}

export function BodySilhouetteCanvas({
  profile,
  garment,
  simulation,
  uploadedImageUrl,
  clothsyResultUrl,
  calipers,
  showHeatmap,
  showDrape,
  showCalipers,
  onCaliperChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement>(null);

  const [loadedPhoto, setLoadedPhoto] = useState<HTMLImageElement | null>(null);
  const [dragging, setDragging] = useState<{
    zone: CaliperBand['zone'];
    side: 'left' | 'right';
    xPx: number;
    yPx: number;
  } | null>(null);
  const [curtainPct, setCurtainPct] = useState(50);

  const W = 340;
  const H = 480;

  useEffect(() => {
    if (!uploadedImageUrl) {
      setLoadedPhoto(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setLoadedPhoto(img);
    img.src = uploadedImageUrl;
  }, [uploadedImageUrl]);

  useEffect(() => {
    const canvas = compositeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, W, H);
    if (loadedPhoto) {
      ctx.fillStyle = '#EAE6DD';
      ctx.fillRect(0, 0, W, H);
      const scale = Math.min(W / loadedPhoto.naturalWidth, H / loadedPhoto.naturalHeight);
      const dw = loadedPhoto.naturalWidth * scale;
      const dh = loadedPhoto.naturalHeight * scale;
      ctx.drawImage(loadedPhoto, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(renderCalibratedStudioPortrait(profile, W, H), 0, 0, W, H);
    }

    if (showDrape && calipers.length >= 4) {
      renderTexturedMeshWarp(
        ctx,
        W,
        H,
        garment,
        simulation,
        calipers,
        (simulation?.postureMode ?? profile.postureMode) === 'seated',
      );
    }
  }, [profile, garment, simulation, loadedPhoto, showDrape, calipers]);

  useEffect(() => {
    if (!dragging || !loupeCanvasRef.current || !compositeCanvasRef.current) return;
    const lCtx = loupeCanvasRef.current.getContext('2d');
    if (!lCtx) return;

    const L = 96;
    const srcSpan = L / 2.5;
    const sx = Math.max(0, Math.min(W - srcSpan, dragging.xPx - srcSpan / 2));
    const sy = Math.max(0, Math.min(H - srcSpan, dragging.yPx - srcSpan / 2));

    lCtx.clearRect(0, 0, L, L);
    lCtx.drawImage(compositeCanvasRef.current, sx, sy, srcSpan, srcSpan, 0, 0, L, L);
    lCtx.strokeStyle = '#B5382C';
    lCtx.lineWidth = 1;
    lCtx.beginPath();
    lCtx.moveTo(L / 2, 0);
    lCtx.lineTo(L / 2, L);
    lCtx.moveTo(0, L / 2);
    lCtx.lineTo(L, L / 2);
    lCtx.stroke();
  }, [dragging]);

  useEffect(() => {
    if (!dragging) return;
    const handleMove = (e: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const xNorm = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
      const band = calipers.find((c) => c.zone === dragging.zone);
      if (!band) return;

      setDragging((prev) => (prev ? { ...prev, xPx: xNorm * W, yPx: band.yNorm * H } : null));
      if (dragging.side === 'left') {
        onCaliperChange(dragging.zone, Number(Math.min(band.rightXNorm - 0.1, xNorm).toFixed(3)), band.rightXNorm);
      } else {
        onCaliperChange(dragging.zone, band.leftXNorm, Number(Math.max(band.leftXNorm + 0.1, xNorm).toFixed(3)));
      }
    };
    const handleUp = () => setDragging(null);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragging, calipers, onCaliperChange]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: W,
          aspectRatio: `${W} / ${H}`,
          margin: '0 auto',
          border: '1px solid var(--border-strong)',
          background: '#EBE6DC',
          overflow: 'hidden',
          userSelect: 'none',
          touchAction: 'none',
        }}
      >
        <canvas ref={compositeCanvasRef} width={W} height={H} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

        <CaliperOverlaySvg
          width={W}
          height={H}
          calipers={calipers}
          simulation={simulation}
          showHeatmap={showHeatmap}
          showCalipers={showCalipers}
          onStartDrag={(zone, side, xPx, yPx) => setDragging({ zone, side, xPx, yPx })}
        />

        {dragging && (
          <div
            style={{
              position: 'absolute',
              left: Math.min(W - 108, Math.max(10, dragging.xPx > W / 2 ? dragging.xPx - 114 : dragging.xPx + 18)),
              top: Math.max(10, Math.min(H - 116, dragging.yPx - 48)),
              width: 96,
              height: 96,
              borderRadius: '50%',
              border: '2px solid #141412',
              boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
              overflow: 'hidden',
              pointerEvents: 'none',
              background: '#EAE6DD',
            }}
          >
            <canvas ref={loupeCanvasRef} width={96} height={96} style={{ width: '100%', height: '100%' }} />
            <div style={{ position: 'absolute', bottom: 4, left: 0, right: 0, textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: 8, background: 'rgba(20,20,18,0.78)', color: '#FAF8F4', padding: '1px 0' }}>
              2.5× {dragging.zone.toUpperCase()}
            </div>
          </div>
        )}

        {clothsyResultUrl && (
          <>
            <div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${100 - curtainPct}% 0 0)`, pointerEvents: 'none' }}>
              <img src={clothsyResultUrl} alt="Clothsy AI Photoreal Virtual Try-On" style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#EAE6DD' }} />
            </div>
            <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${curtainPct}%`, width: 2, background: '#141412', pointerEvents: 'none' }} />
          </>
        )}

        <div style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(250, 248, 244, 0.92)', border: '1px solid var(--border-hairline)', padding: '3px 7px', fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.1em' }}>
          {clothsyResultUrl ? 'CLOTHSY VTON × MESH-WARP SPLIT' : '2D TEXTURED MESH-WARP + LOUPE CALIPERS'}
        </div>

        <div style={{ position: 'absolute', bottom: 8, left: 8, right: 8, display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--ink-secondary)', pointerEvents: 'none' }}>
          <span style={{ background: 'rgba(250,248,244,0.88)', padding: '2px 6px' }}>
            {profile.heightCm} CM · {(simulation?.postureMode ?? profile.postureMode).toUpperCase()}
          </span>
          <span style={{ background: 'rgba(250,248,244,0.88)', padding: '2px 6px' }}>DRAG PINS FOR 2.5× LOUPE</span>
        </div>
      </div>

      {clothsyResultUrl && (
        <div className="panel-inset" style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="kicker">CLOTHSY VTON</span>
          <input type="range" min={0} max={100} value={curtainPct} onChange={(e) => setCurtainPct(Number(e.target.value))} style={{ flex: 1 }} />
          <span className="kicker">MESH-WARP</span>
        </div>
      )}

      {calipers.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', fontFamily: 'var(--font-mono)', fontSize: 9.5 }}>
          {calipers.map((c) => (
            <span key={c.zone} style={{ border: '1px solid var(--border-hairline)', padding: '2px 6px', background: 'var(--bg-canvas)', color: c.landmarkConfidence >= 0.75 ? 'var(--strain-optimal)' : 'var(--strain-snug)' }}>
              {c.zone.slice(0, 2).toUpperCase()} {Math.round(c.landmarkConfidence * 100)}%
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
