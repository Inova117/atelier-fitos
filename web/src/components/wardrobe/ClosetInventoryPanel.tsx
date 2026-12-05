import type React from 'react';
import { useState } from 'react';
import type {
  GarmentCategory,
  SeasonTag,
  SilhouetteBlock,
  WardrobeItem,
} from '@atelier/core';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';

interface Props {
  wardrobe: WardrobeItem[];
  onRefresh: () => Promise<void>;
}

export function ClosetInventoryPanel({ wardrobe, onRefresh }: Props) {
  const [adding, setAdding] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [form, setForm] = useState({
    name: '',
    brand: '',
    category: 'top' as GarmentCategory,
    silhouette: 'relaxed' as SilhouetteBlock,
    colorName: 'Warm Taupe',
    colorHex: '#9E9383',
    formality: 3 as 1 | 2 | 3 | 4 | 5,
    seasons: ['spring', 'autumn', 'winter'] as SeasonTag[],
    priceEur: 180,
    wearCount: 12,
    fabricSummary: '100% Organic Cotton Twill (220 GSM)',
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.brand.trim()) return;
    setAdding(true);
    try {
      await api.addWardrobeItem(form);
      setStatusMessage(`Added "${form.name.trim()}" to your digital closet.`);
      setForm((prev) => ({ ...prev, name: '', brand: '' }));
      await onRefresh();
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (item: WardrobeItem) => {
    await api.deleteWardrobeItem(item.id);
    setStatusMessage(`Removed "${item.name}" from your digital closet.`);
    await onRefresh();
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <div className="kicker">PERSONAL DIGITAL CLOSET</div>
          <h2 className="editorial-title" style={{ fontSize: 24, marginTop: 2 }}>
            Owned Pieces &amp; Capsule Entry
          </h2>
        </div>
      </div>

      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <form onSubmit={handleAdd} className="panel-inset" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="kicker">REGISTER OWNED GARMENT</div>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="cl-title">Garment Title</label>
              <input
                id="cl-title"
                required
                placeholder="e.g. Unbleached Twill Overshirt"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="cl-brand">House / Brand</label>
              <input
                id="cl-brand"
                required
                placeholder="e.g. COS, Lemaire, Uniqlo"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
            </div>
          </div>

          <div className="field-grid-3">
            <div className="field">
              <label htmlFor="cl-cat">Category</label>
              <select
                id="cl-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as GarmentCategory })}
              >
                <option value="top">Top</option>
                <option value="trouser">Trouser</option>
                <option value="outerwear">Outerwear</option>
                <option value="knitwear">Knitwear</option>
                <option value="dress">Dress</option>
                <option value="adaptive">Adaptive</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="cl-sil">Silhouette</label>
              <select
                id="cl-sil"
                value={form.silhouette}
                onChange={(e) => setForm({ ...form, silhouette: e.target.value as SilhouetteBlock })}
              >
                <option value="second-skin">Second-Skin</option>
                <option value="tailored">Tailored</option>
                <option value="structured">Structured</option>
                <option value="relaxed">Relaxed</option>
                <option value="oversized">Oversized</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="cl-hex">Color Hex</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="color"
                  aria-label="Color swatch picker"
                  value={form.colorHex}
                  onChange={(e) => setForm({ ...form, colorHex: e.target.value.toUpperCase() })}
                  style={{ width: 38, padding: 2 }}
                />
                <input
                  id="cl-hex"
                  value={form.colorHex}
                  onChange={(e) => setForm({ ...form, colorHex: e.target.value })}
                  style={{ flex: 1, minWidth: 0 }}
                />
              </div>
            </div>
          </div>

          <div className="field-grid-3">
            <div className="field">
              <label htmlFor="cl-cname">Color Name</label>
              <input id="cl-cname" value={form.colorName} onChange={(e) => setForm({ ...form, colorName: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="cl-price">Price (€)</label>
              <input
                id="cl-price"
                type="number"
                min={1}
                value={form.priceEur}
                onChange={(e) => setForm({ ...form, priceEur: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="cl-form">Formality (1–5)</label>
              <input
                id="cl-form"
                type="number"
                min={1}
                max={5}
                value={form.formality}
                onChange={(e) =>
                  setForm({ ...form, formality: Math.max(1, Math.min(5, Number(e.target.value))) as 1 | 2 | 3 | 4 | 5 })
                }
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={adding}>
            <Plus size={13} /> {adding ? 'SAVING TO CLOSET...' : 'ADD TO DIGITAL CLOSET'}
          </button>
          <div aria-live="polite" className="sr-only">
            {statusMessage}
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {wardrobe.map((item) => (
            <div
              key={item.id}
              style={{
                border: '1px solid var(--border-hairline)',
                padding: '10px 12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                background: 'var(--bg-canvas)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="swatch-dot" style={{ background: item.colorHex, width: 18, height: 18 }} />
                <div>
                  <div style={{ fontWeight: 500, fontSize: 13 }}>{item.name}</div>
                  <div className="font-mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                    {item.brand.toUpperCase()} · {item.category.toUpperCase()} · {item.silhouette.toUpperCase()} · €
                    {item.priceEur} ({item.wearCount} WEARS)
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleDelete(item)}
                aria-label={`Remove ${item.name}`}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
