import type React from 'react';
import { useState } from 'react';
import type {
  FabricConstruction,
  GarmentCategory,
  GarmentSpec,
  SilhouetteBlock,
  TechPackParseResult,
} from '@atelier/core';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, X } from 'lucide-react';
import { api } from '../lib/api';

interface Props {
  onClose: () => void;
  onImported: (garment: GarmentSpec) => void;
}

const PRESETS = {
  tailoredJacketCsv: {
    label: 'Structured Tailored Jacket — Reference Spec (CSV cm)',
    meta: {
      sku: 'REF-JKT1',
      name: 'Structured Tailored Jacket — Reference Spec',
      house: 'ATELIER REFERENCE',
      category: 'outerwear' as GarmentCategory,
      silhouette: 'tailored' as SilhouetteBlock,
      priceEur: 320,
      colorName: 'Midnight Slate',
      colorHex: '#2B3038',
      composition: '100% Virgin Wool Gabardine (305 GSM)',
      construction: 'structured-tailoring' as FabricConstruction,
      gsm: 305,
      weftStretchPct: 2.2,
    },
    chart: `Size,Shoulder,Chest,Waist,Hip,Sleeve,Length
XS,40.0,91,81,93,60.5,71
S,41.4,96,86,98,61.5,72.5
M,42.8,101,91,103,62.5,74
L,44.4,107,97,109,63.5,75.5
XL,46.0,113,103,115,64.5,77`,
  },
  wideTrouserJson: {
    label: 'Wide-Leg Pleated Trouser — Reference Spec (JSON cm)',
    meta: {
      sku: 'REF-TRS1',
      name: 'Wide-Leg Pleated Trouser — Reference Spec',
      house: 'ATELIER REFERENCE',
      category: 'trouser' as GarmentCategory,
      silhouette: 'relaxed' as SilhouetteBlock,
      priceEur: 240,
      colorName: 'Charcoal Moss',
      colorHex: '#3C403B',
      composition: '98% Compact Wool Twill, 2% Elastane (290 GSM)',
      construction: 'woven' as FabricConstruction,
      gsm: 290,
      weftStretchPct: 5.5,
    },
    chart: JSON.stringify(
      [
        { size: 'XS', waist: 70, hip: 100, length: 101 },
        { size: 'S', waist: 75, hip: 105, length: 103 },
        { size: 'M', waist: 80, hip: 110, length: 105 },
        { size: 'L', waist: 86, hip: 116, length: 107 },
        { size: 'XL', waist: 92, hip: 122, length: 109 },
      ],
      null,
      2,
    ),
  },
  biasSlipMarkdownIn: {
    label: 'Bias-Cut Slip — Reference Spec (Markdown inches)',
    meta: {
      sku: 'REF-SLP1',
      name: 'Bias-Cut Slip — Reference Spec',
      house: 'ATELIER REFERENCE',
      category: 'dress' as GarmentCategory,
      silhouette: 'tailored' as SilhouetteBlock,
      priceEur: 290,
      colorName: 'Venetian Clay',
      colorHex: '#8C4A3B',
      composition: '100% 30-Momme Mulberry Silk Satin (130 GSM)',
      construction: 'bias-cut' as FabricConstruction,
      gsm: 130,
      weftStretchPct: 11.5,
    },
    chart: `| Size | Shoulder (in) | Chest (in) | Waist (in) | Hip (in) | Sleeve (in) | Length (in) |
| --- | --- | --- | --- | --- | --- | --- |
| XS | 14.2 | 33.5 | 27.5 | 36.5 | 0 | 45.0 |
| S | 14.8 | 35.5 | 29.5 | 38.5 | 0 | 46.0 |
| M | 15.4 | 37.8 | 31.8 | 40.8 | 0 | 47.0 |
| L | 16.0 | 40.2 | 34.2 | 43.2 | 0 | 48.0 |`,
  },
};

