import { describe, expect, it } from 'vitest';
import {
  computeGothicRibbonLayout,
  fitGothicNameSize,
  GOTHIC_HOME_HEM,
} from '@/lib/gothic-ribbon';
import { fillRibbonSplineBuffer, ribbonPoints } from '@/lib/ribbon-math';

function sampleLayout(
  input: Parameters<typeof computeGothicRibbonLayout>[0],
  segments = 120,
) {
  const layout = computeGothicRibbonLayout(input);
  const pts = ribbonPoints(input.heroW, input.heroH, {
    centerY: layout.centerY,
    rise: layout.rise,
    startAt: layout.startAt,
    wave: (k) => layout.bend[k] ?? 0,
  }).map(([x, y]) => [x, y, 0] as [number, number, number]);
  const buf = new Float32Array((segments + 1) * 3);
  fillRibbonSplineBuffer(pts, buf, segments);
  const samples: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    samples.push([buf[i * 3], buf[i * 3 + 1]]);
  }
  return { layout, pts, samples };
}

describe('gothic home ribbon layout', () => {
  it('exports the dress hem anchor at 0.56 of home.webp height', () => {
    expect(GOTHIC_HOME_HEM).toBe(0.56);
  });

  it('places the ribbon under the hem with room ~62 on 430x740', () => {
    const input = {
      heroW: 430,
      heroH: 614,
      ribbonWidth: 36,
      hemY: 441.6,
      namesTopBase: 445.6,
      namesSpan: { left: 144, right: 286 },
    };
    const { layout, pts } = sampleLayout(input);

    // Control points match the approved mock's curve within ~0.5 px.
    expect(pts[0][0]).toBeCloseTo(-54, 1);
    expect(pts[0][1]).toBeCloseTo(527.9, 0);
    expect(pts[1][0]).toBeCloseTo(94.6, 1);
    expect(pts[1][1]).toBeCloseTo(486.1, 0);
    expect(pts[2][0]).toBeCloseTo(215, 1);
    expect(pts[2][1]).toBeCloseTo(465.6, 1);
    expect(pts[3][0]).toBeCloseTo(335.4, 1);
    expect(pts[3][1]).toBeCloseTo(447.2, 0);
    expect(pts[4][0]).toBeCloseTo(455.8, 1);
    expect(pts[4][1]).toBeCloseTo(357.3, 0);

    // Spline-sampled room is within a few px of the mock's fixed-slope 62 px.
    expect(layout.room).toBeGreaterThanOrEqual(60);
    expect(layout.room).toBeLessThanOrEqual(68);
  });

  it('needs room ~28 on 390x844', () => {
    const input = {
      heroW: 390,
      heroH: 718,
      ribbonWidth: 36,
      hemY: 516.4,
      namesTopBase: 554.7,
      namesSpan: { left: 124, right: 266 },
    };
    const { layout, pts } = sampleLayout(input);

    expect(pts[0][0]).toBeCloseTo(-54, 1);
    expect(pts[0][1]).toBeCloseTo(600.3, 0);
    expect(pts[1][0]).toBeCloseTo(85.8, 1);
    expect(pts[1][1]).toBeCloseTo(559.6, 0);
    expect(pts[2][0]).toBeCloseTo(195, 1);
    expect(pts[2][1]).toBeCloseTo(540.4, 1);
    expect(pts[3][0]).toBeCloseTo(304.2, 1);
    expect(pts[3][1]).toBeCloseTo(523.3, 0);
    expect(pts[4][0]).toBeCloseTo(413.4, 1);
    expect(pts[4][1]).toBeCloseTo(442.2, 0);

    // Spline-sampled room is within a few px of the mock's fixed-slope 28 px.
    expect(layout.room).toBeGreaterThanOrEqual(26);
    expect(layout.room).toBeLessThanOrEqual(34);
  });

  it('room is 0 when the hem-to-names gap already fits', () => {
    const layout = computeGothicRibbonLayout({
      heroW: 390,
      heroH: 960,
      ribbonWidth: 36,
      hemY: 516.4,
      namesTopBase: 640,
      namesSpan: { left: 124, right: 266 },
    });
    expect(layout.room).toBe(0);
  });

  it('the band stays below the hem and above the names across the names span', () => {
    const cases = [
      {
        name: '430x740',
        heroW: 430,
        heroH: 614,
        ribbonWidth: 36,
        hemY: 441.6,
        namesTopBase: 445.6,
        namesSpan: { left: 144, right: 286 },
      },
      {
        name: '390x844',
        heroW: 390,
        heroH: 718,
        ribbonWidth: 36,
        hemY: 516.4,
        namesTopBase: 554.7,
        namesSpan: { left: 124, right: 266 },
      },
      {
        name: '1440x900',
        heroW: 1440,
        heroH: 800,
        ribbonWidth: 52,
        hemY: 525.8,
        namesTopBase: 585,
        namesSpan: { left: 610, right: 830 },
      },
    ];

    for (const tc of cases) {
      const { layout, samples } = sampleLayout(tc);
      const inSpan = samples.filter(
        ([x]) => x >= tc.namesSpan.left && x <= tc.namesSpan.right,
      );
      expect(inSpan.length, tc.name).toBeGreaterThan(0);

      // Centre (under the dress hem) and everything left of centre stay >= hemY + w/2 + 4.
      const leftAndCenter = inSpan.filter(([x]) => x <= tc.heroW * 0.5);
      expect(leftAndCenter.length, tc.name).toBeGreaterThan(0);
      for (const [x, y] of leftAndCenter) {
        expect(y, `${tc.name} hem clearance at x=${x.toFixed(1)}`).toBeGreaterThanOrEqual(
          tc.hemY + tc.ribbonWidth * 0.5 + 4,
        );
      }

      // Across the entire names span, the band + halo stays strictly above namesTopBase + room.
      for (const [x, y] of inSpan) {
        expect(
          y + tc.ribbonWidth * 0.5 + 12,
          `${tc.name} names clearance at x=${x.toFixed(1)}`,
        ).toBeLessThanOrEqual(tc.namesTopBase + layout.room);
      }
    }
  });

  it('still runs diagonally from lower left up to the right', () => {
    for (const tc of [
      { heroW: 430, heroH: 614, ribbonWidth: 36, hemY: 441.6, namesTopBase: 445.6, namesSpan: { left: 144, right: 286 } },
      { heroW: 390, heroH: 718, ribbonWidth: 36, hemY: 516.4, namesTopBase: 554.7, namesSpan: { left: 124, right: 266 } },
      { heroW: 1440, heroH: 800, ribbonWidth: 52, hemY: 525.8, namesTopBase: 585, namesSpan: { left: 610, right: 830 } },
    ]) {
      const { layout, pts } = sampleLayout(tc);
      expect(pts[0][1]).toBeGreaterThan(pts[4][1]);
      expect(layout.centerY - pts[4][1]).toBeGreaterThanOrEqual(0.4 * layout.rise);
    }
  });

  it('keeps fitGothicNameSize behavior intact', () => {
    expect(fitGothicNameSize(41, 180, 343)).toBe(41);
    expect(fitGothicNameSize(41, 540, 343)).toBeCloseTo(26.04, 1);
    expect(fitGothicNameSize(36, 900, 288)).toBeCloseTo(21.6, 1);
  });
});
