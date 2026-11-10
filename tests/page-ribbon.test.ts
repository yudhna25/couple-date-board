import { describe, expect, it } from 'vitest';
import {
  TIP_VIEWPORT_FRACTION,
  cornerZones,
  joinFromHeroPath,
  pageRibbonPath,
  revealAtY,
  type Join,
  type Rect,
} from '@/lib/page-ribbon';

const band = 64;
const join: Join = { x: 32, y: 600, tx: -0.5, ty: 0.87 };
const cards: Rect[] = [
  { x: 40, y: 700, w: 300, h: 180 },
  { x: 40, y: 900, w: 300, h: 220 },
];
const path = pageRibbonPath({ join, cards, band, pageW: 375 });
const xy = (p: number[]) => [p[0], p[1]];

describe('page ribbon path', () => {
  it('starts at the join', () => {
    expect(xy(path[0])).toEqual([32, 600]);
  });

  it('enters the first card and leaves the last through their outer corner points', () => {
    const has = (x: number, y: number) => path.some(p => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - y) < 1e-6);
    const [a, b] = cards;
    expect(has(a.x - 0.6 * band, a.y - 0.9 * band)).toBe(true);
    expect(has(b.x + b.w + 0.6 * band, b.y + b.h + 0.9 * band)).toBe(true);
  });

  it("crosses every card's corners in order: inside top-left, then inside bottom-right", () => {
    const at = (x: number, y: number) => path.findIndex(p => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - y) < 1e-6);
    let from = 0;
    for (const c of cards) {
      const tl = at(c.x + 0.9 * band, c.y + 0.6 * band);
      const br = at(c.x + c.w - 0.9 * band, c.y + c.h - 0.6 * band);
      expect(tl).toBeGreaterThanOrEqual(from);
      expect(br).toBeGreaterThan(tl);
      from = br + 1;
    }
  });

  it('tucks behind through the gap when cards sit closer than 1.8 bands', () => {
    const a = cards[0], b = cards[1];
    const from = path.findIndex(p => Math.abs(p[0] - (a.x + a.w - 0.9 * band)) < 1e-6);
    const to = path.findIndex(p => Math.abs(p[0] - (b.x + 0.9 * band)) < 1e-6 && Math.abs(p[1] - (b.y + 0.6 * band)) < 1e-6);
    const between = path.slice(from, to + 1).map(p => p[1]);
    expect(between).toHaveLength(3);
    expect(between[1]).toBeCloseTo((a.y + a.h + b.y) / 2, 6);
  });

  it('keeps the outer exit and entry points when cards are far apart', () => {
    const far = pageRibbonPath({ join, cards: [cards[0], { x: 40, y: 1100, w: 300, h: 200 }], band, pageW: 375 });
    const has = (x: number, y: number) => far.some(p => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - y) < 1e-6);
    expect(has(40 + 300 + 0.6 * band, 700 + 180 + 0.9 * band)).toBe(true);
    expect(has(40 - 0.6 * band, 1100 - 0.9 * band)).toBe(true);
  });

  it('only ever goes downward', () => {
    const ys = path.map(p => p[1]);
    for (let i = 1; i < ys.length; i++) expect(ys[i], `point ${i}`).toBeGreaterThan(ys[i - 1]);
  });

  it('exits below the last card off the column', () => {
    const last = path[path.length - 1];
    expect(last[1]).toBeGreaterThanOrEqual(900 + 220 + 1.5 * band);
    expect(last[0]).toBeGreaterThan(40 + 300);
  });

  it('alternates depth on the folds', () => {
    const zs = path.slice(1).map(p => p[2]);
    expect(zs.some(z => z > 0)).toBe(true);
    expect(zs.some(z => z < 0)).toBe(true);
    for (const z of zs) expect(Math.abs(z)).toBeLessThanOrEqual(0.4 * band + 1e-9);
    expect(path[0][2]).toBe(0);
  });

  it('still makes a valid path with no cards', () => {
    const lone = pageRibbonPath({ join, cards: [], band, pageW: 375 });
    expect(lone.length).toBeGreaterThanOrEqual(2);
    expect(lone[lone.length - 1][1]).toBeGreaterThan(join.y);
  });
});

describe('corner zones', () => {
  it('sit inside the card at its top-left and bottom-right', () => {
    const [tl, br] = cornerZones(cards[0], band);
    expect(tl).toEqual({ x: 40, y: 700, w: 115.2, h: 115.2 });
    expect(br.x).toBeCloseTo(224.8, 6);
    expect(br.y).toBeCloseTo(764.8, 6);
    expect(br.w).toBeCloseTo(115.2, 6);
  });
});

describe('reveal by scroll', () => {
  it('uses three quarters of the viewport as the tip', () => {
    expect(TIP_VIEWPORT_FRACTION).toBe(0.75);
  });

  it('is 0 above the band, 1 past it and never decreases', () => {
    expect(revealAtY(path, 0)).toBe(0);
    expect(revealAtY(path, 10_000)).toBe(1);
    let last = 0;
    for (let y = 600; y <= 1300; y += 10) {
      const r = revealAtY(path, y);
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
    expect(last).toBeGreaterThan(0.9);
  });
});

describe('join from the hero path', () => {
  it('converts viewport to document px and points away from the hero band', () => {
    const j = joinFromHeroPath([[32, 500, 0], [132, 400, 0]], 0, 100)!;
    expect(j.x).toBe(32);
    expect(j.y).toBe(600);
    expect(j.tx).toBeCloseTo(-0.707, 3);
    expect(j.ty).toBeCloseTo(0.707, 3);
  });

  it('is null without two points', () => {
    expect(joinFromHeroPath([[1, 2, 0]], 0, 0)).toBeNull();
  });
});
