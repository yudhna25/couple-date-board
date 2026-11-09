import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import postcss from 'postcss';
import { WORLD_UI } from '@/worlds/ui';
import { resolveThemeVariables } from '@/lib/theme';

const css = existsSync('src/worlds/retro/skin.css') ? readFileSync('src/worlds/retro/skin.css', 'utf8') : '';
const rules = postcss.parse(css);
const declarations = (selector: string, property: string) => {
  const values: string[] = [];
  rules.walkRules((rule) => {
    if (rule.selectors.includes(`:root[data-art-style='retro'] ${selector}`)) rule.walkDecls(property, (decl) => { values.push(decl.value); });
  });
  return values;
};

it('resolves CRT and cassette-key tokens in the effective theme', () => {
  const vars = resolveThemeVariables({ palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: '', fontPair: 'playful', applyScope: 'both', lowScoreThreshold: 6, artStyle: 'retro' });
  expect(vars['--world-card-radius']).toBe('18px / 22px');
  expect(vars['--world-press-shadow']).toBe('0 3px 0 var(--border)');
  expect(vars['--world-press-offset']).toBe('3px');
  expect(vars['--world-pattern']).toBe('none');
});

it('keeps the sunset band out of grid and flex card layout', () => {
  expect(declarations('.tactile-card', 'box-shadow').join(' ')).toContain('inset');
  const band = declarations('.tactile-card', 'background-image').join(' ');
  for (const color of ['--hot', '--sun', '--water']) expect(band).toContain(`var(${color})`);
  expect(declarations('.tactile-card', 'background-size')).toContain('100% 6px');
  expect(declarations('.tactile-card', 'background-position')).toContain('top center');
  expect(declarations('.tactile-card', 'background-repeat')).toContain('no-repeat');
  expect(declarations('.tactile-card', 'clip-path')).toEqual([]);
  for (const pseudo of ['.tactile-card::before', '.tactile-card::after']) {
    expect(declarations(pseudo, 'content')).toEqual([]);
  }
});

it('preserves mobile control shapes and other world previews', () => {
  const mobileRules: string[] = [];
  rules.walkAtRules('media', (media) => {
    if (media.params === '(max-width: 899px)' || media.params === '(max-width: 719px)') mobileRules.push(media.toString());
  });
  expect(mobileRules.join(' ')).toMatch(/\.create-btn\s*\{[^}]*border-radius:\s*50%/);
  expect(mobileRules.join(' ')).toMatch(/\.sheet-modal\s*\{[^}]*border-radius:\s*18px 18px 0 0/);
  expect(declarations('.theme-live-preview', 'background-image')).toEqual([]);
  expect(declarations(".theme-live-preview[data-art-style='retro']", 'background-image')).toContain('none');
});

it('covers all component groups with palette-driven styling and field states', () => {
  expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|border-image|data:image|border-color\s*:/i);
  for (const selector of ['.tactile-btn', '.chip', '.tool-btn', 'input', 'select', 'textarea', '.tactile-card', '.sign', '.mini-sign', '.sheet-modal', '.notification-sheet', '.sheet-close', '.tabbar-track', '.tabbar-pill', '.tabbar-btn', '.notification-toast', '.undo-bar', '.st', '.st-node', '.event-card', '.book', '.book-left-base', '.leaf-face', '.pin-gate', '.pin-input', '.notification-bell', '.partner-switch', '.partner-chip']) expect(css, selector).toContain(selector);
  for (const field of ["input:not([type='radio']):not([type='checkbox']):not([type='file'])", 'select', 'textarea']) {
    expect(declarations(`${field}:focus-visible`, 'box-shadow').join(' ')).toContain('var(--focus');
    expect(declarations(`${field}[aria-invalid='true']`, 'box-shadow').join(' ')).toContain('var(--danger-ink)');
    const both = declarations(`${field}[aria-invalid='true']:focus-visible`, 'box-shadow').join(' ');
    expect(both).toContain('var(--focus'); expect(both).toContain('var(--danger-ink)');
  }
});

it('uses press tokens and leaves shared positioning untouched', () => {
  for (const selector of ['.tactile-btn', '.chip', '.tool-btn']) {
    expect(declarations(selector, 'box-shadow')).toContain('var(--world-press-shadow)');
    expect(declarations(`${selector}:active:not(:disabled)`, 'transform')).toContain('translateY(var(--world-press-offset))');
    expect(declarations(`${selector}:active:not(:disabled)`, 'box-shadow')).toContain('none');
    expect(declarations(selector, 'position')).toEqual([]);
  }
  expect(declarations('.tactile-card', 'position')).toEqual([]);
});

it('registers thick flat-capped icons for tabs and common controls', () => {
  for (const name of ['tab-now', 'tab-calendar', 'tab-scrapbook', 'tab-couple', 'tab-theme', 'close', 'plus', 'check', 'bell'] as const) {
    const icon = WORLD_UI.retro.icons?.[name]?.();
    expect(icon, name).toBeDefined();
    expect(icon?.props.strokeWidth, name).toBeGreaterThanOrEqual(3);
    expect(icon?.props.strokeLinecap, name).toBe('butt');
  }
});

it('runs the slow roll once only when motion is allowed', () => {
  expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*animation:\s*retro-roll\s+[^;]*\b1\b/);
  expect(css).toContain('@media (prefers-reduced-motion: reduce)');
});
