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
  for (const selector of ['.tabbar-track', '.tabbar-pill', '.event-card', '.leaf-face', '.pin-gate', '.pin-input', '.partner-chip', '.st', '.st-node', '.sheet', '.notification-sheet', '.notification-bell', '.partner-switch']) {
    expect(css, selector).toContain(selector);
  }
});

it('scales rem copy consistently without clobbering individual font sizes', () => {
  expect(css).toMatch(/:root\[data-art-style='pixel'\]\s*\{[^}]*font-size:\s*calc\(100% \* var\(--font-body-scale\)\)/);
  expect(css).not.toMatch(/p:not\(\.display-title\)|\.tl \.st p|\[style\*=/);
});
