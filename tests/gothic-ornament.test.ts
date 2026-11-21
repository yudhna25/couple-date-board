import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Rose } from '@/components/gothic/Rose';
import { circ, thornPath } from '@/components/gothic/thorns';
import { ICON_NAMES, missingIcons, WORLD_UI } from '@/worlds/ui';

it('draws thorns as one continuous path', () => {
  const d = thornPath(circ(0, 0, 19), { steps: 48, every: 4, len: 3.4, start: 2 });
  expect(d.match(/M/g)).toHaveLength(1);
});

it('gives gothic all 25 icons in a 1.25 px round line, and both frames', () => {
  expect(missingIcons('gothic')).toEqual([]);
  for (const name of ICON_NAMES) {
    const el = WORLD_UI.gothic.icons![name]!();
    expect(el.props.strokeWidth, name).toBe(1.25);
    expect(el.props.strokeLinecap, name).toBe('round');
  }
  expect(WORLD_UI.gothic.frames?.sign && WORLD_UI.gothic.frames?.['sheet-head']).toBeTruthy();
});

it('renders each rose state', () => {
  for (const s of ['bud', 'bud-lit', 'open', 'now', 'black'] as const)
    expect(renderToStaticMarkup(createElement(Rose, { state: s }))).toContain(`data-state="${s}"`);
});
