import { useMemo, useState } from 'react';
import {
  exportPatternToDxfR12,
  exportPatternToSvgMm,
  generateGarmentPatternBlueprint,
  generatePrintableTechPackHtml,
  validateDxfR12RoundTrip,
  type AnthropometricProfile,
  type FitSimulationResult,
  type GarmentSpec,
  type LengthVariant,
  type Point2D,
  type PostureMode,
  type SizeCode,
  type SustainabilityImpact,
} from '@atelier/core';
import { CheckCircle2, Download, FileText, Layers, X } from 'lucide-react';

interface Props {
  garment: GarmentSpec;
  profile: AnthropometricProfile;
  size: SizeCode;
  lengthVariant: LengthVariant;
  postureMode: PostureMode;
  simulation: FitSimulationResult | null;
  sustainability: SustainabilityImpact | null;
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
  simulation,
  sustainability,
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

  const { dxfAscii, dxfValidation } = useMemo(() => {
    const ascii = exportPatternToDxfR12(blueprint);
    return {
      dxfAscii: ascii,
      dxfValidation: validateDxfR12RoundTrip(ascii, blueprint),
    };
  }, [blueprint]);

  const handleDownloadSvg = () => {
    const svg = exportPatternToSvgMm(blueprint);
    const filename = `${garment.sku.toLowerCase()}-${size.toLowerCase()}-${postureMode}-pattern-1to1.svg`;
    triggerFileDownload(svg, filename, 'image/svg+xml;charset=utf-8');
    setExportNotice(`Exported ${filename} (${(svg.length / 1024).toFixed(1)} KB · 1:1 mm scale)`);
  };

  const handleDownloadDxf = () => {
    const filename = `${garment.sku.toLowerCase()}-${size.toLowerCase()}-${postureMode}-pattern-r12.dxf`;
    triggerFileDownload(dxfAscii, filename, 'application/dxf;charset=utf-8');
    setExportNotice(
      `Exported ${filename} (${(dxfAscii.length / 1024).toFixed(1)} KB · AutoCAD R12 AC1009 · ${dxfValidation.entityCount} verified entities)`,
    );
  };

