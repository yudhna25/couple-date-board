import { describe, expect, it } from 'vitest';
import { INTRO_RIBBON_PARTS, introRibbonGeometry } from '@/lib/intro-ribbon';

function cubic(d: string) {
  const n = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
  return { start: n.slice(0, 2), a: n.slice(2, 4), b: n.slice(4, 6), end: n.slice(6, 8) };
}

describe('one continuous preloader ribbon', () => {
  it.each([320, 390, 600, 768, 1024, 1440, 2560])('keeps fabric position and tangent continuous at %ipx', width => {
    const boardWidth = Math.min(width * .82, 430);
    const board = { left: (width - boardWidth) / 2, top: 150, width: boardWidth, height: Math.max(160, boardWidth * .616) };
    const geometry = introRibbonGeometry(width, board);
    const pieces = INTRO_RIBBON_PARTS.map(key => cubic(geometry[key].route));
    for (let i = 0; i < pieces.length - 1; i++) {
      const previous = pieces[i], next = pieces[i + 1];
      expect(previous.end).toEqual(next.start);
      const incoming = previous.end.map((n, j) => n - previous.b[j]);
      const outgoing = next.a.map((n, j) => n - next.start[j]);
      // A reversed tangent produces the visible cut/cusp at the back-to-front fold.
      expect(Math.hypot(...incoming)).toBeGreaterThan(0);
      expect(Math.hypot(incoming[0] - outgoing[0], incoming[1] - outgoing[1])).toBeLessThan(.03);
    }
    expect(pieces[0].start[0]).toBeLessThan(-40);
    expect(pieces.at(-1)!.end[0]).toBeGreaterThan(width + 40);
  });
});
