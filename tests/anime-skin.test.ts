import { readdirSync, readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { HangingSignsHero } from '@/components/tab1-current/HangingSignsHero';
import { Sheet } from '@/components/Sheet';
import { WORLD_UI } from '@/worlds/ui';
import { animeWorld } from '@/worlds/anime/world';
import { contrastRatio, resolveThemeVariables } from '@/lib/theme';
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

const SURFACES = ['.tactile-btn', '.chip', '.tool-btn', 'input', 'select', 'textarea', '.tactile-card', '.sign', '.mini-sign', '.sheet-modal', '.notification-sheet', '.sheet-close', '.notification-toast', '.undo-bar', '.st', '.st-node', '.event-card', '.book', '.book-left-base', '.leaf-face', '.pin-gate', '.pin-input', '.partner-chip'];
const rules = () => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));

it('frames every component group in hand-drawn ink while preserving field states', () => {
  const pencilTokens = /^  --pencil(?:-ink)?: #[0-9a-f]{6};$/gim;
  const pencilInk = css.match(/--pencil-ink: (#[0-9a-f]{6});/i)?.[1] ?? '';
  expect(css.replace(pencilTokens, '')).not.toMatch(/#[0-9a-f]{3,8}\b|data:image|border-color\s*:/i);
  expect(contrastRatio(pencilInk, animeWorld.colors['--bg'])).toBeGreaterThanOrEqual(4.5);
  const borderImages = [...css.matchAll(/border-image:\s*([^;]+);/g)].map((m) => m[1]);
  for (const value of borderImages) expect(value).toMatch(/^url\('\/worlds\/anime\/ink\/(card|button|field|bubble|tab)\.svg'\)/);
  for (const selector of SURFACES) {
    const inked = rules().some(({ sel, body }) => sel.split(',').some((one) => one.includes(selector)) && /border-image:|var\(--tone-|--ink-frame/.test(body));
    expect(inked, selector).toBe(true);
  }
  for (const field of ["input:not([type='radio']):not([type='checkbox']):not([type='file'])", 'select', 'textarea']) {
    for (const state of [':focus-visible', "[aria-invalid='true']"]) expect(css).toContain(`:root[data-art-style='anime'] ${field}${state}`);
  }
  expect(css).toMatch(/:focus-visible\s*\{[^}]*box-shadow:[^}]*var\(--focus/s);
  expect(css).toMatch(/\[aria-invalid='true'\]\s*\{[^}]*box-shadow:[^}]*var\(--danger/s);
  for (const tone of ['--tone-light', '--tone-mid', '--tone-dark']) expect(css).toMatch(new RegExp(`${tone}:\\s*radial-gradient`));
  for (const { sel, body } of rules()) if (/filter:\s*url\(/.test(body)) expect(sel).toContain('.sign');
  expect(animeWorld.tokens?.['--world-border-width']).toBe('3px');
  expect(animeWorld.tokens?.['--motion-ease-pop']).toBe('cubic-bezier(.7,0,.2,1)');
});

it('keeps live and primary visible without relying on the accent', () => {
  expect(css).toMatch(/\.st\.now\s*\{[^}]*box-shadow:[^}]*var\(--ink\)/);
  expect(css).toMatch(/\.tactile-btn\.hot\s*\{[^}]*box-shadow:[^}]*var\(--ink\)/);
});

it('scopes every rule to the anime world', () => {
  for (const { sel } of rules()) {
    if (/^(from|to|\d+%)$/.test(sel)) continue; // keyframe steps
    for (const one of sel.split(',')) expect(one.trim(), one).toMatch(/^:root\[data-art-style='anime'\]/);
  }
});

it('uses paper, ink and one wine-red accent', () => {
  expect(animeWorld.colors['--bg']).toBe('#FCFBF8');
  expect(animeWorld.colors['--card']).toBe('#FCFBF8');
  expect(animeWorld.colors['--ink']).toBe('#121012');
  expect(animeWorld.colors['--border']).toBe('#121012');
  expect(animeWorld.colors['--hot']).toBe('#B3243A');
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

it('draws the card surface and its screentone shadow on separate layers', () => {
  const card = css.match(/\.tactile-card\s*\{([^}]*)\}/)?.[1] ?? '';
  expect(card).not.toMatch(/clip-path:|filter:/);
  expect(card).toMatch(/box-shadow:\s*none/);
  const shadow = css.match(/\.tactile-card::before\s*\{([^}]*)\}/)?.[1] ?? '';
  expect(shadow).toContain('background: var(--tone-mid)');
  expect(shadow).toMatch(/transform: translate\(4px, 4px\)/);
  expect(css).toMatch(/\.tactile-card::after\s*\{[^}]*border-image: url\('\/worlds\/anime\/ink\/card\.svg'\)/);
});

it('reserves a separate strip for the sheet speech bubble', () => {
  expect(css).toMatch(/\.sheet-head\s*\{[^}]*padding-bottom:\s*16px/);
  expect(css).toMatch(/\.world-frame-sheet-head\s*\{[^}]*--sheet-frame-left:\s*0[^}]*--sheet-frame-right:\s*auto[^}]*--sheet-frame-bottom:\s*3px/);
});

it('preserves the self-hosted Japanese SFX faces used by the anime intro', async () => {
  const { existsSync, statSync } = await import('node:fs');
  const { MANGA_SFX_GLYPHS } = await import('@/components/intro/manga/glyphs');
  const fontsCss = readFileSync('src/styles/fonts.css', 'utf8');
  expect(fontsCss).toMatch(/font-family: 'Manga SFX';[^}]*url\('\/fonts\/manga-sfx-dela\.woff2'\)/s);
  expect(fontsCss).toMatch(/font-family: 'Manga Hand JP';[^}]*url\('\/fonts\/manga-sfx-yomogi\.woff2'\)/s);
  for (const f of ['public/fonts/manga-sfx-dela.woff2', 'public/fonts/manga-sfx-yomogi.woff2']) {
    expect(existsSync(f), f).toBe(true);
    expect(statSync(f).size, f).toBeLessThan(40_000);
  }
  for (const ch of 'チラッ…ん？ドキッ♡見た？きゅんいま！') expect(MANGA_SFX_GLYPHS, ch).toContain(ch);
});

