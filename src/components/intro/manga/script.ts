import type { IntroSignature } from '@/worlds/types';
import type { Act } from '../acts';
import type { IntroStage } from '@/lib/intro-stage';

export interface MangaLine { text: string; kind: 'sfx' | 'line'; at: number }
export interface MangaPanelEntry { panel: 1 | 2 | 3 | 4; at: number; until: number; sfx: MangaLine[] }

/** Spec §4.1 (script v2): four panels, then the board flies at introBeats('manga').land. */
export const MANGA_SCRIPT: readonly MangaPanelEntry[] = [
  { panel: 1, at: 0, until: 1.0, sfx: [{ text: 'チラッ', kind: 'sfx', at: 0.45 }] },
  { panel: 2, at: 1.0, until: 2.0, sfx: [{ text: '…ん？', kind: 'line', at: 1.5 }] },
  { panel: 3, at: 2.0, until: 3.0, sfx: [{ text: 'ドキッ♡', kind: 'sfx', at: 2.4 }, { text: '…見た？', kind: 'line', at: 2.65 }] },
  { panel: 4, at: 3.0, until: 4.2, sfx: [{ text: 'きゅん♡', kind: 'sfx', at: 3.6 }] },
];

const BORDER_MS = 180;
const INK_MS = 360;

/** A panel's frame draws itself, then its art inks in right to left (manga reading order), then its SFX pop. */
export function panelActs(entry: MangaPanelEntry, sig: IntroSignature): { border: Act; art: Act; sfx: Act[] } {
  const at = Math.round(entry.at * 1000);
  const pop = sig.overshoot > 0 ? 1 + Math.max(0.12, sig.overshoot * 4) : 1.12;
  return {
    border: {
      keyframes: [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      options: { duration: BORDER_MS, delay: at, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'both' },
    },
    art: {
      keyframes: [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }],
      options: { duration: INK_MS, delay: at + BORDER_MS, easing: 'steps(3, end)', fill: 'both' },
    },
    sfx: entry.sfx.map((line) => ({
      keyframes: [
        { opacity: 0, scale: '0.4', rotate: line.kind === 'sfx' ? '-8deg' : '0deg' },
        { opacity: 1, scale: `${pop}`, offset: 0.6 },
        { opacity: 1, scale: '1', rotate: '0deg' },
      ],
      options: { duration: 220, delay: Math.round(line.at * 1000), easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'both' },
    })),
  };
}

type Box = { x: number; y: number; w: number; h: number };

/**
 * The intro's manga page, read right to left: panel 1 starts top right. Panel 4 is the big one and
 * holds the real board (`boardSlot`) with room under it for the couple in its art. `offset` is the
 * board's centred transform (same shape as IntroStage.centerOffset) that puts it on the slot, so
 * the shared flight to the hero starts exactly from there.
 */
export function mangaPage(stage: IntroStage, vw: number): { panels: [Box, Box, Box, Box]; boardSlot: Box; offset: IntroStage['centerOffset'] } {
  const M = 10, G = 8, b = stage.board, vh = stage.vh;
  let panels: [Box, Box, Box, Box];
  let slot: Box;
  if (!stage.desktop) {
    const W = vw - 2 * M;
    const y4 = Math.round(vh * 0.42);
    const topH = y4 - G - M;
    const w1 = Math.round(W * 0.42);
    const h2 = Math.round((topH - G) / 2);
    panels = [
      { x: M + W - w1, y: M, w: w1, h: topH },
      { x: M, y: M, w: W - w1 - G, h: h2 },
      { x: M, y: M + h2 + G, w: W - w1 - G, h: topH - h2 - G },
      { x: M, y: y4, w: W, h: vh - M - y4 },
    ];
    const w = Math.min(b.w, W - 24);
    slot = { x: M + (W - w) / 2, y: y4 + 14, w, h: (b.h * w) / b.w };
  } else {
    const pageW = Math.min(vw - 80, 1200), px = (vw - pageW) / 2, py = 30, pageH = vh - 60;
    const half = (pageW - 12) / 2, right = px + half + 12;
    const w1 = Math.round(half / 2 - G / 2);
    const h3 = Math.round(pageH * 0.3);
    panels = [
      { x: right + half - w1, y: py, w: w1, h: pageH },
      { x: right, y: py, w: half - w1 - G, h: pageH },
      { x: px, y: py, w: half, h: h3 },
      { x: px, y: py + h3 + G, w: half, h: pageH - h3 - G },
    ];
    const p4 = panels[3];
    const scale = Math.min(1.3, (p4.w - 48) / b.w, (p4.h - 200) / b.h);
    const w = b.w * scale;
    slot = { x: p4.x + (p4.w - w) / 2, y: p4.y + 20, w, h: b.h * scale };
  }
  return {
    panels,
    boardSlot: slot,
    offset: {
      dx: slot.x + slot.w / 2 - (b.x + b.w / 2),
      dy: slot.y + slot.h / 2 - (b.y + b.h / 2),
      scale: slot.w / b.w,
    },
  };
}
