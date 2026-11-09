import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { introLayout } from '@/lib/intro-layout';

const overlaps = (a: {x:number;y:number;w:number;h:number}, b: {x:number;y:number;w:number;h:number}) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
it.each([[320,568],[375,812],[768,1024],[1440,900],[812,375]])('fits and clears the complete title at %i × %i', (vw,vh) => {
  const l = introLayout(vw,vh);
  for (const box of Object.values(l)) {
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.w).toBeLessThanOrEqual(vw + 0.01); expect(box.y + box.h).toBeLessThanOrEqual(vh + 0.01);
  }
  expect(l.board.w).toBeLessThanOrEqual(Math.min(vw*.86,520)+.5);
  for (const decoration of [l.mascot,l.ribbonH,l.ribbonV,l.bow]) expect(overlaps(decoration,l.title)).toBe(false);
  expect(l.mascot.w).toBeGreaterThanOrEqual(l.board.w*.34);
  expect(Math.min(l.skip.x,l.skip.y,vw-l.skip.x-l.skip.w,vh-l.skip.y-l.skip.h)).toBeGreaterThanOrEqual(12);
  expect(l.skip.h).toBeGreaterThanOrEqual(44);
  expect(l.ribbonH.w).toBeGreaterThanOrEqual(l.board.w);
});
it('keeps the app-wide override selectors in the stylesheet set', () => {
  const imports = readFileSync('src/app/layout.tsx','utf8');
  expect(imports.indexOf("import '@/styles/app-overrides.css'")).toBeGreaterThan(imports.indexOf("import '@/styles/intro.css'"));
  const css = readFileSync('src/styles/app-overrides.css','utf8');
  for (const selector of ['.hero-stage', '.hero-art img', '.app-header .tabbar', '.app-header .create-btn', '.brand', '.ribbon-text', '.tabbar-btn.is-active', '.sheet-modal:focus-visible', '.form-alert:focus-visible', '.hero-block']) expect(css).toContain(selector);
});
