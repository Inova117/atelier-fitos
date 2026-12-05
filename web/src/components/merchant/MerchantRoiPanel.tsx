import { useEffect, useState } from 'react';
import type { MerchantRoiProjection } from '@atelier/core';
import { Leaf, TrendingUp } from 'lucide-react';
import { api, type MerchantAnalytics } from '../../lib/api';

interface Props {
  analytics: MerchantAnalytics | null;
}

export function MerchantRoiPanel({ analytics }: Props) {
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
        fitReductionEfficiencyPct: 38,
      })
      .then((res) => setRoi(res.roi))
      .catch(() => {});
  }, [monthlyOrders, aov, baselineReturnRate]);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <div className="kicker">B2B COMMERCIAL &amp; ESG IMPACT MODEL</div>
          <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
            Merchant Margin &amp; Carbon ROI Engine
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
                -38% SIZE-BRACKETING REDUCTION
              </div>
            </div>
            <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 10 }}>
              <div className="kicker" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Leaf size={11} /> ANNUAL CO₂E PREVENTED
              </div>
              <div className="font-mono" style={{ fontSize: 16, fontWeight: 600, marginTop: 3 }}>
                {(roi.annualCo2AvoidedKg / 1000).toFixed(1)} metric tons CO₂e
              </div>
            </div>
            <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 10 }}>
              <div className="kicker">WATER &amp; TEXTILE LANDFILL SAVED</div>
              <div className="font-mono" style={{ fontSize: 14, fontWeight: 600, marginTop: 3 }}>
                {(roi.annualWaterSavedLiters / 1_000_000).toFixed(1)}M L · {roi.annualLandfillAvoidedKg.toLocaleString()} kg
              </div>
            </div>
          </div>
        )}

        <div>
          <div className="kicker" style={{ marginBottom: 6 }}>
            LIVE MERCHANT TELEMETRY STREAM (SQLITE PERSISTED)
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>SKU / Size</th>
                <th>Fit</th>
                <th>CO₂e Saved</th>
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
        </div>
      </div>
    </section>
  );
}
