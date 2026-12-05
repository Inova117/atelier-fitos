/**
 * ATELIER // FITOS — Drop-In Merchant Web Component SDK (<atelier-fit-button>)
 * Zero dependencies · Shadow DOM style isolation · Shopify Plus / Headless Commerce ready
 */
import { renderSdkTemplate, type FitSimResponse, type SdkBodyState } from './sdk-styles';

class AtelierFitButton extends HTMLElement {
  private shadow: ShadowRoot;
  private isOpen = false;
  private latestResult: FitSimResponse | null = null;
  private state: SdkBodyState = {
    heightCm: 174,
    chestCm: 94,
    waistCm: 76,
    hipCm: 98,
    shoulderWidthCm: 42,
    postureMode: 'standing',
  };

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });
  }

  static get observedAttributes() {
    return ['product-sku', 'api-base', 'brand'];
  }

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback() {
    this.render();
  }

  private get apiBase(): string {
    return (this.getAttribute('api-base') || window.location.origin).replace(/\/$/, '');
  }

  private get sku(): string {
    return this.getAttribute('product-sku') || 'ATL-001';
  }

  private get brand(): string {
    return this.getAttribute('brand') || 'ATELIER';
  }

  private async trackEvent(
    eventType: 'widget_open' | 'fit_simulated' | 'size_applied',
    extra?: Record<string, unknown>,
  ) {
    try {
      await fetch(`${this.apiBase}/api/merchant/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId: this.brand.toLowerCase().replace(/\s+/g, '-'),
          sku: this.sku,
          eventType,
          ...extra,
        }),
      });
    } catch {
      // non-blocking merchant telemetry
    }
  }

  private async runSimulation() {
    const resp = await fetch(`${this.apiBase}/api/fit/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: this.sku,
        postureMode: this.state.postureMode,
        profile: {
          name: 'Storefront Shopper',
          heightCm: this.state.heightCm,
          shoulderWidthCm: this.state.shoulderWidthCm,
          chestCm: this.state.chestCm,
          waistCm: this.state.waistCm,
          hipCm: this.state.hipCm,
          inseamCm: Math.round(this.state.heightCm * 0.455),
          armLengthCm: Math.round(this.state.heightCm * 0.35),
          asymmetryOffsetCm: 0,
          postureMode: this.state.postureMode,
          fitPreference: 'balanced',
          sensorySensitivity: 'standard',
          source: 'manual-tape',
          calibrationConfidence: 0.91,
        },
      }),
    });

    if (resp.ok) {
      this.latestResult = (await resp.json()) as FitSimResponse;
      await this.trackEvent('fit_simulated', {
        recommendedSize: this.latestResult.simulation.recommendedSize,
        fitScore: this.latestResult.simulation.overallFitScore,
        returnRiskDropPct: this.latestResult.sustainability.returnProbabilityDropPct,
        co2AvoidedKg: this.latestResult.sustainability.co2AvoidedKgPerOrder,
        marginSavedEur: this.latestResult.sustainability.merchantMarginProtectedEurPerOrder,
      });
      this.render();
    }
  }

  private applySize() {
    if (!this.latestResult) return;
    const size = this.latestResult.simulation.recommendedSize;
    void this.trackEvent('size_applied', {
      recommendedSize: size,
      fitScore: this.latestResult.simulation.overallFitScore,
      returnRiskDropPct: this.latestResult.sustainability.returnProbabilityDropPct,
      co2AvoidedKg: this.latestResult.sustainability.co2AvoidedKgPerOrder,
      marginSavedEur: this.latestResult.sustainability.merchantMarginProtectedEurPerOrder,
    });
    this.dispatchEvent(
      new CustomEvent('atelier:size-selected', {
        bubbles: true,
        composed: true,
        detail: {
          sku: this.sku,
          size,
          lengthVariant: this.latestResult.simulation.recommendedLength,
          fitScore: this.latestResult.simulation.overallFitScore,
          co2AvoidedKg: this.latestResult.sustainability.co2AvoidedKgPerOrder,
        },
      }),
    );
    this.isOpen = false;
    this.render();
  }

  private render() {
    this.shadow.innerHTML = renderSdkTemplate({
      sku: this.sku,
      brand: this.brand,
      isOpen: this.isOpen,
      state: this.state,
      res: this.latestResult,
    });

    this.shadow.getElementById('open-btn')?.addEventListener('click', () => {
      this.isOpen = true;
      void this.trackEvent('widget_open');
      this.render();
      if (!this.latestResult) void this.runSimulation();
    });

    this.shadow.getElementById('close-btn')?.addEventListener('click', () => {
      this.isOpen = false;
      this.render();
    });

    this.shadow.getElementById('backdrop')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'backdrop') {
        this.isOpen = false;
        this.render();
      }
    });

    const bindNum = (
      id: string,
      key: 'heightCm' | 'shoulderWidthCm' | 'chestCm' | 'waistCm' | 'hipCm',
    ) => {
      const el = this.shadow.getElementById(id) as HTMLInputElement | null;
      el?.addEventListener('change', () => {
        const val = Number(el.value);
        if (!Number.isNaN(val) && val > 20) this.state[key] = val;
      });
    };
    bindNum('in-height', 'heightCm');
    bindNum('in-shoulder', 'shoulderWidthCm');
    bindNum('in-chest', 'chestCm');
    bindNum('in-waist', 'waistCm');
    bindNum('in-hip', 'hipCm');

    const postureEl = this.shadow.getElementById('in-posture') as HTMLSelectElement | null;
    postureEl?.addEventListener('change', () => {
      this.state.postureMode = postureEl.value as 'standing' | 'seated';
    });

    this.shadow.getElementById('sim-btn')?.addEventListener('click', () => void this.runSimulation());
    this.shadow.getElementById('apply-btn')?.addEventListener('click', () => this.applySize());
  }
}

if (typeof window !== 'undefined' && !customElements.get('atelier-fit-button')) {
  customElements.define('atelier-fit-button', AtelierFitButton);
}
