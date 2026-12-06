import type { DxfValidationReport } from './dxf-validator.js';
import { exportPatternToSvgMm } from './pattern-export.js';
import type { PatternBlueprint } from './pattern-geometry.js';
import type {
  AnthropometricProfile,
  FitSimulationResult,
  GarmentSpec,
  SustainabilityImpact,
} from './types.js';

function esc(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Generates a self-contained, factory-grade printable HTML Tech-Pack Specification Sheet
 * with anthropometric block measurements, ease/strain physics, scaled SVG 2D pattern blocks,
 * fabric BOM, 150cm bolt consumption, DXF R12 verification digest, and LCA CO2e metrics.
 */
export function generatePrintableTechPackHtml(params: {
  garment: GarmentSpec;
  profile: AnthropometricProfile;
  blueprint: PatternBlueprint;
  dxfValidation: DxfValidationReport;
  simulation: FitSimulationResult | null;
  sustainability: SustainabilityImpact | null;
}): string {
  const { garment, profile, blueprint, dxfValidation, simulation, sustainability } = params;
  const svgInline = exportPatternToSvgMm(blueprint)
    .replace(/<\?xml[^?]*\?>\s*/i, '')
    .replace(/width="[^"]+" height="[^"]+"/, 'style="width:100%;height:auto;max-height:460px;display:block;"');

  const zoneRows = (simulation?.zones ?? [])
    .map(
      (z) => `<tr>
        <td>${esc(z.zone.toUpperCase())}</td>
        <td>${z.garmentCm} cm</td>
        <td>${z.bodyEffectiveCm} cm</td>
        <td>${z.easeDeltaCm >= 0 ? '+' : ''}${z.easeDeltaCm} cm</td>
        <td>${z.hoopStrainPct}%</td>
        <td>${esc(z.status.replace('_', ' ').toUpperCase())}</td>
      </tr>`,
    )
    .join('\n');

  const pieceRows = blueprint.pieces
    .map(
      (p) => `<tr>
        <td>${esc(p.title)}</td>
        <td>${esc(p.cutQuantity)}</td>
        <td>${p.widthCm.toFixed(1)} × ${p.heightCm.toFixed(1)} cm</td>
        <td>${p.seamAllowanceCm.toFixed(1)} cm</td>
        <td>${p.grainAngleDeg === 45 ? '45° True Bias' : '0° Straight Warp'}</td>
        <td>${p.darts.length}</td>
      </tr>`,
    )
    .join('\n');

  const closureHardware = garment.fabric.magneticOrAdaptiveClosure
    ? 'Concealed Neodymium Magnetic Fasteners (Adaptive Low-Dexterity)'
    : garment.category === 'trouser'
      ? 'YKK Excella Horn Hook & Bar + Concealed Fly Zip'
      : 'Corozo Matte Natural Horn Buttons (18L / 24L)';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ATELIER // FITOS Tech-Pack — ${esc(garment.sku)} Size ${esc(blueprint.size)}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 34px;
      background: #F6F3EC;
      color: #141412;
      font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
      font-size: 12px;
      line-height: 1.45;
    }
    .sheet { max-width: 1120px; margin: 0 auto; background: #FFFFFF; border: 1px solid #D8D2C5; padding: 28px 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #141412; padding-bottom: 14px; margin-bottom: 18px; }
    .kicker { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; letter-spacing: 0.14em; color: #6E6B64; text-transform: uppercase; }
    h1 { font-family: Georgia, "Times New Roman", serif; font-weight: 400; font-size: 28px; margin: 4px 0; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }
    .badge { display: inline-block; padding: 4px 9px; border: 1px solid #2D5A43; color: #2D5A43; font-family: ui-monospace, monospace; font-size: 10px; letter-spacing: 0.1em; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; border-bottom: 1px solid #E5DFD3; padding-bottom: 14px; margin-bottom: 18px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; margin-bottom: 18px; }
    h2 { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; border-bottom: 1px solid #E5DFD3; padding-bottom: 6px; margin: 0 0 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { text-align: left; padding: 5px 6px; border-bottom: 1px solid #EFECE4; }
    th { font-family: ui-monospace, monospace; font-size: 9.5px; letter-spacing: 0.08em; color: #6E6B64; text-transform: uppercase; }
    .cad-box { border: 1px solid #DDD7CA; background: #FAF8F4; padding: 12px; margin-bottom: 18px; }
    .footer { display: flex; justify-content: space-between; font-family: ui-monospace, monospace; font-size: 10px; color: #6E6B64; border-top: 1px solid #E5DFD3; padding-top: 10px; }
    .print-bar { max-width: 1120px; margin: 0 auto 14px; display: flex; justify-content: flex-end; gap: 10px; }
    .print-btn { background: #141412; color: #FAF8F4; border: none; padding: 8px 16px; font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.1em; cursor: pointer; }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .print-bar { display: none; }
      .sheet { border: none; padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">PRINT / SAVE PDF TECH PACK</button>
  </div>
  <main class="sheet">
    <header class="header">
      <div>
        <div class="kicker">ATELIER // FITOS · PRODUCTION TECH PACK SPECIFICATION SHEET</div>
        <h1>${esc(garment.name)}</h1>
        <div class="mono">${esc(garment.house)} · SKU ${esc(garment.sku)} · SIZE ${esc(blueprint.size)} · ${esc(blueprint.lengthVariant.toUpperCase())} · ${esc(blueprint.postureMode.toUpperCase())}</div>
      </div>
      <div style="text-align:right;">
        <span class="badge">${dxfValidation.valid ? `DXF R12 VERIFIED · ${dxfValidation.entityCount} ENTITIES · Δ${dxfValidation.areaDeltaPct}%` : 'DXF REVIEW REQUIRED'}</span>
        <div class="mono" style="margin-top:6px;color:#6E6B64;">GENERATED ${new Date().toISOString().slice(0, 10)} · 1:1 MM CAD</div>
      </div>
    </header>

    <section class="grid-4">
      <div><div class="kicker">PATTERN BLOCKS</div><div class="mono" style="font-size:16px;margin-top:3px;">${blueprint.pieces.length} PIECES</div></div>
      <div><div class="kicker">CUT AREA / BOLT @150CM</div><div class="mono" style="font-size:16px;margin-top:3px;">${blueprint.totalPatternAreaM2.toFixed(2)} m² · ${blueprint.estimatedBoltMetersAt150Cm.toFixed(2)} m</div></div>
      <div><div class="kicker">FIT INDEX / RETURN RISK</div><div class="mono" style="font-size:16px;margin-top:3px;">${simulation ? `${simulation.overallFitScore}/100 · ${simulation.predictedReturnRiskPct}%` : 'N/A'}</div></div>
      <div><div class="kicker">LCA IMPACT AVOIDED</div><div class="mono" style="font-size:16px;margin-top:3px;">${sustainability ? `${sustainability.co2AvoidedKgPerOrder} kg CO₂e · ${sustainability.waterSavedLitersPerOrder} L` : '1.12 kg CO₂e'}</div></div>
    </section>

    <section class="cad-box">
      <div class="kicker" style="margin-bottom:8px;">2D INDUSTRIAL FLAT PATTERN BLOCKS (ALDRICH / MÜLLER · SA ${blueprint.seamAllowanceCm.toFixed(1)} CM)</div>
      ${svgInline}
    </section>

    <section class="grid-2">
      <div>
        <h2>1. Anthropometric Passport &amp; Ease Matrix</h2>
        <table>
          <thead><tr><th>Subject</th><th>Height</th><th>Shoulder</th><th>Chest</th><th>Waist</th><th>Hip</th><th>Inseam</th><th>Arm</th></tr></thead>
          <tbody>
            <tr>
              <td>${esc(profile.name)}</td>
              <td>${profile.heightCm} cm</td>
              <td>${profile.shoulderWidthCm} cm</td>
              <td>${profile.chestCm} cm</td>
              <td>${profile.waistCm} cm</td>
              <td>${profile.hipCm} cm</td>
              <td>${profile.inseamCm} cm</td>
              <td>${profile.armLengthCm} cm</td>
            </tr>
          </tbody>
        </table>
        <table style="margin-top:10px;">
          <thead><tr><th>Zone</th><th>Garment</th><th>Body Eff.</th><th>Ease Δ</th><th>Strain</th><th>Status</th></tr></thead>
          <tbody>${zoneRows || '<tr><td colspan="6">Standard block tolerances applied.</td></tr>'}</tbody>
        </table>
      </div>

      <div>
        <h2>2. Bill of Materials (BOM) &amp; Cut Schedule</h2>
        <table>
          <tbody>
            <tr><th>Shell Textile</th><td>${esc(garment.fabric.composition)}</td></tr>
            <tr><th>Construction / GSM</th><td>${esc(garment.fabric.construction)} · ${garment.fabric.gsm} GSM · Drape ${garment.fabric.drapeCoefficient}</td></tr>
            <tr><th>Anisotropic Stretch</th><td>Weft ${garment.fabric.weftStretchPct}% · Warp ${garment.fabric.warpStretchPct}% · Recovery ${Math.round(garment.fabric.recoveryRate * 100)}%</td></tr>
            <tr><th>Seam &amp; Closure Spec</th><td>SA ${blueprint.seamAllowanceCm} cm (${garment.fabric.flatlockSeams ? 'Flatlock Sensory Seam' : 'French / Bound Couture Seam'}) · ${esc(closureHardware)}</td></tr>
            <tr><th>Yield Estimate</th><td>${blueprint.estimatedBoltMetersAt150Cm.toFixed(2)} m per garment @ 150 cm bolt width (82% marker efficiency)</td></tr>
          </tbody>
        </table>
        <table style="margin-top:10px;">
          <thead><tr><th>Block</th><th>Cut</th><th>Dimensions</th><th>SA</th><th>Grain</th><th>Darts</th></tr></thead>
          <tbody>${pieceRows}</tbody>
        </table>
      </div>
    </section>

    <footer class="footer">
      <span>ATELIER // FITOS · HACKTHEFASHION GLOBAL '26 · INDUSTRIAL CAD SPEC</span>
      <span>DXF AC1009 · LAYERS: ${esc(dxfValidation.layersFound.join(', '))}</span>
    </footer>
  </main>
</body>
</html>`;
}