it('assigns the five manga typography roles and registers the Vietnamese faces', () => {
  const vars = resolveThemeVariables({
    artStyle: 'anime', palettePreset: 'warm_sun', fontPair: 'editorial',
    mascotPack: 'elements', ribbonText: '', applyScope: 'self', lowScoreThreshold: 6,
  });
  expect(animeWorld.fonts).toEqual({ display: 'Noto Serif', body: 'Be Vietnam Pro' });
  expect(vars['--font-display']).toContain('var(--ff-noto-serif)');
  expect(vars['--font-sans']).toContain('var(--ff-be-vietnam-pro)');
  expect(vars['--font-jp']).toContain("'Noto Serif JP'");
  expect(vars['--font-num']).toContain('var(--ff-manga-num)');
  expect(vars['--font-hand']).toContain('var(--ff-patrick)');

  const fonts = readFileSync('src/app/fonts.ts', 'utf8');
  expect(fonts).toMatch(/Noto_Serif\(\{[^\n]*'vietnamese'[^\n]*'800'[^\n]*'900'/);
  expect(fonts).toMatch(/Be_Vietnam_Pro\(\{[^\n]*'vietnamese'/);
});

// The subset script is the one list of Japanese glyphs the self-hosted serif carries.
const SUBSET_GLYPHS = readFileSync('scripts/subset-manga-jp.py', 'utf8').match(/^GLYPHS = "([^"]+)"$/m)![1];

it('subsets every Japanese character the manga UI prints', () => {
  const used = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(file);
      else if (/\.(tsx|css)$/.test(entry.name)) {
        for (const ch of readFileSync(file, 'utf8').match(/[　-ヿ一-鿿＀-￯]/gu) ?? []) used.add(ch);
      }
    }
  };
  walk('src');
  expect([...used].filter((ch) => !SUBSET_GLYPHS.includes(ch)).join('')).toBe('');
});

it('serves the supplied Japanese glyphs at weights 700 and 900', () => {
  const glyphs = SUBSET_GLYPHS;
  const codePoints = [...new Set([...glyphs].map((glyph) => glyph.codePointAt(0)!))].sort((a, b) => a - b);
  const fonts = readFileSync('src/styles/fonts.css', 'utf8');
  const faces = [...fonts.matchAll(/@font-face\s*\{([^}]*font-family: 'Noto Serif JP';[^}]*)\}/g)]
    .map((match) => match[1]);
  expect(faces).toHaveLength(2);
  for (const weight of [700, 900]) {
    const face = faces.find((block) => block.includes(`font-weight: ${weight};`));
    const file = `/fonts/manga-jp-serif-${weight}.woff2`;
    expect(face).toContain(`url('${file}')`);
    const advertised = [...face!.matchAll(/U\+([\dA-F]+)/g)].map((match) => parseInt(match[1], 16));
    expect(advertised).toEqual(codePoints);
    expect(readFileSync(`public${file}`).subarray(0, 4).toString()).toBe('wOF2');
  }
});

it('draws all icons as hand-inked strokes', async () => {
  const { ICON_NAMES } = await import('@/worlds/ui');
  const { renderToStaticMarkup: html } = await import('react-dom/server');
  for (const name of ICON_NAMES) {
    const icon = WORLD_UI.anime.icons?.[name]?.();
    expect(icon, name).toBeDefined();
    expect(Number(icon?.props.strokeWidth), name).toBeGreaterThanOrEqual(2.5);
    const ds = [...html(icon!).matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
    // Count curve segments, including implicit repeats after one command letter.
    const curves = (d: string) => [...d.matchAll(/([cqsCQS])([^a-zA-Z]*)/g)]
      .reduce((n, [, cmd, args]) => n + Math.floor((args.match(/-?\d*\.?\d+/g) ?? []).length / (/[cC]/.test(cmd) ? 6 : 4)), 0);
    // Pen strokes only: no ruled segments anywhere, and the icon does curve.
    for (const d of ds) expect(d, `${name} uses a ruled line`).not.toMatch(/[lLhHvV]/);
    expect(ds.reduce((n, d) => n + curves(d), 0), `${name} has hand-drawn curves`).toBeGreaterThanOrEqual(2);
  }
});
