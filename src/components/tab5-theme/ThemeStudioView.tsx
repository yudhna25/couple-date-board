'use client';

import React, { useState } from 'react';
import { FONT_PAIRS, PALETTE_PRESETS } from '@/lib/theme';
import {
  ApplyScope,
  FontPair,
  MascotPack,
  PalettePreset,
  ThemeConfig,
} from '@/types/domain';

interface ThemeStudioViewProps {
  theme: ThemeConfig;
  onSaveTheme: (nextTheme: ThemeConfig) => Promise<void>;
}

export function ThemeStudioView({ theme, onSaveTheme }: ThemeStudioViewProps) {
  const [draft, setDraft] = useState<ThemeConfig>(theme);
  const [saving, setSaving] = useState(false);

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveTheme(draft);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Tùy chỉnh giao diện">
      <div style={{ marginBottom: 18 }}>
        <h2 className="display-title" style={{ fontSize: '2rem' }}>
          🎨 Tùy Chỉnh Giao Diện (Theme & Style Studio)
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Tùy biến bảng màu, bộ linh vật (Mascot), dòng chữ chạy trên dải ruy-băng 3D, phông chữ và ngưỡng điểm thấp cho riêng máy bạn hoặc đồng bộ cho cả hai.
        </p>
      </div>

      <form onSubmit={handleApply} style={{ display: 'grid', gap: 18 }}>
        {/* 1. Palette Presets & Custom Colors */}
        <div className="tactile-card">
          <h3 className="display-title" style={{ fontSize: '1.5rem', marginBottom: 10 }}>
            1. Style & Phối màu (Color Palette)
          </h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 10,
              marginBottom: 12,
            }}
          >
            {(Object.keys(PALETTE_PRESETS) as Array<Exclude<PalettePreset, 'custom'>>).map(
              (presetKey) => {
                const p = PALETTE_PRESETS[presetKey];
                const active = draft.palettePreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => setDraft({ ...draft, palettePreset: presetKey })}
                    style={{
                      padding: 12,
                      borderRadius: 16,
                      border: active ? '3px solid var(--hot)' : '2px solid var(--border)',
                      background: p.vars['--bg'],
                      color: p.vars['--ink'],
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontWeight: 800,
                    }}
                  >
                    <div>{p.label}</div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      {(['--sun', '--hot', '--violet'] as const).map((ck) => (
                        <span
                          key={ck}
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: '50%',
                            background: p.vars[ck],
                            border: '1.5px solid #221429',
                          }}
                        />
                      ))}
                    </div>
                  </button>
                );
              }
            )}

            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  palettePreset: 'custom',
                  customVars: draft.customVars || {
                    '--bg': '#FFF0F5',
                    '--card': '#FFFFFF',
                    '--sun': '#FFD366',
                    '--hot': '#FC322A',
                    '--violet': '#7F5BFD',
                  },
                })
              }
              style={{
                padding: 12,
                borderRadius: 16,
                border:
                  draft.palettePreset === 'custom'
                    ? '3px solid var(--hot)'
                    : '2px dashed var(--border)',
                background: 'var(--bg)',
                color: 'var(--ink)',
                cursor: 'pointer',
                fontWeight: 800,
              }}
            >
              🎨 Tự chọn màu Custom
            </button>
          </div>

          {draft.palettePreset === 'custom' && (
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10 }}>
              {(['--bg', '--card', '--sun', '--hot', '--violet'] as const).map((varName) => (
                <label key={varName} style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                  <span>{varName}:</span>
                  <input
                    type="color"
                    value={draft.customVars?.[varName] || '#FFD366'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        customVars: {
                          ...draft.customVars,
                          [varName]: e.target.value,
                        },
                      })
                    }
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* 2. Concept Art & 3D Ribbon Text */}
        <div className="tactile-card">
          <h3 className="display-title" style={{ fontSize: '1.5rem', marginBottom: 10 }}>
            2. Concept Art Linh Vật & Chữ Dải Ruy-Băng 3D
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginBottom: 14 }}>
            {(
              [
                { key: 'elements', label: '🌿🔥💧⚡ Bộ 1 — Tứ Đại Nguyên Tố' },
                { key: 'pets', label: '🐱🐶🐻🐰 Bộ 2 — Cặp Đôi Thú Cưng' },
                { key: 'tarot', label: '☀️🌙⭐☁️ Bộ 3 — Tarot / Vũ Trụ' },
              ] as Array<{ key: MascotPack; label: string }>
            ).map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setDraft({ ...draft, mascotPack: m.key })}
                className="tactile-btn"
                style={{
                  background: draft.mascotPack === m.key ? 'var(--sun)' : 'var(--bg)',
                  color: 'var(--ink)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
            Dòng chữ chạy trên dải ruy-băng 3D:
          </label>
          <input
            type="text"
            value={draft.ribbonText}
            onChange={(e) => setDraft({ ...draft, ribbonText: e.target.value })}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: 14,
              border: '2px solid var(--border)',
              background: 'var(--bg)',
              color: 'var(--ink)',
              fontWeight: 800,
            }}
          />
        </div>

        {/* 3. Typography & Scope & Low-Score Threshold */}
        <div className="tactile-card">
          <h3 className="display-title" style={{ fontSize: '1.5rem', marginBottom: 10 }}>
            3. Phông chữ, Phạm vi áp dụng & Ngưỡng điểm thấp
          </h3>

          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
                Cặp phông chữ Tiêu đề (Display) & Nội dung (Sans):
              </label>
              <select
                value={draft.fontPair}
                onChange={(e) => setDraft({ ...draft, fontPair: e.target.value as FontPair })}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 14,
                  border: '2px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--ink)',
                  fontWeight: 700,
                }}
              >
                {(Object.keys(FONT_PAIRS) as FontPair[]).map((fk) => (
                  <option key={fk} value={fk}>
                    {FONT_PAIRS[fk].label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
                  Phạm vi áp dụng giao diện:
                </label>
                <select
                  value={draft.applyScope}
                  onChange={(e) =>
                    setDraft({ ...draft, applyScope: e.target.value as ApplyScope })
                  }
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 14,
                    border: '2px solid var(--border)',
                    background: 'var(--bg)',
                    color: 'var(--ink)',
                    fontWeight: 700,
                  }}
                >
                  <option value="self">📱 Chỉ áp dụng cho máy của mình</option>
                  <option value="both">💑 Đổi giao diện cho cả hai</option>
                </select>
              </div>

              <div>
                <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
                  Ngưỡng điểm thấp bắt buộc nhập lý do ({draft.lowScoreThreshold.toFixed(1)}/10):
                </label>
                <input
                  type="number"
                  min={1}
                  max={9.5}
                  step={0.5}
                  value={draft.lowScoreThreshold}
                  onChange={(e) =>
                    setDraft({ ...draft, lowScoreThreshold: Number(e.target.value) })
                  }
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 14,
                    border: '2px solid var(--border)',
                    background: 'var(--bg)',
                    color: 'var(--ink)',
                    fontWeight: 800,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="tactile-btn hot"
          style={{ padding: 14, fontSize: '1.05rem' }}
        >
          {saving ? 'Đang áp dụng...' : '✨ Áp dụng & Lưu cấu hình Giao diện'}
        </button>
      </form>
    </section>
  );
}
