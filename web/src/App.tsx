import type React from 'react';
import { lazy, Suspense, useEffect, useState } from 'react';
import {
  analyzeSkinColorimetry,
  type AnthropometricProfile,
  type GarmentSpec,
  type PostureMode,
} from '@atelier/core';
import { Accessibility, Compass, KeyRound, Layers, Ruler, Store, X } from 'lucide-react';
import { api, type HealthResponse, type ProfileWithColorimetry } from './lib/api';
import { AtelierGuidedTour } from './components/AtelierGuidedTour';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FittingRoomStudio } from './components/FittingRoomStudio';

const WardrobeStudio = lazy(() =>
  import('./components/WardrobeStudio').then((m) => ({ default: m.WardrobeStudio })),
);
const InclusiveLabPanel = lazy(() =>
  import('./components/InclusiveLabPanel').then((m) => ({ default: m.InclusiveLabPanel })),
);
const MerchantSdkStudio = lazy(() =>
  import('./components/MerchantSdkStudio').then((m) => ({ default: m.MerchantSdkStudio })),
);

type StudioTab = 'fitting' | 'wardrobe' | 'inclusive' | 'merchant';

function resolveInitialTab(): StudioTab {
  if (typeof window === 'undefined') return 'fitting';
  const q = new URLSearchParams(window.location.search).get('tab');
  if (q === 'wardrobe' || q === 'inclusive' || q === 'merchant') return q;
  return 'fitting';
}

