import { describe, expect, it } from 'vitest';
import { introBeats } from '@/components/intro/sequence';
import { MANGA_SCRIPT, panelActs } from '@/components/intro/manga/script';
import { MANGA_SFX_GLYPHS } from '@/components/intro/manga/glyphs';
import { getIntroSignature } from '@/worlds';

const sig = getIntroSignature('anime');

describe('manga intro script', () => {
  it('plays four panels back to back, ending where the board lands', () => {
    expect(MANGA_SCRIPT.map((e) => e.panel)).toEqual([1, 2, 3, 4]);
    expect(MANGA_SCRIPT.map((e) => [e.at, e.until])).toEqual([[0, 1.0], [1.0, 2.0], [2.0, 3.0], [3.0, 4.2]]);
    expect(MANGA_SCRIPT.at(-1)!.until).toBe(introBeats('manga').land);
    for (let i = 1; i < MANGA_SCRIPT.length; i++) expect(MANGA_SCRIPT[i].at).toBe(MANGA_SCRIPT[i - 1].until);
  });

  it('carries the spec lines, each inside its panel, in glyphs the SFX fonts hold', () => {
    const lines = MANGA_SCRIPT.flatMap((e) => e.sfx.map((s) => [e.panel, s.kind, s.text, s.at] as const));
    expect(lines).toEqual([
      [1, 'sfx', 'チラッ', 0.45],
      [2, 'line', '…ん？', 1.5],
      [3, 'sfx', 'ドキッ♡', 2.4],
      [3, 'line', '…見た？', 2.65],
      [4, 'sfx', 'きゅん♡', 3.6],
    ]);
    for (const e of MANGA_SCRIPT) for (const s of e.sfx) {
      expect(s.at).toBeGreaterThanOrEqual(e.at);
      expect(s.at).toBeLessThan(e.until);
      for (const ch of s.text) expect(MANGA_SFX_GLYPHS, ch).toContain(ch);
    }
  });

  it('draws each border in 180 ms, inks the art right-to-left in three steps after it, pops SFX under 0.25 s', () => {
    for (const entry of MANGA_SCRIPT) {
      const { border, art, sfx } = panelActs(entry, sig);
      expect(border.options.duration).toBe(180);
      expect(border.options.delay).toBe(Math.round(entry.at * 1000));
      expect(border.keyframes[0].strokeDashoffset).toBe(1);
      expect(border.keyframes.at(-1)!.strokeDashoffset).toBe(0);
      expect(art.options.delay).toBe(Math.round(entry.at * 1000) + 180);
      expect(art.options.duration).toBe(360);
      expect(String(art.options.easing)).toMatch(/^steps\(3/);
      expect(art.keyframes[0].clipPath).toBe('inset(0 0 0 100%)');
      expect(art.keyframes.at(-1)!.clipPath).toBe('inset(0 0 0 0)');
      expect(sfx).toHaveLength(entry.sfx.length);
      sfx.forEach((a, i) => {
        expect(a.options.duration as number).toBeLessThan(250);
        expect(a.options.delay).toBe(Math.round(entry.sfx[i].at * 1000));
      });
    }
  });
});

import { introStage } from '@/lib/intro-stage';
import { mangaPage } from '@/components/intro/manga/script';

describe('manga page layout', () => {
  const sizes = [
    [375, 812, { x: 24, y: 120, w: 327, h: 230 }],
    [390, 844, { x: 24, y: 120, w: 342, h: 236 }],
    [1440, 900, { x: 510, y: 84, w: 420, h: 240 }],
    [1440, 900, null],
  ] as const;
  const inside = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
    a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  const gap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
    Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h));

  for (const [vw, vh, sign] of sizes) {
    it(`${vw}×${vh}${sign ? '' : ' (no sign)'}: four panels on the page, the board sitting in panel 4`, () => {
      const stage = introStage({ vw, vh, signRect: sign, girlAspect: 1, boyAspect: 1 });
      const { panels, boardSlot, offset } = mangaPage(stage, vw);
      expect(panels).toHaveLength(4);
      for (const p of panels) expect(inside(p, { x: 8, y: 8, w: vw - 16, h: vh - 16 }), JSON.stringify(p)).toBe(true);
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(gap(panels[i], panels[j]), `${i}-${j}`).toBeGreaterThanOrEqual(8);
      expect(inside(boardSlot, panels[3])).toBe(true);
      // The board's own transform puts it exactly on the slot (scale about its centre).
      const b = stage.board;
      expect(b.x + b.w / 2 + offset.dx).toBeCloseTo(boardSlot.x + boardSlot.w / 2, 3);
      expect(b.y + b.h / 2 + offset.dy).toBeCloseTo(boardSlot.y + boardSlot.h / 2, 3);
      expect(b.w * offset.scale).toBeCloseTo(boardSlot.w, 3);
      // Room under the board for the couple in panel 4's art.
      expect(panels[3].y + panels[3].h - (boardSlot.y + boardSlot.h)).toBeGreaterThanOrEqual(stage.desktop ? 160 : 140);
    });
  }
});
