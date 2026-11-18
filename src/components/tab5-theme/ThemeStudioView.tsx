'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { ART_STYLES, getArtWorld, resolveArtStyle } from '@/lib/art-worlds';
import {
  CUSTOM_COLOR_KEYS, FONT_PAIRS, getPalettePresets, normalizeCustomColor,
  resolveThemeVariables, themesEqual,
} from '@/lib/theme';
import { CoupleArt } from '@/components/CoupleArt';
import { rebaseThemeEdit } from '@/lib/theme-edit';
import type { ApplyScope, ArtStyle, FontPair, PalettePreset, ThemeConfig } from '@/types/domain';
import './theme-studio-manga.css';

export interface ThemeStudioViewProps {
  theme: ThemeConfig;
  onSaveTheme: (nextTheme: ThemeConfig, baseline?: ThemeConfig) => Promise<void>;
  /** Paints a draft locally; this callback must not persist or emit activity. */
  onPreviewTheme: (draft: ThemeConfig) => void;
  onReplayIntro?: () => void;
}

export const READABLE_BODY_KEY = 'cdb-readable-body';

const COLOR_LABELS = {
  '--bg': 'Nền', '--card': 'Thẻ', '--sun': 'Bảng hiệu', '--hot': 'Ruy-băng', '--violet': 'Điểm nhấn',
} as const;

