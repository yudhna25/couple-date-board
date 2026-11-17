import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { HangingSignsHero } from '@/components/tab1-current/HangingSignsHero';
import { Sheet } from '@/components/Sheet';
import { WORLD_UI } from '@/worlds/ui';
import { animeWorld } from '@/worlds/anime/world';
import { resolveThemeVariables } from '@/lib/theme';
import { ARTWORLD_TOKEN_KEYS } from '@/worlds/types';
import type { ArtStyle } from '@/types/domain';

vi.mock('@/components/Portal', () => ({ Portal: ({ children }: { children: React.ReactNode }) => children }));
const css = readFileSync('src/worlds/anime/skin.css', 'utf8');
const render = (style: ArtStyle, node: React.ReactElement) => renderToStaticMarkup(React.createElement(ArtWorldProvider, { artStyle: style, children: node }));

it('mounts world frames in the sign and sheet only for worlds that provide them', () => {
  const sign = React.createElement(HangingSignsHero, { heroDates: [], selectedDateId: '', onSelectDateId: () => {}, viewerId: 'partner_a', ribbonText: '', nowMs: 0 });
  const sheet = React.createElement(Sheet, { title: 'Title', children: 'Content' });
  for (const style of ['anime', 'pixel'] as const) {
    expect(render(style, sign)).toContain('world-frame-sign');
    expect(render(style, sheet)).toContain('world-frame-sheet-head');
  }
  expect(render('illustration', sign)).toContain('world-frame-sign');
  expect(render('illustration', sheet)).not.toContain('world-frame');
});

it('resolves every panel radius to the intended sharp value', () => {
  const vars = resolveThemeVariables({ palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: '', fontPair: 'playful', applyScope: 'both', lowScoreThreshold: 6, artStyle: 'anime' });
  for (const key of ARTWORLD_TOKEN_KEYS.filter((token) => token.includes('radius'))) expect(vars[key], key).toBe('2px');
});

it('provides bold icons and a speech bubble frame', () => {
  for (const name of ['tab-now', 'tab-calendar', 'tab-scrapbook', 'tab-couple', 'tab-theme', 'close', 'plus', 'check', 'bell'] as const) {
    const icon = WORLD_UI.anime.icons?.[name]?.();
    expect(icon, name).toBeDefined();
    expect(icon?.props.strokeWidth, name).toBeGreaterThanOrEqual(3);
  }
  expect(WORLD_UI.anime.frames?.['sheet-head']).toBeDefined();
});

it('covers component groups with ink panels while preserving field states', () => {
  expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|border-image|data:image|border-color\s*:/i);
  for (const selector of ['.tactile-btn', '.chip', '.tool-btn', 'input', 'select', 'textarea', '.tactile-card', '.sign', '.mini-sign', '.sheet-modal', '.notification-sheet', '.sheet-close', '.tabbar-track', '.tabbar-pill', '.tabbar-btn', '.notification-toast', '.undo-bar', '.st', '.st-node', '.event-card', '.book', '.book-left-base', '.leaf-face', '.pin-gate', '.pin-input', '.notification-bell', '.partner-switch', '.partner-chip']) expect(css, selector).toContain(selector);
  for (const field of ["input:not([type='radio']):not([type='checkbox']):not([type='file'])", 'select', 'textarea']) {
    for (const state of [':focus-visible', "[aria-invalid='true']"]) expect(css).toContain(`:root[data-art-style='anime'] ${field}${state}`);
  }
  expect(css).toMatch(/:focus-visible\s*\{[^}]*box-shadow:[^}]*var\(--focus/s);
  expect(css).toMatch(/\[aria-invalid='true'\]\s*\{[^}]*box-shadow:[^}]*var\(--danger/s);
  expect(css).toContain('clip-path: polygon(');
  expect(css).toContain('.tactile-card::after');
  expect(animeWorld.tokens?.['--world-border-width']).toBe('3px');
  expect(animeWorld.tokens?.['--motion-ease-pop']).toBe('cubic-bezier(.7,0,.2,1)');
});

