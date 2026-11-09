import { expect, it } from 'vitest';
import { introLayout } from '@/lib/intro-layout';

it.each([[320,568],[375,812],[768,1024],[1440,900],[812,375]])('fits %i × %i', (vw,vh) => {
  const l = introLayout(vw,vh);
  for (const box of Object.values(l)) {
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.w).toBeLessThanOrEqual(vw + 0.01); expect(box.y + box.h).toBeLessThanOrEqual(vh + 0.01);
  }
  expect(l.board.w).toBeLessThanOrEqual(Math.min(vw*.86,520)+.5);
  expect(l.mascot.x >= l.title.x+l.title.w || l.mascot.y >= l.title.y+l.title.h || l.mascot.x+l.mascot.w <= l.title.x || l.mascot.y+l.mascot.h <= l.title.y).toBe(true);
  expect(Math.min(l.skip.x,l.skip.y,vw-l.skip.x-l.skip.w,vh-l.skip.y-l.skip.h)).toBeGreaterThanOrEqual(12);
  expect(l.ribbonH.w).toBeGreaterThanOrEqual(l.board.w);
});
