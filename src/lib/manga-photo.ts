import { resolveDateState } from '@/lib/time';
import type { DateEventLog, DatePlan, DateStage, PartnerId } from '@/types/domain';

export const MANGA_INK_RGB = [18, 16, 18] as const;
export const MANGA_PAPER_RGB = [252, 251, 248] as const;
export const MAX_FILTER_LONG_SIDE = 1024;

/**
 * Computes filter dimensions capped to `panel display size × devicePixelRatio`
 * (covering the box on `object-fit: cover`) with a hard long-side ceiling of 1024 px.
 * Never upscales past the natural image dimensions.
 */
export function computeFilterDimensions(
  naturalW: number,
  naturalH: number,
  displayW = 0,
  displayH = 0,
  dpr = 1,
  maxLongSide = MAX_FILTER_LONG_SIDE
): { width: number; height: number } {
  if (!Number.isFinite(naturalW) || !Number.isFinite(naturalH) || naturalW <= 0 || naturalH <= 0) {
    return { width: 0, height: 0 };
  }
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const hasDisplay =
    Number.isFinite(displayW) && Number.isFinite(displayH) && displayW > 0 && displayH > 0;
  const targetScale = hasDisplay
    ? Math.max((displayW * safeDpr) / naturalW, (displayH * safeDpr) / naturalH)
    : 1;
  const capScale = maxLongSide > 0 ? maxLongSide / Math.max(naturalW, naturalH) : 1;
  const scale = Math.min(1, targetScale, capScale);
  return {
    width: Math.max(1, Math.round(naturalW * scale)),
    height: Math.max(1, Math.round(naturalH * scale)),
  };
}

/**
 * Returns an owned `ArrayBuffer` safe for `postMessage` transfer without detaching a larger view.
 */
export function toTransferableBuffer(pixels: Uint8ClampedArray): ArrayBuffer {
  if (
    pixels.buffer instanceof ArrayBuffer &&
    pixels.byteOffset === 0 &&
    pixels.byteLength === pixels.buffer.byteLength
  ) {
    return pixels.buffer;
  }
  return new Uint8ClampedArray(pixels).buffer;
}

const DOT_PITCH = 6;
const BLACK_CUTOFF = 0.10;
const WHITE_CUTOFF = 0.90;
const SOBEL_THRESHOLD = 0.95;

export interface MatchStagePhotosOptions {
  viewerId?: PartnerId;
  nowMs?: number;
}

function isDateSecretLocked(date: DatePlan, viewerId: PartnerId | undefined, nowMs: number): boolean {
  if (date.isLockedSecret) return true;
  if (date.visibility !== 'secret') return false;
  const revealMs = date.revealAt ? Date.parse(date.revealAt) : NaN;
  if (!viewerId) return !Number.isFinite(revealMs) || nowMs < revealMs;
  if (viewerId !== date.creatorId && !Number.isFinite(revealMs)) return true;
  return resolveDateState(date, viewerId, nowMs).isSecretLocked;
}

/**
 * Matches completed challenge/selfie photos to finished stages whose time window contains `completedAt`.
 * Secret-locked dates never yield photos.
 */
export function matchStagePhotos(
  date: DatePlan,
  stages: readonly DateStage[],
  eventLogs: readonly DateEventLog[],
  options: MatchStagePhotosOptions = {}
): Map<string, string[]> {
  const nowMs = options.nowMs ?? Date.now();
  const result = new Map<string, string[]>();
  if (isDateSecretLocked(date, options.viewerId, nowMs)) return result;

  const photoLogs = eventLogs
    .map((log, index) => ({
      log,
      index,
      completedMs: Date.parse(log.completedAt),
      url: typeof log.mediaUrl === 'string' ? log.mediaUrl.trim() : '',
    }))
    .filter(
      ({ log, completedMs, url }) =>
        log.dateId === date.id && url.length > 0 && Number.isFinite(completedMs)
    )
    .sort((a, b) => a.completedMs - b.completedMs || a.index - b.index);

  if (photoLogs.length === 0) return result;

  for (const stage of stages) {
    const startMs = Date.parse(stage.startAt);
    const endMs = Date.parse(stage.endAt);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) continue;
    if (nowMs < endMs) continue;

    const urls: string[] = [];
    const seen = new Set<string>();
    for (const { log, completedMs } of photoLogs) {
      if (completedMs >= startMs && completedMs < endMs && log.mediaUrl && !seen.has(log.mediaUrl)) {
        seen.add(log.mediaUrl);
        urls.push(log.mediaUrl);
      }
    }
    if (urls.length > 0) result.set(stage.id, urls);
  }

  return result;
}

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function percentileFromHist(hist: Uint32Array, targetCount: number): number {
  let acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= targetCount) return i / 255;
  }
  return 1;
}

