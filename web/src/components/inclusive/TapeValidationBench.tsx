import { useEffect, useMemo, useState } from 'react';
import {
  simulateGarmentFit,
  type AnthropometricProfile,
  type GarmentSpec,
} from '@atelier/core';
import { Ruler } from 'lucide-react';

interface Props {
  profile: AnthropometricProfile;
  garment: GarmentSpec;
}

export function TapeValidationBench({ profile, garment }: Props) {
  const [tape, setTape] = useState({
    shoulderWidthCm: Number((profile.shoulderWidthCm + 0.4).toFixed(1)),
    chestCm: Number((profile.chestCm - 0.8).toFixed(1)),
    waistCm: Number((profile.waistCm + 0.6).toFixed(1)),
    hipCm: Number((profile.hipCm - 0.7).toFixed(1)),
  });

  useEffect(() => {
    setTape({
      shoulderWidthCm: Number((profile.shoulderWidthCm + 0.4).toFixed(1)),
      chestCm: Number((profile.chestCm - 0.8).toFixed(1)),
      waistCm: Number((profile.waistCm + 0.6).toFixed(1)),
      hipCm: Number((profile.hipCm - 0.7).toFixed(1)),
    });
  }, [profile.id]);

  const validation = useMemo(() => {
    const rows = [
      { label: 'Shoulder', cv: profile.shoulderWidthCm, physical: tape.shoulderWidthCm },
      { label: 'Chest', cv: profile.chestCm, physical: tape.chestCm },
      { label: 'Waist', cv: profile.waistCm, physical: tape.waistCm },
      { label: 'Hip', cv: profile.hipCm, physical: tape.hipCm },
    ].map((r) => {
      const signedErr = Number((r.cv - r.physical).toFixed(1));
      const absErr = Math.abs(signedErr);
      const pctErr = Number(((absErr / Math.max(1, r.physical)) * 100).toFixed(2));
      return { ...r, signedErr, absErr, pctErr };
    });

    const maeCm = Number((rows.reduce((s, r) => s + r.absErr, 0) / rows.length).toFixed(2));
    const mapePct = Number((rows.reduce((s, r) => s + r.pctErr, 0) / rows.length).toFixed(2));
    const cvSim = simulateGarmentFit(garment, profile);
    const tapeSim = simulateGarmentFit(garment, {
      ...profile,
      shoulderWidthCm: tape.shoulderWidthCm,
      chestCm: tape.chestCm,
      waistCm: tape.waistCm,
      hipCm: tape.hipCm,
    });

    return {
      rows,
      maeCm,
      mapePct,
      cvSize: cvSim.recommendedSize,
      tapeSize: tapeSim.recommendedSize,
      sizeMatch: cvSim.recommendedSize === tapeSim.recommendedSize,
      scoreDelta: Math.abs(cvSim.overallFitScore - tapeSim.overallFitScore),
    };
  }, [profile, tape, garment]);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <div className="kicker">SCIENTIFIC ACCURACY BENCHMARK · CV / MEDIAPIPE VS. PHYSICAL TAILOR&apos;S TAPE</div>
          <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
            Physical Tape-Measure Validation &amp; Size-Invariance Verifier
          </h2>
        </div>
        <Ruler size={18} />
      </div>

      <div className="panel-body two-col">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="kicker">GROUND-TRUTH PHYSICAL TAPE MEASUREMENTS (CM)</div>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="tape-sh">Tape Shoulder (cm)</label>
              <input
                id="tape-sh"
                type="number"
                step="0.2"
                value={tape.shoulderWidthCm}
                onChange={(e) => setTape({ ...tape, shoulderWidthCm: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="tape-ch">Tape Chest / Bust (cm)</label>
              <input
                id="tape-ch"
                type="number"
                step="0.5"
                value={tape.chestCm}
                onChange={(e) => setTape({ ...tape, chestCm: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="tape-wa">Tape Natural Waist (cm)</label>
              <input
                id="tape-wa"
                type="number"
                step="0.5"
                value={tape.waistCm}
                onChange={(e) => setTape({ ...tape, waistCm: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="tape-hi">Tape Full Hip (cm)</label>
              <input
                id="tape-hi"
                type="number"
                step="0.5"
                value={tape.hipCm}
                onChange={(e) => setTape({ ...tape, hipCm: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="panel-inset" style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <div>
              <div className="kicker">MEAN ABS ERROR</div>
              <div
                className="font-editorial"
                style={{ fontSize: 30, color: validation.maeCm <= 1.5 ? 'var(--strain-optimal)' : 'var(--strain-snug)' }}
              >
                {validation.maeCm} cm
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                MAPE {validation.mapePct}%
              </div>
            </div>
            <div>
              <div className="kicker">SIZE INVARIANCE</div>
              <div
                className="font-editorial"
                style={{ fontSize: 30, color: validation.sizeMatch ? 'var(--strain-optimal)' : 'var(--strain-critical)' }}
              >
                {validation.cvSize} vs {validation.tapeSize}
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                {validation.sizeMatch ? 'EXACT SIZE MATCH' : 'BOUNDARY SHIFT'}
              </div>
            </div>
            <div>
              <div className="kicker">FIT SCORE Δ</div>
              <div className="font-editorial" style={{ fontSize: 30 }}>
                ±{validation.scoreDelta} pts
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                {garment.sku}
              </div>
            </div>
          </div>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>Zone</th>
              <th>CV / Passport</th>
              <th>Physical Tape</th>
              <th>Signed Error</th>
              <th>Abs %</th>
            </tr>
          </thead>
          <tbody>
            {validation.rows.map((r) => (
              <tr key={r.label}>
                <td className="font-mono" style={{ fontSize: 11, textTransform: 'uppercase' }}>
                  {r.label}
                </td>
                <td className="font-mono" style={{ fontSize: 11 }}>
                  {r.cv} cm
                </td>
                <td className="font-mono" style={{ fontSize: 11 }}>
                  {r.physical} cm
                </td>
                <td
                  className="font-mono"
                  style={{
                    fontSize: 11,
                    color: r.absErr <= 1.5 ? 'var(--strain-optimal)' : 'var(--strain-snug)',
                    fontWeight: 600,
                  }}
                >
                  {r.signedErr >= 0 ? '+' : ''}
                  {r.signedErr} cm
                </td>
                <td className="font-mono" style={{ fontSize: 11 }}>
                  {r.pctErr}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
