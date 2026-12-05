import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  evaluateSensoryScore,
  simulateGarmentFit,
  type AnthropometricProfile,
  type FitPreference,
  type GarmentSpec,
  type PostureMode,
} from '@atelier/core';
import { Check, Save, ShieldCheck } from 'lucide-react';
import { api, type ProfileWithColorimetry } from '../lib/api';
import { SeatedComparisonTable } from './inclusive/SeatedComparisonTable';
import { TapeValidationBench } from './inclusive/TapeValidationBench';

interface Props {
  catalog: GarmentSpec[];
  activeProfile: ProfileWithColorimetry;
  selectedGarment: GarmentSpec;
  onSelectGarment: (g: GarmentSpec) => void;
  onProfileSaved: (p: AnthropometricProfile) => void;
}

export function InclusiveLabPanel({
  catalog,
  activeProfile,
  selectedGarment,
  onSelectGarment,
  onProfileSaved,
}: Props) {
  const [draft, setDraft] = useState<AnthropometricProfile>(activeProfile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(activeProfile);
  }, [activeProfile.id]);

  const standingSim = useMemo(
    () => simulateGarmentFit(selectedGarment, draft, { postureMode: 'standing' }),
    [selectedGarment, draft],
  );
  const seatedSim = useMemo(
    () => simulateGarmentFit(selectedGarment, draft, { postureMode: 'seated' }),
    [selectedGarment, draft],
  );

  const sensoryRanked = useMemo(
    () =>
      [...catalog]
        .map((g) => ({
          garment: g,
          sensoryScore: evaluateSensoryScore(g, draft),
          seatedScore: simulateGarmentFit(g, draft, { postureMode: 'seated' }).overallFitScore,
        }))
        .sort((a, b) => b.sensoryScore - a.sensoryScore),
    [catalog, draft],
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await api.saveProfile(draft);
      onProfileSaved(res.profile);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2600);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="kpi-strip">
        <div className="kpi-cell">
          <div className="kicker">INCLUSIVE SIZE BLOCKS</div>
          <div className="kpi-value">XXS – 4XL</div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            9 GRADES × PETITE / REG / TALL
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">SEATED KINEMATIC SHIFT</div>
          <div className="kpi-value">
            {standingSim.recommendedSize} → {seatedSim.recommendedSize}
          </div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            +5.2 CM HIP SPREAD · -4.5 CM HEM
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">ASYMMETRY TOLERANCE</div>
          <div className="kpi-value">±{draft.asymmetryOffsetCm.toFixed(1)} cm</div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            SHOULDER &amp; HIP ENVELOPE
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">SENSORY COMFORT INDEX</div>
          <div className="kpi-value" style={{ color: 'var(--strain-optimal)' }}>
            {seatedSim.sensoryScore}/100
          </div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            {draft.sensorySensitivity.toUpperCase()} SENSITIVITY PROFILE
          </div>
        </div>
      </div>

      <div className="two-col">
        <SeatedComparisonTable
          catalog={catalog}
          selectedGarment={selectedGarment}
          standingSim={standingSim}
          seatedSim={seatedSim}
          sensoryRanked={sensoryRanked}
          onSelectGarment={onSelectGarment}
        />

        <section className="panel">
          <div className="panel-header">
            <div>
              <div className="kicker">PERSISTENT FIT PASSPORT CALIBRATION</div>
              <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
                Body Geometry, Asymmetry &amp; Sensory Profile
              </h2>
            </div>
          </div>

          <form className="panel-body" onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label htmlFor="pp-name">Passport Name</label>
              <input id="pp-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required />
            </div>

            <div className="field-grid-3">
              <div className="field">
                <label htmlFor="pp-h">Height (cm)</label>
                <input id="pp-h" type="number" step="0.5" value={draft.heightCm} onChange={(e) => setDraft({ ...draft, heightCm: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pp-sh">Shoulder (cm)</label>
                <input id="pp-sh" type="number" step="0.2" value={draft.shoulderWidthCm} onChange={(e) => setDraft({ ...draft, shoulderWidthCm: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pp-ch">Chest / Bust (cm)</label>
                <input id="pp-ch" type="number" step="0.5" value={draft.chestCm} onChange={(e) => setDraft({ ...draft, chestCm: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pp-wa">Natural Waist (cm)</label>
                <input id="pp-wa" type="number" step="0.5" value={draft.waistCm} onChange={(e) => setDraft({ ...draft, waistCm: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pp-hi">Full Hip (cm)</label>
                <input id="pp-hi" type="number" step="0.5" value={draft.hipCm} onChange={(e) => setDraft({ ...draft, hipCm: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pp-in">Inseam (cm)</label>
                <input id="pp-in" type="number" step="0.5" value={draft.inseamCm} onChange={(e) => setDraft({ ...draft, inseamCm: Number(e.target.value) })} />
              </div>
            </div>

            <div className="field-grid">
              <div className="field">
                <label htmlFor="pp-arm">Arm Length (cm)</label>
                <input id="pp-arm" type="number" step="0.5" value={draft.armLengthCm} onChange={(e) => setDraft({ ...draft, armLengthCm: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pp-asym">Asymmetry Tolerance (0 – 3.5 cm)</label>
                <input id="pp-asym" type="number" step="0.1" min={0} max={3.5} value={draft.asymmetryOffsetCm} onChange={(e) => setDraft({ ...draft, asymmetryOffsetCm: Number(e.target.value) })} />
              </div>
            </div>

            <div className="field-grid-3">
              <div className="field">
                <label htmlFor="pp-pos">Default Posture</label>
                <select id="pp-pos" value={draft.postureMode} onChange={(e) => setDraft({ ...draft, postureMode: e.target.value as PostureMode })}>
                  <option value="standing">Standing</option>
                  <option value="seated">Seated / Adaptive</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="pp-pref">Ease Preference</label>
                <select id="pp-pref" value={draft.fitPreference} onChange={(e) => setDraft({ ...draft, fitPreference: e.target.value as FitPreference })}>
                  <option value="tailored">Tailored</option>
                  <option value="balanced">Balanced</option>
                  <option value="relaxed">Relaxed</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="pp-sens">Sensory Sensitivity</label>
                <select id="pp-sens" value={draft.sensorySensitivity} onChange={(e) => setDraft({ ...draft, sensorySensitivity: e.target.value as 'standard' | 'high' })}>
                  <option value="standard">Standard</option>
                  <option value="high">High (Tagless / Soft)</option>
                </select>
              </div>
            </div>

            <div className="panel-inset" style={{ padding: 12 }}>
              <div className="kicker" style={{ marginBottom: 6 }}>
                GARMENT ADAPTIVE ENGINEERING NOTES
              </div>
              {selectedGarment.adaptiveHighlights.map((h, i) => (
                <div key={i} style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', gap: 6, marginBottom: 4 }}>
                  <ShieldCheck size={13} style={{ color: 'var(--strain-optimal)', flexShrink: 0, marginTop: 2 }} />
                  <span>{h}</span>
                </div>
              ))}
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {savedNotice ? (
                <>
                  <Check size={13} /> PASSPORT SAVED TO SQLITE
                </>
              ) : (
                <>
                  <Save size={13} /> {saving ? 'PERSISTING...' : 'SAVE ANTHROPOMETRIC PASSPORT'}
                </>
              )}
            </button>
            <div aria-live="polite" className="sr-only">
              {savedNotice ? 'Anthropometric passport saved to SQLite.' : ''}
            </div>
          </form>
        </section>
      </div>

      <TapeValidationBench profile={draft} garment={selectedGarment} />
    </div>
  );
}
