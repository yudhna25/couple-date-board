import type { IntroSignature } from '@/worlds/types';
import type { Act } from '../acts';
import type { IntroStage } from '@/lib/intro-stage';

export type ImagePoint = readonly [number, number];
export type ImageBox = readonly [number, number, number, number];

export interface MangaLine {
  text: string;
  kind: 'sfx' | 'line';
  at: number;
  anchor: ImagePoint;
  tone?: 'hot';
}

export interface MangaPanelEntry {
  panel: 1 | 2 | 3 | 4;
  at: number;
  until: number;
  size: readonly [number, number];
  position: readonly [number, number];
  faces: readonly ImageBox[];
  sfx: MangaLine[];
}

/** Spec §4.1 (script v2): four panels, then the board flies at introBeats('manga').land. */
export const MANGA_SCRIPT: readonly MangaPanelEntry[] = [
  {
    panel: 1,
    at: 0,
    until: 1.0,
    size: [853, 1280],
    position: [0.5, 0.5],
    faces: [[0.05, 0.00, 0.98, 0.72]],
    sfx: [{ text: 'チラッ', kind: 'sfx', at: 0.45, anchor: [0.5, 0.86] }],
  },
  {
    panel: 2,
    at: 1.0,
    until: 2.0,
    size: [853, 1280],
    position: [0.5, 0.2],
    faces: [[0.33, 0.04, 0.88, 0.64]],
    sfx: [{ text: '…ん？', kind: 'line', at: 1.5, anchor: [0.15, 0.08] }],
  },
  {
    panel: 3,
    at: 2.0,
    until: 3.0,
    size: [1280, 853],
    position: [0.5, 0.18],
    faces: [[0.13, 0.12, 0.44, 0.52], [0.45, 0.03, 0.74, 0.42]],
    sfx: [
      { text: 'ドキッ♡', kind: 'sfx', at: 2.4, anchor: [0.87, 0.22], tone: 'hot' },
      { text: '…見た？', kind: 'line', at: 2.65, anchor: [0.88, 0.62] },
    ],
  },
  {
    panel: 4,
    at: 3.0,
    until: 4.2,
    size: [1280, 1280],
    position: [0.5, 1.0],
    faces: [[0.10, 0.52, 0.88, 0.82]],
    sfx: [{ text: 'きゅん♡', kind: 'sfx', at: 3.6, anchor: [0.15, 0.48], tone: 'hot' }],
  },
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

export type Box = { x: number; y: number; w: number; h: number };

/** Rendered image rectangle inside a panel under CSS `object-fit: cover` and `object-position`. */
export function coverCropRect(
  panel: { w: number; h: number },
  imageSize: readonly [number, number],
  objectPosition: readonly [number, number],
): Box {
  const [iw, ih] = imageSize;
  const [ox, oy] = objectPosition;
  const scale = Math.max(panel.w / iw, panel.h / ih);
  const w = iw * scale;
  const h = ih * scale;
  return {
    x: (panel.w - w) * ox,
    y: (panel.h - h) * oy,
    w,
    h,
  };
}

/** Projects a normalized `[nx, ny]` image point through a panel's cover crop into panel-local px. */
export function projectImagePoint(crop: Box, [nx, ny]: ImagePoint): { x: number; y: number } {
  return {
    x: crop.x + nx * crop.w,
    y: crop.y + ny * crop.h,
  };
}

/** Projects a normalized `[x0, y0, x1, y1]` image box through a panel's cover crop into panel-local px. */
export function projectImageBox(crop: Box, [x0, y0, x1, y1]: ImageBox): Box {
  return {
    x: crop.x + x0 * crop.w,
    y: crop.y + y0 * crop.h,
    w: (x1 - x0) * crop.w,
    h: (y1 - y0) * crop.h,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** True when two axis-aligned boxes overlap with positive area (or within `gap` px). */
export function boxesOverlap(a: Box, b: Box, gap = 0): boolean {
  return (
    a.x < b.x + b.w + gap &&
    a.x + a.w + gap > b.x &&
    a.y < b.y + b.h + gap &&
    a.y + a.h + gap > b.y
  );
}

function overlapArea(a: Box, b: Box): number {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return x * y;
}

/** Estimates rendered box size and CSS font size for an SFX or vertical speech line at viewport width `vw`. */
export function estimateMangaLineSize(
  line: Pick<MangaLine, 'kind' | 'text'>,
  vw: number,
  scale = 1,
): { w: number; h: number; fontSize: number; minFontSize: number } {
  if (line.kind === 'sfx') {
    const fontSize = clamp(vw * 0.09, 30, 64) * scale;
    return {
      w: Math.ceil(line.text.length * fontSize * 1.02),
      h: Math.ceil(fontSize * 1.12),
      fontSize,
      minFontSize: 18,
    };
  }
  const fontSize = clamp(vw * 0.044, 16, 26) * scale;
  const pv = Math.max(6, Math.round(12 * scale));
  const ph = Math.max(4, Math.round(8 * scale));
  return {
    w: Math.ceil(fontSize * 1.1 + ph * 2 + 6),
    h: Math.ceil(line.text.length * fontSize * 1.05 + pv * 2 + 6),
    fontSize,
    minFontSize: 12,
  };
}

function findNonOverlappingSpot(
  panel: { w: number; h: number },
  tw: number,
  th: number,
  idealX: number,
  idealY: number,
  avoid: readonly Box[],
  pad: number,
  gap: number,
): { box: Box; dist: number } | null {
  const minX = pad;
  const minY = pad;
  const maxX = Math.max(minX, panel.w - pad - tw);
  const maxY = Math.max(minY, panel.h - pad - th);
  const cx = clamp(idealX, minX, maxX);
  const cy = clamp(idealY, minY, maxY);

  const xs = new Set<number>([cx, minX, maxX]);
  const ys = new Set<number>([cy, minY, maxY]);
  for (const a of avoid) {
    xs.add(clamp(a.x - tw - gap, minX, maxX));
    xs.add(clamp(a.x + a.w + gap, minX, maxX));
    ys.add(clamp(a.y - th - gap, minY, maxY));
    ys.add(clamp(a.y + a.h + gap, minY, maxY));
  }

  let best: { box: Box; dist: number } | null = null;
  for (const x of xs) {
    for (const y of ys) {
      const box: Box = { x, y, w: tw, h: th };
      if (box.x < -0.5 || box.y < -0.5 || box.x + box.w > panel.w + 0.5 || box.y + box.h > panel.h + 0.5) {
        continue;
      }
      if (avoid.some((a) => boxesOverlap(box, a, gap))) continue;
      const dist = Math.hypot(x - cx, y - cy);
      if (!best || dist < best.dist) best = { box, dist };
    }
  }
  return best;
}

export interface AvoidFaceOverlapInput {
  panel: { w: number; h: number };
  textBox: { w: number; h: number };
  target: { x: number; y: number };
  faces: readonly Box[];
  minScale?: number;
  sizeAtScale?: (scale: number) => { w: number; h: number };
}

/**
 * Places a text box inside `panel` centered near `target`, nudging out of all `faces` boxes
 * (or shrinking down to `minScale` when needed) so zero overlap occurs.
 */
export function avoidFaceOverlap(input: AvoidFaceOverlapInput): Box & { scale: number } {
  const { panel, textBox, target, faces } = input;
  const minScale = clamp(input.minScale ?? 0.5, 0.1, 1);
  const sizeAt = input.sizeAtScale ?? ((s: number) => ({ w: textBox.w * s, h: textBox.h * s }));
  const pad = Math.min(6, panel.w / 8, panel.h / 8);
  const localRadius = Math.min(panel.w, panel.h) * 0.35;
  const tx = clamp(target.x, pad, panel.w - pad);
  const ty = clamp(target.y, pad, panel.h - pad);

  const scales = [1, 0.9, 0.85, 0.8, 0.72, 0.64, 0.56, 0.5].filter((s) => s >= minScale);
  if (!scales.some((s) => Math.abs(s - minScale) < 1e-6)) scales.push(minScale);

  for (const gap of [4, 2, 0]) {
    for (const s of scales) {
      const dim = sizeAt(s);
      const res = findNonOverlappingSpot(panel, dim.w, dim.h, tx - dim.w / 2, ty - dim.h / 2, faces, pad, gap);
      if (res && res.dist <= localRadius) return { ...res.box, scale: s };
    }
    for (const s of scales) {
      const dim = sizeAt(s);
      const res = findNonOverlappingSpot(panel, dim.w, dim.h, tx - dim.w / 2, ty - dim.h / 2, faces, pad, gap);
      if (res) return { ...res.box, scale: s };
    }
  }

  // Last-resort fallback: minimum overlap area at minScale, clamped inside the panel.
  const dim = sizeAt(minScale);
  const minX = 0;
  const minY = 0;
  const maxX = Math.max(0, panel.w - dim.w);
  const maxY = Math.max(0, panel.h - dim.h);
  const cx = clamp(tx - dim.w / 2, minX, maxX);
  const cy = clamp(ty - dim.h / 2, minY, maxY);
  let best: { box: Box; area: number; dist: number } = {
    box: { x: cx, y: cy, w: dim.w, h: dim.h },
    area: Infinity,
    dist: Infinity,
  };
  for (const x of [cx, minX, maxX]) {
    for (const y of [cy, minY, maxY]) {
      const box: Box = { x, y, w: dim.w, h: dim.h };
      const area = faces.reduce((sum, f) => sum + overlapArea(box, f), 0);
      const dist = Math.hypot(x - cx, y - cy);
      if (area < best.area || (area === best.area && dist < best.dist)) best = { box, area, dist };
    }
  }
  return { ...best.box, scale: minScale };
}

export interface PlacedMangaLine extends Box {
  scale: number;
  fontSize: number;
}

/**
 * Projects a panel's art crop, face boxes, and line anchors, placing vertical speech balloons
 * before wide SFX so narrow margins stay unobstructed and every line clears faces and siblings.
 */
export function placePanelLines(
  entry: MangaPanelEntry,
  panel: { w: number; h: number },
  vw: number,
  options?: {
    extraAvoid?: readonly Box[];
    measured?: readonly ({ w: number; h: number; fontSize?: number } | null | undefined)[];
  },
): PlacedMangaLine[] {
  const crop = coverCropRect(panel, entry.size, entry.position);
  const avoid: Box[] = [
    ...entry.faces.map((f) => projectImageBox(crop, f)),
    ...(options?.extraAvoid ?? []),
  ];
  const order = entry.sfx
    .map((line, index) => ({ line, index }))
    .sort((a, b) => (a.line.kind === 'line' ? 0 : 1) - (b.line.kind === 'line' ? 0 : 1));

  const results = new Array<PlacedMangaLine>(entry.sfx.length);
  for (const { line, index } of order) {
    const est = estimateMangaLineSize(line, vw, 1);
    const m = options?.measured?.[index];
    const baseW = m && m.w > 0 ? m.w : est.w;
    const baseH = m && m.h > 0 ? m.h : est.h;
    const baseFont = m?.fontSize && m.fontSize > 0 ? m.fontSize : est.fontSize;
    const minScale = Math.min(1, est.minFontSize / baseFont);
    const target = projectImagePoint(crop, line.anchor);
    const placed = avoidFaceOverlap({
      panel,
      textBox: { w: baseW, h: baseH },
      target,
      faces: avoid,
      minScale,
      sizeAtScale: m && m.w > 0
        ? (s) => {
            if (line.kind === 'sfx') return { w: baseW * s, h: baseH * s };
            const pv = Math.max(6, Math.round(12 * s));
            const ph = Math.max(4, Math.round(8 * s));
            const textW = Math.max(baseFont, baseW - 22);
            const textH = Math.max(baseFont, baseH - 30);
            return { w: textW * s + ph * 2 + 6, h: textH * s + pv * 2 + 6 };
          }
        : (s) => estimateMangaLineSize(line, vw, s),
    });
    results[index] = { ...placed, fontSize: baseFont * placed.scale };
    avoid.push({ x: placed.x, y: placed.y, w: placed.w, h: placed.h });
  }
  return results;
}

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
