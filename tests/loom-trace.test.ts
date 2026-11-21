import { describe, expect, it } from 'vitest';
import {
  attachDetails, centerlines, chainLength, coverage, inkMap, orderWalk, smoothChain,
  type Chain, type Raster,
} from '../src/lib/loom/trace';

function raster(w: number, h: number, luminance: (x: number, y: number) => number): Raster {
  return { w, h, data: Float32Array.from({ length: w * h }, (_, i) => luminance(i % w, Math.floor(i / w))) };
}

function ring(w: number, h: number, r: number, width: number): Raster {
  return raster(w, h, (x, y) => Number(Math.abs(Math.hypot(x - w / 2, y - h / 2) - r) < width / 2));
}

function letterH(): Raster {
  return raster(64, 64, (x, y) => Number(
    (y >= 12 && y <= 52 && (Math.abs(x - 20) <= 1 || Math.abs(x - 44) <= 1))
    || (x >= 20 && x <= 44 && Math.abs(y - 32) <= 1),
  ));
}

function disc(w: number, h: number, r: number, { inside, outside }: { inside: number; outside: number }): Raster {
  return raster(w, h, (x, y) => Math.hypot(x - w / 2, y - h / 2) <= r ? inside : outside);
}

function meanDistanceToCircle(chain: Chain, x: number, y: number, r: number): number {
  return chain.reduce((sum, p) => sum + Math.abs(Math.hypot(p[0] - x, p[1] - y) - r), 0) / chain.length;
}

function staircase(steps: number): Chain {
  return Array.from({ length: 2 * steps + 1 }, (_, i) => [Math.ceil(i / 2), Math.floor(i / 2)]);
}

function maxTurn(chain: Chain): number {
  let max = 0;
  for (let i = 1; i < chain.length - 1; i++) {
    const [a, b, c] = chain.slice(i - 1, i + 2);
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    max = Math.max(max, Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy));
  }
  return max;
}

describe('loom line tracing', () => {
  it('traces a 3 px bright ring as one closed centreline, not its two edges', () => {
    const chains = centerlines(inkMap(ring(64, 64, 20, 3), { sigma: 1, mode: 'bright', edges: 0 }), { hi: 0.5, lo: 0.2, minLen: 8 });
    expect(chains).toHaveLength(1);
    expect(chains[0][0]).toEqual(chains[0].at(-1));
    expect(meanDistanceToCircle(chains[0], 32, 32, 20)).toBeLessThanOrEqual(0.5);
  });

  it('splits an H of strokes at its two junctions and covers it', () => {
    const map = inkMap(letterH(), { sigma: 1, mode: 'bright', edges: 0 });
    const chains = centerlines(map, { hi: 0.5, lo: 0.2, minLen: 4 });
    expect(chains.length).toBeGreaterThanOrEqual(3);
    expect(coverage(map, chains, { threshold: 0.5, radius: 1.5 })).toBeGreaterThanOrEqual(0.98);
  });

  it('outlines a dark figure on a bright ground from its edge', () => {
    const chains = centerlines(inkMap(disc(64, 64, 18, { inside: 0.05, outside: 0.8 }), { sigma: 1, mode: 'dark', edges: 1 }), { hi: 0.4, lo: 0.15, minLen: 8 });
    expect(meanDistanceToCircle(chains.sort((a, b) => chainLength(b) - chainLength(a))[0], 32, 32, 18)).toBeLessThanOrEqual(1);
  });

  it('smooths away the pixel staircase', () => {
    expect(maxTurn(smoothChain(staircase(40)))).toBeLessThan(Math.PI / 6);
  });

  it('walks from the start, flipping chains to keep the light moving', () => {
    const out = orderWalk([[[10, 0], [0, 0]], [[11, 0], [20, 0]]], [0, 0]);
    expect(out[0][0]).toEqual([0, 0]);
    expect(out[1][0]).toEqual([11, 0]);
  });

  it('attaches details to the nearest point of the main route', () => {
    const [c] = attachDetails([[[0, 0], [100, 0]]], [[[75, 3], [75, 9]]], 12);
    expect(c.at).toBeCloseTo(0.75, 2);
  });
});
