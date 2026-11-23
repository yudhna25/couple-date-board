/**
 * The thorn branch across the moon (spec §9: the moon strand weaves "vầng trăng và cành gai vắt qua").
 * The moon shows first through its own window, which the weave keeps a wall, but the branch must not show
 * before its strand passes (spec §9a). This reads the ink map once around the moon: the cells the branch
 * crosses leave the wall and open with the weave, and the cover paints the moon over them until then
 * (`branchInk` in shaders.ts, whose reach stays inside BRANCH_REACH).
 */

/** Ink-map level of a drawn line; the moon's faint crater lines stay below it. */
export const BRANCH_INK = 0.17;
/** Painting px around a line that still belong to it: the cover's mask reaches 8 px, plus a cell. */
export const BRANCH_REACH = 12;

export interface MoonBranch {
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** 1 where a line of the ink map is within BRANCH_REACH painting px. */
  near: Uint8Array;
}

/**
 * Pixels of `img` in the painting-px box (RGBA), or null when no 2D canvas can read them.
 * With `size`, the image is drawn at that size first, so images of any resolution share the ink map's px.
 */
export function readRegion(
  doc: Document,
  img: CanvasImageSource,
  x0: number,
  y0: number,
  w: number,
  h: number,
  size?: { w: number; h: number },
): Uint8ClampedArray | null {
  try {
    if (w <= 0 || h <= 0) return null;
    const canvas = doc.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext?.('2d', { willReadFrequently: true });
    if (!ctx) return null;
    if (size) ctx.drawImage(img, -x0, -y0, size.w, size.h);
    else ctx.drawImage(img, -x0, -y0);
    return ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }
}

/** 1 where `mask` is set within `reach` px (square, rows then columns: a superset of the round reach). */
export function dilate(mask: Uint8Array, w: number, h: number, reach: number): Uint8Array {
  const rows = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let last = -Infinity;
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) last = x;
      if (x - last <= reach) rows[y * w + x] = 1;
    }
    last = Infinity;
    for (let x = w - 1; x >= 0; x--) {
      if (mask[y * w + x]) last = x;
      if (last - x <= reach) rows[y * w + x] = 1;
    }
  }
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let last = -Infinity;
    for (let y = 0; y < h; y++) {
      if (rows[y * w + x]) last = y;
      if (y - last <= reach) out[y * w + x] = 1;
    }
    last = Infinity;
    for (let y = h - 1; y >= 0; y--) {
      if (rows[y * w + x]) last = y;
      if (last - y <= reach) out[y * w + x] = 1;
    }
  }
  return out;
}

/** 1 where the ink map (RGBA) draws a line. */
export function inkLines(data: Uint8ClampedArray, w: number, h: number): Uint8Array {
  const level = BRANCH_INK * 255;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (data[i * 4] >= level) mask[i] = 1;
  return mask;
}

/** `moon` is in painting px of the ink map. Null when the ink map cannot be read (the whole moon stays a wall). */
export function readMoonBranch(doc: Document, ink: CanvasImageSource, moon: { x: number; y: number; r: number }): MoonBranch | null {
  const x0 = Math.max(0, Math.floor(moon.x - moon.r));
  const y0 = Math.max(0, Math.floor(moon.y - moon.r));
  const w = Math.ceil(moon.x + moon.r) - x0;
  const h = Math.ceil(moon.y + moon.r) - y0;
  const data = readRegion(doc, ink, x0, y0, w, h);
  if (!data) return null;
  return { x0, y0, w, h, near: dilate(inkLines(data, w, h), w, h, BRANCH_REACH) };
}

/** Whether painting px (px, py) belongs to the branch. */
export function nearBranch(b: MoonBranch, px: number, py: number): boolean {
  const x = Math.floor(px) - b.x0;
  const y = Math.floor(py) - b.y0;
  return x >= 0 && y >= 0 && x < b.w && y < b.h && b.near[y * b.w + x] === 1;
}
