'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FONT_PAIRS, PALETTE_PRESETS } from '@/lib/theme';
import { ApplyScope, FontPair, PalettePreset, ThemeConfig } from '@/types/domain';

interface ThemeStudioViewProps {
  theme: ThemeConfig;
  onSaveTheme: (nextTheme: ThemeConfig) => Promise<void>;
  /** Paints a draft onto the page without saving it. */
  onPreviewTheme: (draft: ThemeConfig) => void;
}

const CUSTOM_FIELDS: Array<{ key: '--bg' | '--card' | '--sun' | '--hot' | '--violet'; label: string }> = [
  { key: '--bg', label: 'Nền' },
  { key: '--card', label: 'Thẻ' },
  { key: '--sun', label: 'Bảng hiệu' },
  { key: '--hot', label: 'Ruy-băng' },
  { key: '--violet', label: 'Điểm nhấn' },
];

export function ThemeStudioView({ theme, onSaveTheme, onPreviewTheme }: ThemeStudioViewProps) {
  const [draft, setDraft] = useState<ThemeConfig>(theme);
  const [saving, setSaving] = useState(false);
  const savedRef = useRef<ThemeConfig>(theme);
  const previewRef = useRef(onPreviewTheme);
  previewRef.current = onPreviewTheme;

  const dirty = JSON.stringify(draft) !== JSON.stringify(savedRef.current);

  // Preview every change live; leaving the tab without saving puts the saved look back.
  useEffect(() => {
    previewRef.current(draft);
  }, [draft]);
  useEffect(() => () => previewRef.current(savedRef.current), []);

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveTheme(draft);
      savedRef.current = draft;
    } finally {
      setSaving(false);
    }
  }

  const presetKeys = Object.keys(PALETTE_PRESETS) as Array<Exclude<PalettePreset, 'custom'>>;

  return (
    <section aria-labelledby="theme-heading">
      <div className="page-head">
        <h2 id="theme-heading" className="display-title page-title">
          Giao diện
        </h2>
        <p className="page-lead">Đổi màu, phông chữ và dòng chữ trên ruy-băng. Bạn thấy ngay khi chọn, bấm Lưu để giữ lại.</p>
      </div>

      <form onSubmit={handleApply} className="theme-form">
        <fieldset className="tactile-card">
          <legend className="display-title card-title">Bảng màu</legend>
          <div className="palette-grid">
            {presetKeys.map((key) => {
              const p = PALETTE_PRESETS[key];
              const on = draft.palettePreset === key;
              return (
                <label key={key} className={`palette-card ${on ? 'is-on' : ''}`} style={{ background: p.vars['--bg'], color: p.vars['--ink'] }}>
                  <input
                    type="radio"
                    name="palette"
                    className="visually-hidden"
                    checked={on}
                    onChange={() => setDraft({ ...draft, palettePreset: key })}
                  />
                  <span
                    className="palette-sign"
                    aria-hidden="true"
                    style={{ background: p.vars['--sun'], borderColor: p.vars['--border'] }}
                  >
                    <span className="palette-ribbon" style={{ background: p.vars['--hot'] }} />
                    <span className="palette-dot" style={{ background: p.vars['--violet'] }} />
                  </span>
                  <span className="palette-name">{p.label}</span>
                </label>
              );
            })}
            <label className={`palette-card is-custom ${draft.palettePreset === 'custom' ? 'is-on' : ''}`}>
              <input
                type="radio"
                name="palette"
                className="visually-hidden"
                checked={draft.palettePreset === 'custom'}
                onChange={() =>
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
              />
              <span className="palette-sign custom" aria-hidden="true" />
              <span className="palette-name">Tự pha màu</span>
            </label>
          </div>

          {draft.palettePreset === 'custom' && (
            <div className="custom-colors">
              {CUSTOM_FIELDS.map((f) => (
                <label key={f.key} className="color-field">
                  <input
                    type="color"
                    value={draft.customVars?.[f.key] || '#FFD366'}
                    onChange={(e) =>
                      setDraft({ ...draft, customVars: { ...draft.customVars, [f.key]: e.target.value } })
                    }
                  />
                  <span>{f.label}</span>
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <fieldset className="tactile-card">
          <legend className="display-title card-title">Phông chữ</legend>
          <div className="font-grid">
            {(Object.keys(FONT_PAIRS) as FontPair[]).map((fk) => {
              const f = FONT_PAIRS[fk];
              const on = draft.fontPair === fk;
              return (
                <label key={fk} className={`font-card ${on ? 'is-on' : ''}`}>
                  <input
                    type="radio"
                    name="font"
                    className="visually-hidden"
                    checked={on}
                    onChange={() => setDraft({ ...draft, fontPair: fk })}
                  />
                  <span className="font-sample" style={{ fontFamily: f.display }}>
                    Hẹn hò nhé
                  </span>
                  <span className="font-name" style={{ fontFamily: f.sans }}>
                    {f.label}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="tactile-card">
          <label htmlFor="theme-ribbon" className="display-title card-title">
            Chữ trên ruy-băng
          </label>
          <input
            id="theme-ribbon"
            type="text"
            className="text-input"
            maxLength={48}
            value={draft.ribbonText}
            onChange={(e) => setDraft({ ...draft, ribbonText: e.target.value })}
          />
        </div>

        <fieldset className="tactile-card">
          <legend className="display-title card-title">Áp dụng cho</legend>
          <div className="chip-group">
            {(
              [
                { v: 'self', l: 'Chỉ máy của mình' },
                { v: 'both', l: 'Cả hai đứa' },
              ] as Array<{ v: ApplyScope; l: string }>
            ).map((o) => (
              <label key={o.v} className={`chip ${draft.applyScope === o.v ? 'is-on' : ''}`}>
                <input
                  type="radio"
                  name="scope"
                  className="visually-hidden"
                  checked={draft.applyScope === o.v}
                  onChange={() => setDraft({ ...draft, applyScope: o.v })}
                />
                {o.l}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="theme-actions">
          {dirty && (
            <button type="button" className="tactile-btn ghost" onClick={() => setDraft(savedRef.current)}>
              Hoàn tác
            </button>
          )}
          <button type="submit" disabled={saving || !dirty} className="tactile-btn hot">
            {saving ? 'Đang lưu…' : dirty ? 'Lưu giao diện' : 'Đã lưu'}
          </button>
        </div>
      </form>
    </section>
  );
}
