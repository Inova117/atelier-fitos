import { useEffect, useRef, useState } from 'react';
import { SIZE_ORDER, type GarmentSpec, type SizeCode } from '@atelier/core';
import { Check, Code2, Copy, ExternalLink, ShoppingBag } from 'lucide-react';
import { api, type MerchantAnalytics } from '../lib/api';
import { GarmentArtwork } from './GarmentArtwork';
import { MerchantRoiPanel } from './merchant/MerchantRoiPanel';

interface Props {
  catalog: GarmentSpec[];
  selectedGarment: GarmentSpec;
  onSelectGarment: (g: GarmentSpec) => void;
}

export function MerchantSdkStudio({ catalog, selectedGarment, onSelectGarment }: Props) {
  const widgetHostRef = useRef<HTMLDivElement>(null);
  const [pdpSize, setPdpSize] = useState<SizeCode>('M');
  const [sdkLoaded, setSdkLoaded] = useState(false);
  const [lastSdkEvent, setLastSdkEvent] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [analytics, setAnalytics] = useState<MerchantAnalytics | null>(null);

  const refreshAnalytics = async () => {
    try {
      const res = await api.getMerchantAnalytics();
      setAnalytics(res.analytics);
    } catch {
      // non-blocking telemetry refresh
    }
  };

  useEffect(() => {
    void refreshAnalytics();
  }, []);

  useEffect(() => {
    if (customElements.get('atelier-fit-button')) {
      setSdkLoaded(true);
      return;
    }
    const script = document.createElement('script');
    script.src = '/sdk/atelier-fit-sdk.js';
    script.async = true;
    script.onload = () => setSdkLoaded(true);
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    const host = widgetHostRef.current;
    if (!host || !sdkLoaded) return;

    host.innerHTML = '';
    const el = document.createElement('atelier-fit-button');
    el.setAttribute('product-sku', selectedGarment.sku);
    el.setAttribute('api-base', window.location.origin);
    el.setAttribute('brand', selectedGarment.house);

    const onSizeSelected = (ev: Event) => {
      const detail = (ev as CustomEvent<{ size: SizeCode; fitScore: number; co2AvoidedKg: number }>).detail;
      if (detail?.size) {
        setPdpSize(detail.size);
        setLastSdkEvent(
          `Shadow DOM SDK applied Size ${detail.size} (Fit Score ${detail.fitScore}/100 · Saves ${detail.co2AvoidedKg} kg CO₂e)`,
        );
        void refreshAnalytics();
      }
    };

    el.addEventListener('atelier:size-selected', onSizeSelected);
    host.appendChild(el);
    return () => el.removeEventListener('atelier:size-selected', onSizeSelected);
  }, [sdkLoaded, selectedGarment.sku, selectedGarment.house]);

  const handleProtectedCheckout = async () => {
    await api.postMerchantEvent({
      merchantId: 'pdp-sandbox',
      sku: selectedGarment.sku,
      eventType: 'checkout_protected',
      recommendedSize: pdpSize,
      fitScore: 92,
      returnRiskDropPct: 8.6,
      co2AvoidedKg: 0.073,
      marginSavedEur: 1.59,
    });
    setLastSdkEvent(`Order recorded in SQLite: ${selectedGarment.sku} Size ${pdpSize} protected (0.073 kg logistics CO₂e scenario est.).`);
    await refreshAnalytics();
  };

  const handleLoadSampleSession = async () => {
    const res = await api.seedSampleMerchantEvents();
    setAnalytics(res.analytics);
    setLastSdkEvent(`Loaded ${res.inserted} labeled sample merchant events for demonstration.`);
  };

  const embedSnippet = `<!-- 1. Include ATELIER // FITOS Shadow DOM SDK (11.2 KB) -->
<script src="https://atelier-fitos.yourdomain.com/sdk/atelier-fit-sdk.js" defer></script>

<!-- 2. Drop onto any Shopify Plus, Farfetch, or Headless PDP -->
<atelier-fit-button
  product-sku="${selectedGarment.sku}"
  api-base="https://atelier-fitos.yourdomain.com"
  brand="${selectedGarment.house}"
></atelier-fit-button>

<script>
  document.addEventListener('atelier:size-selected', (e) => {
    window.storefront?.selectVariantSize(e.detail.size, e.detail.fitScore);
  });
</script>`;

  const copySnippet = () => {
    navigator.clipboard?.writeText(embedSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="kpi-strip">
        <div className="kpi-cell">
          <div className="kicker">LIVE SDK EVENTS (SQLITE)</div>
          <div className="kpi-value">{analytics?.totalEvents ?? 0}</div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            {analytics?.sizesApplied ?? 0} SIZES APPLIED · {analytics?.tryOnsCompleted ?? 0} TRY-ONS
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">AVG VERIFIED FIT SCORE</div>
          <div className="kpi-value" style={{ color: 'var(--strain-optimal)' }}>
            {(analytics?.totalEvents ?? 0) > 0 ? `${analytics?.averageFitScore ?? 0}/100` : '—'}
          </div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            {(analytics?.totalEvents ?? 0) > 0 ? 'LIVE SESSION AVERAGE' : 'AWAITING FIRST SDK EVENT'}
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">CO₂E AVOIDED (LIVE LEDGER)</div>
          <div className="kpi-value">{analytics?.totalCo2AvoidedKg ?? 0} kg</div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            LCA REVERSE-LOGISTICS MODEL
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kicker">MERCHANT MARGIN PROTECTED</div>
          <div className="kpi-value">€{analytics?.totalMarginSavedEur ?? 0}</div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            LIVE SESSION ACCUMULATION
          </div>
        </div>
      </div>

      <div className="two-col">
        <section className="panel">
          {/* Clean 2-Level Editorial Header: Row 1 Title + Compact Action · Row 2 Full-Width Garment Select */}
          <div className="panel-header" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div className="kicker">LIVE SHOPIFY PLUS / HEADLESS PDP SANDBOX</div>
                <h2 className="editorial-title" style={{ fontSize: 23, marginTop: 2 }}>
                  Live &lt;atelier-fit-button&gt; Web Component Demo
                </h2>
              </div>
              <a
                href={`/storefront-demo?sku=${encodeURIComponent(selectedGarment.sku)}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-primary"
                style={{ textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                <ExternalLink size={11} /> Live /storefront-demo
              </a>
            </div>

            <select
              aria-label="Select garment for storefront sandbox"
              value={selectedGarment.sku}
              onChange={(e) => {
                const g = catalog.find((x) => x.sku === e.target.value);
                if (g) onSelectGarment(g);
              }}
              style={{
                width: '100%',
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-hairline)',
                padding: '7px 10px',
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
              }}
            >
              {catalog.map((g) => (
                <option key={g.sku} value={g.sku}>
                  {g.sku} — {g.name} ({g.house})
                </option>
              ))}
            </select>
          </div>

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                border: '1px solid var(--border-strong)',
                background: '#FFFFFF',
                padding: 20,
                display: 'grid',
                gridTemplateColumns: '140px 1fr',
                gap: 20,
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  background: '#F5F2EB',
                  border: '1px solid var(--border-hairline)',
                  height: 190,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <GarmentArtwork garment={selectedGarment} size={92} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="kicker">
                  {selectedGarment.house} · {selectedGarment.seasonLabel}
                </div>
                <div className="font-editorial" style={{ fontSize: 25, lineHeight: 1.05 }}>
                  {selectedGarment.name}
                </div>
                <div className="font-mono" style={{ fontSize: 15 }}>
                  €{selectedGarment.priceEur}.00 EUR
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  {selectedGarment.fabric.composition}
                </div>

                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {SIZE_ORDER.slice(0, 7).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`size-btn ${pdpSize === sz ? 'active' : ''}`}
                      style={{ width: 38 }}
                      onClick={() => setPdpSize(sz)}
                    >
                      {sz}
                    </button>
                  ))}
                </div>

                <div ref={widgetHostRef} style={{ marginTop: 4 }} />

                <button type="button" className="btn" style={{ marginTop: 2 }} onClick={() => void handleProtectedCheckout()}>
                  <ShoppingBag size={13} /> ADD SIZE {pdpSize} TO BAG (SIMULATE PROTECTED ORDER)
                </button>
              </div>
            </div>

            <div aria-live="polite">
              {lastSdkEvent && (
                <div
                  className="panel-inset"
                  style={{
                    padding: '10px 12px',
                    fontSize: 12,
                    color: 'var(--strain-optimal)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Check size={14} />
                  <span>{lastSdkEvent}</span>
                </div>
              )}
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="kicker" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Code2 size={12} /> 2-LINE MERCHANT INTEGRATION SNIPPET
                </span>
                <button type="button" className="btn btn-sm" onClick={copySnippet}>
                  {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? 'COPIED' : 'COPY HTML'}
                </button>
              </div>
              <pre className="code-block" style={{ margin: 0 }}>
                <code>{embedSnippet}</code>
              </pre>
            </div>
          </div>
        </section>

        <MerchantRoiPanel analytics={analytics} onLoadSampleSession={() => void handleLoadSampleSession()} />
      </div>
    </div>
  );
}
