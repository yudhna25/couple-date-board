import { expect, it } from 'vitest';
import { scheduleChildren, timeRoute, type TimedPath } from '../src/lib/loom/timing';
import { buildWeave, type Weave, type WeaveOptions } from '../src/lib/loom/weave';
import type { Chain } from '../src/lib/loom/trace';

const CURVE = 2, STRAIGHT = 4, HOP = 5;
const MOON = { x: 10, y: 20 };

function curveThenStraight(): Float32Array {
  return Float32Array.of(-3, 0, 0, 0, 1, 0, 1, 1, 1, 2, 1, 3, 1, 4, 1, 7);
}

function kindsOf(pts: Float32Array): Uint8Array {
  const kinds = new Uint8Array(pts.length / 2 - 1).fill(2);
  kinds[0] = 0;
  kinds[HOP] = 1;
  return kinds;
}

function secondsPerPx(tt: Float32Array, segment: number): number {
  // Each measured segment of curveThenStraight is one pixel long.
  return tt[segment + 1] - tt[segment];
}

function clusters(count: number): { at: number; chains: Chain[] }[] {
  return [0.1, 0.68].map((at, group) => ({
    at,
    chains: Array.from({ length: count / 2 }, (_, i) => [[0, group * count + i], [110, group * count + i]]),
  }));
}

function maxOverlap(kids: TimedPath[]): number {
  const events = kids.flatMap(({ tt }) => [{ time: tt[0], delta: 1 }, { time: tt[tt.length - 1], delta: -1 }]);
  events.sort((a, b) => a.time - b.time || a.delta - b.delta);
  let active = 0, peak = 0;
  for (const { delta } of events) {
    active += delta;
    peak = Math.max(peak, active);
  }
  return peak;
}

function line(ax: number, ay: number, bx: number, by: number, a: number, b: number, kind = 2): TimedPath {
  return { pts: Float32Array.of(ax, ay, bx, by), tt: Float32Array.of(a, b), kinds: Uint8Array.of(kind) };
}

const base = {
  w: 80, h: 60, cell: 1,
  wall: () => false,
  speed: [24, 40, 45, 60, 60],
  finale: [[5.4, 6.1], [5.4, 6.1], [5.4, 6.1], [9.45, 9.85], [9.45, 9.85]],
  maxSpread: 12,
} as const;

function lineT(x: number, _y: number): number {
  return 2 + x / 40;
}

function twoPieces(): WeaveOptions {
  return {
    ...base,
    piece: (x) => x < 40 ? 0 : 1,
    lines: [
      line(0, 8, 20, 8, 2, 2.5),
      line(5, 11, 18, 11, 5.9, 5.9),
      line(50, 10, 70, 10, 2, 3, 1),
    ],
  };
}

function sparse(): WeaveOptions {
  return {
    ...base,
    piece: (_x, y) => y < 10 ? 3 : 0,
    lines: [line(10, 10, 10, 50, 5.7, 5.7)],
  };
}

function withMoon(): WeaveOptions {
  return { ...sparse(), wall: (x, y) => Math.hypot(x - MOON.x, y - MOON.y) < 3 };
}

function cellT(wv: Weave, x: number, y: number): number {
  return wv.T[Math.floor(y / wv.cell) * wv.gw + Math.floor(x / wv.cell)];
}

function maxT(wv: Weave, piece: 'piece0' | 'piece3'): number {
  const top = piece === 'piece3' ? 0 : 10;
  const bottom = piece === 'piece3' ? 10 : wv.gh;
  return Math.max(...wv.T.subarray(top * wv.gw, bottom * wv.gw));
}

it('slows on tight curves and hurries through the air', () => {
  const pts = curveThenStraight();
  const tt = timeRoute(pts, kindsOf(pts), 0, 2, { hop: 0.45, curve: 0.6 });
  expect(secondsPerPx(tt, CURVE)).toBeGreaterThanOrEqual(1.5 * secondsPerPx(tt, STRAIGHT));
  expect(secondsPerPx(tt, HOP)).toBeLessThan(0.6 * secondsPerPx(tt, STRAIGHT));
  expect([tt[0], tt[tt.length - 1]]).toEqual([0, 2]);
  const diagonal = Float32Array.of(0, 0, 1, 1, 2, 1);
  const drawn = Uint8Array.of(2, 2);
  const timing = { hop: 0.45, curve: 0.6 };
  expect(timeRoute(diagonal.map((p) => -p), drawn, 0, 2, timing)).toEqual(timeRoute(diagonal, drawn, 0, 2, timing));
});

it('keeps every child inside its strand and never more than concurrent at once', () => {
  const kids = scheduleChildren(clusters(40), (u) => 2 + 3 * u, 5.5, { speed: 140, maxSpeed: 400, stagger: 0.04, concurrent: 8 });
  expect(kids).toHaveLength(40);
  expect(Math.max(...kids.map((k) => k.tt[k.tt.length - 1]))).toBeLessThanOrEqual(5.5);
  expect(maxOverlap(kids)).toBeLessThanOrEqual(8);
  for (const { pts, tt } of kids) {
    expect(tt[0]).toBeGreaterThanOrEqual((pts[1] < 40 ? 2.3 : 4.04) - 1e-6);
    expect(tt[tt.length - 1] - tt[0]).toBeGreaterThanOrEqual(110 / 400 - 1e-6);
  }
});

it('weaves a cell no earlier than the line beside it, and never across pieces', () => {
  const wv = buildWeave(twoPieces());
  expect(cellT(wv, 10, 10)).toBeGreaterThanOrEqual(lineT(10, 8));
  expect(cellT(wv, 60, 10)).toBeGreaterThanOrEqual(5.4);
  expect(cellT(wv, 10, 11)).toBeCloseTo(5.9, 5);
});

it('leaves nothing more than 12 px from a line to the spread, and finishes every piece by its finale', () => {
  const wv = buildWeave(sparse());
  expect(cellT(wv, 30, 30)).toBeGreaterThanOrEqual(5.4);
  expect(maxT(wv, 'piece0')).toBeLessThanOrEqual(6.1);
  expect(maxT(wv, 'piece3')).toBeLessThanOrEqual(9.85);
  // At y=30 the 7 px spread has a 0.03 s twill offset. The mock's line + 0.08 s floor wins.
  expect(cellT(wv, 17, 30)).toBeCloseTo(5.81, 5);
});

it('brings the far cloth in during the finale in the order the weave would have reached it', () => {
  const wv = buildWeave({ ...base, piece: () => 0, lines: [line(10, 0, 10, 59, 2, 2)] });
  const near = cellT(wv, 32, 30), far = cellT(wv, 70, 30);
  expect(near).toBeGreaterThanOrEqual(5.4);
  expect(far).toBeLessThanOrEqual(6.1);
  expect(far - near).toBeGreaterThan(0.2);
});

it('keeps the moon window a wall', () => {
  expect(cellT(buildWeave(withMoon()), MOON.x, MOON.y)).toBe(Infinity);
});
