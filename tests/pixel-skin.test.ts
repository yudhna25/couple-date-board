import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync('src/worlds/pixel/skin.css', 'utf8');

it('uses palette-driven frames without replacing state border colors', () => {
  expect(css).not.toMatch(/border-image|data:image/);
  expect(css).toContain('var(--border)');
  expect(css).not.toMatch(/border-color\s*:/);
});

it('styles the actual navigation, event, book, PIN, timeline and sheet surfaces', () => {
  expect(readFileSync('src/components/tab1-current/RandomEventBanner.tsx', 'utf8')).toContain('className="event-card"');
  for (const selector of ['.tabbar-track', '.tabbar-pill', '.event-card', '.leaf-face', '.pin-gate', '.pin-input', '.partner-chip', '.st', '.st-node', '.sheet-modal', '.notification-sheet', '.notification-bell', '.partner-switch']) {
    expect(css, selector).toContain(selector);
  }
});

it('retains the field frame and visible focus and invalid indicators', () => {
  for (const state of [':focus-visible', "[aria-invalid='true']"]) {
    for (const field of ["input:not([type='radio']):not([type='checkbox']):not([type='file'])", 'select', 'textarea']) {
      expect(css).toContain(`:root[data-art-style='pixel'] ${field}${state}`);
    }
  }
  expect(css).toMatch(/:focus-visible\s*\{[^}]*box-shadow:[^}]*var\(--border\)[^}]*var\(--focus[,)]/s);
  expect(css).toMatch(/\[aria-invalid='true'\]\s*\{[^}]*box-shadow:[^}]*var\(--border\)[^}]*var\(--danger/s);
});

it('frames the close control and keeps stepped edges on buttons and chips', () => {
  expect(css).toContain(":root[data-art-style='pixel'] .sheet-close");
  expect(css).toContain(":root[data-art-style='pixel'] .sheet-close:active:not(:disabled)");
  expect(css).toMatch(/\.chip\s*\{[^}]*box-shadow:[^}]*var\(--border\)[^}]*var\(--world-press-shadow\)/s);
  expect(css).not.toMatch(/:root\[data-art-style='pixel'\] \.sheet\s*[,\{]/);
});

it('scales rem copy consistently without clobbering individual font sizes', () => {
  expect(css).toMatch(/:root\[data-art-style='pixel'\]\s*\{[^}]*font-size:\s*calc\(100% \* var\(--font-body-scale\)\)/);
  expect(css).not.toMatch(/p:not\(\.display-title\)|\.tl \.st p|\[style\*=/);
});
