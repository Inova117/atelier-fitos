import { useEffect, useState } from 'react';
import type { GarmentSpec, WardrobeIntegrationReport, WardrobeItem } from '@atelier/core';
import { Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { AgenticStylistPanel } from './AgenticStylistPanel';
import { GarmentArtwork } from './GarmentArtwork';
import { ClosetInventoryPanel } from './wardrobe/ClosetInventoryPanel';

interface Props {
  catalog: GarmentSpec[];
  selectedGarment: GarmentSpec;
  activeProfileId: string;
  activePostureMode: 'standing' | 'seated';
  onSelectGarment: (g: GarmentSpec) => void;
}

export function WardrobeStudio({
  catalog,
  selectedGarment,
  activeProfileId,
  activePostureMode,
  onSelectGarment,
}: Props) {
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [report, setReport] = useState<WardrobeIntegrationReport | null>(null);

  const refreshWardrobe = async () => {
    const res = await api.getWardrobe();
    setWardrobe(res.items);
  };

  useEffect(() => {
    void refreshWardrobe();
  }, []);

  useEffect(() => {
    api
      .evaluateWardrobe(selectedGarment.sku)
      .then((res) => setReport(res.report))
      .catch(() => {});
  }, [selectedGarment.sku, wardrobe]);

  const totalClosetValue = wardrobe.reduce((s, i) => s + i.priceEur, 0);
  const avgCpw =
    wardrobe.length > 0
      ? wardrobe.reduce((s, i) => s + i.priceEur / Math.max(1, i.wearCount), 0) / wardrobe.length
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="kpi-strip">
        <div className="kpi-cell">
          <div className="kicker">OWNED CAPSULE ARCHIVE</div>
          <div className="kpi-value">{wardrobe.length} Pieces</div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            PERSISTED IN SQLITE CLOSET
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">ARCHIVE VALUATION</div>
          <div className="kpi-value">€{totalClosetValue.toLocaleString()}</div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            AVG €{avgCpw.toFixed(2)} / WEAR
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">CANDIDATE INTEGRATION</div>
          <div className="kpi-value" style={{ color: 'var(--strain-optimal)' }}>
            {report ? `${report.integrationScore}%` : '—'}
          </div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            {report ? `${report.strongPairingsCount} HIGH-HARMONY PAIRINGS` : 'COMPUTING'}
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">PROJECTED COST-PER-WEAR</div>
          <div className="kpi-value">{report ? `€${report.projectedCostPerWearEur}` : '—'}</div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            {report ? `${report.projectedAnnualWears} EST. WEARS / YEAR` : ''}
          </div>
        </div>
      </div>

      <div className="two-col">
        <section className="panel">
          <div className="panel-header">
            <div>
              <div className="kicker">CIEDE2000 (ΔE₀₀) PERCEPTUAL COLOR &amp; SILHOUETTE GRAPH</div>
              <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
                Candidate Pairing Evaluation
              </h2>
            </div>
            <select
              aria-label="Evaluate candidate garment"
              value={selectedGarment.sku}
              onChange={(e) => {
                const found = catalog.find((g) => g.sku === e.target.value);
                if (found) onSelectGarment(found);
              }}
              style={{
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-hairline)',
                padding: '7px 10px',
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

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="panel-inset" style={{ padding: 14, display: 'flex', gap: 16, alignItems: 'center' }}>
              <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-hairline)', padding: 10 }}>
                <GarmentArtwork garment={selectedGarment} size={56} />
              </div>
              <div style={{ flex: 1 }}>
                <div className="kicker">
                  {selectedGarment.house} · {selectedGarment.silhouette.toUpperCase()} · FORMALITY {selectedGarment.formality}/5
                </div>
                <div className="font-editorial" style={{ fontSize: 23, margin: '2px 0 4px' }}>
                  {selectedGarment.name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="swatch-dot" style={{ background: selectedGarment.colorHex }} />
                  <span>
                    {selectedGarment.colorName} ({selectedGarment.colorHex})
                  </span>
                </div>
                {report && (
                  <div style={{ marginTop: 8, fontSize: 12, color: 'var(--strain-optimal)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={13} />
                    <span>{report.capsuleGapFilled}</span>
                  </div>
                )}
              </div>
            </div>

            {report && (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Owned Closet Piece</th>
                    <th>ΔE₀₀ Distance</th>
                    <th>Harmony</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {report.pairings.map((p) => (
                    <tr key={p.wardrobeItemId}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="swatch-dot" style={{ background: p.wardrobeColorHex }} />
                          <div>
                            <div style={{ fontWeight: 500 }}>{p.wardrobeItemName}</div>
                            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                              {p.silhouetteBalanceNote}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                        ΔE {p.deltaE2000}
                      </td>
                      <td>
                        <span
                          className={`strain-badge ${
                            p.colorRelation === 'clashing'
                              ? 'strain-critical_tension'
                              : 'strain-optimal_drape'
                          }`}
                        >
                          {p.colorRelation.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="font-mono" style={{ fontWeight: 600 }}>
                        {p.compatibilityScore}%
                      </td>
                    </tr>
                  ))}
                  {report.pairings.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ color: 'var(--ink-muted)', textAlign: 'center', padding: 18 }}>
                        Add complementary categories (e.g. tops, trousers) to your digital closet to compute outfit pairings.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <ClosetInventoryPanel wardrobe={wardrobe} onRefresh={refreshWardrobe} />
      </div>

      <AgenticStylistPanel
        garment={selectedGarment}
        profileId={activeProfileId}
        lengthVariant="regular"
        postureMode={activePostureMode}
      />
    </div>
  );
}