  const handleExportTechPack = () => {
    const html = generatePrintableTechPackHtml({
      garment,
      profile,
      blueprint,
      dxfValidation,
      simulation,
      sustainability,
    });
    const filename = `${garment.sku.toLowerCase()}-${size.toLowerCase()}-techpack-print.html`;
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    if (popup) {
      popup.document.open();
      popup.document.write(html);
      popup.document.close();
      setExportNotice(`Opened printable Factory Tech Pack (${filename} · ${(html.length / 1024).toFixed(1)} KB)`);
    } else {
      triggerFileDownload(html, filename, 'text/html;charset=utf-8');
      setExportNotice(`Downloaded printable Factory Tech Pack (${filename} · ${(html.length / 1024).toFixed(1)} KB)`);
    }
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
        {/* Header + Round-Trip DXF Verified Badge */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="kicker">AAMA / ASTM D6673 FLAT PATTERN BLOCKS · ALDRICH / MÜLLER CAD</span>
              <span
                className={`strain-badge ${dxfValidation.valid ? 'strain-optimal_drape' : 'strain-critical_tension'}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <CheckCircle2 size={11} />
                {dxfValidation.valid
                  ? `AAMA DXF VERIFIED · ${dxfValidation.blockCount} BLOCKS · ${dxfValidation.insertCount} INSERTS · ${dxfValidation.notchCount} NOTCHES · Δ${dxfValidation.areaDeltaPct}%`
                  : `DXF CHECK FAILED (${dxfValidation.errors.length})`}
              </span>
            </div>
            <h2 className="editorial-title" style={{ fontSize: 28, marginTop: 6 }}>
              {garment.name}
            </h2>
            <div className="font-mono" style={{ fontSize: 10.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
              {garment.sku} · SIZE {size} · {lengthVariant.toUpperCase()} · {postureMode.toUpperCase()} · SA{' '}
              {blueprint.seamAllowanceCm} CM
              {blueprint.sleeveCapEaseCm !== null ? ` · SLEEVE CAP EASE +${blueprint.sleeveCapEaseCm} CM` : ''}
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
              {blueprint.pieces.length} BLOCKS ({dxfValidation.closedPolylineCount} CLOSED)
            </div>
          </div>
          <div>
            <div className="kicker">SEAM ALLOWANCE</div>
            <div className="font-mono" style={{ fontSize: 15, marginTop: 3 }}>
              {blueprint.seamAllowanceCm.toFixed(1)} CM (15 MM)
            </div>
          </div>
          <div>
            <div className="kicker">VERIFIED CUT AREA</div>
            <div className="font-mono" style={{ fontSize: 15, marginTop: 3 }}>
              {dxfValidation.parsedCutAreaM2.toFixed(2)} m²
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
            style={{ width: '100%', height: 'auto', maxHeight: 410, display: 'block' }}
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
                <polygon
                  points={toPolylinePoints(p.cutOutline, p.offsetX, p.offsetY)}
                  fill="rgba(235, 230, 221, 0.35)"
                  stroke="#6C6A64"
                  strokeWidth="0.22"
                  strokeDasharray="1.1,0.7"
                />
                <polygon
                  points={toPolylinePoints(p.seamOutline, p.offsetX, p.offsetY)}
                  fill="rgba(255, 255, 255, 0.72)"
                  stroke="#141413"
                  strokeWidth="0.34"
                />
                {p.darts.map((d) => (
                  <polyline
                    key={d.label}
                    points={`${(d.leftLeg.x + p.offsetX).toFixed(2)},${(d.leftLeg.y + p.offsetY).toFixed(2)} ${(d.apex.x + p.offsetX).toFixed(2)},${(d.apex.y + p.offsetY).toFixed(2)} ${(d.rightLeg.x + p.offsetX).toFixed(2)},${(d.rightLeg.y + p.offsetY).toFixed(2)}`}
                    fill="none"
                    stroke="#A33B2E"
                    strokeWidth="0.28"
                  />
                ))}
                {p.internalLines.map(([a, b], idx) => (
                  <line
                    key={`${p.id}-int-${idx}`}
                    x1={a.x + p.offsetX}
                    y1={a.y + p.offsetY}
                    x2={b.x + p.offsetX}
                    y2={b.y + p.offsetY}
                    stroke="#5A5852"
                    strokeWidth="0.18"
                    strokeDasharray="0.9,0.6"
                  />
                ))}
                <line
                  x1={p.grainline[0].x + p.offsetX}
                  y1={p.grainline[0].y + p.offsetY}
                  x2={p.grainline[1].x + p.offsetX}
                  y2={p.grainline[1].y + p.offsetY}
                  stroke="#3B624C"
                  strokeWidth="0.24"
                />
                {p.notches.map((n, idx) => (
                  <line
                    key={`${p.id}-n-${idx}`}
                    x1={n.position.x + p.offsetX}
                    y1={n.position.y + p.offsetY}
                    x2={n.inwardTip.x + p.offsetX}
                    y2={n.inwardTip.y + p.offsetY}
                    stroke="#141413"
                    strokeWidth="0.42"
                  />
                ))}
                {p.drillPoints.map((dp, idx) => (
                  <circle
                    key={`${p.id}-dp-${idx}`}
                    cx={dp.x + p.offsetX}
                    cy={dp.y + p.offsetY}
                    r="0.42"
                    fill="none"
                    stroke="#A33B2E"
                    strokeWidth="0.22"
                  />
                ))}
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
            gap: 12,
          }}
        >
          <div
            className="font-mono"
            style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 10, color: 'var(--ink-secondary)' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Layers size={12} /> AAMA D6673 ({dxfValidation.layersFound.length}/7):
            </span>
            <span style={{ color: '#141413' }}>— L14 SEW</span>
            <span style={{ color: '#6C6A64' }}>-- L1 CUT 15MM</span>
            <span style={{ color: '#141413' }}>| L4 NOTCH ({dxfValidation.notchCount})</span>
            <span style={{ color: '#A33B2E' }}>△ L8 DART / L13 DRILL</span>
            <span style={{ color: '#3B624C' }}>↕ L7 GRAIN</span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={handleExportTechPack}>
              <FileText size={13} />
              EXPORT TECH PACK (HTML/PRINT)
            </button>
            <button type="button" className="btn" onClick={handleDownloadSvg}>
              <Download size={13} />
              SVG (1:1 MM)
            </button>
            <button type="button" className="btn btn-primary" onClick={handleDownloadDxf}>
              <Download size={13} />
              DXF (AUTOCAD R12)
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
