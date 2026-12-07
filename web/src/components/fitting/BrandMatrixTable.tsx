import type { CrossBrandEquivalent, WardrobeIntegrationReport } from '@atelier/core';
import { Sparkles } from 'lucide-react';

interface Props {
  matrix: CrossBrandEquivalent[];
  wardrobeReport: WardrobeIntegrationReport | null;
}

export function BrandMatrixTable({ matrix, wardrobeReport }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <div className="kicker" style={{ marginBottom: 10 }}>
          ISO / EN 13402 STANDARD EQUIVALENCE
        </div>
        <div className="brand-matrix-row">
          {matrix.map((b) => (
            <div key={b.brand} className="brand-cell" title={b.note}>
              <div className="kicker" style={{ fontSize: 8.5 }}>
                {b.brand}
              </div>
              <div className="font-mono" style={{ fontSize: 12, fontWeight: 500, marginTop: 4 }}>
                {b.size}
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)', marginTop: 1 }}>
                {b.chestDeltaCm >= 0 ? '+' : ''}
                {b.chestDeltaCm}cm
              </div>
            </div>
          ))}
        </div>
      </div>

      {wardrobeReport && (
        <div className="pattern-rule" style={{ paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <div className="kicker" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={11} /> CLOSET SYNERGY (CIEDE2000)
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
              Pairs with <strong style={{ color: 'var(--ink-primary)' }}>{wardrobeReport.strongPairingsCount} owned pieces</strong> ·{' '}
              <span className="font-mono">€{wardrobeReport.projectedCostPerWearEur}/wear</span>
            </div>
          </div>
          <div className="font-editorial" style={{ fontSize: 30, color: 'var(--strain-optimal)', lineHeight: 1 }}>
            {wardrobeReport.integrationScore}%
          </div>
        </div>
      )}
    </div>
  );
}
