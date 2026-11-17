import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error untyped build script
import { inkFrame, INK_FRAMES } from '../scripts/ink-borders.mjs';

const base = { w: 96, h: 96, slice: 14, seed: 7, wobble: 1.6, weight: 2.6 };
const paths = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
const points = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);

describe('ink frames', () => {
  it('is deterministic per seed and differs across seeds', () => {
    expect(inkFrame(base)).toBe(inkFrame(base));
    expect(paths(inkFrame(base))).not.toEqual(paths(inkFrame({ ...base, seed: 8 })));
  });

  it('wobbles: the edges are not straight ruled lines', () => {
    const ys = points(paths(inkFrame(base))[0]).filter(([, y]) => y < base.slice).map(([, y]) => y);
    expect(new Set(ys.map((y) => y.toFixed(1))).size).toBeGreaterThan(4);
  });

  it('stays inside the viewBox and leaves the 9-slice centre transparent', () => {
    const svg = inkFrame(base);
    for (const d of paths(svg)) for (const [x, y] of points(d)) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(base.w);
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(base.h);
    }
    expect(svg).not.toMatch(/fill="(?!none)/);
    expect(svg).toContain('stroke="#1E1A1C"');
    expect(paths(svg).length).toBeGreaterThanOrEqual(2); // a main stroke and a thinner second pass
  });

  it('ships the five frames, each regenerable from its recorded params', () => {
    expect(Object.keys(INK_FRAMES).sort()).toEqual(['bubble', 'button', 'card', 'field', 'tab']);
    const slices = { card: 14, button: 10, field: 8, bubble: 16, tab: 10 } as const;
    for (const [name, params] of Object.entries(INK_FRAMES) as [keyof typeof slices, typeof base][]) {
      expect(params.slice, name).toBe(slices[name]);
      // Windows checkouts may turn the files' LF into CRLF.
      const file = readFileSync(`public/worlds/anime/ink/${name}.svg`, 'utf8').replace(/\r\n/g, '\n');
      expect(file, name).toBe(inkFrame(params));
      expect(file, name).toContain(`data-params='${JSON.stringify(params)}'`);
    }
  });
});
