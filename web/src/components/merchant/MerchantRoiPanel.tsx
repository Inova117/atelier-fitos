import { useEffect, useState } from 'react';
import type { MerchantRoiProjection } from '@atelier/core';
import { Leaf, TrendingUp } from 'lucide-react';
import { api, type MerchantAnalytics } from '../../lib/api';

interface Props {
  analytics: MerchantAnalytics | null;
  onLoadSampleSession?: () => void;
}

export function MerchantRoiPanel({ analytics, onLoadSampleSession }: Props) {
  const [monthlyOrders, setMonthlyOrders] = useState(12000);
  const [aov, setAov] = useState(310);
  const [baselineReturnRate, setBaselineReturnRate] = useState(34);
  const [roi, setRoi] = useState<MerchantRoiProjection | null>(null);

  useEffect(() => {
    api
      .calculateRoi({
        monthlyOrders,
        averageOrderValueEur: aov,
        baselineReturnRatePct: baselineReturnRate,
        fitReductionEfficiencyPct: 25,
      })
      .then((res) => setRoi(res.roi))
      .catch(() => {});
  }, [monthlyOrders, aov, baselineReturnRate]);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <div className="kicker">B2B SCENARIO ESTIMATE (MCKINSEY / BOF 18–32% BENCHMARK)</div>
          <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
            Merchant Margin &amp; Carbon ROI Scenario
          </h2>
        </div>
        <TrendingUp size={18} />
      </div>

      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="field-grid-3">
          <div className="field">
            <label htmlFor="roi-orders">Monthly Orders</label>
            <input
              id="roi-orders"
              type="number"
              step={500}
              min={100}
              value={monthlyOrders}
              onChange={(e) => setMonthlyOrders(Math.max(100, Number(e.target.value)))}
            />
          </div>
          <div className="field">
            <label htmlFor="roi-aov">Avg Order Value (€)</label>
            <input
              id="roi-aov"
              type="number"
              step={10}
              min={30}
              value={aov}
              onChange={(e) => setAov(Math.max(30, Number(e.target.value)))}
            />
          </div>
          <div className="field">
            <label htmlFor="roi-ret">Baseline Return %</label>
            <input
              id="roi-ret"
              type="number"
              step={1}
              min={10}
              max={65}
              value={baselineReturnRate}
              onChange={(e) => setBaselineReturnRate(Math.max(10, Math.min(65, Number(e.target.value))))}
            />
          </div>
        </div>

        {roi && (
          <div className="panel-inset" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
            <div>
              <div className="kicker">ANNUAL NET MARGIN RECOVERED</div>
              <div className="font-editorial" style={{ fontSize: 36, color: 'var(--strain-optimal)', lineHeight: 1.05, marginTop: 3 }}>
                €{roi.annualMarginSavedEur.toLocaleString()}
              </div>
              <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                {roi.returnsPreventedPerMonth.toLocaleString()} RETURNS PREVENTED / MO
              </div>
            </div>
            <div>
              <div className="kicker">RETURN RATE TRANSFORMATION</div>
              <div className="font-editorial" style={{ fontSize: 36, lineHeight: 1.05, marginTop: 3 }}>
                {roi.baselineReturnRatePct}% → {roi.projectedReturnRatePct}%
              </div>
              <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                -25% SCENARIO ESTIMATE (18–32% BAND)
              </div>
            </div>
            <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 10 }}>
              <div className="kicker" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Leaf size={11} /> ANNUAL LOGISTICS CO₂E AVOIDED
              </div>
              <div className="font-mono" style={{ fontSize: 16, fontWeight: 600, marginTop: 3 }}>
                {(roi.annualCo2AvoidedKg / 1000).toFixed(1)} metric tons CO₂e
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                0.85 KG CO₂E / AVOIDED RETURN
              </div>
            </div>
            <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 10 }}>
              <div className="kicker">UNRESELLABLE TEXTILE DIVERSION</div>
              <div className="font-mono" style={{ fontSize: 14, fontWeight: 600, marginTop: 3 }}>
                {roi.annualLandfillAvoidedKg.toLocaleString()} kg · {(roi.annualWaterSavedLiters / 1000).toFixed(0)}k L
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                ~10% LIQUIDATION FRACTION ONLY
              </div>
            </div>
          </div>
        )}

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <div className="kicker">LIVE MERCHANT TELEMETRY STREAM (SQLITE PERSISTED)</div>
            {onLoadSampleSession && (analytics?.recentEvents.length ?? 0) === 0 && (
              <button type="button" className="editorial-text-action" onClick={onLoadSampleSession}>
                Load Sample Merchant Session
              </button>
            )}
          </div>
          {(analytics?.recentEvents.length ?? 0) === 0 ? (
            <div className="panel-inset" style={{ padding: 12, fontSize: 11.5, color: 'var(--ink-secondary)' }}>
              No live SDK events recorded yet (starts clean at 0). Interact with the live{' '}
              <code>&lt;atelier-fit-button&gt;</code> widget or load labeled sample data above.
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>SKU / Size</th>
                  <th>Fit</th>
                  <th>CO₂e Est.</th>
                </tr>
              </thead>
              <tbody>
                {(analytics?.recentEvents ?? []).slice(0, 7).map((ev) => (
                  <tr key={ev.id}>
                    <td className="font-mono" style={{ fontSize: 10.5 }}>
                      {ev.eventType.toUpperCase()}
                    </td>
                    <td className="font-mono" style={{ fontSize: 10.5 }}>
                      {ev.sku} {ev.recommendedSize ? `· ${ev.recommendedSize}` : ''}
                    </td>
                    <td className="font-mono" style={{ fontSize: 10.5 }}>
                      {ev.fitScore ? `${ev.fitScore}/100` : '—'}
                    </td>
                    <td className="font-mono" style={{ fontSize: 10.5, color: 'var(--strain-optimal)' }}>
                      {ev.co2AvoidedKg ? `${ev.co2AvoidedKg} kg` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