export function App() {
  const [tab, setTab] = useState<StudioTab>(resolveInitialTab);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [catalog, setCatalog] = useState<GarmentSpec[]>([]);
  const [profiles, setProfiles] = useState<ProfileWithColorimetry[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>('');
  const [selectedGarment, setSelectedGarment] = useState<GarmentSpec | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [byokKey, setByokKey] = useState('');
  const [showByokModal, setShowByokModal] = useState(false);
  const [showTour, setShowTour] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('tour') === '1';
  });
  const [tourPostureCmd, setTourPostureCmd] = useState<{ mode: PostureMode; seq: number } | null>(null);
  const [tourImpulseSeq, setTourImpulseSeq] = useState(0);
  const [tourOpenPatternSeq, setTourOpenPatternSeq] = useState(0);

  const loadBootstrap = async (overrideKey?: string) => {
    try {
      const [h, cat, prof] = await Promise.all([
        api.getHealth(overrideKey ?? byokKey),
        api.getCatalog(),
        api.getProfiles(),
      ]);
      setHealth(h);
      setCatalog(cat.items);
      setProfiles(prof.profiles);
      if (cat.items.length > 0 && !selectedGarment) {
        const requestedSku =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('sku')?.toUpperCase()
            : null;
        const matched = requestedSku
          ? cat.items.find((g) => g.sku.toUpperCase() === requestedSku)
          : undefined;
        setSelectedGarment(matched ?? cat.items[0]);
      }
      if (prof.profiles.length > 0 && !activeProfileId) {
        setActiveProfileId(prof.profiles[0].id);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to ATELIER // FITOS API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBootstrap();
  }, []);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null;

  const handleProfileUpdatedInMemory = (updated: AnthropometricProfile) => {
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === updated.id
          ? {
              ...updated,
              colorimetry: updated.skinHex ? analyzeSkinColorimetry(updated.skinHex) : null,
            }
          : p,
      ),
    );
  };

  const handleGarmentImported = (garment: GarmentSpec) => {
    setCatalog((prev) => [garment, ...prev.filter((g) => g.sku !== garment.sku)]);
    setSelectedGarment(garment);
  };

  const handleSaveByok = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = await api.getHealth(byokKey);
    setHealth(h);
    setShowByokModal(false);
  };

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="brand-mark">
          <h1 className="brand-word" style={{ margin: 0 }}>ATELIER</h1>
          <span className="brand-sub">{'// FITOS · COMPUTATIONAL TAILORING OS'}</span>
        </div>

        <nav aria-label="Studio navigation" style={{ height: '100%' }}>
          <div className="nav-tabs" role="tablist" aria-label="Studio tabs">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'fitting'}
              className={`nav-tab ${tab === 'fitting' ? 'active' : ''}`}
              onClick={() => setTab('fitting')}
            >
              <Ruler size={12} /> Fitting Studio
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'wardrobe'}
              className={`nav-tab ${tab === 'wardrobe' ? 'active' : ''}`}
              onClick={() => setTab('wardrobe')}
            >
              <Layers size={12} /> Digital Closet
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'inclusive'}
              className={`nav-tab ${tab === 'inclusive' ? 'active' : ''}`}
              onClick={() => setTab('inclusive')}
            >
              <Accessibility size={12} /> Adaptive &amp; Inclusive
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'merchant'}
              className={`nav-tab ${tab === 'merchant' ? 'active' : ''}`}
              onClick={() => setTab('merchant')}
            >
              <Store size={12} /> Merchant SDK &amp; ROI
            </button>
          </div>
        </nav>

        <div className="nav-right" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            type="button"
            className="editorial-text-action"
            onClick={() => setShowTour((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              color: showTour ? 'var(--ink-primary)' : undefined,
              borderBottomColor: showTour ? 'var(--ink-primary)' : undefined,
            }}
          >
            <Compass size={11} />
            GUIDED TOUR
          </button>
          <button
            type="button"
            className="status-pill"
            onClick={() => setShowByokModal(true)}
            title="Configure Clothsy AI Virtual Try-On API Key"
          >
            <span className={`status-dot ${health?.clothsyLiveConfigured ? '' : 'local'}`} />
            <span>
              {health?.clothsyLiveConfigured ? 'CLOTHSY VTON LIVE' : 'PHYSICS ENGINE · BYOK'}
            </span>
            <KeyRound size={11} />
          </button>
        </div>
      </header>

      <main className="main-container">
        {loading && (
          <div style={{ padding: 56, textAlign: 'center' }}>
            <div className="kicker">{'INITIALIZING ATELIER // FITOS'}</div>
            <p className="font-editorial" style={{ fontSize: 26, margin: '8px 0 0' }}>
              Calibrating couture archive &amp; anisotropic physics...
            </p>
          </div>
        )}

        {error && !loading && (
          <div className="panel" style={{ padding: 28, borderColor: 'var(--strain-critical)' }}>
            <div className="kicker" style={{ color: 'var(--strain-critical)' }}>
              API CONNECTION ERROR
            </div>
            <p style={{ margin: '8px 0 12px' }}>{error}</p>
            <button type="button" className="btn btn-primary" onClick={() => void loadBootstrap()}>
              RETRY CONNECTION
            </button>
          </div>
        )}

        {!loading && !error && activeProfile && selectedGarment && (
          <ErrorBoundary fallbackTitle="ATELIER STUDIO">
            <Suspense
              fallback={
                <div style={{ padding: 56, textAlign: 'center' }}>
                  <div className="kicker">LOADING STUDIO MODULE...</div>
                </div>
              }
            >
              {tab === 'fitting' && (
                <FittingRoomStudio
                  catalog={catalog}
                  profiles={profiles}
                  activeProfile={activeProfile}
                  selectedGarment={selectedGarment}
                  byokClothsyKey={byokKey}
                  clothsyLiveConfigured={Boolean(health?.clothsyLiveConfigured)}
                  onSelectGarment={setSelectedGarment}
                  onGarmentImported={handleGarmentImported}
                  onSelectProfile={setActiveProfileId}
                  onProfileUpdated={handleProfileUpdatedInMemory}
                  onOpenByokModal={() => setShowByokModal(true)}
                  tourPostureCmd={tourPostureCmd}
                  tourImpulseSeq={tourImpulseSeq}
                  tourOpenPatternSeq={tourOpenPatternSeq}
                />
              )}

              {tab === 'wardrobe' && (
                <WardrobeStudio
                  catalog={catalog}
                  selectedGarment={selectedGarment}
                  activeProfileId={activeProfile.id}
                  activePostureMode={activeProfile.postureMode}
                  onSelectGarment={setSelectedGarment}
                />
              )}

              {tab === 'inclusive' && (
                <InclusiveLabPanel
                  catalog={catalog}
                  activeProfile={activeProfile}
                  selectedGarment={selectedGarment}
                  onSelectGarment={setSelectedGarment}
                  onProfileSaved={handleProfileUpdatedInMemory}
                />
              )}

              {tab === 'merchant' && (
                <MerchantSdkStudio
                  catalog={catalog}
                  selectedGarment={selectedGarment}
                  onSelectGarment={setSelectedGarment}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        )}
      </main>

      {showTour && selectedGarment && (
        <AtelierGuidedTour
          selectedSku={selectedGarment.sku}
          onNavigateTab={setTab}
          onSelectSku={(sku) => {
            const found = catalog.find((g) => g.sku.toUpperCase() === sku.toUpperCase());
            if (found) setSelectedGarment(found);
          }}
          onSetPosture={(mode) => setTourPostureCmd((prev) => ({ mode, seq: (prev?.seq ?? 0) + 1 }))}
          onTriggerImpulse={() => setTourImpulseSeq((s) => s + 1)}
          onOpenPatternCad={() => setTourOpenPatternSeq((s) => s + 1)}
          onClose={() => setShowTour(false)}
        />
      )}

      {showByokModal && (
        <div className="modal-backdrop" onClick={() => setShowByokModal(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header" style={{ background: 'var(--bg-surface)' }}>
              <div>
                <div className="kicker">CLOTHSY AI (FABRICVTON) · SERVER PROXY CONFIG</div>
                <h3 className="editorial-title" style={{ fontSize: 22, marginTop: 2 }}>
                  Bring Your Own Clothsy API Key
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowByokModal(false)}
                aria-label="Close modal"
              >
                <X size={13} />
              </button>
            </div>
            <form className="panel-body" onSubmit={handleSaveByok} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                {'ATELIER // FITOS'} natively proxies Clothsy AI API v1 strictly server-side. Configure{' '}
                <span className="font-mono">CLOTHSY_API_KEY</span> in <span className="font-mono">.env</span>{' '}
                or enter a temporary session key below (memory only).
              </p>

              <div className="field">
                <label htmlFor="byok-clothsy-key">Clothsy Live Key (clothsy_live_...)</label>
                <input
                  id="byok-clothsy-key"
                  type="password"
                  placeholder="clothsy_live_..."
                  value={byokKey}
                  onChange={(e) => setByokKey(e.target.value)}
                />
              </div>

              <div className="panel-inset" style={{ padding: 10, fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>
                Endpoint: {health?.clothsyBaseUrl || 'https://api.clothsyai.fabricvton.com/api/v1'}
                <br />
                Status: {health?.clothsyLiveConfigured ? 'LIVE KEY ACTIVE' : 'UNKEYED (LOCAL PHYSICS DRAPE MODE)'}
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setByokKey('');
                    void loadBootstrap('');
                    setShowByokModal(false);
                  }}
                >
                  CLEAR KEY
                </button>
                <button type="submit" className="btn btn-primary">
                  ACTIVATE FOR SESSION
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
