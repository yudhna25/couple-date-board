'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { ART_STYLES, getArtWorld, resolveArtStyle } from '@/lib/art-worlds';
import {
  CUSTOM_COLOR_KEYS, FONT_PAIRS, getPalettePresets, normalizeCustomColor,
  resolveThemeVariables, themesEqual,
} from '@/lib/theme';
import { CoupleArt } from '@/components/CoupleArt';
import { reducedMotion } from '@/components/gothic/motion';
import { Rose } from '@/components/gothic/Rose';
import { gothicSound, readSoundPrefs, writeSoundPrefs, type SoundPrefs } from '@/components/gothic/sound';
import { circ, rectLoop, thornPath } from '@/components/gothic/thorns';
import { rebaseThemeEdit } from '@/lib/theme-edit';
import type { ApplyScope, ArtStyle, FontPair, PalettePreset, ThemeConfig } from '@/types/domain';
import { GOTHIC_SCENES } from '@/worlds/gothic/world';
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

const SWATCH_RING = thornPath(circ(26, 26, 22), { steps: 48, every: 4, len: 3, start: 2 });
const WORLD_FRAME = thornPath(rectLoop(240, 180, 4), { steps: 120, every: 6, len: 3.4, start: 2 });
const WORLD_DRAW_MS = 350;
const COLOR_CHIME_INTERVAL_MS = 250;
let themeStudioHydrated = false;
const SOUND_SWITCHES = [
  { key: 'sound', label: 'Âm thanh', description: 'Hộp nhạc, chuông, tiếng giấy và tiếng nến theo từng thao tác.' },
  { key: 'music', label: 'Nhạc nền', description: 'Một điệu valse hộp nhạc chơi khẽ.' },
] as const;

function GothicSoundSwitches() {
  const [prefs, setPrefs] = useState<SoundPrefs>({ sound: true, music: false });
  const id = useId();
  useEffect(() => { setPrefs(readSoundPrefs()); }, []);

  function toggle(key: keyof SoundPrefs) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    writeSoundPrefs(next);
    if (key === 'sound') gothicSound.setEnabled(next.sound);
    else gothicSound.setMusic(next.music);
  }

  return (
    <fieldset className="gothic-sound-options">
      <legend className="display-title card-title">Âm thanh</legend>
      {SOUND_SWITCHES.map(({ key, label, description }) => (
        <div key={key} className="gothic-sound-row">
          <div>
            <span id={`${id}-${key}`}>{label}</span>
            <p id={`${id}-${key}-description`}>{description}</p>
          </div>
          <button type="button" role="switch" className="gothic-sound-switch" aria-checked={prefs[key]}
            aria-labelledby={`${id}-${key}`} aria-describedby={`${id}-${key}-description`} onClick={() => toggle(key)}>
            <span><Rose state="open" stem={false} /></span>
          </button>
        </div>
      ))}
    </fieldset>
  );
}

