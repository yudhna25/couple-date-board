import { describe, expect, it } from 'vitest';
import { introStage, type Box, type IntroStage } from '@/lib/intro-stage';

const VIEWPORTS: readonly [number, number][] = [
  [320, 568],
  [375, 812],
  [812, 375],
  [1440, 900],
];

function applyCenterOffset(board: Box, centerOffset: IntroStage['centerOffset']): Box {
  const w = board.w * centerOffset.scale;
  const h = board.h * centerOffset.scale;
  const cx = board.x + board.w / 2 + centerOffset.dx;
  const cy = board.y + board.h / 2 + centerOffset.dy;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

function innerTextBox(centredBoard: Box): Box {
  return {
    x: centredBoard.x + 16,
    y: centredBoard.y + 16,
    w: Math.max(0, centredBoard.w - 32),
    h: Math.max(0, centredBoard.h * 0.7 - 16),
  };
}

function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function insideViewport(box: Box, vw: number, vh: number): void {
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.w).toBeLessThanOrEqual(vw + 0.01);
  expect(box.y + box.h).toBeLessThanOrEqual(vh + 0.01);
}

describe('introStage layout', () => {
  it.each(
    VIEWPORTS.flatMap(([vw, vh]) => {
      const signW = Math.min(vw - 32, 390);
      const signH = Math.round(signW * 0.58);
      const signRect: Box = {
        x: Math.round((vw - signW) * 0.25),
        y: Math.round(Math.min(96, vh * 0.18)),
        w: signW,
        h: signH,
      };
      return [
        [vw, vh, 'with signRect', signRect] as const,
        [vw, vh, 'with null', null] as const,
      ];
    }),
  )('fits board and couple at %i×%i (%s)', (vw, vh, _label, signRect) => {
    const stage = introStage({
      vw,
      vh,
      signRect,
      girlAspect: 0.85,
      boyAspect: 0.85,
    });

    expect(stage.desktop).toBe(vw >= 900);
    expect(stage.hasTarget).toBe(signRect !== null);

    const centredBoard = applyCenterOffset(stage.board, stage.centerOffset);

    // Centred horizontally within 0.5 px
    const centredCenterX = centredBoard.x + centredBoard.w / 2;
    expect(Math.abs(centredCenterX - vw / 2)).toBeLessThanOrEqual(0.5);

    // Centred board and both couple boxes lie inside the viewport
    insideViewport(centredBoard, vw, vh);
    insideViewport(stage.girl, vw, vh);
    insideViewport(stage.boy, vw, vh);

    // Standing boxes under the centred board, overlapping its bottom edge by 12 px
    expect(stage.girl.y).toBeCloseTo(centredBoard.y + centredBoard.h - 12, 3);
    expect(stage.boy.y).toBeCloseTo(centredBoard.y + centredBoard.h - 12, 3);
    expect(stage.floorY).toBeCloseTo(stage.girl.y + stage.girl.h, 3);
    expect(stage.floorY).toBeCloseTo(stage.boy.y + stage.boy.h, 3);

    // Couple boxes do not intersect the centred board's inner text box (inset 16 px, top 70 % of height)
    const textBox = innerTextBox(centredBoard);
    expect(intersects(stage.girl, textBox)).toBe(false);
    expect(intersects(stage.boy, textBox)).toBe(false);
    // Even if top 70 % is measured from inset top (height = centredBoard.h * 0.7), still no intersection
    const tallTextBox: Box = { ...textBox, h: centredBoard.h * 0.7 };
    expect(intersects(stage.girl, tallTextBox)).toBe(false);
    expect(intersects(stage.boy, tallTextBox)).toBe(false);

    if (stage.desktop) {
      expect(stage.flightPeakY).toBeLessThan(centredBoard.y);
    } else {
      expect(stage.flightPeakY).toBeLessThan(0);
    }
  });
});
