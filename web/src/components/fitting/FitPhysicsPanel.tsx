import {
  SIZE_ORDER,
  type GarmentSpec,
  type LengthVariant,
  type PostureMode,
  type SizeCode,
} from '@atelier/core';
import { AlertTriangle, DraftingCompass, ShieldCheck } from 'lucide-react';
import type { FitSimulateResponse } from '../../lib/api';
import { BrandMatrixTable } from './BrandMatrixTable';

interface Props {
  garment: GarmentSpec;
  simResult: FitSimulateResponse | null;
  loading: boolean;
  lengthVariant: LengthVariant;
  postureMode: PostureMode;
  onSelectSize: (sz: SizeCode) => void;
  onSelectLength: (lv: LengthVariant) => void;
  onSelectPosture: (pm: PostureMode) => void;
  onOpenPatternCad: () => void;
}

/**
 * Airy Technical Pattern Sheet (The Row × Aesop × CLO3D).
 * Zero nested boxes — uses generous whitespace and crisp 1px horizontal rules.
 */
export function FitPhysicsPanel({
  garment,
  simResult,
  loading,
  lengthVariant,
  postureMode,
  onSelectSize,
  onSelectLength,
  onSelectPosture,
  onOpenPatternCad,
}: Props) {
  const sim = simResult?.simulation;
  const sust = simResult?.sustainability;
  const ward = simResult?.wardrobeReport ?? null;

  return (
    <section className="physics-col">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <div>
          <div className="kicker">
            {garment.house} · {garment.sku}
          </div>
          <h2 className="editorial-title" style={{ fontSize: 28, marginTop: 4 }}>
            {garment.name}
          </h2>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 4 }}>
            {garment.fabric.composition}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="editorial-text-action"
            onClick={onOpenPatternCad}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <DraftingCompass size={12} />
            2D Pattern CAD
          </button>
          {loading && (
            <span className="kicker" style={{ color: 'var(--strain-snug)' }}>
              SOLVING
            </span>
          )}
        </div>
      </div>

      {sim && sust && (
        <>
          {/* Mathematical Optimum Hero — Clean Typography, No Heavy Box */}
          <div className="pattern-rule" style={{ paddingTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <div className="kicker">RECOMMENDED SPECIFICATION</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 4 }}>
                <span className="font-editorial" style={{ fontSize: 44, lineHeight: 0.96 }}>
                  Size {sim.size}
                </span>
                <span className="font-mono" style={{ fontSize: 10.5, color: 'var(--ink-muted)', letterSpacing: '0.1em' }}>
                  {sim.lengthVariant.toUpperCase()} · {sim.postureMode.toUpperCase()}
                </span>
              </div>
              <p style={{ margin: '8px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)', maxWidth: 340 }}>
                {sim.summary}
              </p>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div className="kicker">EASE SCORE</div>
              <div
                className="font-editorial"
                style={{
                  fontSize: 46,
                  lineHeight: 0.95,
                  color:
                    sim.overallFitScore >= 85
                      ? 'var(--strain-optimal)'
                      : sim.overallFitScore >= 70
                        ? 'var(--strain-snug)'
                        : 'var(--strain-critical)',
                }}
              >
                {sim.overallFitScore}
              </div>
              <div className="font-mono" style={{ fontSize: 9, color: 'var(--ink-muted)', marginTop: 2 }}>
                {sim.confidenceScore}% · {sim.measurementProvenanceLabel ?? 'PROVENANCE'}
              </div>
            </div>
          </div>

          {/* Clean Borderless Size Strip + Quiet Length & Posture Text Toggles */}
          <div className="pattern-rule" style={{ paddingTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className="kicker">GRADING · XXS – 4XL</span>
              <span className="font-mono" style={{ fontSize: 9.5, color: 'var(--strain-optimal)' }}>
                ● OPTIMAL {sim.recommendedSize}
              </span>
            </div>

            <div className="size-strip">
              {SIZE_ORDER.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`size-cell ${sim.size === sz ? 'active' : ''} ${
                    sim.recommendedSize === sz ? 'recommended' : ''
                  }`}
                  onClick={() => onSelectSize(sz)}
                >
                  {sz}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, flexWrap: 'wrap', gap: 12 }}>
              <div className="text-toggle-group">
                {(['petite', 'regular', 'tall'] as LengthVariant[]).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    className={`text-filter ${lengthVariant === lv ? 'active' : ''}`}
                    onClick={() => onSelectLength(lv)}
                  >
                    {lv}
                  </button>
                ))}
              </div>

              <div className="text-toggle-group">
                {(['standing', 'seated'] as PostureMode[]).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    className={`text-filter ${postureMode === pm ? 'active' : ''}`}
                    onClick={() => onSelectPosture(pm)}
                  >
                    {pm === 'seated' ? 'Seated Adaptive' : 'Standing'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quiet Typographic Telemetry Metrics */}
          <div className="pattern-rule" style={{ paddingTop: 14, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
            <div>
              <div className="kicker">RETURN RISK (SCENARIO)</div>
              <div className="font-mono" style={{ fontSize: 15, marginTop: 4 }}>
                <span style={{ textDecoration: 'line-through', color: 'var(--ink-muted)', fontSize: 11, marginRight: 5 }}>
                  {sim.baselineReturnRiskPct}%
                </span>
                <span
                  style={{
                    color: sim.returnReductionPct > 0 ? 'var(--strain-optimal)' : 'var(--strain-critical)',
                    fontWeight: 600,
                  }}
                >
                  {sim.predictedReturnRiskPct}%
                </span>
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                {sim.returnReductionPct > 0
                  ? `−${sim.returnReductionPct}% EST. (18–32% BENCH)`
                  : '0% REDUCTION — FIT WARNING'}
              </div>
            </div>
            <div>
              <div className="kicker">LOGISTICS CO₂E EST.</div>
              <div className="font-mono" style={{ fontSize: 14, marginTop: 4 }}>
                {sust.co2AvoidedKgPerOrder} kg CO₂e
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                0.85 KG / AVOIDED RETURN
              </div>
            </div>
            <div>
              <div className="kicker">SENSORY · TONE</div>
              <div className="font-mono" style={{ fontSize: 14, marginTop: 4 }}>
                {sim.sensoryScore} / {sim.colorHarmonyScore}
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                SOFTNESS · ΔE
              </div>
            </div>
          </div>

          {/* Zone-by-Zone Pattern Spec Table */}
          <div className="pattern-rule" style={{ paddingTop: 14 }}>
            <div className="kicker" style={{ marginBottom: 8 }}>
              ANISOTROPIC ZONE ANALYSIS
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Zone</th>
                  <th>Garment / Body</th>
                  <th>Ease Δ</th>
                  <th>Strain</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sim.zones.map((z) => (
                  <tr key={z.zone}>
                    <td className="font-mono" style={{ textTransform: 'uppercase', fontSize: 10.5 }}>
                      {z.zone}
                    </td>
                    <td className="font-mono" style={{ fontSize: 10.5, color: 'var(--ink-secondary)' }}>
                      {z.garmentCm} / {z.bodyEffectiveCm}
                    </td>
                    <td className="font-mono" style={{ fontSize: 10.5, fontWeight: 500 }}>
                      {z.easeDeltaCm >= 0 ? '+' : ''}
                      {z.easeDeltaCm} cm
                    </td>
                    <td className="font-mono" style={{ fontSize: 10.5 }}>
                      {z.hoopStrainPct > 0 ? `${z.hoopStrainPct}%` : '0%'}
                    </td>
                    <td>
                      <span className={`strain-badge strain-${z.status}`}>
                        {z.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Biomechanical Advisories */}
          {(sim.riskFlags.length > 0 || sim.adaptiveNotes.length > 0) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {sim.riskFlags.map((flag, idx) => (
                <div key={idx} style={{ fontSize: 11.5, color: 'var(--strain-critical)', display: 'flex', gap: 7 }}>
                  <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{flag}</span>
                </div>
              ))}
              {sim.adaptiveNotes.map((note, idx) => (
                <div key={idx} style={{ fontSize: 11.5, color: 'var(--strain-optimal)', display: 'flex', gap: 7 }}>
                  <ShieldCheck size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{note}</span>
                </div>
              ))}
            </div>
          )}

          <div className="pattern-rule" style={{ paddingTop: 14 }}>
            <BrandMatrixTable matrix={sim.crossBrandMatrix} wardrobeReport={ward} />
          </div>
        </>
      )}
    </section>
  );
}
