import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import postcss from 'postcss';
import { WORLD_UI } from '@/worlds/ui';
import { resolveThemeVariables } from '@/lib/theme';
import { ARTWORLD_TOKEN_KEYS } from '@/worlds/types';

const css = readFileSync('src/worlds/lollipop/skin.css', 'utf8');
const rules = postcss.parse(css);
const declarations = (selector: string, property: string) => {
  const values: string[] = [];
  rules.walkRules(rule => { if (rule.selectors.includes(`:root[data-art-style='lollipop'] ${selector}`)) rule.walkDecls(property, decl => { values.push(decl.value); }); });
  return values;
};
it('resolves round radii and jelly press tokens', () => {
  const vars = resolveThemeVariables({ palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: '', fontPair: 'playful', applyScope: 'both', lowScoreThreshold: 6, artStyle: 'lollipop' });
  for (const key of ARTWORLD_TOKEN_KEYS.filter(key => key.includes('radius'))) expect(parseInt(vars[key] as string), key).toBeGreaterThanOrEqual(24);
  expect(vars['--world-press-shadow']).toBeTruthy();
  expect(vars['--motion-ease-pop']).toContain('cubic-bezier');
});
it('frames every component group with palette-driven outlines and preserves field states', () => {
  expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|border-image|data:image|border-color\s*:/i);
  for (const selector of ['.tactile-btn', '.chip', '.tool-btn', 'input', 'select', 'textarea', '.tactile-card', '.sign', '.mini-sign', '.sheet-modal', '.notification-sheet', '.sheet-close', '.tabbar-track', '.tabbar-pill', '.tabbar-btn', '.notification-toast', '.undo-bar', '.st', '.st-node', '.event-card', '.book', '.book-left-base', '.leaf-face', '.pin-gate', '.pin-input', '.notification-bell', '.partner-switch', '.partner-chip']) expect(css, selector).toContain(selector);
  expect(declarations('.tactile-card', 'outline').join()).toContain('var(--hot) 35%');
  expect(declarations('.tactile-card', 'outline-offset')).toContain('3px');
  for (const field of ["input:not([type='radio']):not([type='checkbox']):not([type='file'])", 'select', 'textarea']) {
    expect(declarations(`${field}:focus-visible`, 'box-shadow').join()).toContain('var(--focus');
    expect(declarations(`${field}[aria-invalid='true']`, 'box-shadow').join()).toContain('var(--danger-ink)');
    expect(declarations(`${field}[aria-invalid='true']:focus-visible`, 'box-shadow').join()).toContain('var(--focus');
  }
  expect(css).toMatch(/:focus-visible[^{}]*\{[^}]*outline[^}]*var\(--focus/s);
});
it('limits dots to edge strips, preserves shapes and shared positioning', () => {
  expect(declarations('.tactile-card', 'background-image').join()).toMatch(/^radial-gradient\(/);
  expect(declarations('.tactile-card', 'background-size')).toContain('12px 8px');
  expect(declarations('.tactile-card', 'background-position')).toContain('top center');
  expect(declarations('.tactile-card', 'background-repeat')).toContain('repeat-x');
  for (const selector of ['.tactile-card', '.tactile-btn', '.chip', '.tool-btn']) expect(declarations(selector, 'position')).toEqual([]);
  expect(css).toMatch(/\.create-btn\s*\{[^}]*border-radius:\s*50%/);
  expect(css).toMatch(/\.sheet-modal\s*\{[^}]*border-radius:\s*24px 24px 0 0/);
});
it('overrides candy shadows for disabled and pressed controls', () => {
  for (const selector of ['.tactile-btn', '.chip', '.tool-btn', '.sheet-close', '.notification-bell', '.partner-switch', '.partner-chip']) {
    expect(declarations(`${selector}:disabled`, 'box-shadow'), selector).toContain('none');
    expect(declarations(`${selector}:disabled`, 'color'), selector).toContain('var(--muted)');
    expect(declarations(`${selector}:disabled`, 'background'), selector).toContain('var(--bg)');
    expect(declarations(`${selector}:active:not(:disabled)`, 'box-shadow'), selector).toContain('none');
    expect(declarations(`${selector}:active:not(:disabled)`, 'transform'), selector).toContain('translateY(var(--world-press-offset))');
  }
});
it('registers plump rounded icons for tabs and common controls', () => {
  for (const name of ['tab-now', 'tab-calendar', 'tab-scrapbook', 'tab-couple', 'tab-theme', 'close', 'plus', 'check', 'bell'] as const) {
    const icon = WORLD_UI.lollipop.icons?.[name]?.();
    expect(icon, name).toBeDefined();
    expect(icon?.props.strokeWidth, name).toBeGreaterThanOrEqual(3);
    expect(icon?.props.strokeLinecap, name).toBe('round');
  }
});
it('runs the squash once only when motion is allowed', () => {
  expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*animation:\s*lollipop-jelly\s+[^;]*\b1\b/);
  expect(css).toContain('scale(1.06, .92)');
  expect(css).toContain('var(--motion-ease-pop)');
  expect(css).toContain('@media (prefers-reduced-motion: reduce)');
});
