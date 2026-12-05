import { useMemo, useState } from 'react';
import {
  exportPatternToDxfR12,
  exportPatternToSvgMm,
  generateGarmentPatternBlueprint,
  type AnthropometricProfile,
  type GarmentSpec,
  type LengthVariant,
  type Point2D,
  type PostureMode,
  type SizeCode,
} from '@atelier/core';
import { Download, Layers, X } from 'lucide-react';

interface Props {
  garment: GarmentSpec;
  profile: AnthropometricProfile;
  size: SizeCode;
  lengthVariant: LengthVariant;
  postureMode: PostureMode;
  onClose: () => void;
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function toPolylinePoints(pts: Point2D[], ox: number, oy: number): string {
  return pts.map((p) => `${(p.x + ox).toFixed(2)},${(p.y + oy).toFixed(2)}`).join(' ');
}

export function PatternBlueprintModal({
  garment,
  profile,
  size,
  lengthVariant,
  postureMode,
  onClose,
}: Props) {
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const blueprint = useMemo(
    () =>
      generateGarmentPatternBlueprint({
        garment,
        profile,
        size,
        lengthVariant,
        postureMode,
      }),
    [garment, profile, size, lengthVariant, postureMode],
  );

  const handleDownloadSvg = () => {
    const svg = exportPatternToSvgMm(blueprint);
    const filename = `${garment.sku.toLowerCase()}-${size.toLowerCase()}-${postureMode}-pattern-1to1.svg`;
    triggerFileDownload(svg, filename, 'image/svg+xml;charset=utf-8');
    setExportNotice(`Exported ${filename} (${(svg.length / 1024).toFixed(1)} KB · 1:1 mm scale)`);
  };

  const handleDownloadDxf = () => {
    const dxf = exportPatternToDxfR12(blueprint);
    const filename = `${garment.sku.toLowerCase()}-${size.toLowerCase()}-${postureMode}-pattern-r12.dxf`;
    triggerFileDownload(dxf, filename, 'application/dxf;charset=utf-8');
    setExportNotice(`Exported ${filename} (${(dxf.length / 1024).toFixed(1)} KB · AutoCAD R12 AC1009)`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(18, 17, 15, 0.56)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="2D Sewing Pattern CAD Blueprint"
        style={{
          width: 'min(1080px, 96vw)',
          maxHeight: '92vh',
          overflowY: 'auto',
          background: 'var(--bg-canvas)',
          border: '1px solid var(--border-strong)',
          padding: 28,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.22)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div>
            <div className="kicker">INDUSTRIAL 2D FLAT PATTERN BLOCK · ALDRICH / MÜLLER CAD</div>
            <h2 className="editorial-title" style={{ fontSize: 28, marginTop: 4 }}>
              {garment.name}
            </h2>
            <div className="font-mono" style={{ fontSize: 10.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
              {garment.sku} · SIZE {size} · {lengthVariant.toUpperCase()} · {postureMode.toUpperCase()} · SA{' '}
              {blueprint.seamAllowanceCm} CM
            </div>
          </div>

          <button type="button" className="editorial-text-action" onClick={onClose} aria-label="Close pattern modal">
            <X size={16} />
          </button>
        </div>

        {/* Metrics Strip */}
        <div
          className="pattern-rule"
          style={{
            paddingTop: 14,
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 16,
          }}
        >
          <div>
            <div className="kicker">PATTERN PIECES</div>
            <div className="font-mono" style={{ fontSize: 15, marginTop: 3 }}>
              {blueprint.pieces.length} BLOCKS
            </div>
          </div>
          <div>
            <div className="kicker">SEAM ALLOWANCE</div>
            <div className="font-mono" style={{ fontSize: 15, marginTop: 3 }}>
              {blueprint.seamAllowanceCm.toFixed(1)} CM (15 MM)
            </div>
          </div>
          <div>
            <div className="kicker">TOTAL CUT AREA</div>
            <div className="font-mono" style={{ fontSize: 15, marginTop: 3 }}>
              {blueprint.totalPatternAreaM2.toFixed(2)} m²
            </div>
          </div>
          <div>
            <div className="kicker">BOLT YARDAGE @150CM</div>
            <div className="font-mono" style={{ fontSize: 15, marginTop: 3 }}>
              {blueprint.estimatedBoltMetersAt150Cm.toFixed(2)} m
            </div>
          </div>
        </div>

        {/* Crisp Architectural SVG Pattern Drafting Sheet */}
        <div
          style={{
            background: '#FAF8F4',
            border: '1px solid var(--border-subtle)',
            padding: 16,
            overflowX: 'auto',
          }}
        >
          <svg
            viewBox={`0 0 ${blueprint.sheetWidthCm} ${blueprint.sheetHeightCm}`}
            style={{ width: '100%', height: 'auto', maxHeight: 440, display: 'block' }}
            role="img"
            aria-label={`2D CAD pattern blueprint for ${garment.name}`}
          >
            <defs>
              <pattern id="cad-grid-5cm" width="5" height="5" patternUnits="userSpaceOnUse">
                <path d="M 5 0 L 0 0 0 5" fill="none" stroke="#E7E2D8" strokeWidth="0.14" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cad-grid-5cm)" />

            {blueprint.pieces.map((p) => (
              <g key={p.id}>
                {/* 1.5 cm Outward Seam Allowance Cutline */}
                <polygon
                  points={toPolylinePoints(p.cutOutline, p.offsetX, p.offsetY)}
                  fill="rgba(235, 230, 221, 0.35)"
                  stroke="#6C6A64"
                  strokeWidth="0.22"
                  strokeDasharray="1.1,0.7"
                />
                {/* Primary Net Seam Outline */}
                <polygon
                  points={toPolylinePoints(p.seamOutline, p.offsetX, p.offsetY)}
                  fill="rgba(255, 255, 255, 0.72)"
                  stroke="#141413"
                  strokeWidth="0.34"
                />
                {/* Waist & Contour Darts */}
                {p.darts.map((d) => (
                  <polyline
                    key={d.label}
                    points={`${(d.leftLeg.x + p.offsetX).toFixed(2)},${(d.leftLeg.y + p.offsetY).toFixed(2)} ${(d.apex.x + p.offsetX).toFixed(2)},${(d.apex.y + p.offsetY).toFixed(2)} ${(d.rightLeg.x + p.offsetX).toFixed(2)},${(d.rightLeg.y + p.offsetY).toFixed(2)}`}
                    fill="none"
                    stroke="#A33B2E"
                    strokeWidth="0.28"
                  />
                ))}
                {/* Straight or 45° Bias Grainline */}
                <line
                  x1={p.grainline[0].x + p.offsetX}
                  y1={p.grainline[0].y + p.offsetY}
                  x2={p.grainline[1].x + p.offsetX}
                  y2={p.grainline[1].y + p.offsetY}
                  stroke="#3B624C"
                  strokeWidth="0.24"
                />
                {/* Balance Notches */}
                {p.notches.map((n, idx) => (
                  <circle
                    key={`${p.id}-n-${idx}`}
                    cx={n.x + p.offsetX}
                    cy={n.y + p.offsetY}
                    r="0.48"
                    fill="#141413"
                  />
                ))}
                {/* Piece Header & Dimension Callouts */}
                <text
                  x={p.offsetX}
                  y={p.offsetY - 4.4}
                  fontFamily="monospace"
                  fontSize="2.1"
                  fontWeight="600"
                  fill="#141413"
                >
                  {p.title}
                </text>
                <text
                  x={p.offsetX}
                  y={p.offsetY - 2.6}
                  fontFamily="monospace"
                  fontSize="1.5"
                  fill="#6E6B64"
                >
                  {p.cutQuantity} · GRAIN {p.grainAngleDeg}°
                </text>
                {p.callouts.map((c) => (
                  <text
                    key={`${p.id}-${c.label}`}
                    x={c.x + p.offsetX}
                    y={c.y + p.offsetY}
                    fontFamily="monospace"
                    fontSize="1.45"
                    fill="#4A4945"
                  >
                    {c.label}
                  </text>
                ))}
              </g>
            ))}
          </svg>
        </div>

        {/* CAD Layer Legend + Export Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div
            className="font-mono"
            style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 10, color: 'var(--ink-secondary)' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Layers size={12} /> CAD LAYERS:
            </span>
            <span style={{ color: '#141413' }}>— SEAM_LINE</span>
            <span style={{ color: '#6C6A64' }}>-- CUT_LINE_15MM</span>
            <span style={{ color: '#A33B2E' }}>△ DARTS</span>
            <span style={{ color: '#3B624C' }}>↕ GRAINLINE</span>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn" onClick={handleDownloadSvg}>
              <Download size={13} />
              DOWNLOAD SVG (1:1 MM)
            </button>
            <button type="button" className="btn btn-primary" onClick={handleDownloadDxf}>
              <Download size={13} />
              DOWNLOAD DXF (AUTOCAD R12)
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="font-mono" style={{ fontSize: 10.5, color: 'var(--strain-optimal)' }}>
            ✓ {exportNotice}
          </div>
        )}
      </div>
    </div>
  );
}