export function TechPackImporterModal({ onClose, onImported }: Props) {
  const [meta, setMeta] = useState(PRESETS.tailoredJacketCsv.meta);
  const [rawSizeChart, setRawSizeChart] = useState(PRESETS.tailoredJacketCsv.chart);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TechPackParseResult | null>(null);

  const loadPreset = (key: keyof typeof PRESETS) => {
    setMeta(PRESETS[key].meta);
    setRawSizeChart(PRESETS[key].chart);
    setError(null);
    setResult(null);
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const parsed = await api.importTechPack({
        rawSizeChart,
        meta: { ...meta, unit: 'auto' },
      });
      setResult(parsed);
      onImported(parsed.garment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import tech-pack');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 760, maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ background: 'var(--bg-surface)' }}>
          <div>
            <div className="kicker">GARMENT TECH-PACK &amp; SIZE-CHART COMPILER</div>
            <h3 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
              Import Garment Spec Sheet (CSV / Markdown / JSON)
            </h3>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={13} />
          </button>
        </div>

        <form className="panel-body" onSubmit={handleImport} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="kicker">ATELIER REFERENCE ARCHETYPES:</span>
            {(Object.keys(PRESETS) as Array<keyof typeof PRESETS>).map((key) => (
              <button
                key={key}
                type="button"
                className="btn btn-sm"
                onClick={() => loadPreset(key)}
              >
                <FileSpreadsheet size={11} /> {PRESETS[key].label}
              </button>
            ))}
          </div>

          <div className="field-grid-3">
            <div className="field">
              <label htmlFor="tp-sku">SKU Code</label>
              <input id="tp-sku" value={meta.sku} onChange={(e) => setMeta({ ...meta, sku: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="tp-house">Brand / House</label>
              <input id="tp-house" value={meta.house} onChange={(e) => setMeta({ ...meta, house: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="tp-price">Price (€ EUR)</label>
              <input
                id="tp-price"
                type="number"
                min={10}
                value={meta.priceEur}
                onChange={(e) => setMeta({ ...meta, priceEur: Number(e.target.value) })}
                required
              />
            </div>
          </div>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="tp-name">Garment Title</label>
              <input id="tp-name" value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="tp-comp">Fabric Composition</label>
              <input
                id="tp-comp"
                value={meta.composition}
                onChange={(e) => setMeta({ ...meta, composition: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="field-grid-3">
            <div className="field">
              <label htmlFor="tp-cat">Category</label>
              <select
                id="tp-cat"
                value={meta.category}
                onChange={(e) => setMeta({ ...meta, category: e.target.value as GarmentCategory })}
              >
                <option value="outerwear">Outerwear</option>
                <option value="top">Top</option>
                <option value="knitwear">Knitwear</option>
                <option value="trouser">Trouser</option>
                <option value="dress">Dress</option>
                <option value="adaptive">Adaptive</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="tp-sil">Silhouette Block</label>
              <select
                id="tp-sil"
                value={meta.silhouette}
                onChange={(e) => setMeta({ ...meta, silhouette: e.target.value as SilhouetteBlock })}
              >
                <option value="second-skin">Second-Skin</option>
                <option value="tailored">Tailored</option>
                <option value="structured">Structured</option>
                <option value="relaxed">Relaxed</option>
                <option value="oversized">Oversized</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="tp-const">Construction</label>
              <select
                id="tp-const"
                value={meta.construction}
                onChange={(e) => setMeta({ ...meta, construction: e.target.value as FabricConstruction })}
              >
                <option value="structured-tailoring">Structured Tailoring</option>
                <option value="woven">Woven</option>
                <option value="knit">Knit</option>
                <option value="bias-cut">Bias-Cut</option>
                <option value="technical-stretch">Technical Stretch</option>
              </select>
            </div>
          </div>

          <div className="field-grid-3">
            <div className="field">
              <label htmlFor="tp-gsm">GSM Weight</label>
              <input
                id="tp-gsm"
                type="number"
                min={50}
                max={900}
                value={meta.gsm}
                onChange={(e) => setMeta({ ...meta, gsm: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="tp-stretch">Weft Stretch (%)</label>
              <input
                id="tp-stretch"
                type="number"
                step="0.5"
                min={0}
                max={60}
                value={meta.weftStretchPct}
                onChange={(e) => setMeta({ ...meta, weftStretchPct: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="tp-color">Colorway ({meta.colorName})</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="color"
                  aria-label="Colorway hex picker"
                  value={meta.colorHex}
                  onChange={(e) => setMeta({ ...meta, colorHex: e.target.value.toUpperCase() })}
                  style={{ width: 38, padding: 2 }}
                />
                <input
                  id="tp-color"
                  value={meta.colorName}
                  onChange={(e) => setMeta({ ...meta, colorName: e.target.value })}
                  style={{ flex: 1, minWidth: 0 }}
                />
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="tp-chart">Paste Size Chart (CSV, Markdown Table, or JSON — auto-detects cm / inches &amp; EU/US sizes)</label>
            <textarea
              id="tp-chart"
              rows={7}
              value={rawSizeChart}
              onChange={(e) => setRawSizeChart(e.target.value)}
              style={{
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-hairline)',
                padding: 10,
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                resize: 'vertical',
              }}
            />
          </div>

          {error && (
            <div style={{ color: 'var(--strain-critical)', fontSize: 12, display: 'flex', gap: 6 }}>
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="panel-inset" style={{ padding: 12, fontSize: 11.5 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--strain-optimal)', fontWeight: 600 }}>
                <CheckCircle2 size={14} />
                <span>
                  Imported {result.garment.sku} ({result.formatDetected.toUpperCase()}, {result.unitDetected}) into SQLite &amp; 3D Engine!
                </span>
              </div>
              <div className="font-mono" style={{ fontSize: 10.5, marginTop: 6 }}>
                Measured: {result.parsedSizes.join(', ')} · Interpolated: {result.interpolatedSizes.join(', ') || 'None'}
              </div>
              {result.warnings.map((w, i) => (
                <div key={i} style={{ color: 'var(--ink-secondary)', marginTop: 3 }}>
                  • {w}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>
              CLOSE
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'COMPILING & SAVING...' : 'COMPILE TECH-PACK TO 3D & SQLITE'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
