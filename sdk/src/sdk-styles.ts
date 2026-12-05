export interface ZoneFit {
  zone: string;
  easeDeltaCm: number;
  hoopStrainPct: number;
  status: 'optimal_drape' | 'oversized_excess' | 'snug_stretch' | 'critical_tension';
  biomechanicalNote: string;
}

export interface FitSimResponse {
  garment: {
    sku: string;
    name: string;
    house: string;
    fabric: { composition: string; weftStretchPct: number };
  };
  simulation: {
    size: string;
    recommendedSize: string;
    recommendedLength: string;
    overallFitScore: number;
    summary: string;
    predictedReturnRiskPct: number;
    baselineReturnRiskPct: number;
    zones: ZoneFit[];
  };
  sustainability: {
    returnProbabilityDropPct: number;
    co2AvoidedKgPerOrder: number;
    waterSavedLitersPerOrder: number;
    merchantMarginProtectedEurPerOrder: number;
  };
}

export interface SdkBodyState {
  heightCm: number;
  chestCm: number;
  waistCm: number;
  hipCm: number;
  shoulderWidthCm: number;
  postureMode: 'standing' | 'seated';
}

export const SDK_STYLES = `
  :host {
    display: inline-block;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    color: #141412;
  }
  .trigger {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    background: #141412;
    color: #F5F2EB;
    border: 1px solid #141412;
    padding: 11px 18px;
    font-size: 11px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    cursor: pointer;
    transition: background 0.18s ease, color 0.18s ease;
  }
  .trigger:hover { background: #FAF8F4; color: #141412; }
  .trigger:focus-visible, .btn-primary:focus-visible, .btn-secondary:focus-visible, .close:focus-visible {
    outline: 1.5px solid #181817;
    outline-offset: 2px;
  }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: #6B9E7E; }
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(20, 20, 18, 0.56);
    backdrop-filter: blur(4px);
    z-index: 999999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }
  .modal {
    width: 100%;
    max-width: 540px;
    background: #F5F2EB;
    border: 1px solid rgba(20, 20, 18, 0.25);
    color: #141412;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.22);
    overflow: hidden;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid rgba(20, 20, 18, 0.14);
    background: #FAF8F4;
  }
  .kicker {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #6B675E;
  }
  .title { font-family: 'Cormorant Garamond', Georgia, serif; font-size: 22px; font-weight: 500; margin: 2px 0 0; }
  .close { background: transparent; border: 1px solid rgba(20, 20, 18, 0.2); width: 30px; height: 30px; cursor: pointer; font-size: 15px; color: #141412; }
  .body { padding: 20px; max-height: 78vh; overflow-y: auto; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 14px; }
  label { display: flex; flex-direction: column; gap: 4px; font-family: 'JetBrains Mono', monospace; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #52504A; }
  input, select { background: #FAF8F4; border: 1px solid rgba(20, 20, 18, 0.2); padding: 8px 9px; font-family: 'JetBrains Mono', monospace; font-size: 12px; color: #141412; }
  .actions { display: flex; gap: 10px; margin-top: 12px; }
  .btn-primary { flex: 1; background: #141412; color: #F5F2EB; border: 1px solid #141412; padding: 11px 14px; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; cursor: pointer; }
  .btn-secondary { background: #FAF8F4; color: #141412; border: 1px solid rgba(20, 20, 18, 0.26); padding: 11px 14px; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; cursor: pointer; }
  .result { margin-top: 16px; border: 1px solid rgba(20, 20, 18, 0.16); background: #FAF8F4; padding: 16px; }
  .rec-row { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(20, 20, 18, 0.12); padding-bottom: 10px; margin-bottom: 10px; }
  .rec-size { font-family: 'Cormorant Garamond', Georgia, serif; font-size: 32px; line-height: 1; }
  .score { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: #3B624C; }
  .zone { display: flex; justify-content: space-between; align-items: center; padding: 5px 0; font-size: 12px; border-bottom: 1px dashed rgba(20, 20, 18, 0.1); }
  .badge { font-family: 'JetBrains Mono', monospace; font-size: 10px; padding: 2px 6px; text-transform: uppercase; }
  .optimal_drape { background: rgba(59, 98, 76, 0.14); color: #2D4E3B; }
  .snug_stretch { background: rgba(176, 116, 43, 0.15); color: #8A561B; }
  .oversized_excess { background: rgba(78, 103, 125, 0.15); color: #394E61; }
  .critical_tension { background: rgba(166, 56, 46, 0.15); color: #8F2C23; }
  .impact { margin-top: 10px; font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #3B624C; }
`;

