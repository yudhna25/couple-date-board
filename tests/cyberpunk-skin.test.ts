import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { WORLD_UI } from '../src/worlds/ui';
import { cyberpunkWorld } from '../src/worlds/cyberpunk/world';
import { resolveThemeVariables } from '../src/lib/theme';
import postcss from 'postcss';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Bow } from '@/worlds/cyberpunk/bow';

const css = readFileSync('src/worlds/cyberpunk/skin.css', 'utf8');

it('renders a neon wireframe bow with broad glow strokes behind crisp cores', () => {
  // Vitest uses classic JSX; the existing bow relies on Next's automatic runtime.
  vi.stubGlobal('React', React);
  let markup: string;
  try { markup = renderToStaticMarkup(React.createElement(Bow)); }
  finally { vi.unstubAllGlobals(); }
  expect(markup).not.toMatch(/filter|blur|#[0-9a-f]{3,8}\b/i);
  const paths = [...markup.matchAll(/<path\b[^>]*>/g)].map(([path]) => path);
  expect(paths.length).toBeGreaterThanOrEqual(4);
  for (const path of paths) {
    expect(path).toContain('fill="none"');
    expect(path).toMatch(/stroke="var\(--(?:water|hot|ink)\)"/);
    expect(Number(path.match(/stroke-width="([\d.]+)"/)?.[1])).toBeGreaterThanOrEqual(2);
    expect(path).toContain('vector-effect="non-scaling-stroke"');
  }
  for (const glow of paths.filter(path => path.includes('opacity='))) {
    const geometry = glow.match(/ d="([^"]+)"/)?.[1];
    const core = paths.find(path => !path.includes('opacity=') && path.includes(`d="${geometry}"`));
    expect(core).toBeDefined();
    expect(Number(glow.match(/stroke-width="([\d.]+)"/)?.[1])).toBeGreaterThan(Number(core?.match(/stroke-width="([\d.]+)"/)?.[1]));
    expect(paths.indexOf(glow)).toBeLessThan(paths.indexOf(core!));
  }
  expect(paths.some(path => path.includes('opacity='))).toBe(true);
});
const rules = postcss.parse(css);
const declarations = (selector: string, property: string) => {
  const values: string[] = [];
  rules.walkRules((rule) => {
    if (rule.selectors.includes(`:root[data-art-style='cyberpunk'] ${selector}`))
      rule.walkDecls(property, (decl) => { values.push(decl.value); });
  });
  return values;
};

it('resolves every radius token to zero', () => {
  const vars = resolveThemeVariables({ palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: '', fontPair: 'playful', applyScope: 'both', lowScoreThreshold: 6, artStyle: 'cyberpunk' });
  for (const [key, value] of Object.entries(vars).filter(([key]) => key.includes('radius'))) expect(value, key).toBe('0');
});

it('draws neon diagonals on cut surfaces and controls', () => {
  for (const selector of ['.tactile-card', '.sheet-modal', '.tabbar-track', '.pin-gate', '.tactile-btn', '.notification-bell']) {
    expect(declarations(selector, 'background-image').join(' '), selector).toMatch(/linear-gradient[\s\S]*var\(--water\)/);
  }
  expect(declarations('.notification-bell', 'border-radius')).toContain('0');
});

it('removes ancestor clipping while a descendant has keyboard focus', () => {
  for (const selector of ['.tactile-card', '.sign', '.mini-sign', '.sheet-modal', '.notification-sheet', '.notification-toast', '.undo-bar', '.tabbar-track', '.event-card', '.st', '.pin-gate']) {
    expect(declarations(`${selector}:focus-within`, 'clip-path'), selector).toContain('none');
  }
});

it('uses palette-driven cut panels across the actual component groups', () => {
  expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|border-image|data:image|border-color\s*:/i);
  expect(css).toContain('--cut: 10px');
  expect(css).toContain('clip-path: polygon(');
  expect(css).toContain('var(--water)');
  for (const selector of ['.tactile-btn', '.chip', '.tool-btn', 'input', 'select', 'textarea', '.tactile-card', '.sign', '.mini-sign', '.sheet-modal', '.notification-sheet', '.sheet-close', '.tabbar-track', '.tabbar-pill', '.tabbar-btn', '.notification-toast', '.undo-bar', '.st', '.st-node', '.event-card', '.book', '.book-left-base', '.leaf-face', '.pin-gate', '.pin-input', '.notification-bell', '.partner-switch', '.partner-chip']) expect(css, selector).toContain(selector);
  expect(cyberpunkWorld.tokens?.['--world-border-width']).toBe('1px');
  expect(cyberpunkWorld.tokens?.['--world-pattern']).toBe('none');
});

it('preserves focus and invalid indicators on all fields', () => {
  for (const field of ["input:not([type='radio']):not([type='checkbox']):not([type='file'])", 'select', 'textarea']) {
    for (const state of [':focus-visible', "[aria-invalid='true']"]) expect(css).toContain(`:root[data-art-style='cyberpunk'] ${field}${state}`);
  }
  expect(css).toMatch(/:focus-visible\s*\{[^}]*box-shadow:[^}]*var\(--focus/s);
  expect(css).toMatch(/\[aria-invalid='true'\]\s*\{[^}]*box-shadow:[^}]*var\(--danger/s);
});

it('limits HUD ticks to card corners and motion to opted-in users', () => {
  expect(css).toContain('.tactile-card::before');
  expect(css).toContain('.tactile-card::after');
  expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*\.tactile-btn:hover[^\{]*\{[^}]*animation:/);
  expect(css).toMatch(/\.chip\.is-on[\s\S]*\.tabbar-btn\.is-active[\s\S]*animation:[^;]*120ms/);
  expect(css).toContain('background-position');
  expect(css).toContain('@media (prefers-reduced-motion: reduce)');
});

it('registers square stroke icons for navigation and common controls', () => {
  for (const name of ['tab-now', 'tab-calendar', 'tab-scrapbook', 'tab-couple', 'tab-theme', 'close', 'plus', 'check', 'bell'] as const) {
    const icon = WORLD_UI.cyberpunk.icons?.[name]?.();
    expect(icon, name).toBeDefined();
    expect(icon?.props.strokeLinecap).toBe('square');
    expect(icon?.props.strokeLinejoin).toBe('miter');
  }
});