export function ThemeStudioView({ theme, onSaveTheme, onPreviewTheme, onReplayIntro }: ThemeStudioViewProps) {
  const [draft, setDraft] = useState<ThemeConfig>(theme);
  const [saved, setSaved] = useState<ThemeConfig>(theme);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const savedRef = useRef(theme);
  const editBaseRef = useRef(theme);
  const draftRef = useRef(draft);
  const previewRef = useRef(onPreviewTheme);
  const mountedRef = useRef(false);
  const savingRef = useRef(false);
  const id = useId();
  const [readable, setReadable] = useState(false);
  previewRef.current = onPreviewTheme;
  draftRef.current = draft;

  const dirty = !themesEqual(draft, saved);
  const style = resolveArtStyle(draft.artStyle);
  // Manga page marks (設定, kana, 選 seal, screentone swatches) follow the world being shown.
  const manga = style === 'anime';
  const world = getArtWorld(style);
  const accentOnly = world.paletteScope === 'accent';
  const customColorKeys = accentOnly ? ['--hot'] as const : CUSTOM_COLOR_KEYS;
  const vars = resolveThemeVariables(draft);
  const palettes = getPalettePresets(style);
  const worldOptions = manga
    ? (['anime', ...ART_STYLES.filter((key) => key !== 'anime')] as readonly ArtStyle[])
    : ART_STYLES;
  const adjustedCard = !accentOnly && draft.palettePreset === 'custom'
    && normalizeCustomColor(draft.customVars?.['--card']) !== undefined
    && normalizeCustomColor(draft.customVars?.['--card']) !== vars['--card'];
  const customSpot = normalizeCustomColor(draft.customVars?.['--hot']);
  const adjustedSpot = accentOnly && draft.palettePreset === 'custom' && customSpot !== undefined && customSpot !== vars['--hot'];

  // Board refreshes can bring a newer saved theme while this tab is open.
  useEffect(() => {
    const previous = savedRef.current;
    if (themesEqual(previous, theme)) return;
    const edit = rebaseThemeEdit(draftRef.current, editBaseRef.current, theme);
    const nextDraft = edit.draft;
    editBaseRef.current = edit.baseline;
    savedRef.current = theme;
    setSaved(theme);
    setDraft(nextDraft);
    if (!themesEqual(nextDraft, theme)) {
      setNotice('Giao diện đã được cập nhật ở nơi khác. Bản nháp của bạn vẫn được giữ; Hoàn tác để xem bản mới.');
    } else {
      setNotice(null);
    }
  }, [theme]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      previewRef.current(savedRef.current);
    };
  }, []);

  useEffect(() => { previewRef.current(draft); }, [draft, theme]);

  useEffect(() => { setReadable(document.documentElement.dataset.readableBody === '1'); }, []);

  function toggleReadable(on: boolean) {
    setReadable(on);
    if (on) document.documentElement.setAttribute('data-readable-body', '1');
    else document.documentElement.removeAttribute('data-readable-body');
    try {
      if (on) localStorage.setItem(READABLE_BODY_KEY, '1');
      else localStorage.removeItem(READABLE_BODY_KEY);
    } catch { /* storage can be blocked; the attribute still applies for this visit */ }
  }

  function edit(change: (current: ThemeConfig) => ThemeConfig) {
    setError(null);
    setDraft(change);
  }

  function selectWorld(artStyle: ArtStyle) {
    edit((current) => ({
      ...current, artStyle, palettePreset: 'warm_sun', customVars: {},
      fontPair: getArtWorld(artStyle).fontPair,
    }));
  }

  function selectCustom() {
    edit((current) => {
      const colors = resolveThemeVariables(current.customVars ? { ...current, palettePreset: 'custom' } : current);
      const customVars = { ...current.customVars, ...Object.fromEntries(customColorKeys.map((key) => [key, colors[key]])) };
      return { ...current, palettePreset: 'custom', customVars };
    });
  }

  function cancel() {
    if (savingRef.current) return;
    setDraft(savedRef.current);
    editBaseRef.current = savedRef.current;
    setError(null);
    setNotice(null);
  }

  async function handleApply(event: React.FormEvent) {
    event.preventDefault();
    if (savingRef.current || themesEqual(draftRef.current, savedRef.current)) return;
    const submitted = draftRef.current;
    const beforeSave = savedRef.current;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSaveTheme(submitted, editBaseRef.current);
      if (!mountedRef.current) return;
      // A response may arrive after a newer parent update. Do not roll its baseline back.
      if (themesEqual(savedRef.current, beforeSave) || themesEqual(savedRef.current, submitted)) {
        savedRef.current = submitted;
        editBaseRef.current = submitted;
        setSaved(submitted);
        setNotice(null);
      } else {
        setNotice('Có cập nhật mới trong lúc lưu. Bản nháp vẫn được giữ; Hoàn tác để xem giao diện mới.');
      }
    } catch (cause) {
      if (mountedRef.current) {
        setError(cause instanceof Error ? cause.message : 'Chưa lưu được giao diện. Bạn thử lại nhé.');
      }
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  }

  return (
    <section className="theme-studio" aria-labelledby={`${id}-heading`}>
      <div className="page-head">
        <h2 id={`${id}-heading`} className="display-title page-title">Giao diện</h2>
        {manga ? <span className="manga-vjp" aria-hidden="true">設定</span> : null}
        <p className="page-lead">Chọn thế giới của hai đứa, rồi pha chút màu riêng. Xem ngay khi chọn, Lưu để giữ lại.</p>
        {onReplayIntro ? <button type="button" className="tactile-btn ghost theme-replay" onClick={onReplayIntro}>Xem lại intro</button> : null}
      </div>

      <form onSubmit={handleApply} className="theme-form" aria-busy={saving} aria-describedby={error ? `${id}-error` : undefined}>
        <fieldset className="tactile-card" disabled={saving}>
          <legend className="display-title card-title">Thế giới của hai đứa{manga ? <i className="manga-kana" aria-hidden="true">ワールド</i> : null}</legend>
          <div className="art-world-grid">
            {worldOptions.map((key) => {
              const option = getArtWorld(key);
              const previewVars = resolveThemeVariables({ ...draft, artStyle: key, palettePreset: 'warm_sun', customVars: undefined, fontPair: option.fontPair });
              return (
                <label key={key} className={`art-world-card ${style === key ? 'is-on' : ''}`} data-art-style={key} style={previewVars as React.CSSProperties}>
                  <input type="radio" name="art-world" value={key} className="visually-hidden" checked={style === key}
                    aria-describedby={`${id}-${key}-description`} onChange={() => selectWorld(key)} />
                  <span className="art-world-scene" aria-hidden="true">
                    <span className="art-world-mini-sign">Hẹn hò nhé</span>
                    <CoupleArt art="love" artStyle={key} decorative loading="lazy" />
                  </span>
                  <span className="art-world-label"><span>{option.label}</span><span className="art-world-check" aria-hidden="true">{style === key ? '✓' : '○'}</span></span>
                  <span id={`${id}-${key}-description`} className="art-world-description">{option.description}</span>
                  {manga && style === key ? (
                    <>
                      <span className="manga-select-seal" aria-hidden="true">選</span>
                      <span className="manga-select-status">ĐANG DÙNG</span>
                    </>
                  ) : null}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="theme-live-preview" data-art-style={style} style={vars as React.CSSProperties} aria-label={`Xem trước ${world.label}`}>
          <div className="theme-preview-sign">
            <span className="theme-preview-eyebrow">{world.label}</span>
            <span className="display-title theme-preview-title">Our Date Board</span>
            <span className="theme-preview-ribbon">{draft.ribbonText || 'Dòng chữ của hai đứa'}</span>
          </div>
          <CoupleArt art="greet" artStyle={style} decorative className="theme-preview-couple" />
          <p className="theme-preview-note">{dirty ? 'Bản xem trước · chưa lưu' : 'Giao diện đang dùng'}</p>
        </div>

        <fieldset className="tactile-card" disabled={saving}>
          <legend className="display-title card-title">{manga ? 'Màu điểm' : 'Bảng màu'}{manga ? <i className="manga-kana" aria-hidden="true">特色</i> : null}</legend>
          {manga ? <p className="manga-palette-hint">Trang manga in hai màu: mực đen và một màu điểm. Màu bạn chọn tô cho chữ hiệu ứng, con dấu và tim trên logo.</p> : null}
          <div className="palette-grid">
            {(Object.keys(palettes) as Array<Exclude<PalettePreset, 'custom'>>).map((key) => {
              const colors = resolveThemeVariables({ ...draft, palettePreset: key });
              return (
                <label key={key} className={`palette-card ${draft.palettePreset === key ? 'is-on' : ''}`}
                  style={{ background: colors['--bg'], color: colors['--ink'], borderColor: colors['--border'] }}>
                  <input type="radio" name="palette" value={key} className="visually-hidden" checked={draft.palettePreset === key}
                    onChange={() => edit((current) => ({ ...current, palettePreset: key }))} />
                  <span className="palette-sign" aria-hidden="true"
                    style={{ background: colors['--sun'], borderColor: colors['--border'], ...(manga ? { '--sw': colors['--hot'] } : {}) } as React.CSSProperties}>
                    <span className="palette-ribbon" style={{ background: colors['--hot'], borderColor: colors['--border'] }} />
                    <span className="palette-dot" style={{ background: colors['--violet'], borderColor: colors['--border'] }} />
                  </span>
                  <span className="palette-name">{palettes[key].label}</span>
                </label>
              );
            })}
            <label className={`palette-card is-custom ${draft.palettePreset === 'custom' ? 'is-on' : ''}`}>
              <input type="radio" name="palette" value="custom" className="visually-hidden" checked={draft.palettePreset === 'custom'} onChange={selectCustom} />
              <span className="palette-sign custom" aria-hidden="true" /><span className="palette-name">Tự pha màu</span>
            </label>
          </div>
          {draft.palettePreset === 'custom' ? (
            <>
              <div className="custom-colors">
                {customColorKeys.map((key) => (
                  <label key={key} className="color-field">
                    <input type="color" value={normalizeCustomColor(draft.customVars?.[key]) || vars[key]}
                      onChange={(event) => {
                        const value = event.target.value;
                        edit((current) => ({ ...current, customVars: { ...current.customVars, [key]: value } }));
                      }} />
                    <span>{accentOnly ? 'Điểm nhấn' : COLOR_LABELS[key]}</span>
                  </label>
                ))}
              </div>
              {!accentOnly ? <p className="theme-color-help">Màu chữ tự cân để dễ đọc trên nền và thẻ.</p> : null}
              {adjustedCard ? <p className="theme-color-help" role="status">Màu thẻ đang dùng màu nền để giữ chữ rõ. Chọn hai màu nền gần nhau để pha riêng màu thẻ.</p> : null}
              {adjustedSpot ? <p className="theme-color-help" role="status">Màu điểm này quá nhạt trên giấy nên được in đậm hơn để con dấu và chữ hiệu ứng vẫn rõ.</p> : null}
            </>
          ) : null}
        </fieldset>

        <fieldset className="tactile-card" disabled={saving}>
          <legend className="display-title card-title">Phông chữ{manga ? <i className="manga-kana" aria-hidden="true">書体</i> : null}</legend>
          <div className="font-grid">
            {(Object.keys(FONT_PAIRS) as FontPair[])
              .sort((a, b) => Number(b === world.fontPair) - Number(a === world.fontPair))
              .map((key) => {
              const fonts = FONT_PAIRS[key];
              const fontVars = resolveThemeVariables({ ...draft, fontPair: key });
              return (
                <label key={key} className={`font-card ${draft.fontPair === key ? 'is-on' : ''}`}>
                  <input type="radio" name="font" value={key} className="visually-hidden" checked={draft.fontPair === key}
                    onChange={() => edit((current) => ({ ...current, fontPair: key }))} />
                  <span className="font-sample" style={{ fontFamily: fontVars['--font-display'] }}>Hẹn hò nhé</span>
                  <span className="font-name" style={{ fontFamily: fontVars['--font-sans'] }}>{key === world.fontPair ? `${manga ? 'Mặc định' : 'Font của style'} · ${world.fonts.display}` : fonts.label}</span>
                </label>
              );
            })}
          </div>
          {world.readableToggle ? (
            <label className="chip readable-toggle">
              <input type="checkbox" checked={readable} onChange={(event) => toggleReadable(event.target.checked)} />
              Chữ nội dung dễ đọc
            </label>
          ) : null}
        </fieldset>

        <div className="tactile-card">
          <label htmlFor={`${id}-ribbon`} className="display-title card-title">Chữ trên ruy-băng</label>
          <input id={`${id}-ribbon`} type="text" className="text-input" maxLength={48} value={draft.ribbonText} disabled={saving}
            onChange={(event) => { const value = event.target.value; edit((current) => ({ ...current, ribbonText: value })); }} />
        </div>

        <fieldset className="tactile-card" disabled={saving}>
          <legend className="display-title card-title">Áp dụng cho</legend>
          <div className="chip-group">
            {([{ value: 'self', label: 'Chỉ máy của mình' }, { value: 'both', label: 'Cả hai đứa' }] as Array<{ value: ApplyScope; label: string }>).map((option) => (
              <label key={option.value} className={`chip ${draft.applyScope === option.value ? 'is-on' : ''}`}>
                <input type="radio" name="scope" value={option.value} className="visually-hidden" checked={draft.applyScope === option.value}
                  onChange={() => edit((current) => ({ ...current, applyScope: option.value }))} />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        {notice ? <p className="theme-notice" role="status">{notice}</p> : null}
        {error ? <p id={`${id}-error`} className="form-error theme-save-error" role="alert">{error}</p> : null}
        <div className="theme-actions">
          {dirty ? <button type="button" className="tactile-btn ghost" disabled={saving} onClick={cancel}>Hoàn tác</button> : null}
          <button type="submit" disabled={saving || !dirty} className="tactile-btn hot">
            {saving ? 'Đang lưu…' : dirty ? 'Lưu giao diện' : 'Đã lưu'}
          </button>
        </div>
      </form>
    </section>
  );
}