export function renderSdkTemplate(params: {
  sku: string;
  brand: string;
  isOpen: boolean;
  state: SdkBodyState;
  res: FitSimResponse | null;
}): string {
  const { sku, brand, isOpen, state, res } = params;
  return `
    <style>${SDK_STYLES}</style>
    <button class="trigger" id="open-btn" type="button">
      <span class="dot"></span>
      <span>ATELIER FIT PHYSICS · FIND EXACT SIZE</span>
    </button>
    ${
      isOpen
        ? `
      <div class="backdrop" id="backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-label="${brand} Precision Fit Passport">
          <div class="head">
            <div>
              <div class="kicker">ATELIER // FITOS EMBED SDK · ${sku}</div>
              <div class="title">${brand} Precision Fit Passport</div>
            </div>
            <button class="close" id="close-btn" type="button" aria-label="Close">×</button>
          </div>
          <div class="body">
            <div class="grid">
              <label>Height (cm)<input id="in-height" type="number" value="${state.heightCm}" /></label>
              <label>Shoulder (cm)<input id="in-shoulder" type="number" value="${state.shoulderWidthCm}" /></label>
              <label>Chest (cm)<input id="in-chest" type="number" value="${state.chestCm}" /></label>
              <label>Waist (cm)<input id="in-waist" type="number" value="${state.waistCm}" /></label>
              <label>Hip (cm)<input id="in-hip" type="number" value="${state.hipCm}" /></label>
              <label>Posture Mode
                <select id="in-posture">
                  <option value="standing" ${state.postureMode === 'standing' ? 'selected' : ''}>Standing</option>
                  <option value="seated" ${state.postureMode === 'seated' ? 'selected' : ''}>Seated / Adaptive</option>
                </select>
              </label>
            </div>
            <div class="actions">
              <button class="btn-primary" id="sim-btn" type="button">Compute Anisotropic Fit</button>
              ${res ? `<button class="btn-secondary" id="apply-btn" type="button">Apply Size ${res.simulation.recommendedSize}</button>` : ''}
            </div>
            ${
              res
                ? `
              <div class="result" aria-live="polite">
                <div class="rec-row">
                  <div>
                    <div class="kicker">OPTIMAL SIZE & LENGTH</div>
                    <div class="rec-size">${res.simulation.recommendedSize} · ${res.simulation.recommendedLength.toUpperCase()}</div>
                  </div>
                  <div class="score">FIT SCORE ${res.simulation.overallFitScore}/100</div>
                </div>
                <p style="font-size:12px;line-height:1.5;margin:0 0 10px;color:#3A3833;">${res.simulation.summary}</p>
                ${res.simulation.zones
                  .map(
                    (z) => `
                  <div class="zone">
                    <span style="text-transform:uppercase;font-family:monospace;font-size:11px;">${z.zone} (${z.easeDeltaCm >= 0 ? '+' : ''}${z.easeDeltaCm} cm)</span>
                    <span class="badge ${z.status}">${z.status.replace('_', ' ')}</span>
                  </div>
                `,
                  )
                  .join('')}
                <div class="impact">
                  Return risk ${res.simulation.baselineReturnRiskPct}% → ${res.simulation.predictedReturnRiskPct}% · Saves ${res.sustainability.co2AvoidedKgPerOrder} kg CO₂e & ${res.sustainability.waterSavedLitersPerOrder} L water
                </div>
              </div>
            `
                : ''
            }
          </div>
        </div>
      </div>
    `
        : ''
    }
  `;
}
