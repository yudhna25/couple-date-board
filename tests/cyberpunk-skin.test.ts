import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { WORLD_UI } from '../src/worlds/ui';
import { cyberpunkWorld } from '../src/worlds/cyberpunk/world';

const css = readFileSync('src/worlds/cyberpunk/skin.css', 'utf8');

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
