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
