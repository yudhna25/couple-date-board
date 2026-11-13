import { describe, expect, it } from 'vitest';
import {
  TIP_VIEWPORT_FRACTION,
  pageRibbonFronts,
  pageRibbonSegments,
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

  it('crosses each card corner from outside to outside: top edge → left edge, bottom edge → right edge', () => {
    for (const c of cards) {
      const p1 = [c.x + 0.75 * band, c.y - 0.6 * band];
      const p2 = [c.x - 0.6 * band, c.y + 0.75 * band];
      const p3 = [c.x + c.w - 0.75 * band, c.y + c.h + 0.6 * band];
      const p4 = [c.x + c.w + 0.6 * band, c.y + c.h - 0.75 * band];
      const at = (q: number[]) => path.findIndex(p => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6);
      const i1 = at(p1), i2 = at(p2), i3 = at(p3), i4 = at(p4);
      expect([i1 >= 1, i2 === i1 + 1, i3 === i2 + 1, i4 === i3 + 1]).toEqual([true, true, true, true]);
    }
  });

  it('moves down from each card to the next', () => {
    for (let k = 0; k + 1 < cards.length; k++) {
      const a = cards[k], b = cards[k + 1];
      expect(b.y - 0.6 * band).toBeGreaterThan(a.y + a.h - 0.75 * band);
    }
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

describe('front intervals', () => {
  it('mark the two corner straps of each card along the band, in order', () => {
    const fronts = pageRibbonFronts(path, cards.length);
    expect(fronts).toHaveLength(cards.length);
    let last = 0;
    for (const [a, b, c, d] of fronts) {
      expect(a).toBeGreaterThan(last);
      expect(b).toBeGreaterThan(a);
      expect(c).toBeGreaterThan(b);
      expect(d).toBeGreaterThan(c);
      expect(d).toBeLessThan(1);
      last = d;
    }
  });
  it('sit where the band crosses the corners (revealAtY agrees)', () => {
    const [[a, b]] = pageRibbonFronts(path, cards.length);
    // the TL strap runs from above the card's top to below it: its y-span brackets the top edge
    expect(revealAtY(path, cards[0].y)).toBeGreaterThan(a - 0.02);
    expect(revealAtY(path, cards[0].y)).toBeLessThan(b + 0.02);
  });
});

describe('sampling', () => {
  it('asks for about 28 samples per span, capped at 2000', () => {
    expect(pageRibbonSegments(path)).toBe(Math.min(2000, (path.length - 1) * 28));
    expect(pageRibbonSegments(new Array(200).fill([0, 0, 0]))).toBe(2000);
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
    for (let y = 600; y <= 2000; y += 10) {
      const r = revealAtY(path, y);
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
    // climbing straps add scroll distance, so the band completes a little past the exit
    expect(last).toBe(1);
  });
});

describe('reveal smoothness', () => {
  it('spreads the band over scroll instead of popping whole spans at bottom-right straps', () => {
    const many = Array.from({ length: 3 }, (_, i) => ({ x: 16, y: 600 + i * 300, w: 343, h: 282 }));
    const p = pageRibbonPath({ join, cards: many, band, pageW: 375 });
    let len = 0;
    for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    let worst = 0, prev = revealAtY(p, 500);
    for (let y = 501; y <= 1700; y++) {
      const r = revealAtY(p, y);
      worst = Math.max(worst, r - prev);
      prev = r;
    }
    // The old reveal jumped ~600 px of band in 2 px of scroll (~300 px/px). Between a card's
    // bottom-right strap and the next card's top-left strap ~600 px of band share ~30 px of page,
    // so the floor is ~20 px/px there; it must be spread over that gap, never popped.
    expect(worst * len).toBeLessThan(40);
  });
});

describe('reveal keeps pace with the page', () => {
  it('reaches each card bottom-right strap within ~1.5 bands of that card, even after many cards', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ x: 140, y: 600 + i * 230, w: 360, h: 212 }));
    const p = pageRibbonPath({ join, cards: many, band, pageW: 1440 });
    const fronts = pageRibbonFronts(p, many.length);
    const last = many[8], [, , brStart] = fronts[8];
    // when the tip is 1.5 bands below the last card, its bottom-right strap has started revealing
    expect(revealAtY(p, last.y + last.h + 1.5 * band)).toBeGreaterThanOrEqual(brStart);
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
