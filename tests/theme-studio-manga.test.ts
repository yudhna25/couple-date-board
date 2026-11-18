import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeStudioView } from '@/components/tab5-theme/ThemeStudioView';
import { getArtWorld } from '@/lib/art-worlds';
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

  it('stamps only the selected world with the 選 seal', () => {
    const html = render('anime');
    expect(html.match(/class="manga-select-seal"/g)).toHaveLength(1);
    const card = html.split('class="art-world-card is-on"')[1].split('</label>')[0];
    expect(card).toContain('<span class="manga-select-seal" aria-hidden="true">選</span>');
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
      expect(html).not.toMatch(/manga-vjp|manga-kana|manga-select-seal|--sw:|Màu điểm|Trang manga/);
      expect(html).toMatch(/<legend class="display-title card-title">Bảng màu</);
    }
  });
});
