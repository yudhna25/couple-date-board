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

  it('carries image dimensions, cover object-position, face boxes, and quiet-area anchors per panel', () => {
    expect(MANGA_SCRIPT.map((e) => [e.panel, e.size, e.position, e.faces])).toEqual([
      [1, [853, 1280], [0.5, 0.5], [[0.05, 0.00, 0.98, 0.72]]],
      [2, [853, 1280], [0.5, 0.2], [[0.33, 0.04, 0.88, 0.64]]],
      [3, [1280, 853], [0.5, 0.18], [[0.13, 0.12, 0.44, 0.52], [0.45, 0.03, 0.74, 0.42]]],
      [4, [1280, 1280], [0.5, 1.0], [[0.10, 0.52, 0.88, 0.82]]],
    ]);
    for (const e of MANGA_SCRIPT) {
      for (const s of e.sfx) {
        const [ax, ay] = s.anchor;
        expect(ax).toBeGreaterThanOrEqual(0);
        expect(ax).toBeLessThanOrEqual(1);
        expect(ay).toBeGreaterThanOrEqual(0);
        expect(ay).toBeLessThanOrEqual(1);
        for (const [x0, y0, x1, y1] of e.faces) {
          const insideFace = ax >= x0 && ax <= x1 && ay >= y0 && ay <= y1;
          expect(insideFace, `panel ${e.panel} line ${s.text} anchor inside face`).toBe(false);
        }
      }
    }
    const [p4AnchorX, p4AnchorY] = MANGA_SCRIPT[3].sfx[0].anchor;
    expect(p4AnchorX).toBeGreaterThanOrEqual(0.0);
    expect(p4AnchorX).toBeLessThanOrEqual(0.30);
    expect(p4AnchorY).toBeGreaterThanOrEqual(0.40);
    expect(p4AnchorY).toBeLessThanOrEqual(0.56);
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
import {
  avoidFaceOverlap,
  boxesOverlap,
  coverCropRect,
  estimateMangaLineSize,
  mangaPage,
  placePanelLines,
  projectImageBox,
  projectImagePoint,
} from '@/components/intro/manga/script';

describe('manga cover crop projection', () => {
  it('computes object-fit: cover rect and object-position offset for portrait, landscape, and square panels', () => {
    // Portrait art (853x1280) inside wide panel (198x158) with object-position 50% 20%
    const crop2 = coverCropRect({ w: 198, h: 158 }, [853, 1280], [0.5, 0.2]);
    const s2 = 198 / 853;
    expect(crop2.w).toBeCloseTo(198, 4);
    expect(crop2.h).toBeCloseTo(1280 * s2, 4);
    expect(crop2.x).toBeCloseTo(0, 4);
    expect(crop2.y).toBeCloseTo((158 - 1280 * s2) * 0.2, 4);

    // Square art (1280x1280) inside tall phone panel (355x461) with object-position 50% 100%
    const crop4 = coverCropRect({ w: 355, h: 461 }, [1280, 1280], [0.5, 1.0]);
    expect(crop4.w).toBeCloseTo(461, 4);
    expect(crop4.h).toBeCloseTo(461, 4);
    expect(crop4.x).toBeCloseTo((355 - 461) * 0.5, 4);
    expect(crop4.y).toBeCloseTo(0, 4);

    // Landscape art (1280x853) inside wide desktop panel (594x252) with object-position 50% 18%
    const crop3 = coverCropRect({ w: 594, h: 252 }, [1280, 853], [0.5, 0.18]);
    const s3 = 594 / 1280;
    expect(crop3.w).toBeCloseTo(594, 4);
    expect(crop3.h).toBeCloseTo(853 * s3, 4);
    expect(crop3.x).toBeCloseTo(0, 4);
    expect(crop3.y).toBeCloseTo((252 - 853 * s3) * 0.18, 4);
  });

  it('projects image-fraction points and face boxes through the cover crop', () => {
    const crop = coverCropRect({ w: 293, h: 840 }, [853, 1280], [0.5, 0.2]);
    const p0 = projectImagePoint(crop, [0, 0]);
    const p1 = projectImagePoint(crop, [1, 1]);
    expect(p0.x).toBeCloseTo(crop.x, 4);
    expect(p0.y).toBeCloseTo(crop.y, 4);
    expect(p1.x).toBeCloseTo(crop.x + crop.w, 4);
    expect(p1.y).toBeCloseTo(crop.y + crop.h, 4);

    const face = projectImageBox(crop, [0.33, 0.04, 0.88, 0.64]);
    expect(face.x).toBeCloseTo(crop.x + 0.33 * crop.w, 4);
    expect(face.y).toBeCloseTo(crop.y + 0.04 * crop.h, 4);
    expect(face.w).toBeCloseTo(0.55 * crop.w, 4);
    expect(face.h).toBeCloseTo(0.60 * crop.h, 4);
  });
});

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

describe('manga text non-overlap placement', () => {
  it('boxesOverlap detects overlapping boxes and treats edge-touching boxes as disjoint', () => {
    expect(boxesOverlap({ x: 10, y: 10, w: 40, h: 20 }, { x: 30, y: 15, w: 20, h: 20 })).toBe(true);
    expect(boxesOverlap({ x: 10, y: 10, w: 40, h: 20 }, { x: 50, y: 10, w: 20, h: 20 })).toBe(false);
    expect(boxesOverlap({ x: 10, y: 10, w: 40, h: 20 }, { x: 10, y: 30, w: 40, h: 20 })).toBe(false);
  });

  it('clamps to panel edges, nudges out of face boxes, and shrinks within readable limits when a pocket is tight', () => {
    // 1. Target off the left edge gets clamped inside the panel
    const clamped = avoidFaceOverlap({
      panel: { w: 200, h: 200 },
      textBox: { w: 60, h: 30 },
      target: { x: -20, y: 100 },
      faces: [{ x: 100, y: 0, w: 100, h: 200 }],
    });
    expect(clamped.x).toBeGreaterThanOrEqual(0);
    expect(clamped.y).toBeGreaterThanOrEqual(0);
    expect(clamped.x + clamped.w).toBeLessThanOrEqual(200);
    expect(clamped.scale).toBe(1);
    expect(boxesOverlap(clamped, { x: 100, y: 0, w: 100, h: 200 })).toBe(false);

    // 2. Centered on target would hit face; nudges clear at scale 1
    const nudged = avoidFaceOverlap({
      panel: { w: 300, h: 200 },
      textBox: { w: 80, h: 40 },
      target: { x: 150, y: 100 },
      faces: [{ x: 100, y: 0, w: 100, h: 120 }],
    });
    expect(nudged.scale).toBe(1);
    expect(boxesOverlap(nudged, { x: 100, y: 0, w: 100, h: 120 })).toBe(false);
    expect(nudged.x).toBeGreaterThanOrEqual(0);
    expect(nudged.y + nudged.h).toBeLessThanOrEqual(200);

    // 3. Only a 56px pocket next to two faces; shrinks within readable limits (>= 0.5) to fit
    const faces = [
      { x: 0, y: 0, w: 100, h: 200 },
      { x: 156, y: 0, w: 144, h: 200 },
    ];
    const shrunk = avoidFaceOverlap({
      panel: { w: 300, h: 200 },
      textBox: { w: 100, h: 40 },
      target: { x: 128, y: 100 },
      faces,
      minScale: 0.5,
    });
    expect(shrunk.scale).toBeGreaterThanOrEqual(0.5);
    expect(shrunk.scale).toBeLessThan(1);
    for (const f of faces) expect(boxesOverlap(shrunk, f)).toBe(false);
  });

  const viewports = [
    [375, 812, { x: 24, y: 120, w: 327, h: 230 }],
    [390, 844, { x: 24, y: 120, w: 342, h: 236 }],
    [1440, 900, { x: 510, y: 84, w: 420, h: 240 }],
    [375, 812, null],
    [390, 844, null],
    [1440, 900, null],
  ] as const;

  for (const [vw, vh, sign] of viewports) {
    it(`${vw}×${vh}${sign ? '' : ' (no sign)'}: zero overlap between every SFX/line and every projected face (plus panel-4 boardSlot and sibling lines)`, () => {
      const stage = introStage({ vw, vh, signRect: sign, girlAspect: 1, boyAspect: 1 });
      const { panels, boardSlot } = mangaPage(stage, vw);
      for (let i = 0; i < MANGA_SCRIPT.length; i++) {
        const entry = MANGA_SCRIPT[i];
        const panel = panels[i];
        const crop = coverCropRect(panel, entry.size, entry.position);
        const faces = entry.faces.map((f) => projectImageBox(crop, f));
        const extraAvoid = entry.panel === 4
          ? [{ x: boardSlot.x - panel.x, y: boardSlot.y - panel.y, w: boardSlot.w, h: boardSlot.h }]
          : [];
        const placed = placePanelLines(entry, panel, vw, { extraAvoid });
        expect(placed).toHaveLength(entry.sfx.length);
        for (let j = 0; j < placed.length; j++) {
          const box = placed[j];
          const line = entry.sfx[j];
          const base = estimateMangaLineSize(line, vw);
          const minFont = line.kind === 'sfx' ? 18 : 12;
          expect(box.fontSize, `P${entry.panel}:${line.text}`).toBeGreaterThanOrEqual(minFont);
          expect(box.scale).toBeLessThanOrEqual(1);
          expect(box.scale).toBeGreaterThanOrEqual(Math.min(1, minFont / base.fontSize));
          expect(box.x, `P${entry.panel}:${line.text} left`).toBeGreaterThanOrEqual(0);
          expect(box.y, `P${entry.panel}:${line.text} top`).toBeGreaterThanOrEqual(0);
          expect(box.x + box.w, `P${entry.panel}:${line.text} right`).toBeLessThanOrEqual(panel.w + 0.01);
          expect(box.y + box.h, `P${entry.panel}:${line.text} bottom`).toBeLessThanOrEqual(panel.h + 0.01);
          for (const f of faces) {
            expect(boxesOverlap(box, f), `P${entry.panel}:${line.text} overlaps face`).toBe(false);
          }
          for (const ex of extraAvoid) {
            expect(boxesOverlap(box, ex), `P${entry.panel}:${line.text} overlaps boardSlot`).toBe(false);
          }
          for (let k = j + 1; k < placed.length; k++) {
            expect(boxesOverlap(box, placed[k]), `P${entry.panel} lines collide`).toBe(false);
          }
          if (vw === 1440 && entry.panel === 2) {
            expect(box.y + box.h, 'desktop P2 stays in top-left corner above hair').toBeLessThanOrEqual(140);
          }
        }
      }
    });
  }

  it('removes fixed corner CSS rules while preserving manga SFX/line styles and wine-red hot tone', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/styles/intro.css', 'utf8');
    expect(css).not.toMatch(/\.manga-(sfx|line)-\d+-\d+/);
    expect(css).toContain('.manga-sfx');
    expect(css).toContain('.manga-line');
    expect(css).toMatch(/\.manga-sfx\.is-hot\s*\{[^}]*color:\s*var\(--hot\)/);
  });
});