function writePixel(out: Uint8ClampedArray, offset: number, rgb: readonly [number, number, number]) {
  out[offset] = rgb[0];
  out[offset + 1] = rgb[1];
  out[offset + 2] = rgb[2];
  out[offset + 3] = 255;
}

/**
 * Pure two-colour manga filter:
 * 1) Luminance with bounded levels stretch
 * 2) Sobel ink edges
 * 3) Solid ink shadows
 * 4) 45-degree halftone dot screen midtones
 * 5) Paper highlights
 */
export function mangaFilter(pixels: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) {
    return new Uint8ClampedArray(0);
  }
  const count = w * h;
  if (pixels.length < count * 4) {
    throw new RangeError(`Expected at least ${count * 4} bytes for ${w}x${h} image, got ${pixels.length}.`);
  }

  const lum = new Float32Array(count);
  const hist = new Uint32Array(256);
  for (let i = 0; i < count; i++) {
    const p = i * 4;
    const alpha = pixels[p + 3] / 255;
    const r = pixels[p] * alpha + MANGA_PAPER_RGB[0] * (1 - alpha);
    const g = pixels[p + 1] * alpha + MANGA_PAPER_RGB[1] * (1 - alpha);
    const b = pixels[p + 2] * alpha + MANGA_PAPER_RGB[2] * (1 - alpha);
    const y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    lum[i] = y;
    hist[Math.min(255, Math.max(0, Math.round(y * 255)))]++;
  }

  const pLow = percentileFromHist(hist, Math.max(1, Math.floor(count * 0.02)));
  const pHigh = percentileFromHist(hist, Math.max(1, Math.ceil(count * 0.98)));
  const hasSpread = pHigh - pLow >= 0.35;
  const low = hasSpread ? Math.min(0.25, pLow) : Math.min(0.12, pLow);
  const high = hasSpread ? Math.max(0.75, pHigh) : Math.max(0.88, pHigh);
  const invSpan = 1 / Math.max(1e-6, high - low);

  const toned = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    toned[i] = clamp01((lum[i] - low) * invSpan);
  }

  const out = new Uint8ClampedArray(count * 4);
  const maxX = w - 1;
  const maxY = h - 1;
  const at = (x: number, y: number) =>
    toned[(y < 0 ? 0 : y > maxY ? maxY : y) * w + (x < 0 ? 0 : x > maxX ? maxX : x)];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const t = toned[idx];

      const gx =
        -at(x - 1, y - 1) + at(x + 1, y - 1) +
        -2 * at(x - 1, y) + 2 * at(x + 1, y) +
        -at(x - 1, y + 1) + at(x + 1, y + 1);
      const gy =
        -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) +
        at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      const edge = Math.hypot(gx, gy);

      let isInk: boolean;
      if (edge >= SOBEL_THRESHOLD || t <= BLACK_CUTOFF) {
        isInk = true;
      } else if (t >= WHITE_CUTOFF) {
        isInk = false;
      } else {
        const px = x + 0.5;
        const py = y + 0.5;
        const u = (px + py) * Math.SQRT1_2;
        const v = (py - px) * Math.SQRT1_2;
        const cu = (u / DOT_PITCH - Math.floor(u / DOT_PITCH) - 0.5) * DOT_PITCH;
        const cv = (v / DOT_PITCH - Math.floor(v / DOT_PITCH) - 0.5) * DOT_PITCH;
        const radius = DOT_PITCH * Math.sqrt((1 - t) / Math.PI);
        isInk = Math.hypot(cu, cv) <= radius;
      }

      writePixel(out, idx * 4, isInk ? MANGA_INK_RGB : MANGA_PAPER_RGB);
    }
  }

  return out;
}
