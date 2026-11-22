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

  it('smoothChain removes pixel stair steps but keeps real corners', () => {
    // 1. Pixel staircase (1 px right-angle steps) is smoothed out cleanly
    const stairs = staircase(30);
    const smoothedStairs = smoothChain(stairs, { epsilon: 0.6, iterations: 2, keepCorners: true });
    expect(maxTurn(smoothedStairs)).toBeLessThan(Math.PI / 6);

    // 2. Real sharp corner (> 100 deg turn, both legs >= 4 px) is preserved intact
    // [0, 0] -> [16, 0] -> [8, 10]: turn = atan2(160, -128) ≈ 128.7° > 100°, legs = 16 px and 12.8 px
    const sharpV: Chain = [
      [0, 0], [4, 0], [8, 0], [12, 0], [16, 0],
      [14, 2.5], [12, 5], [10, 7.5], [8, 10],
    ];
    const smoothedV = smoothChain(sharpV, { epsilon: 0.6, iterations: 2, keepCorners: true });
    const hasExactCorner = smoothedV.some(([x, y]) => Math.hypot(x - 16, y - 0) < 0.05);
    expect(hasExactCorner).toBe(true);
    expect(maxTurn(smoothedV)).toBeGreaterThan((100 * Math.PI) / 180);

    // 3. Tiny jagged zigzag (< 4 px legs) is NOT preserved as a real corner
    const tinyZigzag: Chain = [[0, 0], [2, 0], [0.5, 2], [2.5, 2], [1, 4], [3, 4]];
    const smoothedTiny = smoothChain(tinyZigzag, { epsilon: 0.6, iterations: 2, keepCorners: true });
    expect(maxTurn(smoothedTiny)).toBeLessThan((60 * Math.PI) / 180);

    // 4. DOM glyph chains stay faithful (Hausdorff <= 0.5 px with iterations: 0, tolerance: 0.2)
    const glyph: Chain = [[0, 0], [0, 10], [6, 10], [6, 5], [2, 5]];
    const smoothedGlyph = smoothChain(glyph, { iterations: 0, tolerance: 0.2 });
    const ptToChainDist = (p: [number, number], ch: Chain) => {
      let best = Infinity;
      for (let i = 0; i + 1 < ch.length; i++) {
        const [ax, ay] = ch[i], [bx, by] = ch[i + 1];
        const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        const u = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)) : 0;
        best = Math.min(best, Math.hypot(p[0] - (ax + u * dx), p[1] - (ay + u * dy)));
      }
      return best;
    };
    let hausdorff = 0;
    for (const p of glyph) hausdorff = Math.max(hausdorff, ptToChainDist(p, smoothedGlyph));
    for (const p of smoothedGlyph) hausdorff = Math.max(hausdorff, ptToChainDist(p, glyph));
    expect(hausdorff).toBeLessThanOrEqual(0.5);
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

  it('route cleanup removes micro-loops and spurs but keeps every chain over 5 px', () => {
    // 1. A chain starting with the exact 2x3 px micro-loop from trang child [467,305 -> 465,305 -> 465,308 -> 467,308 -> 467,303.5]
    //    followed by a drawn stem (> 5 px) has the micro-loop stripped while keeping the stem.
    const withMicroLoop: Chain = [
      [467, 305], [465, 305], [465, 308], [467, 308], [467, 303.5], [472, 298], [478, 292],
    ];
    const cleanedLoop = smoothChain(withMicroLoop, {
      epsilon: 0.6,
      iterations: 2,
      keepCorners: true,
      maxLoopPerimeter: 16,
      minChainLength: 5,
    });
    expect(cleanedLoop.length).toBeGreaterThanOrEqual(2);
    expect(chainLength(cleanedLoop)).toBeGreaterThanOrEqual(5);
    // The 2x3 excursion to x = 465 is removed
    expect(cleanedLoop.every(([x]) => x >= 466.5)).toBe(true);

    // 2. A standalone closed micro-loop with perimeter < 16 px collapses below 5 px and is dropped
    const tinyClosedBox: Chain = [[10, 10], [13, 10], [13, 12], [10, 12], [10, 10]];
    const droppedBox = smoothChain(tinyClosedBox, {
      epsilon: 0.6,
      iterations: 2,
      keepCorners: true,
      maxLoopPerimeter: 16,
      minChainLength: 5,
    });
    expect(droppedBox).toEqual([]);

    // 3. A short spur (< 5 painting px) is dropped
    const shortSpur: Chain = [[100, 100], [102.5, 101.5], [104, 102]];
    const droppedSpur = smoothChain(shortSpur, {
      epsilon: 0.6,
      iterations: 2,
      keepCorners: true,
      maxLoopPerimeter: 16,
      minChainLength: 5,
    });
    expect(droppedSpur).toEqual([]);

    // 4. Every chain >= 5 px without a micro-loop is preserved, and collinear stair runs merge cleanly
    const validBrickLine: Chain = [
      [200, 400], [202, 400], [204, 400], [206, 400], [208, 400],
    ];
    const keptBrick = smoothChain(validBrickLine, {
      epsilon: 0.6,
      iterations: 2,
      keepCorners: true,
      maxLoopPerimeter: 16,
      minChainLength: 5,
    });
    expect(keptBrick.length).toBe(2);
    expect(chainLength(keptBrick)).toBeCloseTo(8, 2);
  });
});
