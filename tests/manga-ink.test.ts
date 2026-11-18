import { describe, expect, it } from 'vitest';
import {
  boardFx, burstPath, cloudBalloon, dotTone, flowLines, focusLines,
  hangBoards, roundBalloonPath, sparkles, swingArcs, uniFlash,
} from '@/lib/manga-ink';

describe('manga ink effects', () => {
  it.each([
    ['focus lines', (seed: number) => focusLines(390, 612, { seed })],
    ['flow lines', (seed: number) => flowLines(352, 150, { seed })],
    ['uni-flash', (seed: number) => uniFlash(378, 324, { seed })],
    ['dot tone', (seed: number) => dotTone(378, 324, { seed })],
  ] as const)('%s repeat with the same seed and change with a different seed', (_name, draw) => {
    expect(draw(21)).toEqual(draw(21));
    expect(draw(21)).not.toEqual(draw(22));
  });

  it('keeps every focus wedge outside the clear ellipse, including its sides', () => {
    const w = 390, h = 612;
    const options = { cx: 0.5, cy: 0.3, rx: 0.43, ry: 0.22, n: 460, jit: 0, wmax: 16, seed: 21 };
    const wedges = focusLines(w, h, options).split('Z').filter(Boolean);
    expect(wedges).toHaveLength(460);
    for (const wedge of wedges) {
      const points = [...wedge.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [
        (Number(x) / w - options.cx) / options.rx,
        (Number(y) / h - options.cy) / options.ry,
      ]);
      expect(points).toHaveLength(3);
      const [tipX, tipY] = points[0];
      const radius = Math.hypot(tipX, tipY);
      expect(radius).toBeGreaterThanOrEqual(1);
      // Every vertex (and therefore every point of the triangle) lies outside this tangent.
      for (const [x, y] of points) expect((x * tipX + y * tipY) / radius).toBeGreaterThanOrEqual(1);
    }
  });

  it('draws no dots at zero and increases the radius with tone value', () => {
    const tone = (value: number) => dotTone(80, 60, { value, pitch: 4.2, seed: 11 });
    expect(tone(0)).toEqual([]);
    const [light] = tone(0.15);
    const [mid] = tone(0.4);
    const [dark] = tone(0.75);
    expect(light.radius).toBeGreaterThan(0);
    expect(mid.d).toBe(light.d);
    expect(dark.d).toBe(light.d);
    expect(mid.radius).toBeGreaterThan(light.radius);
    expect(dark.radius).toBeGreaterThan(mid.radius);
  });

  it('darkens a bottom gradient with larger dots, starting at the requested height', () => {
    const dots = dotTone(80, 100, { gradient: 'bottom', from: 0.5, value: 0.6, seed: 1 });
    const samples = dots.flatMap(({ d, radius }) =>
      [...d.matchAll(/M[-\d.]+ ([-\d.]+)h0/g)].map(([, y]) => ({ y: Number(y), radius })));
    expect(samples.length).toBeGreaterThan(0);
    expect(Math.min(...samples.map(({ y }) => y))).toBeGreaterThanOrEqual(50);
    const radii = (min: number, max: number) =>
      samples.filter(({ y }) => y >= min && y < max).map(({ radius }) => radius);
    expect(Math.min(...radii(85, 100))).toBeGreaterThan(Math.max(...radii(55, 65)));
  });

  it.each([
    [7, 'left', (x: number, _y: number) => x],
    [8, 'top', (_x: number, y: number) => y],
    [9, 'right', (x: number, _y: number) => 1 - x],
    [10, 'bottom', (_x: number, y: number) => 1 - y],
  ] as const)('uses seed %s to fade from the %s edge to bare paper', (seed, _edge, distance) => {
    const draw = () => dotTone(120, 80, { seed, gradient: 'seeded-edge', value: 0.42 });
    const dots = draw();
    const samples = dots.flatMap(({ d, radius }) =>
      [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)h0/g)].map(([, x, y]) => ({
        depth: distance(Number(x) / 120, Number(y) / 80), radius,
      })));
    const radii = (min: number, max: number) =>
      samples.filter(({ depth }) => depth >= min && depth < max).map(({ radius }) => radius);
    const edge = radii(0, 0.2), fade = radii(0.45, 0.65);
    expect(edge.length).toBeGreaterThan(0);
    expect(fade.length).toBeGreaterThan(0);
    expect(Math.min(...edge)).toBeGreaterThan(Math.max(...fade));
    expect(radii(0.8, 1)).toEqual([]);
    expect(draw()).toEqual(dots);
  });
});

