import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeStudioView } from '@/components/tab5-theme/ThemeStudioView';
import { ART_STYLES, getArtWorld } from '@/lib/art-worlds';
import { contrastRatio, getPalettePresets, resolveThemeVariables } from '@/lib/theme';
import type { ThemeConfig } from '@/types/domain';

const theme = (artStyle: string): ThemeConfig => ({
  artStyle, palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: 'OUR DATE BOARD',
  fontPair: getArtWorld(artStyle as never).fontPair, applyScope: 'both', lowScoreThreshold: 6,
} as ThemeConfig);
const render = (artStyle: string) => renderToStaticMarkup(React.createElement(ThemeStudioView, {
  theme: theme(artStyle), onSaveTheme: async () => {}, onPreviewTheme: () => {}, onReplayIntro: () => {},
}));

describe('Theme studio in the manga world', () => {
  it('prints the 設定 heading mark and kana on each section, hidden from assistive tech', () => {
    const html = render('anime');
    expect(html).toMatch(/<span class="manga-vjp" aria-hidden="true">設定<\/span>/);
    for (const kana of ['ワールド', '特色', '書体']) expect(html).toContain(`<i class="manga-kana" aria-hidden="true">${kana}</i>`);
  });

  it('stamps only the selected world with the 選 seal and a visible ĐANG DÙNG label', () => {
    const html = render('anime');
    expect(html.match(/class="manga-select-seal"/g)).toHaveLength(1);
    expect(html.match(/class="manga-select-status"/g)).toHaveLength(1);
    const card = html.split('class="art-world-card is-on"')[1].split('</label>')[0];
    expect(card).toContain('<span class="manga-select-seal" aria-hidden="true">選</span>');
    expect(card).toContain('<span class="manga-select-status">ĐANG DÙNG</span>');
  });

  it('lists the Anime world card first only while Anime is shown, keeping ART_STYLES order elsewhere', () => {
    const cardOrder = (html: string) => [...html.matchAll(/<label[^>]*data-art-style="([^"]+)"/g)].map((m) => m[1]);
    expect(cardOrder(render('anime'))).toEqual(['anime', 'illustration', 'cyberpunk', 'retro', 'lollipop', 'pixel', 'gothic']);
    for (const world of ['illustration', 'pixel', 'cyberpunk', 'retro', 'lollipop', 'gothic']) {
      expect(cardOrder(render(world)), world).toEqual(['illustration', 'anime', 'cyberpunk', 'retro', 'lollipop', 'pixel', 'gothic']);
    }
  });

  it('labels the Anime world font pair Mặc định · Noto Serif while keeping every control and accessible name', () => {
    const html = render('anime');
    expect(html).toContain('Mặc định · Noto Serif');
    expect(html).not.toContain('Font của style · Noto Serif');
    expect(html).toContain('Xem lại intro');
    expect(html.match(/name="art-world"/g)).toHaveLength(7);
    expect(html.match(/name="palette"/g)).toHaveLength(5);
    expect(html.match(/name="font"/g)).toHaveLength(3);
    expect(html).toContain('Chữ trên ruy-băng');
    expect(html.match(/name="scope"/g)).toHaveLength(2);
    expect(html).toContain('Đã lưu');
  });

  it('hands each palette its spot colour for the round screentone swatch', () => {
    const html = render('anime');
    const swatches = html.match(/class="palette-sign"[^>]*style="[^"]*--sw:#[0-9A-Fa-f]{6}/g) ?? [];
    expect(swatches.length).toBeGreaterThan(1);
  });

  it('names the palette the spot colour and says what it paints', () => {
    const html = render('anime');
    expect(html).toMatch(/<legend class="display-title card-title">Màu điểm</);
    expect(html).toContain('Trang manga in hai màu: mực đen và một màu điểm.');
  });

  it('adds none of it in other worlds', () => {
    for (const world of ['illustration', 'pixel', 'cyberpunk', 'retro', 'lollipop']) {
      const html = render(world);
      expect(html).not.toMatch(/manga-vjp|manga-kana|manga-select-seal|manga-select-status|--sw:|Màu điểm|Trang manga|Mặc định ·|ĐANG DÙNG/);
      expect(html).toMatch(/<legend class="display-title card-title">Bảng màu</);
    }
  });

  // gothic branches on its own; see tests/gothic-*.test.*
  it.each(ART_STYLES.filter((style) => style !== 'anime' && style !== 'gothic'))('keeps the %s theme studio markup byte for byte', (style) => {
    const html = [
      render(style),
      renderToStaticMarkup(React.createElement(ThemeStudioView, {
        theme: { ...theme(style), palettePreset: 'custom', customVars: { '--bg': '#FFF5F6', '--hot': '#A63748' } } as ThemeConfig,
        onSaveTheme: async () => {}, onPreviewTheme: () => {}, onReplayIntro: () => {},
      })),
    ];
    const hash = createHash('sha256').update(JSON.stringify(html)).digest('hex');
    expect(hash).toMatchSnapshot();
  });
});

