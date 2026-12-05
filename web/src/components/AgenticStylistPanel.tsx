import type React from 'react';
import { useState } from 'react';
import type {
  GarmentSpec,
  LengthVariant,
  OccasionPreset,
  PostureMode,
  SizeCode,
} from '@atelier/core';
import { Bot, Sparkles, Thermometer, Send } from 'lucide-react';
import { api, type AdvisorResponse } from '../lib/api';

interface Props {
  garment: GarmentSpec;
  profileId: string;
  selectedSize?: SizeCode;
  lengthVariant: LengthVariant;
  postureMode: PostureMode;
}

export function AgenticStylistPanel({
  garment,
  profileId,
  selectedSize,
  lengthVariant,
  postureMode,
}: Props) {
  const [occasion, setOccasion] = useState<OccasionPreset>('boardroom');
  const [ambientTempC, setAmbientTempC] = useState(16);
  const [provider, setProvider] = useState<'deterministic' | 'openai' | 'anthropic' | 'gemini'>('deterministic');
  const [llmApiKey, setLlmApiKey] = useState('');
  const [question, setQuestion] = useState(
    'How should I size and style this piece with my existing closet for all-day comfort and zero alterations?',
  );
  const [loading, setLoading] = useState(false);
  const [advice, setAdvice] = useState<AdvisorResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.consultAdvisor(
        {
          sku: garment.sku,
          profileId,
          selectedSize,
          lengthVariant,
          postureMode,
          occasion,
          ambientTempC,
          question,
          provider,
        },
        llmApiKey,
      );
      setAdvice(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Advisor consultation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <div className="kicker">AGENTIC WARDROBE &amp; TAILORING ADVISOR · GROUNDED IN PHYSICS + ΔE₀₀</div>
          <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
            Master Tailor &amp; Capsule Stylist Consultation
          </h2>
        </div>
        <Bot size={18} />
      </div>

      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <form onSubmit={handleConsult} className="panel-inset" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="field-grid-3">
            <div className="field">
              <label htmlFor="adv-occasion">Occasion Register</label>
              <select id="adv-occasion" value={occasion} onChange={(e) => setOccasion(e.target.value as OccasionPreset)}>
                <option value="boardroom">Boardroom / Executive</option>
                <option value="gallery-evening">Gallery / Evening</option>
                <option value="daily-studio">Daily Architectural Studio</option>
                <option value="travel-ergonomic">Long-Haul Ergonomic Travel</option>
                <option value="adaptive-all-day">Adaptive All-Day Mobility</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="adv-temp">
                <Thermometer size={10} style={{ verticalAlign: 'middle' }} /> Climate ({ambientTempC}°C)
              </label>
              <input
                id="adv-temp"
                type="range"
                min={-5}
                max={34}
                value={ambientTempC}
                onChange={(e) => setAmbientTempC(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="adv-provider">Reasoning Engine (BYOK)</label>
              <select
                id="adv-provider"
                value={provider}
                onChange={(e) =>
                  setProvider(e.target.value as 'deterministic' | 'openai' | 'anthropic' | 'gemini')
                }
              >
                <option value="deterministic">Local Physics Stylist (Zero Key)</option>
                <option value="openai">OpenAI BYOK (GPT-4o-mini)</option>
                <option value="anthropic">Anthropic BYOK (Claude Haiku)</option>
                <option value="gemini">Google Gemini BYOK (2.0 Flash)</option>
              </select>
            </div>
          </div>

          {provider !== 'deterministic' && (
            <div className="field">
              <label htmlFor="adv-llm-key">{provider.toUpperCase()} API Key (sent server-side in header, never persisted)</label>
              <input
                id="adv-llm-key"
                type="password"
                placeholder={`Paste your ${provider} API key (optional if set in server .env)...`}
                value={llmApiKey}
                onChange={(e) => setLlmApiKey(e.target.value)}
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about layering, alterations, seated drape, climate weight, or closet pairings..."
              style={{
                flex: 1,
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-hairline)',
                padding: '9px 12px',
                fontSize: 12.5,
              }}
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Send size={12} /> {loading ? 'ANALYZING...' : 'CONSULT ADVISOR'}
            </button>
          </div>
        </form>

        {error && (
          <div style={{ color: 'var(--strain-critical)', fontSize: 12 }}>{error}</div>
        )}

        {advice && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="strain-badge strain-optimal_drape">
                <Sparkles size={11} /> {advice.engine.toUpperCase()} · {advice.model}
              </span>
              <span className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                {advice.deterministic.headline} · {advice.elapsedMs}ms
              </span>
            </div>

            <div
              style={{
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-canvas)',
                padding: 14,
                fontSize: 12.5,
                lineHeight: 1.65,
                whiteSpace: 'pre-line',
              }}
            >
              {advice.narrative}
            </div>

            {/* Tailoring Prescriptions */}
            <div className="panel-inset" style={{ padding: 12 }}>
              <div className="kicker" style={{ marginBottom: 6 }}>
                EXACT TAILORING &amp; BIOMECHANICAL PRESCRIPTIONS
              </div>
              {advice.deterministic.tailoringPrescriptions.map((rx, i) => (
                <div key={i} className="font-mono" style={{ fontSize: 11, marginBottom: 4 }}>
                  → {rx}
                </div>
              ))}
            </div>

            {/* Curated Multi-Piece Closet Outfits */}
            {advice.deterministic.curatedLooks.length > 0 && (
              <div className="field-grid">
                {advice.deterministic.curatedLooks.map((look, i) => (
                  <div
                    key={i}
                    style={{
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-canvas)',
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="kicker">{look.title}</span>
                      <span className="font-mono" style={{ fontSize: 11, color: 'var(--strain-optimal)', fontWeight: 600 }}>
                        {look.harmonyScore}% MATCH
                      </span>
                    </div>
                    {look.pieces.map((p, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                        <span className="swatch-dot" style={{ background: p.colorHex }} />
                        <div>
                          <strong>{p.name}</strong>{' '}
                          <span style={{ color: 'var(--ink-muted)' }}>({p.brand})</span>
                          <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--ink-secondary)' }}>
                            {p.role}
                          </div>
                        </div>
                      </div>
                    ))}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', borderTop: '1px dashed var(--border-hairline)', paddingTop: 6 }}>
                      {look.rationale}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
