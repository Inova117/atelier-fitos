import type { FitSimulationResult, GarmentSpec } from '@atelier/core';
import { Accessibility } from 'lucide-react';

interface Props {
  catalog: GarmentSpec[];
  selectedGarment: GarmentSpec;
  standingSim: FitSimulationResult;
  seatedSim: FitSimulationResult;
  sensoryRanked: Array<{ garment: GarmentSpec; sensoryScore: number; seatedScore: number }>;
  onSelectGarment: (g: GarmentSpec) => void;
}

export function SeatedComparisonTable({
  catalog,
  selectedGarment,
  standingSim,
  seatedSim,
  sensoryRanked,
  onSelectGarment,
}: Props) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <div className="kicker">FASHION FOR EVERYONE · ADAPTIVE BIOMECHANICS</div>
          <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
            Standing vs. Seated Wheelchair Kinematics
          </h2>
        </div>
        <Accessibility size={18} />
      </div>

      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <label className="kicker" htmlFor="adaptive-garment-select">
            ACTIVE GARMENT UNDER EVALUATION
          </label>
          <select
            id="adaptive-garment-select"
            value={selectedGarment.sku}
            onChange={(e) => {
              const g = catalog.find((x) => x.sku === e.target.value);
              if (g) onSelectGarment(g);
            }}
            style={{
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-hairline)',
              padding: '6px 10px',
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
            }}
          >
            {catalog.map((g) => (
              <option key={g.sku} value={g.sku}>
                {g.sku} — {g.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field-grid">
          <div className="panel-inset" style={{ padding: 14 }}>
            <div className="kicker">STANDING POSTURE</div>
            <div className="font-editorial" style={{ fontSize: 32, margin: '4px 0' }}>
              Size {standingSim.recommendedSize} · {standingSim.overallFitScore}/100
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{standingSim.summary}</div>
          </div>
          <div className="panel-inset" style={{ padding: 14, borderColor: 'var(--border-strong)' }}>
            <div className="kicker" style={{ color: 'var(--strain-optimal)' }}>
              SEATED / WHEELCHAIR ERGONOMIC MODE
            </div>
            <div className="font-editorial" style={{ fontSize: 32, margin: '4px 0' }}>
              Size {seatedSim.recommendedSize} · {seatedSim.overallFitScore}/100
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{seatedSim.summary}</div>
          </div>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>Anatomical Zone</th>
              <th>Standing Ease</th>
              <th>Seated Ease</th>
              <th>Posture Shift</th>
            </tr>
          </thead>
          <tbody>
            {standingSim.zones.map((stZone) => {
              const seZone = seatedSim.zones.find((z) => z.zone === stZone.zone);
              if (!seZone) return null;
              const delta = Number((seZone.bodyEffectiveCm - stZone.bodyEffectiveCm).toFixed(1));
              return (
                <tr key={stZone.zone}>
                  <td className="font-mono" style={{ textTransform: 'uppercase', fontSize: 11 }}>
                    {stZone.zone}
                  </td>
                  <td className="font-mono" style={{ fontSize: 11 }}>
                    {stZone.easeDeltaCm >= 0 ? '+' : ''}
                    {stZone.easeDeltaCm} cm
                  </td>
                  <td className="font-mono" style={{ fontSize: 11, fontWeight: 600 }}>
                    {seZone.easeDeltaCm >= 0 ? '+' : ''}
                    {seZone.easeDeltaCm} cm
                  </td>
                  <td
                    className="font-mono"
                    style={{ fontSize: 11, color: delta !== 0 ? 'var(--strain-snug)' : 'var(--ink-muted)' }}
                  >
                    {delta === 0 ? '—' : `${delta > 0 ? '+' : ''}${delta} cm body demand`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div>
          <div className="kicker" style={{ marginBottom: 8 }}>
            SENSORY-FRIENDLY &amp; ADAPTIVE TEXTILE RANKING
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Garment</th>
                <th>Softness / Flatlock</th>
                <th>Closure</th>
                <th>Sensory Score</th>
              </tr>
            </thead>
            <tbody>
              {sensoryRanked.map(({ garment, sensoryScore }) => (
                <tr
                  key={garment.sku}
                  style={{
                    cursor: 'pointer',
                    background: garment.sku === selectedGarment.sku ? 'var(--bg-parchment)' : undefined,
                  }}
                  onClick={() => onSelectGarment(garment)}
                >
                  <td>
                    <div style={{ fontWeight: 500 }}>{garment.name}</div>
                    <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                      {garment.fabric.composition}
                    </div>
                  </td>
                  <td className="font-mono" style={{ fontSize: 11 }}>
                    {garment.fabric.sensorySoftness}/100 · {garment.fabric.flatlockSeams ? 'FLATLOCK' : 'BOUND'}
                  </td>
                  <td>
                    {garment.fabric.magneticOrAdaptiveClosure ? (
                      <span className="strain-badge strain-optimal_drape">MAGNETIC / ADAPTIVE</span>
                    ) : (
                      <span className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                        STANDARD
                      </span>
                    )}
                  </td>
                  <td className="font-mono" style={{ fontWeight: 600 }}>
                    {sensoryScore}/100
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