describe('Manga spot colours', () => {
  const paper = '#FCFBF8';
  const spot = (palettePreset: string, customVars?: Record<string, string>) =>
    resolveThemeVariables({ ...theme('anime'), palettePreset, customVars } as ThemeConfig)['--hot'];

  it('offers the approved spot inks, named for the colour they print', () => {
    const presets = getPalettePresets('anime');
    expect(Object.fromEntries(Object.entries(presets).map(([key, { label, vars }]) => [key, [label, vars['--hot']]]))).toEqual({
      warm_sun: ['Đỏ rượu', '#B3243A'],
      romantic_rose: ['Hồng', '#D9547A'],
      midnight_cocktail: ['Matcha', '#2E7D5B'],
      ocean_breeze: ['Lam biển', '#2F5DA8'],
    });
    for (const key of Object.keys(presets)) expect(contrastRatio(spot(key), paper), key).toBeGreaterThanOrEqual(3);
    expect(spot('ocean_breeze')).toBe('#2F5DA8');
  });

  it('keeps the other worlds on their full palettes', () => {
    expect(getPalettePresets('illustration').ocean_breeze.label).toBe('Biển nhạt');
    expect(getPalettePresets('pixel').romantic_rose.label).toBe('Hồng & matcha');
  });

  it('deepens a custom spot too pale to print on paper, and keeps one that already reads', () => {
    for (const pale of ['#FCFBF8', '#FFFFFF', '#FFE4EC']) {
      const hot = spot('custom', { '--hot': pale });
      expect(hot).not.toBe(pale);
      expect(contrastRatio(hot, paper), pale).toBeGreaterThanOrEqual(3);
    }
    expect(spot('custom', { '--hot': '#2F5DA8' })).toBe('#2F5DA8');
  });

  it('tells the couple when their custom spot was deepened', () => {
    const html = renderToStaticMarkup(React.createElement(ThemeStudioView, {
      theme: { ...theme('anime'), palettePreset: 'custom', customVars: { '--hot': '#FFE4EC' } } as ThemeConfig,
      onSaveTheme: async () => {}, onPreviewTheme: () => {}, onReplayIntro: () => {},
    }));
    expect(html).toContain('Màu điểm này quá nhạt trên giấy nên được in đậm hơn để con dấu và chữ hiệu ứng vẫn rõ.');
    expect(render('anime')).not.toContain('quá nhạt trên giấy');
  });
});

describe('Theme studio manga stylesheet', () => {
  it('styles nothing outside the theme studio, keeps >= 11px status text, and hides anime marks outside anime', () => {
    const css = readFileSync('src/components/tab5-theme/theme-studio-manga.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // Split selector lists on top-level commas only, not the ones inside :is(…).
    const selectors = [...css.matchAll(/([^{}@]+)\{[^{}]*\}/g)].flatMap(([, sel]) => sel.split(/,(?![^()]*\))/).map((one) => one.trim()))
      .filter((sel) => sel && !/^(from|to|\d+%)$/.test(sel));
    expect(selectors.length).toBeGreaterThan(10);
    for (const sel of selectors) expect(sel, sel).toContain('.theme-studio');
    expect(css).toContain('.manga-select-status');
    const statusRule = css.match(/\.manga-select-status\s*\{([^}]*)\}/)?.[1] ?? '';
    const statusPx = Number(statusRule.match(/(?:font-size|font\s*:[^;]*?\b)\s*(\d+(?:\.\d+)?)px/)?.[1] ?? 0);
    expect(statusPx).toBeGreaterThanOrEqual(11);
  });
});