it('limits screentone to decor and runs the press burst only with motion enabled', () => {
  expect(css).toContain('var(--world-pattern)');
  expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*\.tactile-btn:active[^\{]*::after[\s\S]*repeating-conic-gradient/);
  expect(css).toMatch(/opacity:\s*\.25/);
  expect(css).toMatch(/animation:[^;]*160ms[^;]*\b1\b/);
  expect(css).toContain('pointer-events: none');
  expect(css).toContain('@media (prefers-reduced-motion: reduce)');
});


it('preserves positioning of shared buttons and cards and anchors the create burst', () => {
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [, selectors, declarations] = match;
    if (/(?:^|;)\s*position\s*:/.test(declarations)) {
      expect(selectors).not.toMatch(/(?:^|\s)\.tactile-(?:btn|card)\s*(?:,|$)/);
    }
  }
  expect(css).toMatch(/\.tactile-btn:not\(\.create-btn\)\s*\{[^}]*position:\s*relative/);
  expect(css).toMatch(/\.tactile-btn:active:not\(:disabled\)::after/);
});

it('keeps the ink shadow outside the clipped card in all focus states', () => {
  const card = css.match(/\.tactile-card\s*\{([^}]*)\}/)?.[1] ?? '';
  expect(card).not.toMatch(/clip-path:|filter:/);
  expect(card).toMatch(/box-shadow:\s*none/);
  expect(css).not.toMatch(/\.tactile-card:focus-within\s*\{[^}]*clip-path/);
  const shadow = css.match(/\.tactile-card::before\s*\{([^}]*)\}/)?.[1] ?? '';
  expect(shadow).toContain('background: var(--border)');
  expect(shadow).toContain('transform: translate(3px, 3px)');
  expect(css).toMatch(/\.tactile-card::after\s*\{[^}]*background-image:/);
  expect(css).toMatch(/\.tactile-card::after\s*\{[^}]*position:\s*absolute[^}]*clip-path:\s*polygon/);
});

it('reserves a separate strip for the sheet speech bubble', () => {
  expect(css).toMatch(/\.sheet-head\s*\{[^}]*padding-bottom:\s*16px/);
  expect(css).toMatch(/\.world-frame-sheet-head\s*\{[^}]*--sheet-frame-left:\s*0[^}]*--sheet-frame-right:\s*auto[^}]*--sheet-frame-bottom:\s*3px/);
});

it('uses Dela Gothic One and Yomogi with Japanese SFX subsets', async () => {
  const { existsSync, statSync } = await import('node:fs');
  const { MANGA_SFX_GLYPHS } = await import('@/components/intro/manga/glyphs');
  expect(animeWorld.fonts).toEqual({ display: 'Dela Gothic One', body: 'Yomogi' });
  expect(animeWorld.tokens?.['--font-sans']).toContain('--ff-yomogi');
  expect(animeWorld.tokens?.['--font-sans']).toContain("'Manga Hand JP'");
  expect(animeWorld.tokens?.['--font-display']).toContain("'Manga SFX'");
  const fontsCss = readFileSync('src/styles/fonts.css', 'utf8');
  expect(fontsCss).toMatch(/font-family: 'Manga SFX';[^}]*url\('\/fonts\/manga-sfx-dela\.woff2'\)/s);
  expect(fontsCss).toMatch(/font-family: 'Manga Hand JP';[^}]*url\('\/fonts\/manga-sfx-yomogi\.woff2'\)/s);
  for (const f of ['public/fonts/manga-sfx-dela.woff2', 'public/fonts/manga-sfx-yomogi.woff2']) {
    expect(existsSync(f), f).toBe(true);
    expect(statSync(f).size, f).toBeLessThan(40_000);
  }
  for (const ch of 'チラッ…ん？ドキッ♡見た？きゅんいま！') expect(MANGA_SFX_GLYPHS, ch).toContain(ch);
});
