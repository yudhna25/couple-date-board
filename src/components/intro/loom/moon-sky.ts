import { dilate, inkLines, readRegion } from './moon-branch';

/**
 * The moonlit sky the cover shows around the moon before the weave reaches it (spec §9: the moon lights up first).
 * It is the painting's own sky brightness with every inked object taken out (heads, arches, thorns), smoothed
 * far below the size of any detail: no shape of the painting shows in it before its strand passes (spec §9a),
 * and where the weave opens the real sky, the brightness already matches, so no bright ring forms around a head.
 */

/** The moon window's reach, in moon radii (the cover's aura ends at 3.4 r). */
export const SKY_REACH = 3.4;
/** Cells per side of the sky map. */
export const SKY_CELLS = 16;
/** Painting px around an inked line that belong to the object it draws, not to the sky. */
const OBJECT_REACH = 6;
/** Which sky level a cell keeps (60th percentile of its sky pixels). */
const SKY_PERCENTILE = 0.6;
/** The moon and its bright limb, in moon radii, stay out of the sky. */
const MOON_OUT = 1.08;

export interface MoonSky {
  /** Box in painting px (the ink map's px). */
  x0: number;
  y0: number;
  w: number;
  h: number;
  n: number;
  /** Sky luminance 0..1 at the cell centres, row by row from the top. */
  lum: Float32Array;
}

/** `moon` is in painting px of the ink map. Null when the painting or the ink map cannot be read. */
export function readMoonSky(
  doc: Document,
  image: HTMLImageElement,
  ink: HTMLImageElement,
  moon: { x: number; y: number; r: number },
): MoonSky | null {
  const fullW = ink.naturalWidth || 1024;
  const fullH = ink.naturalHeight || 1536;
  const half = moon.r * SKY_REACH;
  const x0 = Math.max(0, Math.floor(moon.x - half));
  const y0 = Math.max(0, Math.floor(moon.y - half));
  const w = Math.min(fullW, Math.ceil(moon.x + half)) - x0;
  const h = Math.min(fullH, Math.ceil(moon.y + half)) - y0;
  const size = { w: fullW, h: fullH };
  const pix = readRegion(doc, image, x0, y0, w, h, size);
  const inkPix = pix && readRegion(doc, ink, x0, y0, w, h, size);
  if (!pix || !inkPix) return null;
  const objects = dilate(inkLines(inkPix, w, h), w, h, OBJECT_REACH);

  const n = SKY_CELLS;
  const cw = w / n, ch = h / n;
  const lum = new Float32Array(n * n);
  const valid = new Uint8Array(n * n);
  const hist = new Uint32Array(256);
  const moonOut2 = (moon.r * MOON_OUT) ** 2;
  for (let cy = 0; cy < n; cy++) {
    for (let cx = 0; cx < n; cx++) {
      // Each cell reads a window twice its size, so a head or a pillar never fills it.
      const wx0 = Math.max(0, Math.floor((cx - 0.5) * cw)), wx1 = Math.min(w, Math.ceil((cx + 1.5) * cw));
      const wy0 = Math.max(0, Math.floor((cy - 0.5) * ch)), wy1 = Math.min(h, Math.ceil((cy + 1.5) * ch));
      hist.fill(0);
      let count = 0;
      for (let y = wy0; y < wy1; y++) {
        const dy = y0 + y - moon.y;
        for (let x = wx0; x < wx1; x++) {
          const i = y * w + x;
          if (objects[i]) continue;
          const dx = x0 + x - moon.x;
          if (dx * dx + dy * dy < moonOut2) continue;
          const l = 0.2126 * pix[i * 4] + 0.7152 * pix[i * 4 + 1] + 0.0722 * pix[i * 4 + 2];
          hist[Math.min(255, Math.round(l))]++;
          count++;
        }
      }
      if (count < 0.04 * (wx1 - wx0) * (wy1 - wy0)) continue;
      // A little above the median: the sky right around a figure is rim-lit, so the weave opens onto no brighter sky.
      let seen = 0, level = 0;
      while (level < 255 && (seen += hist[level]) < SKY_PERCENTILE * count) level++;
      lum[cy * n + cx] = level / 255;
      valid[cy * n + cx] = 1;
    }
  }

  // Cells with no sky (all object, or all moon) take the mean of their sky neighbours.
  if (!valid.some(Boolean)) return null;
  for (let pass = 0; pass < 2 * n && valid.includes(0); pass++) {
    const next = valid.slice();
    for (let cy = 0; cy < n; cy++) {
      for (let cx = 0; cx < n; cx++) {
        if (valid[cy * n + cx]) continue;
        let sum = 0, k = 0;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const x = cx + ox, y = cy + oy;
            if (x < 0 || y < 0 || x >= n || y >= n || !valid[y * n + x]) continue;
            sum += lum[y * n + x];
            k++;
          }
        }
        if (k) {
          lum[cy * n + cx] = sum / k;
          next[cy * n + cx] = 1;
        }
      }
    }
    valid.set(next);
  }

  // Two binomial passes: nothing smaller than a few cells survives.
  const tmp = new Float32Array(n * n);
  const at = (a: Float32Array, x: number, y: number) => a[Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))];
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) tmp[y * n + x] = (at(lum, x - 1, y) + 2 * at(lum, x, y) + at(lum, x + 1, y)) / 4;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) lum[y * n + x] = (at(tmp, x, y - 1) + 2 * at(tmp, x, y) + at(tmp, x, y + 1)) / 4;
  }
  return { x0, y0, w, h, n, lum };
}

/** The sky at painting px (px, py), bilinear between cell centres as the GPU samples it. */
export function skyAt(s: MoonSky, px: number, py: number): number {
  const u = Math.min(s.n - 1, Math.max(0, ((px - s.x0) / s.w) * s.n - 0.5));
  const v = Math.min(s.n - 1, Math.max(0, ((py - s.y0) / s.h) * s.n - 0.5));
  const x = Math.min(s.n - 2, Math.floor(u)), y = Math.min(s.n - 2, Math.floor(v));
  const fx = u - x, fy = v - y;
  const l = (cx: number, cy: number) => s.lum[cy * s.n + cx];
  return (l(x, y) * (1 - fx) + l(x + 1, y) * fx) * (1 - fy) + (l(x, y + 1) * (1 - fx) + l(x + 1, y + 1) * fx) * fy;
}