function GothicSwatch({ color, selected }: { color: string; selected: boolean }) {
  return (
    <span className="gothic-swatch" aria-hidden="true">
      <span className="gothic-swatch-dot" style={{ background: color }} />
      {selected && <svg viewBox="0 0 52 52"><path d={SWATCH_RING} pathLength="1" /></svg>}
    </span>
  );
}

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
  const previewedDirtyRef = useRef(false);
  const mountedRef = useRef(false);
  const savingRef = useRef(false);
  const worldTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastColorChimeAt = useRef(-Infinity);
  const [switchingTo, setSwitchingTo] = useState<ArtStyle | null>(null);
  const [belowFoldReady, setBelowFoldReady] = useState(() => resolveArtStyle(theme.artStyle) !== 'gothic' || !themeStudioHydrated);
  const belowFoldSentinelRef = useRef<HTMLDivElement | null>(null);
  const id = useId();
  const [readable, setReadable] = useState(false);
  previewRef.current = onPreviewTheme;
  draftRef.current = draft;

  const dirty = !themesEqual(draft, saved);
  const style = resolveArtStyle(draft.artStyle);
  // Manga page marks (設定, kana, 選 seal, screentone swatches) follow the world being shown.
  const manga = style === 'anime';
  const gothic = style === 'gothic';
  const pickedWorld = switchingTo ?? style;
  const world = getArtWorld(style);
  const accentOnly = world.paletteScope === 'accent';
  const customColorKeys = accentOnly ? ['--hot'] as const : CUSTOM_COLOR_KEYS;
  const vars = resolveThemeVariables(draft);
  const palettes = getPalettePresets(style);
  const worldOptions = manga
    ? (['anime', ...ART_STYLES.filter((key) => key !== 'anime')] as readonly ArtStyle[])
    : gothic ? (['gothic', ...ART_STYLES.filter((key) => key !== 'gothic')] as readonly ArtStyle[])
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
      if (worldTimer.current) clearTimeout(worldTimer.current);
      const savedStyle = resolveArtStyle(savedRef.current.artStyle);
      const domStyle = typeof document !== 'undefined' ? document.documentElement?.getAttribute?.('data-art-style') : null;
      if (previewedDirtyRef.current || (domStyle && domStyle !== savedStyle)) {
        previewedDirtyRef.current = false;
        previewRef.current(savedRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const isDirty = !themesEqual(draft, savedRef.current);
    if (!isDirty && !previewedDirtyRef.current) return;
    previewedDirtyRef.current = isDirty;
    previewRef.current(draft);
  }, [draft, theme]);

  useEffect(() => { setReadable(document.documentElement.dataset.readableBody === '1'); }, []);

  useEffect(() => {
    themeStudioHydrated = true;
    if (belowFoldReady) return;
    const sentinel = belowFoldSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') {
      setBelowFoldReady(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        setBelowFoldReady(true);
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [belowFoldReady]);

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
    if (worldTimer.current) clearTimeout(worldTimer.current);
    function applyWorld() {
      worldTimer.current = null;
      setSwitchingTo(null);
      if (artStyle === style) return;
      edit((current) => ({
        ...current, artStyle, palettePreset: 'warm_sun', customVars: {},
        fontPair: getArtWorld(artStyle).fontPair,
      }));
    }
    if (gothic && artStyle !== style && !reducedMotion()) {
      // Let the thorn frame draw while the Gothic skin still owns the picker.
      setSwitchingTo(artStyle);
      worldTimer.current = setTimeout(applyWorld, WORLD_DRAW_MS);
    } else applyWorld();
  }

  function selectCustom() {
    if (gothic) gothicSound.play('swatch');
    edit((current) => {
      if (gothic) return { ...current, palettePreset: 'custom', customVars: { '--hot': customSpot ?? vars['--hot'] } };
      const colors = resolveThemeVariables(current.customVars ? { ...current, palettePreset: 'custom' } : current);
      const customVars = { ...current.customVars, ...Object.fromEntries(customColorKeys.map((key) => [key, colors[key]])) };
      return { ...current, palettePreset: 'custom', customVars };
    });
  }

  function cancel() {
    if (savingRef.current) return;
    if (worldTimer.current) clearTimeout(worldTimer.current);
    worldTimer.current = null;
    setSwitchingTo(null);
    setDraft(savedRef.current);
    editBaseRef.current = savedRef.current;
    setError(null);
    setNotice(null);
  }

  async function handleApply(event: React.FormEvent) {
    event.preventDefault();
    if (savingRef.current || worldTimer.current || themesEqual(draftRef.current, savedRef.current)) return;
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
    <section className={gothic ? 'theme-studio gothic-theme' : 'theme-studio'} aria-labelledby={`${id}-heading`}>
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
                <label key={key} className={`art-world-card ${pickedWorld === key ? 'is-on' : ''}`} data-art-style={key}
                  data-world={gothic ? key : undefined} style={previewVars as React.CSSProperties}>
                  <input type="radio" name="art-world" value={key} className="visually-hidden" checked={pickedWorld === key}
                    aria-describedby={`${id}-${key}-description`} onChange={() => selectWorld(key)} />
                  <span className="art-world-scene" aria-hidden="true">
                    {gothic && key === 'gothic' ? (
                      <img className="gothic-world-crop" src={GOTHIC_SCENES.home} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <>
                        <span className="art-world-mini-sign">Hẹn hò nhé</span>
                        <CoupleArt art="love" artStyle={key} decorative loading="lazy" />
                      </>
                    )}
                  </span>
                  <span className="art-world-label"><span>{option.label}</span>{!gothic && <span className="art-world-check" aria-hidden="true">{style === key ? '✓' : '○'}</span>}</span>
                  <span id={`${id}-${key}-description`} className="art-world-description">{option.description}</span>
                  {manga && style === key ? (
                    <>
                      <span className="manga-select-seal" aria-hidden="true">選</span>
                      <span className="manga-select-status">ĐANG DÙNG</span>
                    </>
                  ) : gothic && pickedWorld === key ? (
                    <svg className="gothic-world-frame" viewBox="0 0 240 180" preserveAspectRatio="none" aria-hidden="true">
                      <path d={WORLD_FRAME} pathLength="1" vectorEffect="non-scaling-stroke" />
                    </svg>
                  ) : null}
                </label>
              );
            })}
          </div>
        </fieldset>

        {!belowFoldReady ? (
          <div ref={belowFoldSentinelRef} style={{ minHeight: 1100 }} aria-hidden="true" />
        ) : (
        <>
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
          <legend className="display-title card-title">{manga ? 'Màu điểm' : gothic ? 'Điểm màu' : 'Bảng màu'}{manga ? <i className="manga-kana" aria-hidden="true">特色</i> : null}</legend>
          {manga ? <p className="manga-palette-hint">Trang manga in hai màu: mực đen và một màu điểm. Màu bạn chọn tô cho chữ hiệu ứng, con dấu và tim trên logo.</p> : null}
          <div className="palette-grid">
            {(Object.keys(palettes) as Array<Exclude<PalettePreset, 'custom'>>).map((key) => {
              const colors = resolveThemeVariables({ ...draft, palettePreset: key });
              return (
                <label key={key} className={`palette-card ${draft.palettePreset === key ? 'is-on' : ''}`}
                  style={gothic ? undefined : { background: colors['--bg'], color: colors['--ink'], borderColor: colors['--border'] }}>
                  <input type="radio" name="palette" value={key} className="visually-hidden" checked={draft.palettePreset === key}
                    onChange={() => {
                      if (gothic) gothicSound.play('swatch');
                      edit((current) => ({ ...current, palettePreset: key }));
                    }} />
                  {gothic ? <GothicSwatch color={colors['--hot']} selected={draft.palettePreset === key} /> : (
                    <span className="palette-sign" aria-hidden="true"
                    style={{ background: colors['--sun'], borderColor: colors['--border'], ...(manga ? { '--sw': colors['--hot'] } : {}) } as React.CSSProperties}>
                    <span className="palette-ribbon" style={{ background: colors['--hot'], borderColor: colors['--border'] }} />
                    <span className="palette-dot" style={{ background: colors['--violet'], borderColor: colors['--border'] }} />
                    </span>
                  )}
                  <span className="palette-name">{palettes[key].label}</span>
                </label>
              );
            })}
            <label className={`palette-card is-custom ${draft.palettePreset === 'custom' ? 'is-on' : ''}`}>
              <input type="radio" name="palette" value="custom" className="visually-hidden" checked={draft.palettePreset === 'custom'} onChange={selectCustom} />
              {gothic ? (
                <GothicSwatch selected={draft.palettePreset === 'custom'}
                  color={draft.palettePreset === 'custom' ? vars['--hot'] : `conic-gradient(${Object.values(palettes).map(({ vars: colors }) => colors['--hot']).join(', ')}, ${palettes.warm_sun.vars['--hot']})`} />
              ) : <span className="palette-sign custom" aria-hidden="true" />}
              <span className="palette-name">Tự pha màu</span>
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
                        if (gothic) {
                          const now = performance.now();
                          if (now - lastColorChimeAt.current >= COLOR_CHIME_INTERVAL_MS) {
                            lastColorChimeAt.current = now;
                            gothicSound.play('swatch');
                          }
                        }
                        edit((current) => ({ ...current, customVars: { ...current.customVars, [key]: value } }));
                      }} />
                    <span>{accentOnly ? 'Điểm nhấn' : COLOR_LABELS[key]}</span>
                  </label>
                ))}
              </div>
              {!accentOnly ? <p className="theme-color-help">Màu chữ tự cân để dễ đọc trên nền và thẻ.</p> : null}
              {adjustedCard ? <p className="theme-color-help" role="status">Màu thẻ đang dùng màu nền để giữ chữ rõ. Chọn hai màu nền gần nhau để pha riêng màu thẻ.</p> : null}
              {adjustedSpot ? <p className="theme-color-help" role="status">{gothic
                ? 'Màu này hơi tối trên nền đen, nên đã được nâng sáng một chút để vẫn nhìn rõ.'
                : 'Màu điểm này quá nhạt trên giấy nên được in đậm hơn để con dấu và chữ hiệu ứng vẫn rõ.'}</p> : null}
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
                  <span className="font-name" style={{ fontFamily: fontVars['--font-sans'] }}>{key === world.fontPair ? `${manga || gothic ? 'Mặc định' : 'Font của style'} · ${world.fonts.display}` : fonts.label}</span>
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

        {gothic && <GothicSoundSwitches />}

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
          <button type="submit" disabled={saving || switchingTo !== null || !dirty} className="tactile-btn hot">
            {saving ? 'Đang lưu…' : dirty ? 'Lưu giao diện' : 'Đã lưu'}
          </button>
        </div>
        </>
        )}
      </form>
    </section>
  );
}
