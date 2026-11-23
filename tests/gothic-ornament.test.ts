import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { Rose } from '@/components/gothic/Rose';
import { cachedThornWave, circ, clearThornCaches, sampleSvgThorns, thornPath, wave } from '@/components/gothic/thorns';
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

it('draws the Giao diện tab as a small rose: no eye-like dot, no rhombus, and no leftover flame switch', () => {
  // Jue (22/11): "bông hồng đi" — the rose replaces the rhombus-with-dot that read as an eye.
  const html = renderToStaticMarkup(WORLD_UI.gothic.icons!['tab-theme']!());
  expect(html).not.toContain('<circle');
  expect(html).not.toContain('M12 3.5 20 12l-8 8.5L4 12z');
  expect(html).not.toContain('gi-flame');
  expect(readFileSync('src/worlds/gothic/skin.css', 'utf8')).not.toMatch(/gi-flame|gothic-flame-|data-tab-icon/);
  expect(readFileSync('src/components/gothic/GothicNavigation.tsx', 'utf8')).not.toContain('tabIcon');
});

it('caches SVG velvet thorn sampling by path string and ribbon width so repeated mounts run one sample pass', () => {
  clearThornCaches();
  const getTotalLength = vi.fn(() => 400);
  const getPointAtLength = vi.fn((s: number) => ({ x: s, y: 120 + Math.sin(s / 60) * 18 }));
  const geom = { getTotalLength, getPointAtLength };

  const first = sampleSvgThorns(geom, 'M0,120 L400,120', 36);
  const firstCalls = getPointAtLength.mock.calls.length;
  expect(first).toMatch(/^M/);
  expect(first.match(/M/g)).toHaveLength(2);
  expect(firstCalls).toBeGreaterThan(0);

  // Same path and width: pure cache hit, zero extra getPointAtLength calls.
  const second = sampleSvgThorns(geom, 'M0,120 L400,120', 36);
  expect(second).toBe(first);
  expect(getPointAtLength).toHaveBeenCalledTimes(firstCalls);
  expect(getTotalLength).toHaveBeenCalledTimes(1);

  // Different width or path string: runs a new sample pass.
  const wider = sampleSvgThorns(geom, 'M0,120 L400,120', 52);
  expect(wider).not.toBe(first);
  expect(getTotalLength).toHaveBeenCalledTimes(2);
  expect(getPointAtLength.mock.calls.length).toBeGreaterThan(firstCalls);
});

it('caches wave thorn paths and matches thornPath(wave(...))', () => {
  clearThornCaches();
  const opts = { steps: 24, every: 4, len: 3.6 };
  const expected = thornPath(wave([36, 0], [36, 82], 2.5, 1.2, 2), opts);
  const a = cachedThornWave([36, 0], [36, 82], 2.5, 1.2, 2, opts);
  const b = cachedThornWave([36.01, 0.02], [36.02, 82.01], 2.5, 1.2, 2, opts);
  expect(a).toBe(expected);
  expect(b).toBe(a);
});
