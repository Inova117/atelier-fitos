import { useState } from 'react';
import type { GarmentSpec } from '@atelier/core';
import { GarmentArtwork } from '../GarmentArtwork';

interface Props {
  catalog: GarmentSpec[];
  selectedGarment: GarmentSpec;
  onSelectGarment: (g: GarmentSpec) => void;
  onOpenImporter: () => void;
}

const CATEGORIES = [
  ['all', 'All'],
  ['outerwear', 'Outerwear'],
  ['adaptive', 'Adaptive'],
  ['top', 'Tops'],
  ['knitwear', 'Knit'],
  ['trouser', 'Trousers'],
  ['dress', 'Dress'],
] as const;

/**
 * SSENSE / The Row inspired borderless typographic archive sidebar.
 * Zero boxy buttons — pure hairline underlines and quiet editorial spacing.
 */
export function CollectionSidebar({
  catalog,
  selectedGarment,
  onSelectGarment,
  onOpenImporter,
}: Props) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const filteredCatalog =
    categoryFilter === 'all'
      ? catalog
      : catalog.filter((g) =>
          categoryFilter === 'adaptive'
            ? g.category === 'adaptive' || g.fabric.magneticOrAdaptiveClosure
            : g.category === categoryFilter,
        );

  return (
    <aside className="archive-col">
      <div className="archive-head">
        <div>
          <div className="kicker">ARCHIVE · {filteredCatalog.length} PIECES</div>
          <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 3 }}>
            Collection
          </h2>
        </div>
        <button type="button" className="editorial-text-action" onClick={onOpenImporter}>
          + Import Spec
        </button>
      </div>

      {/* Borderless Typographic Collection Filter (SSENSE / The Row aesthetic) */}
      <div className="text-filter-bar" role="tablist" aria-label="Filter collection">
        {CATEGORIES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={categoryFilter === id}
            className={`text-filter ${categoryFilter === id ? 'active' : ''}`}
            onClick={() => setCategoryFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="catalog-list">
        {filteredCatalog.map((item) => {
          const active = item.sku === selectedGarment.sku;
          return (
            <button
              key={item.sku}
              type="button"
              className={`catalog-item ${active ? 'active' : ''}`}
              onClick={() => onSelectGarment(item)}
            >
              <div className="catalog-thumb">
                <GarmentArtwork garment={item} size={40} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                  <span className="kicker" style={{ fontSize: 9 }}>
                    {item.house}
                  </span>
                  <span className="font-mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                    €{item.priceEur}
                  </span>
                </div>
                <div
                  className="font-editorial"
                  style={{
                    fontSize: 17.5,
                    fontWeight: 500,
                    lineHeight: 1.16,
                    margin: '2px 0 4px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {item.name}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, color: 'var(--ink-muted)' }}>
                    <span className="swatch-dot" style={{ background: item.colorHex, width: 8, height: 8 }} />
                    {item.colorName}
                  </span>
                  <span className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                    {item.fabric.gsm}g · {item.fabric.weftStretchPct}%
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