describe('manga balloons and board details', () => {
  it('closes jagged and round balloons and points the round tail at its target', () => {
    const stamp = burstPath(150, 54, { n: 16, seed: 41 });
    expect(stamp).toMatch(/^M.*Z$/);
    expect(stamp.match(/L/g)).toHaveLength(31);
    expect(burstPath(150, 54, { n: 16, seed: 41 })).toBe(stamp);
    expect(burstPath(150, 54, { n: 16, seed: 42 })).not.toBe(stamp);
    const speech = roundBalloonPath(158, 62, { tail: [214, -12], seed: 31 });
    expect(speech).toMatch(/^M.*214\.0 -12\.0Q.*Z$/);
    expect(roundBalloonPath(158, 62, { tail: [214, -12], seed: 32 })).not.toBe(speech);
  });

  it('trails two shrinking thought bubbles toward the target', () => {
    const { d, bubbles } = cloudBalloon(122, 62, { tail: [46, -30], seed: 12 });
    expect(d).toMatch(/^M.*Z$/);
    expect(bubbles).toHaveLength(2);
    expect(bubbles[0].r).toBeGreaterThan(bubbles[1].r);
    expect(bubbles[1].cy).toBeLessThan(bubbles[0].cy);
    expect(cloudBalloon(122, 62, { tail: [46, -30], seed: 13 }).d).not.toBe(d);
  });

  it('keeps long balloon sides open for wrapped copy, and the thought bubbles beside the upper cap', () => {
    const options = { curveHeight: 52, tail: [48, -16] as const, seed: 12 };
    const vertices = (d: string) => [...d.matchAll(/([\d.-]+) ([\d.-]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
    for (const d of [roundBalloonPath(140, 320, options), cloudBalloon(140, 320, options).d]) {
      const points = vertices(d);
      expect(points.some(([x, y]) => x >= 123 && y > 7 && y < 35)).toBe(true);
      expect(points.some(([x, y]) => x >= 123 && y > 285 && y < 313)).toBe(true);
    }
    expect(cloudBalloon(140, 320, options).bubbles.every(({ cy }) => cy < 5)).toBe(true);
  });

  it('draws sparkles at authored positions and varies automatically placed stars by seed', () => {
    expect(sparkles(390, 690, { points: [[24, 372, 15]] })).toBe(
      'M24.0 357.0Q24.0 372.0 33.3 372.0Q24.0 372.0 24.0 387.0Q24.0 372.0 14.7 372.0Q24.0 372.0 24.0 357.0Z',
    );
    expect(sparkles(390, 690, { seed: 1 })).toBe(sparkles(390, 690, { seed: 1 }));
    expect(sparkles(390, 690, { seed: 1 })).not.toBe(sparkles(390, 690, { seed: 2 }));
  });

  it('ports the drawn board and hangs its ropes from the rail to the rotated grommets', () => {
    const board = boardFx(300, 234, { seed: 17 });
    expect(board.grommets).toEqual([[34, 22], [266, 22]]);
    expect(board.thickness).toBe('M300 0L307 7L307 241L7 241L0 234Z');
    expect(board.shadow.dots.length).toBeGreaterThan(0);
    const rig = hangBoards([{ x: 40, y: 110, w: 300, h: 234, angle: 90, main: true }]);
    expect(rig.nails).toEqual([[173, 50], [163, 50]]);
    expect(rig.strings).toMatch(/M173\.0 50\.0Q[^M]+168\.0 -6\.0M163\.0 50\.0Q[^M]+168\.0 226\.0$/);
    expect(rig.swing).toBe(swingArcs(300, 234, { x: 40, y: 110, angle: 90 }));
    expect(rig.swing.match(/A/g)).toHaveLength(6);
  });

  it('keeps every generator finite and below the SVG budget for large or empty boxes', () => {
    for (const [w, h] of [[390, 612], [16_384, 16_384], [16_384, 1], [1, 1], [0, 0], [NaN, Infinity]]) {
      const seed = 27, n = 10_000, tail = [Infinity, NaN] as const;
      const ink = [
        focusLines(w, h, { seed, n, rx: NaN }), flowLines(w, h, { seed, n }),
        uniFlash(w, h, { seed, n, radius: Infinity }), dotTone(w, h, { seed, pitch: 0, gradient: 'bottom' }),
        dotTone(w, h, { seed, pitch: 0, gradient: 'left' }), burstPath(w, h, { seed, n }),
        roundBalloonPath(w, h, { seed, tail }), cloudBalloon(w, h, { seed, tail }),
        swingArcs(w, h), sparkles(w, h, { seed }), boardFx(w, h, { seed }),
        hangBoards([{ w, h, x: 0, y: 0, angle: NaN }]),
      ];
      for (const effect of ink) {
        const payload = JSON.stringify(effect);
        expect(payload).not.toMatch(/NaN|Infinity/);
        expect(Buffer.byteLength(payload)).toBeLessThan(145_000);
      }
    }
  });
});
