import * as THREE from 'three';
import { fillRibbonSplineBuffer } from '@/lib/ribbon-math';
import type { TimedPath } from '@/lib/loom/timing';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import type { StrandName } from './dom-routes';
import type { LoomBox, LoomRenderer, LoomScene } from './run';
import { LOOM, type LoomClock } from './timeline';
import { STRAND_LOOK } from './strand-look';
import {
  bloomPointFragment,
  coverFragment,
  coverVertex,
  dustFragment,
  dustVertex,
  glowFragment,
  glowVertex,
  headFragment,
  headVertex,
  loomDynFragment,
  loomDynVertex,
  loomStaticFragment,
  loomStaticVertex,
  moteVertex,
  shardFragment,
  shardVertex,
  shuttleFragment,
  shuttleVertex,
  sparkVertex,
  strandFragment,
  strandVertex,
} from './shaders';

export { STRAND_LOOK } from './strand-look';

const MOON_COLOR = new THREE.Vector3(0.86, 0.9, 0.96);
const DOM_STRANDS = new Set<StrandName>(['bang', 'ten', 'dauTrai', 'dauPhai', 'tabTrai', 'tabPhai']);
const CHROME_STRANDS = new Set<StrandName>(['dauTrai', 'dauPhai', 'tabTrai', 'tabPhai']);
const SMALL_PART_MAX_PX = 36;

// Precomputed unit-circle tables for loom weight rings (zero per-frame trig calls)
const RING8_X = Float32Array.from({ length: 9 }, (_, q) => Math.cos((q / 8) * Math.PI * 2));
const RING8_Y = Float32Array.from({ length: 9 }, (_, q) => Math.sin((q / 8) * Math.PI * 2));
const RING5_X = Float32Array.from({ length: 6 }, (_, q) => Math.cos((q / 5) * Math.PI * 2));
const RING5_Y = Float32Array.from({ length: 6 }, (_, q) => Math.sin((q / 5) * Math.PI * 2));
const SHUTTLE_LX = Float32Array.from({ length: 13 }, (_, i) => i / 12 - 0.5);
const SHUTTLE_LY = Float32Array.from({ length: 13 }, (_, i) => Math.sin((i / 12) * Math.PI));

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeInOut = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));
const invEaseInOut = (p: number): number => Math.acos(1 - 2 * clamp01(p)) / Math.PI;
const smooth = (a: number, b: number, t: number): number => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const bump = (a: number, b: number, t: number): number => Math.sin(Math.PI * clamp01((t - a) / (b - a)));
const backOut = (t: number): number => {
  const u = clamp01(t) - 1;
  return 1 + 2.70158 * u * u * u + 1.70158 * u * u;
};

function seeded(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface StrandBuffers {
  positions: Float32Array;
  times: Float32Array;
  ids: Float32Array;
  kinds: Float32Array;
  child: Float32Array;
  small: Float32Array;
}

/** Compute per-segment small-part flag (1 when a contiguous drawn run on a DOM strand fits inside <= 36 px). */
function computeSmallFlags(path: TimedPath, isDom: boolean): Uint8Array {
  const n = path.kinds.length;
  const flags = new Uint8Array(n);
  if (!isDom || n === 0) return flags;
  const { pts, kinds } = path;
  let i = 0;
  while (i < n) {
    if (kinds[i] !== 2) {
      i++;
      continue;
    }
    const start = i;
    let minX = pts[2 * i], maxX = minX;
    let minY = pts[2 * i + 1], maxY = minY;
    while (i < n && kinds[i] === 2) {
      const bx = pts[2 * i + 2];
      const by = pts[2 * i + 3];
      if (bx < minX) minX = bx;
      if (bx > maxX) maxX = bx;
      if (by < minY) minY = by;
      if (by > maxY) maxY = by;
      i++;
    }
    if (Math.max(maxX - minX, maxY - minY) <= SMALL_PART_MAX_PX) {
      for (let k = start; k < i; k++) flags[k] = 1;
    }
  }
  return flags;
}

/**
 * Static buffers: every main and child segment uploaded once, with per-vertex time, strand id, kind, child and small-part flags.
 * Segments within each strand are ordered with non-decreasing start times; the shader animates them from uTime.
 */
export function strandBuffers(scene: LoomScene): StrandBuffers {
  type SegRec = {
    ax: number;
    ay: number;
    bx: number;
    by: number;
    t0: number;
    t1: number;
    id: number;
    kind: number;
    isChild: number;
    isSmall: number;
  };

  let totalSegs = 0;
  for (const s of scene.strands) {
    totalSegs += s.main.kinds.length;
    for (const c of s.children) totalSegs += c.kinds.length;
  }

  const positions = new Float32Array(totalSegs * 4);
  const times = new Float32Array(totalSegs * 2);
  const ids = new Float32Array(totalSegs * 2);
  const kinds = new Float32Array(totalSegs * 2);
  const child = new Float32Array(totalSegs * 2);
  const small = new Float32Array(totalSegs * 2);

  let cursor = 0;
  for (let si = 0; si < scene.strands.length; si++) {
    const s = scene.strands[si];
    const isDom = DOM_STRANDS.has(s.name);
    const segs: SegRec[] = [];

    const pushPath = (path: TimedPath, isChild: number) => {
      const { pts, kinds: pk, tt } = path;
      const smallFlags = computeSmallFlags(path, isDom);
      for (let i = 0; i < pk.length; i++) {
        const t0 = tt[i];
        const t1 = Math.max(t0, tt[i + 1]);
        segs.push({
          ax: pts[2 * i],
          ay: pts[2 * i + 1],
          bx: pts[2 * i + 2],
          by: pts[2 * i + 3],
          t0,
          t1,
          id: si,
          kind: pk[i],
          isChild,
          isSmall: smallFlags[i],
        });
      }
    };

    pushPath(s.main, 0);
    for (const c of s.children) pushPath(c, 1);

    segs.sort((a, b) => a.t0 - b.t0 || a.isChild - b.isChild || a.t1 - b.t1);

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const pOff = cursor * 4;
      const vOff = cursor * 2;
      positions[pOff] = seg.ax;
      positions[pOff + 1] = seg.ay;
      positions[pOff + 2] = seg.bx;
      positions[pOff + 3] = seg.by;
      times[vOff] = seg.t0;
      times[vOff + 1] = seg.t1;
      ids[vOff] = seg.id;
      ids[vOff + 1] = seg.id;
      kinds[vOff] = seg.kind;
      kinds[vOff + 1] = seg.kind;
      child[vOff] = seg.isChild;
      child[vOff + 1] = seg.isChild;
      small[vOff] = seg.isSmall;
      small[vOff + 1] = seg.isSmall;
      cursor++;
    }
  }

  return { positions, times, ids, kinds, child, small };
}

/** Adaptive frame budget: drops sparks first, then shards; never drops a line. */
export function createPerfBudget(thresholdMs = 34, consecutiveLimit = 5) {
  let slowStreak = 0;
  // Spec 9c: over budget, drop the glitter dust first, then sparks, then shards; never a stroke.
  let dust = true;
  let sparks = true;
  let shards = true;
  return {
    get dust() { return dust; },
    get sparks() { return sparks; },
    get shards() { return shards; },
    record(frameMs: number, dtSec: number) {
      // Ignore discontinuous seeks (e.g. deterministic beat capture or tab resume)
      if (!Number.isFinite(dtSec) || Math.abs(dtSec) > 0.2) {
        slowStreak = 0;
        return;
      }
      if (frameMs > thresholdMs) {
        slowStreak++;
        if (slowStreak >= consecutiveLimit) {
          if (dust) {
            dust = false;
            slowStreak = 0;
          } else if (sparks) {
            sparks = false;
            slowStreak = 0;
          } else if (shards) {
            shards = false;
            slowStreak = 0;
          }
        }
      } else {
        slowStreak = 0;
      }
    },
  };
}

export interface LoomFrameLayout {
  k: number;
  xL: number;
  xR: number;
  yTop: number;
  yBot: number;
  yBeam: number;
  yBar: number;
  warpTop: number;
  weightY0: number;
  weightY1: number;
  beamMinX: number;
  beamMaxX: number;
  barMinX: number;
  barMaxX: number;
  threadCount: number;
  threadX: (i: number) => number;
}

/** Shared loom frame layout — beam ends strictly at xL and xR (no T/cross overhang). */
export function buildLoomFrameGeometryData(o: {
  w: number;
  h: number;
  headerBottom: number;
  tabTop: number;
}): LoomFrameLayout {
  const { w, h, headerBottom, tabTop } = o;
  const k = Math.min(1.35, Math.max(0.85, Math.min(w / 390, h / 844)));
  const xL = 0.075 * w;
  const xR = 0.925 * w;
  const yBeam = headerBottom > 0 ? headerBottom + 4 : 0.075 * h;
  const yTop = Math.max(16 * k, yBeam - Math.min(28 * k, 0.03 * h));
  const yBar = yBeam + Math.min(34 * k, 0.037 * h);
  const yBot = 0.995 * h;
  const warpTop = yBeam + 3.2 * k;
  const weightY0 = tabTop < h ? Math.min(h - 14, tabTop + 15) : 0.93 * h;
  const weightY1 = Math.min(h - 8, weightY0 + 18 * k);
  const threadCount = Math.min(33, Math.max(17, Math.round((w * 0.74) / 40) + 1));
  const threadX = (i: number) => w * (0.13 + (0.74 * i) / (threadCount - 1));
  return {
    k,
    xL,
    xR,
    yTop,
    yBot,
    yBeam,
    yBar,
    warpTop,
    weightY0,
    weightY1,
    beamMinX: xL,
    beamMaxX: xR,
    barMinX: xL + 2 * k,
    barMaxX: xR - 2 * k,
    threadCount,
    threadX,
  };
}

interface PathHead {
  x: number;
  y: number;
  tx: number;
  ty: number;
  kind: number;
}

function headAtPathInto(path: TimedPath, t: number, out: PathHead): PathHead {
  const { pts, kinds, tt } = path;
  const n = tt.length;
  if (n < 2) {
    out.x = pts[0] ?? 0;
    out.y = pts[1] ?? 0;
    out.tx = 1;
    out.ty = 0;
    out.kind = 2;
    return out;
  }
  if (t <= tt[0]) {
    const dx = pts[2] - pts[0];
    const dy = pts[3] - pts[1];
    const l = Math.sqrt(dx * dx + dy * dy) || 1;
    out.x = pts[0];
    out.y = pts[1];
    out.tx = dx / l;
    out.ty = dy / l;
    out.kind = kinds[0] ?? 2;
    return out;
  }
  let lo = 0;
  let hi = n - 1;
  if (t >= tt[n - 1]) {
    lo = n - 2;
  } else {
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (tt[m] <= t) lo = m;
      else hi = m;
    }
  }
  hi = lo + 1;
  const span = tt[hi] - tt[lo];
  const f = span > 0 ? clamp01((t - tt[lo]) / span) : 1;
  const dx = pts[2 * hi] - pts[2 * lo];
  const dy = pts[2 * hi + 1] - pts[2 * lo + 1];
  const l = Math.sqrt(dx * dx + dy * dy) || 1;
  out.x = pts[2 * lo] + dx * f;
  out.y = pts[2 * lo + 1] + dy * f;
  out.tx = dx / l;
  out.ty = dy / l;
  out.kind = kinds[lo] ?? 2;
  return out;
}

function headAtPath(path: TimedPath, t: number): PathHead {
  return headAtPathInto(path, t, { x: 0, y: 0, tx: 1, ty: 0, kind: 2 });
}

interface RibbonSample {
  X: Float32Array;
  Y: Float32Array;
  S: Float32Array;
  TX: Float32Array;
  TY: Float32Array;
  L: number;
  N: number;
  s0: number;
  s1: number;
  band: number;
  k: number;
}

export function buildRibbonSample(
  ribbonPath: RibbonPoint[] | null,
  w: number,
  ribbonViewport?: { left: number; right: number; width: number } | null,
): RibbonSample | null {
  if (!ribbonPath || ribbonPath.length < 2) return null;
  const segs = 120;
  const N = segs + 1;
  const centers = new Float32Array(N * 3);
  fillRibbonSplineBuffer(ribbonPath, centers, segs);
  const X = new Float32Array(N);
  const Y = new Float32Array(N);
  const S = new Float32Array(N);
  const TX = new Float32Array(N);
  const TY = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    X[i] = centers[i * 3];
    Y[i] = centers[i * 3 + 1];
    if (i > 0) S[i] = S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
  }
  const L = S[N - 1];
  if (!(L > 0)) return null;
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(N - 1, i + 1);
    const dx = X[b] - X[a];
    const dy = Y[b] - Y[a];
    const l = Math.hypot(dx, dy) || 1;
    TX[i] = dx / l;
    TY[i] = dy / l;
  }
  const ribbonW = ribbonViewport && ribbonViewport.width > 0 ? ribbonViewport.width : w;
  const band = ribbonW < 600 ? 36 : 52;
  const k = band / 32;
  const leftEdge = (ribbonViewport ? ribbonViewport.left : 0) - band;
  const rightEdge = (ribbonViewport ? ribbonViewport.right : w) + band;
  let s0 = 0;
  let s1 = L;
  for (let i = 0; i < N; i++) if (X[i] < leftEdge) s0 = S[i];
  for (let i = N - 1; i >= 0; i--) if (X[i] > rightEdge) s1 = S[i];
  if (s1 <= s0) {
    s0 = 0;
    s1 = L;
  }
  return { X, Y, S, TX, TY, L, N, s0, s1, band, k };
}

interface RibbonPtOut {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

function ribbonPointAtInto(g: RibbonSample, s: number, across: number, out: RibbonPtOut): RibbonPtOut {
  const f = clamp01(s / g.L) * (g.N - 1);
  const i = Math.min(g.N - 2, Math.floor(f));
  const u = f - i;
  const x = g.X[i] + (g.X[i + 1] - g.X[i]) * u;
  const y = g.Y[i] + (g.Y[i + 1] - g.Y[i]) * u;
  let tx = g.TX[i] + (g.TX[i + 1] - g.TX[i]) * u;
  let ty = g.TY[i] + (g.TY[i + 1] - g.TY[i]) * u;
  const l = Math.sqrt(tx * tx + ty * ty) || 1;
  tx /= l;
  ty /= l;
  const off = (across * g.band) / 2;
  out.x = x - ty * off;
  out.y = y + tx * off;
  out.tx = tx;
  out.ty = ty;
  return out;
}

function ribbonPointAt(g: RibbonSample, s: number, across: number): RibbonPtOut {
  return ribbonPointAtInto(g, s, across, { x: 0, y: 0, tx: 1, ty: 0 });
}

function ribbonSAtX(g: RibbonSample, x: number): number | null {
  for (let i = 0; i < g.N - 1; i++) {
    if ((g.X[i] - x) * (g.X[i + 1] - x) <= 0) {
      const f = (x - g.X[i]) / ((g.X[i + 1] - g.X[i]) || 1);
      return g.S[i] + (g.S[i + 1] - g.S[i]) * f;
    }
  }
  return null;
}

interface WarpThread {
  i: number;
  x: number;
  top: number;
  bot: number;
  wy: number;
  win: [number, number];
  s: number | null;
  yc: number | null;
  sy: number;
  launch: number | null;
  weightQuads: Float32Array;
  ey: number;
}

interface LoomBloomFlash {
  x: number;
  y: number;
  t: number;
  r: number;
  dur: number;
}

interface GrowingTip {
  pts: [number, number][];
  cum: number[];
  len: number;
  win: readonly [number, number];
}

function buildWeaveTexture(scene: LoomScene, useHalfFloatLinear: boolean): THREE.DataTexture {
  const { gw, gh, cell, T, D } = scene.weave;
  const total = gw * gh;

  // Build per-cell piece id from chrome rects so smoothing blurs the D=maxSpread chamfer cliff
  // into silky feathered curves WITHIN each piece without bleeding across board/header/tab edges.
  const pieceId = new Uint8Array(total);
  const headerBottom = scene.chrome?.headerBottom ?? 0;
  const tabTop = scene.chrome?.tabTop ?? scene.h;
  const excl = scene.chrome?.excludeRects ?? [];
  for (let y = 0; y < gh; y++) {
    const py = (y + 0.5) * cell;
    const row = y * gw;
    const isHdr = headerBottom > 0 && py < headerBottom;
    const isTab = tabTop < scene.h && py >= tabTop;
    for (let x = 0; x < gw; x++) {
      if (isHdr) { pieceId[row + x] = 3; continue; }
      if (isTab) { pieceId[row + x] = 4; continue; }
      const px = (x + 0.5) * cell;
      let p = 0;
      for (let e = 0; e < excl.length; e++) {
        const b = excl[e];
        if (px >= b.x0 && px <= b.x1 && py >= b.y0 && py <= b.y1) { p = 1; break; }
      }
      pieceId[row + x] = p;
    }
  }

  // Smooth T within each piece (skipping walls & piece boundaries) so D=maxSpread chamfer octagon cliffs become smooth organic curves
  const curT = new Float32Array(T);
  const tmpT = new Float32Array(total);
  const passes = cell <= 1 ? 8 : 6;
  for (let p = 0; p < passes; p++) {
    // Horizontal binomial [1, 2, 1]
    for (let y = 0; y < gh; y++) {
      const row = y * gw;
      for (let x = 0; x < gw; x++) {
        const idx = row + x;
        const c = curT[idx];
        if (!Number.isFinite(c)) {
          tmpT[idx] = c;
          continue;
        }
        const pid = pieceId[idx];
        let sum = c * 2;
        let w = 2;
        if (x > 0 && pieceId[idx - 1] === pid) {
          const l = curT[idx - 1];
          if (Number.isFinite(l)) {
            sum += l;
            w += 1;
          }
        }
        if (x + 1 < gw && pieceId[idx + 1] === pid) {
          const r = curT[idx + 1];
          if (Number.isFinite(r)) {
            sum += r;
            w += 1;
          }
        }
        tmpT[idx] = sum / w;
      }
    }
    // Vertical binomial [1, 2, 1]
    for (let y = 0; y < gh; y++) {
      const row = y * gw;
      for (let x = 0; x < gw; x++) {
        const idx = row + x;
        const c = tmpT[idx];
        if (!Number.isFinite(c)) {
          curT[idx] = c;
          continue;
        }
        const pid = pieceId[idx];
        let sum = c * 2;
        let w = 2;
        if (y > 0 && pieceId[idx - gw] === pid) {
          const u = tmpT[idx - gw];
          if (Number.isFinite(u)) {
            sum += u;
            w += 1;
          }
        }
        if (y + 1 < gh && pieceId[idx + gw] === pid) {
          const d = tmpT[idx + gw];
          if (Number.isFinite(d)) {
            sum += d;
            w += 1;
          }
        }
        curT[idx] = sum / w;
      }
    }
  }

  if (useHalfFloatLinear) {
    // WebGL2 core RG16F with hardware LinearFilter: 1 texture tap in shaders, 4 bytes/texel, smooth curves
    const halfData = new Uint16Array(total * 2);
    const toHalf = THREE.DataUtils.toHalfFloat;
    const wallT = toHalf(12.5);
    const wallD = toHalf(32);
    for (let i = 0; i < total; i++) {
      const t = curT[i];
      const off = i * 2;
      if (!Number.isFinite(t)) {
        halfData[off] = wallT;
        halfData[off + 1] = wallD;
      } else {
        halfData[off] = toHalf(Math.min(11, Math.max(0, t)));
        halfData[off + 1] = toHalf(Math.min(32, Math.max(0, D[i])));
      }
    }
    const tex = new THREE.DataTexture(halfData, gw, gh, THREE.RGFormat, THREE.HalfFloatType);
    tex.flipY = false;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  const pixels = new Uint8Array(total * 4);
  for (let i = 0; i < total; i++) {
    const t = curT[i];
    const off = i * 4;
    if (!Number.isFinite(t)) {
      pixels[off] = 255;
      pixels[off + 1] = 255;
      pixels[off + 2] = 255;
      pixels[off + 3] = 255;
    } else {
      const q = Math.round(clamp01(t / 12) * 65534);
      pixels[off] = (q >> 8) & 255;
      pixels[off + 1] = q & 255;
      pixels[off + 2] = Math.round(clamp01(D[i] / 32) * 255);
      pixels[off + 3] = 0;
    }
  }
  const tex = new THREE.DataTexture(pixels, gw, gh, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Compute the last time (s) at which a strand segment's shader luminance stays above 0.004,
 * using the exact constants from STRAND_LOOK (strandVertex and strandFragment).
 */
function computeSegmentLastVisibleTime(
  t0: number,
  t1: number,
  kind: number,
  isChild: number,
  _isDom: number,
  isSmall: number,
  pathEnd: number,
): number {
  const THRESHOLD = 0.004;
  const maxAge = isChild > 0.5 ? STRAND_LOOK.trail.childMaxAge : STRAND_LOOK.trail.mainMaxAge;
  const vertexCut = Math.max(t1, pathEnd) + maxAge;
  const isAir = kind > 0.5 && kind < 1.5 ? 1 : 0;
  const isDrawn = kind > 1.5 ? 1 : 0;
  const airAlpha = isAir ? 0.45 : 1.0;
  const trailDur = isChild > 0.5 ? 0.25 : 0.5;

  let activeEnd = t0;
  let laidEnd = t0;

  if (isSmall > 0.5) {
    const activePeak = 0.9 * airAlpha;
    if (activePeak > THRESHOLD) {
      activeEnd = pathEnd + trailDur * Math.min(0.999, 1 - THRESHOLD / activePeak);
    }
    if (isDrawn) {
      laidEnd = t1 + STRAND_LOOK.trail.smallSpan;
    } else if (isAir && isChild > 0.5) {
      laidEnd = t1 + STRAND_LOOK.trail.airChildSpan;
    }
  } else if (isDrawn) {
    // Spec §9c(d): cooling trail over 2.4 s (main) or 1.4 s (child)
    laidEnd = t1 + (isChild > 0.5 ? STRAND_LOOK.trail.childSpan : STRAND_LOOK.trail.mainSpan);
  } else {
    laidEnd = t1 + (isChild > 0.5 ? STRAND_LOOK.trail.airChildSpan : STRAND_LOOK.trail.airMainSpan);
  }

  return Math.min(vertexCut, Math.max(activeEnd, laidEnd));
}

function buildStrandMeshGeometry(scene: LoomScene): {
  geo: THREE.BufferGeometry;
  firstBatchGateEnd: number;
  rangeThresholds: Float32Array;
  rangeStartIndices: Int32Array;
  firstBatchIndices: number;
  totalIndices: number;
} {
  // Build one indexed BufferGeometry directly from strandBuffers(scene) plus per-segment pathEnd and cumulative arc length.
  const base = strandBuffers(scene);
  const segCount = base.positions.length / 4;

  // Map each segment's path end time and cumulative CSS px arc length (matching strandBuffers sort order).
  const pathEnds = new Float32Array(segCount);
  const segDists = new Float32Array(segCount);
  const isDomFlags = new Float32Array(segCount);
  const isChromeFlags = new Uint8Array(segCount);
  let cursor = 0;
  for (let si = 0; si < scene.strands.length; si++) {
    const s = scene.strands[si];
    const domFlag = DOM_STRANDS.has(s.name) ? 1 : 0;
    const chromeFlag = CHROME_STRANDS.has(s.name) ? 1 : 0;
    const recs: { t0: number; t1: number; isChild: number; end: number; dist: number }[] = [];
    let mainDist = 0;
    for (let i = 0; i < s.main.kinds.length; i++) {
      const t0 = s.main.tt[i];
      const len = Math.hypot(
        s.main.pts[2 * (i + 1)] - s.main.pts[2 * i],
        s.main.pts[2 * (i + 1) + 1] - s.main.pts[2 * i + 1],
      );
      recs.push({ t0, t1: Math.max(t0, s.main.tt[i + 1]), isChild: 0, end: s.tb, dist: mainDist });
      mainDist += len;
    }
    for (const c of s.children) {
      const cEnd = c.tt[c.tt.length - 1] ?? s.tb;
      let chDist = 0;
      for (let i = 0; i < c.kinds.length; i++) {
        const t0 = c.tt[i];
        const len = Math.hypot(
          c.pts[2 * (i + 1)] - c.pts[2 * i],
          c.pts[2 * (i + 1) + 1] - c.pts[2 * i + 1],
        );
        recs.push({ t0, t1: Math.max(t0, c.tt[i + 1]), isChild: 1, end: cEnd, dist: chDist });
        chDist += len;
      }
    }
    recs.sort((a, b) => a.t0 - b.t0 || a.isChild - b.isChild || a.t1 - b.t1);
    for (let i = 0; i < recs.length; i++) {
      pathEnds[cursor] = recs[i].end;
      segDists[cursor] = recs[i].dist;
      isDomFlags[cursor] = domFlag;
      isChromeFlags[cursor] = chromeFlag;
      cursor++;
    }
  }

  // Order first-batch segments (< dauTrai[0]) by increasing lastVisibleTime so setDrawRange can skip already-decayed segments
  // during the 6.0..8.4 s ribbon passes, and keep chrome segments (>= dauTrai[0]) at the end.
  const order = new Int32Array(segCount);
  const segEnds = new Float32Array(segCount);
  let firstBatchGateEnd = 0;
  let firstBatchSegCount = 0;

  for (let i = 0; i < segCount; i++) {
    order[i] = i;
    const t0 = base.times[i * 2];
    const t1 = base.times[i * 2 + 1];
    const isDom = isDomFlags[i];
    const isSmall = base.small[i * 2];
    const kind = base.kinds[i * 2];
    const isChild = base.child[i * 2];
    const pEnd = pathEnds[i];
    const segEnd = computeSegmentLastVisibleTime(t0, t1, kind, isChild, isDom, isSmall, pEnd);
    segEnds[i] = segEnd;
    if (!isChromeFlags[i] && t0 < LOOM.strands.dauTrai[0]) {
      if (segEnd > firstBatchGateEnd) firstBatchGateEnd = segEnd;
    }
  }

  const orderArr = Array.from(order);
  orderArr.sort((a, b) => {
    const ca = isChromeFlags[a] || base.times[a * 2] >= LOOM.strands.dauTrai[0] ? 1 : 0;
    const cb = isChromeFlags[b] || base.times[b * 2] >= LOOM.strands.dauTrai[0] ? 1 : 0;
    if (ca !== cb) return ca - cb;
    return segEnds[a] - segEnds[b] || a - b;
  });
  for (let i = 0; i < segCount; i++) {
    const orig = orderArr[i];
    const isCh = isChromeFlags[orig] || base.times[orig * 2] >= LOOM.strands.dauTrai[0];
    if (!isCh) firstBatchSegCount = i + 1;
  }

  const vCount = segCount * 4;
  const pos = new Float32Array(vCount * 3);
  const dir = new Float32Array(vCount * 2);
  const tim = new Float32Array(vCount * 2);
  const end = new Float32Array(vCount * 2);
  const meta = new Float32Array(vCount * 4);
  const dist = new Float32Array(vCount);
  const idx = vCount > 65535 ? new Uint32Array(segCount * 6) : new Uint16Array(segCount * 6);

  for (let outIdx = 0; outIdx < segCount; outIdx++) {
    const i = orderArr[outIdx];
    const ax = base.positions[i * 4];
    const ay = base.positions[i * 4 + 1];
    const bx = base.positions[i * 4 + 2];
    const by = base.positions[i * 4 + 3];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    const tx = len > 1e-6 ? dx / len : 1;
    const ty = len > 1e-6 ? dy / len : 0;

    const t0 = base.times[i * 2];
    const t1 = base.times[i * 2 + 1];
    const isDom = isDomFlags[i];
    const isSmall = base.small[i * 2];
    const id = base.ids[i * 2] + isDom * 32 + isSmall * 64;
    const kind = base.kinds[i * 2];
    const isChild = base.child[i * 2];
    const pEnd = pathEnds[i];
    const d0 = segDists[i];

    const vBase = outIdx * 4;
    const coords: [number, number, number, number][] = [
      [ax, ay, 0, -1],
      [ax, ay, 0, 1],
      [bx, by, 1, -1],
      [bx, by, 1, 1],
    ];
    for (let c = 0; c < 4; c++) {
      const v = vBase + c;
      pos[v * 3] = coords[c][0];
      pos[v * 3 + 1] = coords[c][1];
      pos[v * 3 + 2] = len;
      dir[v * 2] = tx;
      dir[v * 2 + 1] = ty;
      tim[v * 2] = t0;
      tim[v * 2 + 1] = t1;
      end[v * 2] = coords[c][2];
      end[v * 2 + 1] = coords[c][3];
      meta[v * 4] = kind;
      meta[v * 4 + 1] = isChild;
      meta[v * 4 + 2] = id;
      meta[v * 4 + 3] = pEnd;
      dist[v] = d0;
    }

    const io = outIdx * 6;
    idx[io] = vBase;
    idx[io + 1] = vBase + 1;
    idx[io + 2] = vBase + 2;
    idx[io + 3] = vBase + 1;
    idx[io + 4] = vBase + 3;
    idx[io + 5] = vBase + 2;
  }

  // Build coarse 0.1 s draw-range buckets for firstBatch segments so decayed segments are skipped at the draw-call level
  const BUCKETS = 33;
  const rangeThresholds = new Float32Array(BUCKETS);
  const rangeStartIndices = new Int32Array(BUCKETS);
  let scan = 0;
  for (let b = 0; b < BUCKETS; b++) {
    const th = 5.5 + b * 0.1;
    rangeThresholds[b] = th;
    while (scan < firstBatchSegCount && segEnds[orderArr[scan]] < th - 0.02) {
      scan++;
    }
    rangeStartIndices[b] = scan * 6;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 2));
  geo.setAttribute('aTime', new THREE.BufferAttribute(tim, 2));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 2));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));
  geo.setAttribute('aDist', new THREE.BufferAttribute(dist, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return {
    geo,
    firstBatchGateEnd,
    rangeThresholds,
    rangeStartIndices,
    firstBatchIndices: (firstBatchSegCount > 0 ? firstBatchSegCount : segCount) * 6,
    totalIndices: segCount * 6,
  };
}

/** Build static loom frame geometry (posts, thorns, leaves, roses, finials, beam, heddle bar, rings). */
function buildStaticLoomMesh(
  frame: LoomFrameLayout,
  threads: WarpThread[],
  h: number,
  w: number,
): {
  geo: THREE.BufferGeometry;
  moteTargets: { pt: [number, number]; ta: number }[];
  dissolveSegs: [[number, number], [number, number]][];
  flashes: LoomBloomFlash[];
  tips: GrowingTip[];
} {
  const { k, xL, xR, yTop, yBot, yBeam, yBar } = frame;
  const posList: number[] = [];
  const nrmList: number[] = [];
  const timList: number[] = [];
  const pivList: number[] = [];
  const sideList: number[] = [];
  const idxList: number[] = [];
  const moteTargets: { pt: [number, number]; ta: number }[] = [];
  const dissolveSegs: [[number, number], [number, number]][] = [];
  const flashes: LoomBloomFlash[] = [];
  const tips: GrowingTip[] = [];
  let vCursor = 0;

  const pushSeg = (
    a: [number, number],
    b: [number, number],
    halfW: number,
    tAppear: number,
    dur: number,
    animKind: number,
    alpha: number,
    pivot: [number, number],
  ) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    if (l < 1e-4) return;
    const nx = -dy / l;
    const ny = dx / l;
    const v0 = vCursor;
    const verts: [number, number, number][] = [
      [a[0], a[1], -1],
      [a[0], a[1], 1],
      [b[0], b[1], -1],
      [b[0], b[1], 1],
    ];
    for (let i = 0; i < 4; i++) {
      posList.push(verts[i][0], verts[i][1], halfW);
      nrmList.push(nx, ny);
      timList.push(tAppear, dur, animKind, alpha);
      pivList.push(pivot[0], pivot[1]);
      sideList.push(verts[i][2]);
    }
    idxList.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
    vCursor += 4;
  };

  const addGrowingLine = (
    pts: [number, number][],
    win: readonly [number, number],
    lineW: number,
    alpha: number,
    emitMotes: boolean,
  ) => {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    const total = cum[cum.length - 1] || 1;
    const hw = lineW * 3.4;
    for (let i = 1; i < pts.length; i++) {
      const u = (cum[i - 1] + cum[i]) * 0.5 / total;
      const tAppear = win[0] + invEaseInOut(u) * (win[1] - win[0]);
      pushSeg(pts[i - 1], pts[i], hw, tAppear, win[1] - tAppear, 0, alpha, pts[i - 1]);
      dissolveSegs.push([pts[i - 1], pts[i]]);
    }
    tips.push({ pts, cum, len: total, win });
    if (emitMotes) {
      const n = Math.max(2, Math.round(total / (14 * k)));
      for (let q = 0; q < n; q++) {
        const u = (q + 0.5) / n;
        const target = u * total;
        let pt = pts[pts.length - 1];
        for (let i = 1; i < pts.length; i++) {
          if (cum[i] >= target) {
            const f = (target - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
            pt = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
            break;
          }
        }
        moteTargets.push({ pt, ta: win[0] + invEaseInOut(u) * (win[1] - win[0]) });
      }
    }
  };

  const addBloomPolyline = (
    pts: [number, number][],
    pivot: [number, number],
    lineW: number,
    tAppear: number,
    dur: number,
    alpha: number,
    animKind = 1,
  ) => {
    const hw = lineW * 3.2;
    for (let i = 1; i < pts.length; i++) {
      pushSeg(pts[i - 1], pts[i], hw, tAppear, dur, animKind, alpha, pivot);
    }
  };

  const quadCurve = (a: [number, number], c: [number, number], b: [number, number], steps: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const v = 1 - u;
      out.push([v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]]);
    }
    return out;
  };

  const cubicCurve = (
    a: [number, number],
    c1: [number, number],
    c2: [number, number],
    b: [number, number],
    steps: number,
  ): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const v = 1 - u;
      out.push([
        v * v * v * a[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * b[0],
        v * v * v * a[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * b[1],
      ]);
    }
    return out;
  };

  const xform = (pts: [number, number][], cx: number, cy: number, rot: number): [number, number][] => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return pts.map(([px, py]) => [cx + px * c - py * s, cy + px * s + py * c]);
  };

  // 1. Two rose-stem posts with thorns, leaves, roses and rose-bud finials
  for (const x of [xL, xR]) {
    const side = x < w / 2 ? 1 : -1;
    for (const ph of [0, Math.PI]) {
      const pts: [number, number][] = [];
      for (let y = yBot; y >= yTop; y -= 3 * k) {
        pts.push([x + 3.4 * k * Math.sin((yBot - y) / (9 * k) + ph), y]);
      }
      pts.push([x + 3.4 * k * Math.sin((yBot - yTop) / (9 * k) + ph), yTop]);
      addGrowingLine(pts, LOOM.posts, 1.45 * k, 0.88, ph === 0);

      for (let n = 0; ; n++) {
        const a = Math.PI / 2 + n * Math.PI - ph;
        if (a < 0) continue;
        const y = yBot - 9 * k * a;
        if (y < yTop + 8 * k) break;
        if (n % 3) continue;
        const sg = Math.sin(a + ph) > 0 ? 1 : -1;
        const xp = x + 3.4 * k * sg;
        const u = clamp01((yBot - y) / (yBot - yTop));
        const tThorn = LOOM.posts[0] + invEaseInOut(u) * (LOOM.posts[1] - LOOM.posts[0]);
        addBloomPolyline(
          [[xp, y - 1.3 * k], [xp + sg * 3.6 * k, y - 2.7 * k], [xp, y + 1.3 * k]],
          [xp, y],
          0.8 * k,
          tThorn,
          0.14,
          0.72,
        );
      }
    }

    // Procedural pointed leaves along the post
    for (let y = yBot - 40 * k, n = 0; y > yTop + 30 * k; y -= 47 * k, n++) {
      const sg = n % 2 ? -1 : 1;
      const lx = x + sg * 3 * k;
      const ang = sg > 0 ? -0.75 : Math.PI + 0.75;
      const u = clamp01((yBot - y) / (yBot - yTop));
      const tb = LOOM.posts[0] + invEaseInOut(u) * (LOOM.posts[1] - LOOM.posts[0]);
      const L = 9 * k;
      const Wd = 3.2 * k;
      addBloomPolyline(xform(quadCurve([0, 0], [L * 0.5, -Wd], [L, 0], 6), lx, y, ang), [lx, y], 0.85 * k, tb, 0.3, 0.75);
      addBloomPolyline(xform(quadCurve([0, 0], [L * 0.5, Wd], [L, 0], 6), lx, y, ang), [lx, y], 0.85 * k, tb, 0.3, 0.75);
      addBloomPolyline(xform([[L * 0.1, 0], [L * 0.78, 0]], lx, y, ang), [lx, y], 0.75 * k, tb, 0.3, 0.7);
    }

    // Two procedural roses per post
    for (const [fy, dx] of [[0.47, 1], [0.8, -1]] as const) {
      const ry = fy * h;
      const rx = x + side * dx * 2 * k;
      const rot = fy * 9 + side;
      const u = clamp01((yBot - ry) / (yBot - yTop));
      const tb = LOOM.posts[0] + invEaseInOut(u) * (LOOM.posts[1] - LOOM.posts[0]);
      const R = 7.5 * k;
      const spiral: [number, number][] = [];
      for (let a = 0; a <= Math.PI * 3.6; a += 0.3) {
        const r = R * (0.08 + (0.12 * a) / Math.PI);
        spiral.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      addBloomPolyline(xform(spiral, rx, ry, rot), [rx, ry], 0.85 * k, tb, 0.45, 0.95);
      for (let i = 0; i < 5; i++) {
        const th = (i * Math.PI * 2) / 5;
        const petal = quadCurve(
          [Math.cos(th - 0.95) * R * 0.62, Math.sin(th - 0.95) * R * 0.62],
          [Math.cos(th) * R * 1.25, Math.sin(th) * R * 1.25],
          [Math.cos(th + 0.95) * R * 0.62, Math.sin(th + 0.95) * R * 0.62],
          6,
        );
        addBloomPolyline(xform(petal, rx, ry, rot), [rx, ry], 0.85 * k, tb, 0.45, 0.95);
      }
      flashes.push({ x: rx, y: ry, t: tb, r: 15 * k, dur: 0.6 });
    }

    // Rose-bud finial at the post top (no cross)
    const finBudL = cubicCurve([0, -14 * k], [5 * k, -9 * k], [5 * k, -2 * k], [0, 0], 8);
    const finBudR = cubicCurve([0, 0], [-5 * k, -2 * k], [-5 * k, -9 * k], [0, -14 * k], 8);
    const sepalL = quadCurve([0, 0], [-4 * k, 1 * k], [-7 * k, -3 * k], 5);
    const sepalR = quadCurve([0, 0], [4 * k, 1 * k], [7 * k, -3 * k], 5);
    for (const curve of [finBudL, finBudR, sepalL, sepalR]) {
      addBloomPolyline(xform(curve, x, yTop, 0), [x, yTop], 1.0 * k, LOOM.finial, 0.35, 0.92);
    }
    flashes.push({ x, y: yTop - 7 * k, t: LOOM.finial, r: 16 * k, dur: 0.5 });
  }

  // 2. Top beam: strictly ends at xL and xR (NEVER overhangs the posts in a cross/T)
  const subLine = (a: [number, number], b: [number, number], n: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
    return out;
  };
  for (const dy of [-3.2 * k, 3.2 * k]) {
    addGrowingLine(subLine([w / 2, yBeam + dy], [xL, yBeam + dy], 16), LOOM.beam, 1.55 * k, 0.9, dy < 0);
    addGrowingLine(subLine([w / 2, yBeam + dy], [xR, yBeam + dy], 16), LOOM.beam, 1.55 * k, 0.9, dy < 0);
  }

  // 3. Heddle bar + inner brackets
  addGrowingLine(subLine([w / 2, yBar], [xL + 2 * k, yBar], 14), LOOM.bar, 1.3 * k, 0.78, true);
  addGrowingLine(subLine([w / 2, yBar], [xR - 2 * k, yBar], 14), LOOM.bar, 1.3 * k, 0.78, true);
  addGrowingLine([[xL, yBar - 7 * k], [xL + 9 * k, yBar + 1.5 * k]], LOOM.bar, 1.15 * k, 0.75, false);
  addGrowingLine([[xR, yBar - 7 * k], [xR - 9 * k, yBar + 1.5 * k]], LOOM.bar, 1.15 * k, 0.75, false);

  // 4. Heddle rings on odd warp threads
  for (const th of threads) {
    if (th.i % 2 === 0) continue;
    const ring: [number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ring.push([th.x + Math.cos(a) * 2.4 * k, yBar + Math.sin(a) * 3.4 * k]);
    }
    addBloomPolyline(ring, [th.x, yBar], 0.7 * k, LOOM.bar[1], 0.16, 0.58, 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(posList), 3));
  geo.setAttribute('aNormal', new THREE.BufferAttribute(Float32Array.from(nrmList), 2));
  geo.setAttribute('aTiming', new THREE.BufferAttribute(Float32Array.from(timList), 4));
  geo.setAttribute('aPivot', new THREE.BufferAttribute(Float32Array.from(pivList), 2));
  geo.setAttribute('aSide', new THREE.BufferAttribute(Float32Array.from(sideList), 1));
  geo.setIndex(
    new THREE.BufferAttribute(vCursor > 65535 ? new Uint32Array(idxList) : new Uint16Array(idxList), 1),
  );
  return { geo, moteTargets, dissolveSegs, flashes, tips };
}

/** Build GPU-animated particle buffers: motes + dust, sparks, and spinning moonlight shards. */
function buildParticleGeometries(
  scene: LoomScene,
  frame: LoomFrameLayout,
  threads: WarpThread[],
  ribbon: RibbonSample | null,
  moteTargets: { pt: [number, number]; ta: number }[],
  dissolveSegs: [[number, number], [number, number]][],
) {
  const rnd = seeded(11);
  const { moon } = scene;
  const { k } = frame;

  const fromMoon = (): [number, number] => {
    // Emit motes & shards from the moon's luminous rim (0.94..1.16 r) so they radiate outward without speckling the moon's craters
    const ang = rnd() * Math.PI * 2;
    const rr = Math.max(moon.r, 24) * (0.94 + rnd() * 0.22);
    return [moon.x + Math.cos(ang) * rr, moon.y + Math.sin(ang) * rr];
  };
  const arcCtrl = (S: [number, number], T: [number, number], spread: number, lift: number): [number, number] => {
    const dx = T[0] - S[0];
    const dy = T[1] - S[1];
    const d = Math.hypot(dx, dy) || 1;
    const bend = (rnd() - 0.5) * spread * d;
    return [S[0] + dx * 0.5 - (dy / d) * bend, S[1] + dy * 0.5 + (dx / d) * bend - lift * d];
  };

  // Add warp thread & weight mote targets
  const allTargets = moteTargets.slice();
  for (const th of threads) {
    const n = Math.max(2, Math.round((th.bot - th.top) / (38 * k)));
    for (let q = 0; q < n; q++) {
      const u = (q + 0.5) / n;
      allTargets.push({
        pt: [th.x, th.top + u * (th.bot - th.top)],
        ta: th.win[0] + invEaseInOut(u) * (th.win[1] - th.win[0]),
      });
    }
    allTargets.push({ pt: [th.x, th.wy], ta: th.win[1] });
  }

  // 1. Motes (3 trail dots each) + Dissolve dust (190 motes)
  const dustCount = 190;
  const moteVertCount = allTargets.length * 3 + dustCount;
  const mPos = new Float32Array(moteVertCount * 3);
  const mStart = new Float32Array(moteVertCount * 2);
  const mCtrl = new Float32Array(moteVertCount * 2);
  const mEnd = new Float32Array(moteVertCount * 2);
  const mParams = new Float32Array(moteVertCount * 4);
  const mMode = new Float32Array(moteVertCount);

  let mc = 0;
  const lags = [0, 0.05, 0.1];
  for (const mt of allTargets) {
    const S = fromMoon();
    let fd = 0.85 + rnd() * 0.4;
    let te = mt.ta - fd;
    if (te < 0.2) {
      te = 0.2 + rnd() * 0.08;
      fd = Math.max(0.3, mt.ta - te);
      te = mt.ta - fd;
    }
    const C = arcCtrl(S, mt.pt, 0.8, 0.2);
    const sz = 0.7 + rnd() * 0.6;
    for (let j = 0; j < 3; j++) {
      mStart[mc * 2] = S[0];
      mStart[mc * 2 + 1] = S[1];
      mCtrl[mc * 2] = C[0];
      mCtrl[mc * 2 + 1] = C[1];
      mEnd[mc * 2] = mt.pt[0];
      mEnd[mc * 2 + 1] = mt.pt[1];
      mParams[mc * 4] = te;
      mParams[mc * 4 + 1] = mt.ta;
      mParams[mc * 4 + 2] = sz;
      mParams[mc * 4 + 3] = lags[j];
      mMode[mc] = 0;
      mc++;
    }
  }

  const allSegs = dissolveSegs.slice();
  for (const th of threads) allSegs.push([[th.x, th.top], [th.x, th.bot]]);
  const segLens = allSegs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  const totalLen = segLens.reduce((acc, v) => acc + v, 0) || 1;

  for (let q = 0; q < dustCount; q++) {
    let r = rnd() * totalLen;
    let i = 0;
    while (i < allSegs.length - 1 && r > segLens[i]) {
      r -= segLens[i];
      i++;
    }
    const [a, b] = allSegs[i] ?? [[moon.x, moon.y], [moon.x, moon.y]];
    const f = segLens[i] ? r / segLens[i] : 0;
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f;
    const dx = moon.x - x;
    const dy = moon.y - y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = (30 + rnd() * 60) * k;
    const lat = (rnd() - 0.5) * 30 * k;
    mStart[mc * 2] = x;
    mStart[mc * 2 + 1] = y;
    mCtrl[mc * 2] = (dx / d) * sp - (dy / d) * lat;
    mCtrl[mc * 2 + 1] = (dy / d) * sp + (dx / d) * lat - 10 * k;
    mParams[mc * 4] = LOOM.dissolve[0] + rnd() * (LOOM.dissolve[1] - LOOM.dissolve[0]);
    mParams[mc * 4 + 1] = 0.9 + rnd() * 0.6;
    mParams[mc * 4 + 2] = 0.6 + rnd() * 0.7;
    mParams[mc * 4 + 3] = 0;
    mMode[mc] = 1;
    mc++;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  moteGeo.setAttribute('aStart', new THREE.BufferAttribute(mStart, 2));
  moteGeo.setAttribute('aCtrl', new THREE.BufferAttribute(mCtrl, 2));
  moteGeo.setAttribute('aEnd', new THREE.BufferAttribute(mEnd, 2));
  moteGeo.setAttribute('aParams', new THREE.BufferAttribute(mParams, 4));
  moteGeo.setAttribute('aMode', new THREE.BufferAttribute(mMode, 1));

  // 2. Glitter dust (spec §9c(b)), Sparks (spec §9c(c)), and Shards along all strands and ribbon passes
  type DustRec = { x: number; y: number; vx: number; vy: number; te: number; life: number; sz: number; seed: number; freq: number };
  type SparkRec = { x: number; y: number; vx: number; vy: number; te: number; life: number; sz: number };
  type ShardRec = {
    S: [number, number];
    C: [number, number];
    H: [number, number];
    M: [number, number];
    te: number;
    ta: number;
    tc: number;
    ang: number;
    spin: number;
    ph: number;
    len: number;
  };
  const dustCandidates: DustRec[] = [];
  const sparks: SparkRec[] = [];
  const shards: ShardRec[] = [];

  const dustCfg = STRAND_LOOK.dust;
  const sparkCfg = STRAND_LOOK.sparks;
  const coneRad = (sparkCfg.coneHalfDeg * Math.PI) / 180;
  const minDustDt = 1 / dustCfg.maxPerStrandPerSec;

  for (const st of scene.strands) {
    const isDom = DOM_STRANDS.has(st.name);
    const halfW = isDom ? STRAND_LOOK.plies.mainDomHalfW * k : STRAND_LOOK.plies.mainPaintHalfW;
    const smallFlags = computeSmallFlags(st.main, isDom);

    // 2a. Glitter dust behind every main head (painting and DOM, not small): 1 per 6 css px, <= 40/s per strand
    let distSinceEmit = dustCfg.spacingPx;
    let lastEmitT = -Infinity;
    const { pts, kinds: mk, tt } = st.main;
    for (let i = 0; i < mk.length; i++) {
      if (mk[i] !== 2 || smallFlags[i] === 1) {
        distSinceEmit = dustCfg.spacingPx;
        continue;
      }
      const ax = pts[2 * i], ay = pts[2 * i + 1];
      const bx = pts[2 * (i + 1)], by = pts[2 * (i + 1) + 1];
      const dx = bx - ax, dy = by - ay;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 1e-4) continue;
      const tx = dx / segLen, ty = dy / segLen;
      const nx = -ty, ny = tx;
      const t0 = tt[i], t1 = Math.max(t0, tt[i + 1]);
      let pos = Math.max(0, dustCfg.spacingPx - distSinceEmit);
      while (pos <= segLen) {
        const u = pos / segLen;
        const te = t0 + (t1 - t0) * u;
        if (te - lastEmitT >= minDustDt - 1e-6) {
          const across = (rnd() * 2 - 1) * halfW;
          const dirAng = rnd() * Math.PI * 2;
          const speed = rnd() * dustCfg.maxSpeedPx;
          dustCandidates.push({
            x: ax + dx * u + nx * across,
            y: ay + dy * u + ny * across,
            vx: Math.cos(dirAng) * speed,
            vy: Math.sin(dirAng) * speed,
            te,
            life: dustCfg.lifeMin + rnd() * (dustCfg.lifeMax - dustCfg.lifeMin),
            sz: dustCfg.sizeMinPx + rnd() * (dustCfg.sizeMaxPx - dustCfg.sizeMinPx),
            seed: rnd() * Math.PI * 2,
            freq: dustCfg.twinkleFreqMin + rnd() * (dustCfg.twinkleFreqMax - dustCfg.twinkleFreqMin),
          });
          lastEmitT = te;
        }
        pos += dustCfg.spacingPx;
      }
      distSinceEmit = segLen - (pos - dustCfg.spacingPx);
    }

    // 2b. Shards swept from the moon into passing main heads
    const t1 = st.main.tt[1] ?? st.ta;
    const span = Math.max(0.1, st.tb - t1);
    for (let q = 0; q < 8; q++) {
      const tc = t1 + 0.1 + ((q + rnd()) / 8) * Math.max(0.05, span - 0.18);
      const P = headAtPath(st.main, tc);
      const ang = rnd() * Math.PI * 2;
      const off = (14 + rnd() * 30) * k;
      const Hh: [number, number] = [P.x + Math.cos(ang) * off, P.y + Math.sin(ang) * off];
      const Mg: [number, number] = [P.x, P.y];
      const fd = 0.8 + rnd() * 0.35;
      const te = Math.max(0.95, tc - 0.3 - fd - (0.2 + rnd() * 0.9));
      const S = fromMoon();
      shards.push({
        S,
        C: arcCtrl(S, Hh, 0.7, 0.15),
        H: Hh,
        M: Mg,
        te,
        ta: te + fd,
        tc,
        ang: rnd() * Math.PI,
        spin: (rnd() - 0.5) * 2.4,
        ph: rnd() * 6.283,
        len: (4.5 + rnd() * 4.5) * Math.min(k, 1.4),
      });
    }

    // 2c. Main-head sparks: 10–14 per beat second, speed 30–70 css px/s, within ±70° of backwards, life 0.25–0.5 s, size 1.0–1.6 px
    const strandSpan = Math.max(0.1, st.tb - st.ta);
    const sparkCount = Math.max(
      Math.ceil(strandSpan * sparkCfg.rateMinPerSec),
      Math.min(Math.floor(strandSpan * sparkCfg.rateMaxPerSec), Math.round(strandSpan * sparkCfg.rateDefaultPerSec)),
    );
    for (let q = 0; q < sparkCount; q++) {
      const te = st.ta + ((q + 0.15 + rnd() * 0.7) / sparkCount) * strandSpan;
      const P = headAtPath(st.main, te);
      const sp = sparkCfg.speedMinPx + rnd() * (sparkCfg.speedMaxPx - sparkCfg.speedMinPx);
      const backAng = Math.atan2(-P.ty, -P.tx);
      const ang = backAng + (rnd() * 2 - 1) * coneRad;
      sparks.push({
        x: P.x,
        y: P.y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        te,
        life: sparkCfg.lifeMin + rnd() * (sparkCfg.lifeMax - sparkCfg.lifeMin),
        sz: sparkCfg.sizeMinPx + rnd() * (sparkCfg.sizeMaxPx - sparkCfg.sizeMinPx),
      });
    }
  }

  // Cap glitter dust deterministically (1800 on 390 px / mobile, 2400 on desktop), preserving coverage across all strands.
  // Order first-batch dust by ascending end time (te + life) and chrome dust at the end so drawRange skips dead particles.
  const dustCap = scene.w >= dustCfg.desktopMinWidth ? dustCfg.capDesktop : dustCfg.capMobile;
  const dustList: DustRec[] =
    dustCandidates.length <= dustCap
      ? dustCandidates.slice()
      : Array.from({ length: dustCap }, (_, i) => dustCandidates[Math.floor((i * dustCandidates.length) / dustCap)]);

  dustList.sort((a, b) => {
    const ca = a.te >= LOOM.strands.dauTrai[0] ? 1 : 0;
    const cb = b.te >= LOOM.strands.dauTrai[0] ? 1 : 0;
    if (ca !== cb) return ca - cb;
    return (a.te + a.life) - (b.te + b.life) || a.te - b.te;
  });

  let dustFirstStart = Infinity;
  let dustFirstEnd = -Infinity;
  let dustChromeStart = Infinity;
  let dustChromeEnd = -Infinity;
  let dustFirstCount = 0;
  const dOrigin = new Float32Array(dustList.length * 2);
  const dVel = new Float32Array(dustList.length * 2);
  const dParams = new Float32Array(dustList.length * 4);
  const dFreq = new Float32Array(dustList.length);
  for (let i = 0; i < dustList.length; i++) {
    const d = dustList[i];
    dOrigin[i * 2] = d.x;
    dOrigin[i * 2 + 1] = d.y;
    dVel[i * 2] = d.vx;
    dVel[i * 2 + 1] = d.vy;
    dParams[i * 4] = d.te;
    dParams[i * 4 + 1] = d.life;
    dParams[i * 4 + 2] = d.sz;
    dParams[i * 4 + 3] = d.seed;
    dFreq[i] = d.freq;
    const endT = d.te + d.life;
    if (d.te < LOOM.strands.dauTrai[0]) {
      dustFirstCount = i + 1;
      if (d.te < dustFirstStart) dustFirstStart = d.te;
      if (endT > dustFirstEnd) dustFirstEnd = endT;
    } else {
      if (d.te < dustChromeStart) dustChromeStart = d.te;
      if (endT > dustChromeEnd) dustChromeEnd = endT;
    }
  }
  const DUST_BUCKETS = 33;
  const dustRangeStarts = new Int32Array(DUST_BUCKETS);
  let dustScan = 0;
  for (let b = 0; b < DUST_BUCKETS; b++) {
    const th = 5.5 + b * 0.1;
    while (dustScan < dustFirstCount && dustList[dustScan].te + dustList[dustScan].life < th - 0.02) {
      dustScan++;
    }
    dustRangeStarts[b] = dustScan;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustList.length * 3), 3));
  dustGeo.setAttribute('aOrigin', new THREE.BufferAttribute(dOrigin, 2));
  dustGeo.setAttribute('aVel', new THREE.BufferAttribute(dVel, 2));
  dustGeo.setAttribute('aParams', new THREE.BufferAttribute(dParams, 4));
  dustGeo.setAttribute('aFreq', new THREE.BufferAttribute(dFreq, 1));

  if (ribbon) {
    const span = ribbon.s1 - ribbon.s0;
    for (let j = 0; j < LOOM.passes.length; j++) {
      const [p0, p1] = LOOM.passes[j];
      const dir = j % 2 === 0 ? 1 : -1;
      for (let q = 0; q < 22; q++) {
        const pf = 0.06 + (0.88 * (q + rnd())) / 22;
        const tc = p0 + invEaseInOut(pf) * (p1 - p0);
        const s = j % 2 === 0 ? ribbon.s0 + pf * span : ribbon.s1 - pf * span;
        const mp = ribbonPointAt(ribbon, s, -0.8 + 0.4 * j + (rnd() - 0.5) * 0.2);
        const hp = ribbonPointAt(ribbon, Math.min(ribbon.L, Math.max(0, s + (rnd() - 0.5) * 70 * k)), 0);
        const off = (rnd() < 0.6 ? -1 : 1) * (ribbon.band / 2 + (12 + rnd() * 72) * k);
        const Mg: [number, number] = [mp.x, mp.y];
        const Hh: [number, number] = [hp.x - hp.ty * off, hp.y + hp.tx * off];
        const fd = 0.8 + rnd() * 0.35;
        const te = Math.max(0.95, tc - 0.3 - fd - (0.2 + rnd() * 0.9));
        const S = fromMoon();
        shards.push({
          S,
          C: arcCtrl(S, Hh, 0.7, 0.15),
          H: Hh,
          M: Mg,
          te,
          ta: te + fd,
          tc,
          ang: rnd() * Math.PI,
          spin: (rnd() - 0.5) * 2.4,
          ph: rnd() * 6.283,
          len: (4.5 + rnd() * 4.5) * Math.min(k, 1.4),
        });
      }
      const passSpan = Math.max(0.1, p1 - p0);
      const passCount = Math.max(5, Math.round(passSpan * sparkCfg.rateDefaultPerSec));
      for (let q = 0; q < passCount; q++) {
        const u = (q + 0.45 + rnd() * 0.4) / passCount;
        const te = p0 + u * passSpan;
        const pf = easeInOut(u);
        const s = j % 2 === 0 ? ribbon.s0 + pf * span : ribbon.s1 - pf * span;
        const P = ribbonPointAt(ribbon, s, -0.8 + 0.4 * j);
        const sp = sparkCfg.speedMinPx + rnd() * (sparkCfg.speedMaxPx - sparkCfg.speedMinPx);
        const backAng = Math.atan2(-P.ty * dir, -P.tx * dir);
        const ang = backAng + (rnd() * 2 - 1) * coneRad;
        sparks.push({
          x: P.x,
          y: P.y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          te,
          life: sparkCfg.lifeMin + rnd() * (sparkCfg.lifeMax - sparkCfg.lifeMin),
          sz: sparkCfg.sizeMinPx + rnd() * (sparkCfg.sizeMaxPx - sparkCfg.sizeMinPx),
        });
      }
    }
  }

  let sparkMinStart = Infinity;
  let sparkMaxEnd = -Infinity;
  const sOrigin = new Float32Array(sparks.length * 2);
  const sVel = new Float32Array(sparks.length * 2);
  const sParams = new Float32Array(sparks.length * 3);
  for (let i = 0; i < sparks.length; i++) {
    const sp = sparks[i];
    sOrigin[i * 2] = sp.x;
    sOrigin[i * 2 + 1] = sp.y;
    sVel[i * 2] = sp.vx;
    sVel[i * 2 + 1] = sp.vy;
    sParams[i * 3] = sp.te;
    sParams[i * 3 + 1] = sp.life;
    sParams[i * 3 + 2] = sp.sz;
    if (sp.te < sparkMinStart) sparkMinStart = sp.te;
    if (sp.te + sp.life > sparkMaxEnd) sparkMaxEnd = sp.te + sp.life;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparks.length * 3), 3));
  sparkGeo.setAttribute('aOrigin', new THREE.BufferAttribute(sOrigin, 2));
  sparkGeo.setAttribute('aVel', new THREE.BufferAttribute(sVel, 2));
  sparkGeo.setAttribute('aParams', new THREE.BufferAttribute(sParams, 3));

  const shVerts = shards.length * 4;
  const shLocal = new Float32Array(shVerts * 2);
  const shStart = new Float32Array(shVerts * 2);
  const shCtrl = new Float32Array(shVerts * 2);
  const shHover = new Float32Array(shVerts * 2);
  const shTarget = new Float32Array(shVerts * 2);
  const shTimes = new Float32Array(shVerts * 4);
  const shSpin = new Float32Array(shVerts * 4);
  const shIdx = new Uint16Array(shards.length * 6);
  const corners: [number, number][] = [[-1, 0], [0, -1], [1, 0], [0, 1]];

  for (let i = 0; i < shards.length; i++) {
    const sh = shards[i];
    const vb = i * 4;
    for (let c = 0; c < 4; c++) {
      const v = vb + c;
      shLocal[v * 2] = corners[c][0];
      shLocal[v * 2 + 1] = corners[c][1];
      shStart[v * 2] = sh.S[0];
      shStart[v * 2 + 1] = sh.S[1];
      shCtrl[v * 2] = sh.C[0];
      shCtrl[v * 2 + 1] = sh.C[1];
      shHover[v * 2] = sh.H[0];
      shHover[v * 2 + 1] = sh.H[1];
      shTarget[v * 2] = sh.M[0];
      shTarget[v * 2 + 1] = sh.M[1];
      shTimes[v * 4] = sh.te;
      shTimes[v * 4 + 1] = sh.ta;
      shTimes[v * 4 + 2] = sh.tc;
      shTimes[v * 4 + 3] = sh.len;
      shSpin[v * 4] = sh.ang;
      shSpin[v * 4 + 1] = sh.spin;
      shSpin[v * 4 + 2] = sh.ph;
      shSpin[v * 4 + 3] = 0;
    }
    shIdx[i * 6] = vb;
    shIdx[i * 6 + 1] = vb + 1;
    shIdx[i * 6 + 2] = vb + 2;
    shIdx[i * 6 + 3] = vb;
    shIdx[i * 6 + 4] = vb + 2;
    shIdx[i * 6 + 5] = vb + 3;
  }

  const shardGeo = new THREE.BufferGeometry();
  shardGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(shVerts * 3), 3));
  shardGeo.setAttribute('aLocal', new THREE.BufferAttribute(shLocal, 2));
  shardGeo.setAttribute('aStart', new THREE.BufferAttribute(shStart, 2));
  shardGeo.setAttribute('aCtrl', new THREE.BufferAttribute(shCtrl, 2));
  shardGeo.setAttribute('aHover', new THREE.BufferAttribute(shHover, 2));
  shardGeo.setAttribute('aTarget', new THREE.BufferAttribute(shTarget, 2));
  shardGeo.setAttribute('aTimes', new THREE.BufferAttribute(shTimes, 4));
  shardGeo.setAttribute('aSpin', new THREE.BufferAttribute(shSpin, 4));
  shardGeo.setIndex(new THREE.BufferAttribute(shIdx, 1));

  return {
    moteGeo,
    dustGeo,
    sparkGeo,
    shardGeo,
    dustFirstStart,
    dustFirstEnd,
    dustChromeStart,
    dustChromeEnd,
    dustFirstCount,
    dustTotalCount: dustList.length,
    dustRangeStarts,
    sparkMinStart,
    sparkMaxEnd,
  };
}

/**
 * Full-screen WebGL loom renderer. Returns null if WebGL is unavailable.
 */
export function createLoomRenderer(canvas: HTMLCanvasElement): LoomRenderer | null {
  let glRenderer: THREE.WebGLRenderer;
  try {
    glRenderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  glRenderer.setClearColor(0x000000, 0);
  glRenderer.autoClear = true;
  glRenderer.sortObjects = false;

  let isLost = false;
  let disposed = false;
  const onContextLost = (e: Event) => {
    e.preventDefault();
    isLost = true;
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  const threeScene = new THREE.Scene();
  threeScene.matrixWorldAutoUpdate = false;
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -100, 100);
  camera.position.z = 10;
  camera.updateMatrixWorld();

  const resources: { dispose(): void }[] = [];
  const clearSceneResources = () => {
    threeScene.clear();
    for (const r of resources) {
      try { r.dispose(); } catch { /* ignore */ }
    }
    resources.length = 0;
  };

  // Layout state populated once in layout(scene)
  let currentScene: LoomScene | null = null;
  let frameLayout: LoomFrameLayout | null = null;
  let ribbonSample: RibbonSample | null = null;
  let warpThreads: WarpThread[] = [];
  let bloomFlashes: LoomBloomFlash[] = [];
  let growingTips: GrowingTip[] = [];
  let strandIsChrome: Uint8Array = new Uint8Array(0);
  let strandIsDom: Uint8Array = new Uint8Array(0);
  let childStarts: Float32Array[] = [];
  let childEnds: Float32Array[] = [];
  const tmpHead: PathHead = { x: 0, y: 0, tx: 1, ty: 0, kind: 2 };
  const tmpRib: RibbonPtOut = { x: 0, y: 0, tx: 1, ty: 0 };
  const tmpRibBack: RibbonPtOut = { x: 0, y: 0, tx: 1, ty: 0 };
  const budget = createPerfBudget();
  let lastT = NaN;

  // Dynamic geometry references & uniforms
  let coverUniforms: Record<string, THREE.IUniform> | null = null;
  let glowUniforms: Record<string, THREE.IUniform> | null = null;
  let strandUniforms: Record<string, THREE.IUniform> | null = null;
  let loomStaticUniforms: Record<string, THREE.IUniform> | null = null;
  let moteUniforms: Record<string, THREE.IUniform> | null = null;
  let dustUniforms: Record<string, THREE.IUniform> | null = null;
  let sparkUniforms: Record<string, THREE.IUniform> | null = null;
  let shardUniforms: Record<string, THREE.IUniform> | null = null;
  let headUniforms: Record<string, THREE.IUniform> | null = null;

  let dustPoints: THREE.Points | null = null;
  let dustGeoRef: THREE.BufferGeometry | null = null;
  let dustFirstStart = Infinity;
  let dustFirstEnd = -Infinity;
  let dustChromeStart = Infinity;
  let dustChromeEnd = -Infinity;
  let dustFirstCount = 0;
  let dustTotalCount = 0;
  let dustRangeStarts: Int32Array = new Int32Array(0);
  let sparkPoints: THREE.Points | null = null;
  let sparkMinStart = Infinity;
  let sparkMaxEnd = -Infinity;
  let shardMesh: THREE.Mesh | null = null;
  let motePoints: THREE.Points | null = null;
  let loomStaticMesh: THREE.Mesh | null = null;
  let strandMeshRef: THREE.Mesh | null = null;
  let strandGeoRef: THREE.BufferGeometry | null = null;
  let strandFirstBatchEnd = 0;
  let strandFirstBatchIndices = 0;
  let strandTotalIndices = 0;
  let strandRangeThresholds: Float32Array = new Float32Array(0);
  let strandRangeStarts: Int32Array = new Int32Array(0);
  let glowMeshRef: THREE.Mesh | null = null;
  const warpSwayCache = new Float32Array(33);

  // Dynamic buffers (pre-allocated in layout, zero allocations in frame())
  const MAX_DYN_SEGS = 2800;
  let dynPosAttr: THREE.BufferAttribute | null = null;
  let dynSideAttr: THREE.BufferAttribute | null = null;
  let dynPosArr: Float32Array | null = null;
  let dynSideArr: Float32Array | null = null;
  let dynGeo: THREE.BufferGeometry | null = null;
  const dynPosRange = { start: 0, count: 0 };
  const dynSideRange = { start: 0, count: 0 };
  let segCount = 0;

  const MAX_HEADS = 512;
  let headPosAttr: THREE.BufferAttribute | null = null;
  let headParamAttr: THREE.BufferAttribute | null = null;
  let headPosArr: Float32Array | null = null;
  let headParamArr: Float32Array | null = null;
  let headGeo: THREE.BufferGeometry | null = null;
  const headPosRange = { start: 0, count: 0 };
  const headParamRange = { start: 0, count: 0 };
  let headCount = 0;

  const addDynSeg = (ax: number, ay: number, bx: number, by: number, halfW: number, alpha: number) => {
    if (alpha <= 0.003 || segCount >= MAX_DYN_SEGS || !dynPosArr || !dynSideArr) return;
    const dx = bx - ax;
    const dy = by - ay;
    const l = Math.sqrt(dx * dx + dy * dy);
    if (l < 1e-4) return;
    const nx = (-dy / l) * halfW;
    const ny = (dx / l) * halfW;
    const v0 = segCount * 4;
    const p = v0 * 3;
    const s = v0 * 2;
    dynPosArr[p] = ax - nx; dynPosArr[p + 1] = ay - ny; dynPosArr[p + 2] = 0;
    dynPosArr[p + 3] = ax + nx; dynPosArr[p + 4] = ay + ny; dynPosArr[p + 5] = 0;
    dynPosArr[p + 6] = bx - nx; dynPosArr[p + 7] = by - ny; dynPosArr[p + 8] = 0;
    dynPosArr[p + 9] = bx + nx; dynPosArr[p + 10] = by + ny; dynPosArr[p + 11] = 0;
    dynSideArr[s] = -1; dynSideArr[s + 1] = alpha;
    dynSideArr[s + 2] = 1; dynSideArr[s + 3] = alpha;
    dynSideArr[s + 4] = -1; dynSideArr[s + 5] = alpha;
    dynSideArr[s + 6] = 1; dynSideArr[s + 7] = alpha;
    segCount++;
  };

  const addHead = (x: number, y: number, r: number, alpha: number, coreFrac = 0, coronaAlpha = 0) => {
    if (alpha <= 0.003 || r <= 0 || headCount >= MAX_HEADS || !headPosArr || !headParamArr) return;
    headPosArr[headCount * 3] = x;
    headPosArr[headCount * 3 + 1] = y;
    headPosArr[headCount * 3 + 2] = 0;
    const o = headCount * 4;
    headParamArr[o] = r;
    headParamArr[o + 1] = alpha;
    headParamArr[o + 2] = coreFrac;
    headParamArr[o + 3] = coronaAlpha;
    headCount++;
  };

  const SHUTTLE_STEPS = 12;
  let shuttlePosAttr: THREE.BufferAttribute | null = null;
  let shuttleGradAttr: THREE.BufferAttribute | null = null;
  let shuttleMesh: THREE.Mesh | null = null;

  const additiveBlend = {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  } as const;

  const layout = (scene: LoomScene) => {
    if (disposed || isLost) return;
    clearSceneResources();
    currentScene = scene;
    lastT = NaN;

    const { w, h, dpr } = scene;
    glRenderer.setPixelRatio(dpr);
    glRenderer.setSize(w, h, false);
    camera.left = 0;
    camera.right = w;
    camera.top = 0;
    camera.bottom = -h;
    camera.updateProjectionMatrix();

    const headerBottom = scene.chrome?.headerBottom ?? 0;
    const tabTop = scene.chrome?.tabTop ?? h;
    frameLayout = buildLoomFrameGeometryData({ w, h, headerBottom, tabTop });
    ribbonSample = buildRibbonSample(scene.ribbonPath, w, scene.ribbonViewport);

    // 1. Warp threads + launch times matched to the 7 scene strands
    warpThreads = [];
    const { threadCount, threadX, warpTop, weightY0, weightY1, k } = frameLayout;
    for (let i = 0; i < threadCount; i++) {
      const x = threadX(i);
      const c = Math.abs(i - (threadCount - 1) / 2);
      const win: [number, number] = [
        LOOM.thread0 + c * LOOM.threadStep,
        LOOM.thread0 + c * LOOM.threadStep + LOOM.threadDur,
      ];
      const wy = i % 2 ? weightY1 : weightY0;
      const bot = wy - 3.9 * k;
      const s = ribbonSample ? ribbonSAtX(ribbonSample, x) : null;
      const cr = ribbonSample && s != null ? ribbonPointAt(ribbonSample, s, 0) : null;
      const R0 = 5.4 * k;
      const er0 = 1.3 * k;
      const ey0 = wy - 2.6 * k;
      const ringHW0 = 2.1 * k;
      const eyeHW0 = 1.7 * k;
      const wQuads = new Float32Array(13 * 8);
      let wq = 0;
      const pushWeightQuad = (ax: number, ay: number, bx: number, by: number, halfW: number) => {
        const dx = bx - ax;
        const dy = by - ay;
        const l = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = (-dy / l) * halfW;
        const ny = (dx / l) * halfW;
        wQuads[wq++] = ax - nx; wQuads[wq++] = ay - ny;
        wQuads[wq++] = ax + nx; wQuads[wq++] = ay + ny;
        wQuads[wq++] = bx - nx; wQuads[wq++] = by - ny;
        wQuads[wq++] = bx + nx; wQuads[wq++] = by + ny;
      };
      for (let q = 0; q < 8; q++) {
        pushWeightQuad(RING8_X[q] * R0, wy + RING8_Y[q] * R0, RING8_X[q + 1] * R0, wy + RING8_Y[q + 1] * R0, ringHW0);
      }
      for (let q = 0; q < 5; q++) {
        pushWeightQuad(RING5_X[q] * er0, ey0 + RING5_Y[q] * er0, RING5_X[q + 1] * er0, ey0 + RING5_Y[q + 1] * er0, eyeHW0);
      }
      warpThreads.push({
        i,
        x,
        top: warpTop,
        bot,
        wy,
        win,
        s,
        yc: cr ? cr.y : null,
        sy: cr ? Math.max(0.25, Math.abs(cr.tx)) : 1,
        launch: null,
        weightQuads: wQuads,
        ey: ey0,
      });
    }

    for (const st of scene.strands) {
      if (st.main.kinds[0] !== 0) continue;
      const sx = st.main.pts[0];
      let best = -1;
      let bd = Infinity;
      for (let i = 0; i < warpThreads.length; i++) {
        const d = Math.abs(warpThreads[i].x - sx);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best >= 0 && warpThreads[best].launch == null) {
        warpThreads[best].launch = st.ta;
      }
    }

    // 2. Textures: weave (WebGL2 RG16F linear, WebGL1 RGBA8 4-tap) + painting ink + painting image
    const useLinearWeave = glRenderer.capabilities?.isWebGL2 !== false;
    const weaveTex = buildWeaveTexture(scene, useLinearWeave);
    resources.push(weaveTex);

    let inkTex: THREE.Texture | null = null;
    const hasPainting = !!(scene.painting && scene.painting.ink && scene.painting.ink.naturalWidth > 0);
    if (hasPainting && scene.painting) {
      const tex = new THREE.Texture(scene.painting.ink);
      tex.flipY = false;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      inkTex = tex;
      resources.push(tex);
    } else {
      const dummy = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
      dummy.needsUpdate = true;
      inkTex = dummy;
      resources.push(dummy);
    }

    let paintTex: THREE.Texture;
    const hasPaintTex = !!(scene.painting?.image && scene.painting.image.naturalWidth > 0);
    if (hasPaintTex && scene.painting?.image) {
      const ptex = new THREE.Texture(scene.painting.image);
      ptex.flipY = false;
      ptex.generateMipmaps = false;
      ptex.minFilter = THREE.LinearFilter;
      ptex.magFilter = THREE.LinearFilter;
      ptex.wrapS = THREE.ClampToEdgeWrapping;
      ptex.wrapT = THREE.ClampToEdgeWrapping;
      ptex.needsUpdate = true;
      paintTex = ptex;
      resources.push(ptex);
    } else {
      const dummyP = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
      dummyP.needsUpdate = true;
      paintTex = dummyP;
      resources.push(dummyP);
    }

    // The painting's sky around the moon (moon-sky.ts), one grey texel per cell, sampled linearly.
    const sky = hasPaintTex ? scene.painting?.sky : undefined;
    let skyTex: THREE.DataTexture;
    if (sky) {
      const px = new Uint8Array(sky.n * sky.n * 4);
      for (let i = 0; i < sky.n * sky.n; i++) {
        const v = Math.round(Math.min(1, Math.max(0, sky.lum[i])) * 255);
        px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
        px[i * 4 + 3] = 255;
      }
      skyTex = new THREE.DataTexture(px, sky.n, sky.n, THREE.RGBAFormat);
      skyTex.minFilter = THREE.LinearFilter;
      skyTex.magFilter = THREE.LinearFilter;
      skyTex.wrapS = THREE.ClampToEdgeWrapping;
      skyTex.wrapT = THREE.ClampToEdgeWrapping;
    } else {
      skyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    }
    skyTex.needsUpdate = true;
    resources.push(skyTex);
    const inkW = scene.painting?.ink?.naturalWidth || 1024;
    const inkH = scene.painting?.ink?.naturalHeight || 1536;
    const skyBox = sky
      ? new THREE.Vector4(sky.x0 / inkW, sky.y0 / inkH, sky.w / inkW, sky.h / inkH)
      : new THREE.Vector4(0, 0, 1, 1);

    // Full-screen quad (top-left uv=(0,0) -> (0,0), bottom-right uv=(1,1) -> (w,-h))
    const fsGeo = new THREE.BufferGeometry();
    fsGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, 0, 0, w, 0, 0, 0, -h, 0, w, -h, 0]), 3),
    );
    fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
    fsGeo.setIndex([0, 2, 1, 1, 2, 3]);
    resources.push(fsGeo);

    // Layer 0a: Black cover with 3 px woven edge and full moon window (draws painting moon over occluded board/header until board T)
    const excludes = (scene.chrome?.excludeRects ?? []).slice(0, 6);
    const exclVecs = [
      new THREE.Vector4(0, 0, 0, 0),
      new THREE.Vector4(0, 0, 0, 0),
      new THREE.Vector4(0, 0, 0, 0),
      new THREE.Vector4(0, 0, 0, 0),
      new THREE.Vector4(0, 0, 0, 0),
      new THREE.Vector4(0, 0, 0, 0),
    ];
    for (let i = 0; i < excludes.length; i++) {
      exclVecs[i].set(excludes[i].x0, excludes[i].y0, excludes[i].x1, excludes[i].y1);
    }
    // Snap painting rect to integer CSS pixels to match Blink's layout-snapped <img> box
    const rawPRect = scene.painting?.rect ?? { x: 0, y: 0, w: 1, h: 1 };
    const pRect = {
      x: Math.round(rawPRect.x),
      y: Math.round(rawPRect.y),
      w: Math.max(1, Math.round(rawPRect.x + rawPRect.w) - Math.round(rawPRect.x)),
      h: Math.max(1, Math.round(rawPRect.y + rawPRect.h) - Math.round(rawPRect.y)),
    };
    const pClip: LoomBox = scene.painting?.clip ?? { x0: 0, y0: 0, x1: w, y1: h };
    const stageMeta = scene.painting?.stage;
    const sRect = stageMeta?.rect ?? { x: pClip.x0, y: pClip.y0, w: pClip.x1 - pClip.x0, h: pClip.y1 - pClip.y0 };

    coverUniforms = {
      uWeaveTex: { value: weaveTex },
      uUseLinearWeave: { value: useLinearWeave ? 1 : 0 },
      uPaintTex: { value: paintTex },
      uInkTex: { value: inkTex },
      uSkyTex: { value: skyTex },
      uSkyBox: { value: skyBox },
      uHasSky: { value: sky ? 1 : 0 },
      uSize: { value: new THREE.Vector2(w, h) },
      uGridSize: { value: new THREE.Vector2(scene.weave.gw, scene.weave.gh) },
      uCell: { value: scene.weave.cell },
      uTime: { value: 0 },
      uFeather: { value: LOOM.feather },
      uMoon: { value: new THREE.Vector3(scene.moon.x, scene.moon.y, scene.moon.r) },
      uMoonWin: { value: new THREE.Vector2(LOOM.moon[0], LOOM.moon[1]) },
      uHasPainting: { value: hasPainting ? 1 : 0 },
      uHasPaintTex: { value: hasPaintTex ? 1 : 0 },
      uPaintRect: { value: new THREE.Vector4(pRect.x, pRect.y, pRect.w, pRect.h) },
      uPaintClip: { value: new THREE.Vector4(pClip.x0, pClip.y0, pClip.x1, pClip.y1) },
      uStageRect: { value: new THREE.Vector4(sRect.x, sRect.y, sRect.w, sRect.h) },
      uDesktopShade: { value: stageMeta?.desktop ? 1 : 0 },
      uHasStageShade: { value: stageMeta ? 1 : 0 },
    };
    const coverMat = new THREE.ShaderMaterial({
      uniforms: coverUniforms,
      vertexShader: coverVertex,
      fragmentShader: coverFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    resources.push(coverMat);
    const coverMesh = new THREE.Mesh(fsGeo, coverMat);
    coverMesh.frustumCulled = false;
    coverMesh.renderOrder = 0;
    threeScene.add(coverMesh);

    // Layer 0b: Moon halo + painting ink glow + woven edge shimmer
    glowUniforms = {
      uWeaveTex: { value: weaveTex },
      uUseLinearWeave: { value: useLinearWeave ? 1 : 0 },
      uInkTex: { value: inkTex },
      uSize: { value: new THREE.Vector2(w, h) },
      uGridSize: { value: new THREE.Vector2(scene.weave.gw, scene.weave.gh) },
      uCell: { value: scene.weave.cell },
      uTime: { value: 0 },
      uFeather: { value: LOOM.feather },
      uHasPainting: { value: hasPainting ? 1 : 0 },
      uPaintRect: { value: new THREE.Vector4(pRect.x, pRect.y, pRect.w, pRect.h) },
      uPaintClip: { value: new THREE.Vector4(pClip.x0, pClip.y0, pClip.x1, pClip.y1) },
      uExcl: { value: exclVecs },
      uExclCount: { value: excludes.length },
      uMoon: { value: new THREE.Vector3(scene.moon.x, scene.moon.y, scene.moon.r) },
      uMoonGlow: { value: 0 },
      uSilver: { value: MOON_COLOR },
    };
    const glowMat = new THREE.ShaderMaterial({
      uniforms: glowUniforms,
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      ...additiveBlend,
    });
    resources.push(glowMat);
    const glowMesh = new THREE.Mesh(fsGeo, glowMat);
    glowMesh.frustumCulled = false;
    glowMesh.renderOrder = 1;
    glowMeshRef = glowMesh;
    threeScene.add(glowMesh);

    // Layer 1: Static loom frame (posts, thorns, leaves, roses, finials, beam, heddle bar, rings)
    const staticLoom = buildStaticLoomMesh(frameLayout, warpThreads, h, w);
    bloomFlashes = staticLoom.flashes;
    growingTips = staticLoom.tips;
    resources.push(staticLoom.geo);
    loomStaticUniforms = {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uSilver: { value: MOON_COLOR },
    };
    const loomStaticMat = new THREE.ShaderMaterial({
      uniforms: loomStaticUniforms,
      vertexShader: loomStaticVertex,
      fragmentShader: loomStaticFragment,
      ...additiveBlend,
    });
    resources.push(loomStaticMat);
    loomStaticMesh = new THREE.Mesh(staticLoom.geo, loomStaticMat);
    loomStaticMesh.frustumCulled = false;
    loomStaticMesh.renderOrder = 2;
    threeScene.add(loomStaticMesh);

    // Layer 2: Dynamic loom lines (warp threads, warp-over-ribbon, heddle flare, weights, head needles, shuttle outline)
    dynGeo = new THREE.BufferGeometry();
    dynPosArr = new Float32Array(MAX_DYN_SEGS * 4 * 3);
    dynSideArr = new Float32Array(MAX_DYN_SEGS * 4 * 2);
    dynPosAttr = new THREE.BufferAttribute(dynPosArr, 3).setUsage(THREE.DynamicDrawUsage);
    dynSideAttr = new THREE.BufferAttribute(dynSideArr, 2).setUsage(THREE.DynamicDrawUsage);
    dynPosAttr.addUpdateRange(0, 0);
    dynSideAttr.addUpdateRange(0, 0);
    const dynIdx = new Uint16Array(MAX_DYN_SEGS * 6);
    for (let i = 0; i < MAX_DYN_SEGS; i++) {
      const v = i * 4;
      dynIdx[i * 6] = v;
      dynIdx[i * 6 + 1] = v + 1;
      dynIdx[i * 6 + 2] = v + 2;
      dynIdx[i * 6 + 3] = v + 1;
      dynIdx[i * 6 + 4] = v + 3;
      dynIdx[i * 6 + 5] = v + 2;
    }
    dynGeo.setAttribute('position', dynPosAttr);
    dynGeo.setAttribute('aSideAlpha', dynSideAttr);
    dynGeo.setIndex(new THREE.BufferAttribute(dynIdx, 1));
    dynGeo.setDrawRange(0, 0);
    resources.push(dynGeo);
    const loomDynMat = new THREE.ShaderMaterial({
      uniforms: {
        uSilver: { value: MOON_COLOR },
        uMoon: { value: new THREE.Vector3(scene.moon.x, scene.moon.y, scene.moon.r) },
      },
      vertexShader: loomDynVertex,
      fragmentShader: loomDynFragment,
      ...additiveBlend,
    });
    resources.push(loomDynMat);
    const loomDynMesh = new THREE.Mesh(dynGeo, loomDynMat);
    loomDynMesh.frustumCulled = false;
    loomDynMesh.renderOrder = 3;
    threeScene.add(loomDynMesh);

    // Layer 3: All 11 strands (max-blended so overlapping icon strokes & dense stone details never saturate to white)
    strandIsChrome = new Uint8Array(scene.strands.length);
    strandIsDom = new Uint8Array(scene.strands.length);
    childStarts = new Array(scene.strands.length);
    childEnds = new Array(scene.strands.length);
    for (let si = 0; si < scene.strands.length; si++) {
      const st = scene.strands[si];
      strandIsChrome[si] = CHROME_STRANDS.has(st.name) ? 1 : 0;
      strandIsDom[si] = DOM_STRANDS.has(st.name) ? 1 : 0;
      const starts = new Float32Array(st.children.length);
      const ends = new Float32Array(st.children.length);
      for (let ci = 0; ci < st.children.length; ci++) {
        const ch = st.children[ci];
        starts[ci] = ch.tt[0] ?? 0;
        ends[ci] = ch.tt[ch.tt.length - 1] ?? 0;
      }
      childStarts[si] = starts;
      childEnds[si] = ends;
    }

    const builtStrands = buildStrandMeshGeometry(scene);
    const strandGeo = builtStrands.geo;
    strandGeoRef = strandGeo;
    strandFirstBatchEnd = builtStrands.firstBatchGateEnd;
    strandFirstBatchIndices = builtStrands.firstBatchIndices;
    strandTotalIndices = builtStrands.totalIndices;
    strandRangeThresholds = builtStrands.rangeThresholds;
    strandRangeStarts = builtStrands.rangeStartIndices;
    resources.push(strandGeo);
    strandUniforms = {
      uTime: { value: 0 },
      uScale: { value: k },
      uSilver: { value: MOON_COLOR },
    };
    const supportsMax =
      glRenderer.capabilities?.isWebGL2 !== false ||
      Boolean(glRenderer.getContext?.()?.getExtension?.('EXT_blend_minmax'));
    const strandBlend = supportsMax
      ? {
          transparent: true,
          depthTest: false,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.CustomBlending,
          blendEquation: THREE.MaxEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          blendEquationAlpha: THREE.MaxEquation,
          blendSrcAlpha: THREE.OneFactor,
          blendDstAlpha: THREE.OneFactor,
        }
      : additiveBlend;
    const strandMat = new THREE.ShaderMaterial({
      uniforms: strandUniforms,
      vertexShader: strandVertex,
      fragmentShader: strandFragment,
      ...strandBlend,
    });
    resources.push(strandMat);
    const strandMesh = new THREE.Mesh(strandGeo, strandMat);
    strandMesh.frustumCulled = false;
    strandMesh.renderOrder = 4;
    strandMeshRef = strandMesh;
    threeScene.add(strandMesh);

    // Layer 4: Shuttle boat filled gradient mesh (active during ribbon passes 6.0..8.35 s)
    const shGeo = new THREE.BufferGeometry();
    shuttlePosAttr = new THREE.BufferAttribute(new Float32Array((SHUTTLE_STEPS + 1) * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const sgArrInit = new Float32Array((SHUTTLE_STEPS + 1) * 2);
    for (let i = 0; i <= SHUTTLE_STEPS; i++) {
      const u = i / SHUTTLE_STEPS;
      sgArrInit[i * 2] = u;
      sgArrInit[i * 2 + 1] = u;
    }
    shuttleGradAttr = new THREE.BufferAttribute(sgArrInit, 1);
    const shIndices: number[] = [];
    for (let i = 0; i < SHUTTLE_STEPS; i++) {
      const a = i * 2;
      shIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    shGeo.setAttribute('position', shuttlePosAttr);
    shGeo.setAttribute('aGrad', shuttleGradAttr);
    shGeo.setIndex(shIndices);
    resources.push(shGeo);
    const shuttleMat = new THREE.ShaderMaterial({
      uniforms: { uSilver: { value: MOON_COLOR } },
      vertexShader: shuttleVertex,
      fragmentShader: shuttleFragment,
      ...additiveBlend,
    });
    resources.push(shuttleMat);
    shuttleMesh = new THREE.Mesh(shGeo, shuttleMat);
    shuttleMesh.frustumCulled = false;
    shuttleMesh.visible = false;
    shuttleMesh.renderOrder = 5;
    threeScene.add(shuttleMesh);

    // Layer 5: GPU-animated particles (motes, glitter dust, sparks, shards)
    const particles = buildParticleGeometries(
      scene,
      frameLayout,
      warpThreads,
      ribbonSample,
      staticLoom.moteTargets,
      staticLoom.dissolveSegs,
    );
    resources.push(particles.moteGeo, particles.dustGeo, particles.sparkGeo, particles.shardGeo);
    dustGeoRef = particles.dustGeo;
    dustFirstStart = particles.dustFirstStart;
    dustFirstEnd = particles.dustFirstEnd;
    dustChromeStart = particles.dustChromeStart;
    dustChromeEnd = particles.dustChromeEnd;
    dustFirstCount = particles.dustFirstCount;
    dustTotalCount = particles.dustTotalCount;
    dustRangeStarts = particles.dustRangeStarts;
    sparkMinStart = particles.sparkMinStart;
    sparkMaxEnd = particles.sparkMaxEnd;

    moteUniforms = {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uDpr: { value: dpr },
      uScale: { value: k },
      uSilver: { value: MOON_COLOR },
    };
    const moteMat = new THREE.ShaderMaterial({
      uniforms: moteUniforms,
      vertexShader: moteVertex,
      fragmentShader: bloomPointFragment,
      ...additiveBlend,
    });
    resources.push(moteMat);
    motePoints = new THREE.Points(particles.moteGeo, moteMat);
    motePoints.frustumCulled = false;
    motePoints.renderOrder = 6;
    threeScene.add(motePoints);

    dustUniforms = {
      uTime: { value: 0 },
      uDpr: { value: dpr },
      uSilver: { value: MOON_COLOR },
    };
    const dustMat = new THREE.ShaderMaterial({
      uniforms: dustUniforms,
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
      ...additiveBlend,
    });
    resources.push(dustMat);
    dustPoints = new THREE.Points(particles.dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    dustPoints.renderOrder = 7;
    threeScene.add(dustPoints);

    sparkUniforms = {
      uTime: { value: 0 },
      uDpr: { value: dpr },
      uScale: { value: k },
      uSilver: { value: MOON_COLOR },
    };
    const sparkMat = new THREE.ShaderMaterial({
      uniforms: sparkUniforms,
      vertexShader: sparkVertex,
      fragmentShader: bloomPointFragment,
      ...additiveBlend,
    });
    resources.push(sparkMat);
    sparkPoints = new THREE.Points(particles.sparkGeo, sparkMat);
    sparkPoints.frustumCulled = false;
    sparkPoints.renderOrder = 8;
    threeScene.add(sparkPoints);

    shardUniforms = {
      uTime: { value: 0 },
      uScale: { value: k },
      uSilver: { value: MOON_COLOR },
    };
    const shardMat = new THREE.ShaderMaterial({
      uniforms: shardUniforms,
      vertexShader: shardVertex,
      fragmentShader: shardFragment,
      ...additiveBlend,
    });
    resources.push(shardMat);
    shardMesh = new THREE.Mesh(particles.shardGeo, shardMat);
    shardMesh.frustumCulled = false;
    shardMesh.renderOrder = 9;
    threeScene.add(shardMesh);

    // Layer 6: Dynamic bead heads & bloom sprites (strand bead heads, active child heads, warp beads, shuttle comet, flashes)
    headGeo = new THREE.BufferGeometry();
    headPosArr = new Float32Array(MAX_HEADS * 3);
    headParamArr = new Float32Array(MAX_HEADS * 4);
    headPosAttr = new THREE.BufferAttribute(headPosArr, 3).setUsage(THREE.DynamicDrawUsage);
    headParamAttr = new THREE.BufferAttribute(headParamArr, 4).setUsage(THREE.DynamicDrawUsage);
    headPosAttr.addUpdateRange(0, 0);
    headParamAttr.addUpdateRange(0, 0);
    headGeo.setAttribute('position', headPosAttr);
    headGeo.setAttribute('aHead', headParamAttr);
    headGeo.setDrawRange(0, 0);
    resources.push(headGeo);
    headUniforms = {
      uDpr: { value: dpr },
      uSilver: { value: MOON_COLOR },
    };
    const headMat = new THREE.ShaderMaterial({
      uniforms: headUniforms,
      vertexShader: headVertex,
      fragmentShader: headFragment,
      ...additiveBlend,
    });
    resources.push(headMat);
    const headPoints = new THREE.Points(headGeo, headMat);
    headPoints.frustumCulled = false;
    headPoints.renderOrder = 10;
    threeScene.add(headPoints);

    // Pre-compile all shader programs and upload all static VBOs & textures behind the solid black cover
    // (at uTime = -1, cover is 100% opaque black and all dynamic/particle vertices cull cleanly,
    // so frame(0) and every mid-intro beat stay stall-free).
    if (coverUniforms) coverUniforms.uTime.value = -1;
    if (glowUniforms) glowUniforms.uTime.value = -1;
    if (strandUniforms) strandUniforms.uTime.value = -1;
    if (loomStaticUniforms) loomStaticUniforms.uTime.value = -1;
    if (moteUniforms) moteUniforms.uTime.value = -1;
    if (dustUniforms) dustUniforms.uTime.value = -1;
    if (sparkUniforms) sparkUniforms.uTime.value = -1;
    if (shardUniforms) shardUniforms.uTime.value = -1;
    if (shuttleMesh) shuttleMesh.visible = true;
    try {
      glRenderer.compile(threeScene, camera);
      glRenderer.render(threeScene, camera);
    } catch { /* ignore in test mocks */ }
    if (shuttleMesh) shuttleMesh.visible = false;
  };

  const frame = (t: number, clock: LoomClock) => {
    if (disposed || isLost || !currentScene || !frameLayout) return;
    const tStartMs = typeof performance !== 'undefined' ? performance.now() : 0;

    const { k, xL, xR, yBar } = frameLayout;
    const fade = clock.fade;
    const dim = 0.3 + 0.7 * (1 - smooth(LOOM.strands.trang[0] + 0.4, 6.05, t));

    // Update uniforms
    if (coverUniforms) coverUniforms.uTime.value = t;
    if (glowUniforms) {
      glowUniforms.uTime.value = t;
      const mg =
        (smooth(0, 0.7, t) * (1 - 0.7 * smooth(1.6, 2.6, t)) + 0.35 * bump(8.9, 10.0, t)) *
        (1 - smooth(9.7, LOOM.end, t));
      glowUniforms.uMoonGlow.value = mg;
    }
    if (glowMeshRef) glowMeshRef.visible = !(t > 6.57 && t < 7.96);
    if (strandUniforms) strandUniforms.uTime.value = t;
    // Hide the strand mesh only after every segment has fully decayed below 0.004 luminance, and re-show at LOOM.strands.dauTrai[0]
    if (strandMeshRef) {
      strandMeshRef.visible = (t >= LOOM.strands.trang[0] && t <= strandFirstBatchEnd) || t >= LOOM.strands.dauTrai[0];
    }
    if (strandGeoRef && strandMeshRef?.visible) {
      if (t < 5.5) {
        strandGeoRef.setDrawRange(0, strandFirstBatchIndices);
      } else if (t < LOOM.strands.dauTrai[0]) {
        const b = Math.min(strandRangeThresholds.length - 1, Math.max(0, Math.floor((t - 5.5) * 10)));
        const startIdx = strandRangeStarts[b] ?? 0;
        strandGeoRef.setDrawRange(startIdx, Math.max(0, strandFirstBatchIndices - startIdx));
      } else {
        strandGeoRef.setDrawRange(0, strandTotalIndices);
      }
    }
    if (loomStaticUniforms) {
      loomStaticUniforms.uTime.value = t;
      loomStaticUniforms.uFade.value = fade;
    }
    if (loomStaticMesh) loomStaticMesh.visible = fade > 0.002;
    if (moteUniforms) {
      moteUniforms.uTime.value = t;
      moteUniforms.uFade.value = fade;
    }
    if (motePoints) motePoints.visible = t < 2.6 || (t >= LOOM.dissolve[0] && t <= 10.05);
    if (dustUniforms) dustUniforms.uTime.value = t;
    if (dustPoints) {
      dustPoints.visible = budget.dust && (
        (t >= dustFirstStart && t <= dustFirstEnd) ||
        (t >= dustChromeStart && t <= dustChromeEnd));
    }
    if (dustGeoRef && dustPoints?.visible) {
      if (t < 5.5) {
        dustGeoRef.setDrawRange(0, dustFirstCount);
      } else if (t < LOOM.strands.dauTrai[0]) {
        const b = Math.min(dustRangeStarts.length - 1, Math.max(0, Math.floor((t - 5.5) * 10)));
        const start = dustRangeStarts[b] ?? 0;
        dustGeoRef.setDrawRange(start, Math.max(0, dustFirstCount - start));
      } else {
        dustGeoRef.setDrawRange(dustFirstCount, Math.max(0, dustTotalCount - dustFirstCount));
      }
    }
    if (sparkUniforms) sparkUniforms.uTime.value = t;
    if (sparkPoints) sparkPoints.visible = budget.sparks && t >= sparkMinStart && t <= sparkMaxEnd;
    if (shardUniforms) shardUniforms.uTime.value = t;
    if (shardMesh) shardMesh.visible = budget.shards && t >= 0.95 && t <= 8.6;

    // Fill dynamic glow-line quads & bloom/bead head sprites (zero heap allocations)
    segCount = 0;
    headCount = 0;
    const dynPos = dynPosArr!;
    const dynSide = dynSideArr!;

    // 1. Growing loom tips & rose/finial bloom flashes
    if (fade > 0.002) {
      if (t <= 6.2 || t >= 8.4) {
        for (let i = 0; i < growingTips.length; i++) {
          const tip = growingTips[i];
          const p = easeInOut((t - tip.win[0]) / (tip.win[1] - tip.win[0]));
          if (p > 0 && p < 1) {
            const target = p * tip.len;
            for (let j = 1; j < tip.pts.length; j++) {
              if (tip.cum[j] >= target) {
                const f = (target - tip.cum[j - 1]) / ((tip.cum[j] - tip.cum[j - 1]) || 1);
                const px = tip.pts[j - 1][0] + (tip.pts[j][0] - tip.pts[j - 1][0]) * f;
                const py = tip.pts[j - 1][1] + (tip.pts[j][1] - tip.pts[j - 1][1]) * f;
                addHead(px, py, 7 * k, 0.9 * fade);
                break;
              }
            }
          }
        }
        for (let i = 0; i < bloomFlashes.length; i++) {
          const fl = bloomFlashes[i];
          if (t >= fl.t && t <= fl.t + fl.dur) {
            const a = (1 - (t - fl.t) / fl.dur) * fade;
            addHead(fl.x, fl.y, fl.r, 0.85 * a);
          }
        }
      }
    }

    // 2. Heddle bar flare when the 7 scene strands launch
    const letGo = bump(LOOM.letGo, LOOM.strands.trang[0] + 0.55, t);
    if (letGo > 0.002 && fade > 0.002) {
      addDynSeg(xL + 2 * k, yBar, xR - 2 * k, yBar, 5.2 * k, 0.82 * letGo * fade);
    }

    // 3. Warp threads + stone loom weights + warp beads
    if (fade > 0.002) {
      const warpSteps = t > 5.8 ? 3 : t > 2.4 ? 6 : 10;
      const allSettled = t > 2.6;
      const hasShed = clock.shed !== 0 && clock.shedPass !== null;
      const invShedScale = 1 / (70 * k);
      const shedAmp = clock.shed * 2.6 * k;
      const swayAmp = 1.2 * k;
      const hw = 1.25 * k;
      const ringHW = 2.1 * k;
      const eyeHW = 1.7 * k;
      const ringA = 0.78 * fade;
      const headWeightA = 0.22 * fade;
      const headBeadA = 0.6 * fade * dim;
      const beadR = 5 * k;
      const moonX = currentScene.moon.x;
      const moonY = currentScene.moon.y;
      const moonSkipR2 = (currentScene.moon.r * 1.05) * (currentScene.moon.r * 1.05);

      for (let wi = 0; wi < warpThreads.length; wi++) {
        const th = warpThreads[wi];
        const p = allSettled ? 1 : easeInOut((t - th.win[0]) / (th.win[1] - th.win[0]));
        if (p <= 0) continue;
        const spanY = th.bot - th.top || 1;
        const invSpanY = 1 / spanY;
        const yEnd = p >= 1 ? th.bot : th.top + p * spanY;
        const settle = t > th.win[1] + 2.4 ? 0.55 : 0.55 + 0.45 * Math.exp(-Math.max(0, t - th.win[1]) / 0.6);
        const flare =
          th.launch == null || t < th.launch - 0.05 || t > th.launch + 0.75
            ? 0
            : bump(th.launch - 0.05, th.launch + 0.75, t);
        const wAlpha = 0.64 * fade * settle * (dim >= flare ? dim : flare);
        const swayBase = swayAmp * Math.sin(t * 1.25 + th.i * 1.31);
        warpSwayCache[wi] = swayBase;
        const shedSign = th.i & 1 ? -shedAmp : shedAmp;
        const thYc = th.yc;
        const useThShed = hasShed && thYc != null;

        let px = th.x;
        let py = th.top;
        if (useThShed) {
          const d0 = (py - thYc!) * invShedScale;
          const d02 = d0 * d0;
          if (d02 < 9) px += shedSign * Math.exp(-d02);
        }
        for (let q = 1; q <= warpSteps; q++) {
          const ny = th.top + ((yEnd - th.top) * q) / warpSteps;
          const f = (ny - th.top) * invSpanY;
          let nx = th.x + swayBase * f * f;
          if (useThShed) {
            const d = (ny - thYc!) * invShedScale;
            const d2 = d * d;
            if (d2 < 9) nx += shedSign * Math.exp(-d2);
          }
          addDynSeg(px, py, nx, ny, hw, wAlpha);
          px = nx;
          py = ny;
        }

        if (p < 1) {
          addHead(px, yEnd, 6 * k, 0.9 * fade);
        } else {
          // Travelling bead down settled warp (softened over the moon disc so it never creates bright spikes on craters)
          const ph = ((t - th.win[1]) * 0.75 + th.i * 0.29) % 1.3;
          if (ph < 1) {
            const ef = easeInOut(ph);
            const by = th.top + ef * spanY;
            let bx = th.x + swayBase * ef * ef;
            if (useThShed) {
              const d = (by - thYc!) * invShedScale;
              const d2 = d * d;
              if (d2 < 9) bx += shedSign * Math.exp(-d2);
            }
            const mdx = bx - moonX;
            const mdy = by - moonY;
            if (mdx * mdx + mdy * mdy > moonSkipR2) {
              addHead(bx, by, beadR, headBeadA);
            }
          }
          // Stone loom weight (outer ring + eyelet hole + soft center glow, using precomputed per-thread offsets)
          const fWy = (th.wy - th.top) * invSpanY;
          let wx = th.x + swayBase * fWy * fWy;
          if (useThShed) {
            const d = (th.wy - thYc!) * invShedScale;
            const d2 = d * d;
            if (d2 < 9) wx += shedSign * Math.exp(-d2);
          }
          if (allSettled) {
            if (ringA > 0.003 && segCount + 13 <= MAX_DYN_SEGS) {
              const wq = th.weightQuads;
              let p = segCount * 12;
              let s = segCount * 8;
              for (let q = 0; q < 104; q += 8) {
                dynPos[p] = wx + wq[q]; dynPos[p + 1] = wq[q + 1]; dynPos[p + 2] = 0;
                dynPos[p + 3] = wx + wq[q + 2]; dynPos[p + 4] = wq[q + 3]; dynPos[p + 5] = 0;
                dynPos[p + 6] = wx + wq[q + 4]; dynPos[p + 7] = wq[q + 5]; dynPos[p + 8] = 0;
                dynPos[p + 9] = wx + wq[q + 6]; dynPos[p + 10] = wq[q + 7]; dynPos[p + 11] = 0;
                dynSide[s] = -1; dynSide[s + 1] = ringA;
                dynSide[s + 2] = 1; dynSide[s + 3] = ringA;
                dynSide[s + 4] = -1; dynSide[s + 5] = ringA;
                dynSide[s + 6] = 1; dynSide[s + 7] = ringA;
                p += 12;
                s += 8;
              }
              segCount += 13;
            }
            addHead(wx, th.wy, 5.4 * k * 1.15, headWeightA);
          } else {
            const ws = backOut((t - th.win[1]) / 0.32);
            const R = 5.4 * k * ws;
            if (R > 0.4) {
              for (let q = 0; q < 8; q++) {
                addDynSeg(
                  wx + RING8_X[q] * R,
                  th.wy + RING8_Y[q] * R,
                  wx + RING8_X[q + 1] * R,
                  th.wy + RING8_Y[q + 1] * R,
                  ringHW,
                  ringA,
                );
              }
              const er = 1.3 * k * ws;
              const ey = th.wy - 2.6 * k * ws;
              for (let q = 0; q < 5; q++) {
                addDynSeg(
                  wx + RING5_X[q] * er,
                  ey + RING5_Y[q] * er,
                  wx + RING5_X[q + 1] * er,
                  ey + RING5_Y[q + 1] * er,
                  eyeHW,
                  ringA,
                );
              }
              addHead(wx, th.wy, R * 1.15, headWeightA);
            }
          }
        }
      }
    }

    // 4. Warp passing OVER every other ribbon lane during passes 6.0..9.25 s
    if (ribbonSample && fade > 0.002 && t >= LOOM.passes[0][0]) {
      const span = ribbonSample.s1 - ribbonSample.s0;
      const fa = ribbonSample.s0 - 150 * ribbonSample.k;
      const fb = ribbonSample.s1 + 260 * ribbonSample.k;
      const formPx = clock.form >= 1 ? ribbonSample.L + 1e4 : clock.form <= 0 ? -1e4 : fa + (fb - fa) * clock.form;
      const hw = ribbonSample.band / 2;
      const hasShed = clock.shed !== 0 && clock.shedPass !== null;
      const invShedScale = 1 / (70 * k);
      const shedAmp = clock.shed * 2.6 * k;
      const swayAmp = 1.2 * k;
      const overHW = 2.4 * k;
      const invFormScale = 1 / (90 * ribbonSample.k);
      for (let wi = 0; wi < warpThreads.length; wi++) {
        const th = warpThreads[wi];
        if (th.s == null || th.yc == null) continue;
        const keep = (1 - clamp01((formPx - th.s) * invFormScale)) * fade;
        if (keep <= 0.005) continue;
        const swayBase = warpSwayCache[wi];
        const invSpanY = 1 / ((th.bot - th.top) || 1);
        const shedSign = th.i & 1 ? -shedAmp : shedAmp;
        const thYc = th.yc;
        const invSy = hw / th.sy;
        for (let j = 0; j < 5; j++) {
          if ((th.i + j) & 1) continue;
          const p = clock.lanes[j];
          const even = (j & 1) === 0;
          const front = p >= 1 ? (even ? 1e5 : -1e5) : p <= 0 ? (even ? -1e5 : 1e5) : even ? ribbonSample.s0 + p * span : ribbonSample.s1 - p * span;
          if ((front - th.s) * (even ? 1 : -1) <= 0) continue;
          const ya = thYc + (-0.98 + 0.4 * j) * invSy;
          const yb = thYc + (-0.62 + 0.4 * j) * invSy;
          const faY = clamp01((ya - th.top) * invSpanY);
          const fbY = clamp01((yb - th.top) * invSpanY);
          let xa = th.x + swayBase * faY * faY;
          let xb = th.x + swayBase * fbY * fbY;
          if (hasShed) {
            const da = (ya - thYc) * invShedScale;
            const db = (yb - thYc) * invShedScale;
            xa += shedSign * Math.exp(-da * da);
            xb += shedSign * Math.exp(-db * db);
          }
          addDynSeg(xa, ya, xb, yb, overHW, 0.96 * keep);
        }
      }
    }

    // 5. Active main strand bead heads & active child bead heads (spec §9c(c); chrome icons keep compact beads)
    if ((t >= LOOM.strands.trang[0] && t <= 6.36) || t >= LOOM.strands.dauTrai[0]) {
      const hd = STRAND_LOOK.head;
      for (let si = 0; si < currentScene.strands.length; si++) {
        const st = currentScene.strands[si];
        if (t < st.ta || t > st.tb + 0.5) continue;
        const isChrome = strandIsChrome[si] === 1;
        const isDom = strandIsDom[si] === 1;
        const out = clamp01((t - st.tb) / 0.5);
        const live = 1 - out;
        const h = headAtPathInto(st.main, t < st.tb ? t : st.tb, tmpHead);
        const breathe =
          hd.breatheMin + (hd.breatheMax - hd.breatheMin) * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * hd.breatheHz + si * 1.3));
        if (live > 0.002) {
          if (isChrome) {
            const outerR = 4.8 * k * breathe;
            const coreR = 1.6 * k * breathe;
            addHead(h.x, h.y, outerR, 0.82 * live, coreR / outerR, 0.25);
          } else {
            const onMoon = Math.hypot(h.x - currentScene.moon.x, h.y - currentScene.moon.y) < currentScene.moon.r * 1.1;
            const coreR = (isDom ? hd.mainDomCoreRadiusPx : hd.mainPaintCoreRadiusPx) * breathe;
            const outerR = (onMoon ? Math.min(7.0, hd.mainCoronaRadiusPx) : hd.mainCoronaRadiusPx) * breathe;
            const coronaA = onMoon ? Math.min(0.24, hd.mainCoronaAlpha) : hd.mainCoronaAlpha;
            addHead(h.x, h.y, outerR, live, coreR / outerR, coronaA);
          }
        }
        if (out > 0.002) {
          if (isChrome) {
            addHead(h.x, h.y, 4.8 * k * (1 + 0.6 * out), 0.35 * (1 - out));
          } else {
            addHead(h.x, h.y, hd.mainCoronaRadiusPx * (1 + 0.7 * out), 0.35 * (1 - out));
          }
        }

        // Active child heads: round bead core 1.2 css px, corona 4 px, no sparks (zero allocations)
        if (t > st.tb + 0.09) continue;
        const cStarts = childStarts[si];
        const cEnds = childEnds[si];
        const chList = st.children;
        for (let ci = 0; ci < chList.length; ci++) {
          const cStart = cStarts[ci];
          if (t < cStart) continue;
          const cEnd = cEnds[ci];
          if (t > cEnd + 0.08) continue;
          const chOut = clamp01((t - cEnd) / 0.08);
          const chLive = 1 - chOut;
          const chHead = headAtPathInto(chList[ci], t < cEnd ? t : cEnd, tmpHead);
          const airScale = chHead.kind === 1 ? 0.45 : 1.0;
          if (isChrome) {
            addHead(chHead.x, chHead.y, 2.2 * k * airScale, 0.36 * chLive * airScale, 0.45, 0.14);
          } else {
            addHead(
              chHead.x,
              chHead.y,
              hd.childCoronaRadiusPx * airScale,
              (isDom ? 0.48 : 0.36) * chLive * airScale,
              hd.childCoreRadiusPx / hd.childCoronaRadiusPx,
              hd.childCoronaAlpha,
            );
          }
        }
      }
    }

    // 6. Silver shuttle boat + bobbin + comet tail during the 5 ribbon passes
    let activePass = -1;
    if (ribbonSample) {
      for (let j = 0; j < LOOM.passes.length; j++) {
        if (t >= LOOM.passes[j][0] && t <= LOOM.passes[j][1]) {
          activePass = j;
          break;
        }
      }
    }
    if (activePass >= 0 && ribbonSample && shuttleMesh && shuttlePosAttr && shuttleGradAttr) {
      const [a, b] = LOOM.passes[activePass];
      const p = easeInOut((t - a) / (b - a));
      const span = ribbonSample.s1 - ribbonSample.s0;
      const even = activePass % 2 === 0;
      const dir = even ? 1 : -1;
      const s = even ? ribbonSample.s0 + p * span : ribbonSample.s1 - p * span;
      const across = -0.8 + 0.4 * activePass;
      const P = ribbonPointAtInto(ribbonSample, s, across, tmpRib);
      const tx = P.tx * dir;
      const ty = P.ty * dir;
      const nx = -ty;
      const ny = tx;

      // Comet tail behind shuttle
      for (let q = 1; q <= 6; q++) {
        const B = ribbonPointAtInto(ribbonSample, s - dir * q * 9 * k, across, tmpRibBack);
        addHead(B.x, B.y, (12 - q) * k, 0.34 * (1 - q / 7));
      }
      addHead(P.x, P.y, 20 * k, 0.85);
      addHead(P.x, P.y, 7 * k, 1.0);

      // Filled gradient boat geometry (using precomputed SHUTTLE_LX/LY tables)
      const L = 27 * k;
      const W = 3.5 * k;
      const spArr = shuttlePosAttr.array as Float32Array;
      for (let i = 0; i <= SHUTTLE_STEPS; i++) {
        const lx = SHUTTLE_LX[i] * L;
        const ly = SHUTTLE_LY[i] * W;
        const topX = P.x + tx * lx - nx * ly;
        const topY = P.y + ty * lx - ny * ly;
        const botX = P.x + tx * lx + nx * ly;
        const botY = P.y + ty * lx + ny * ly;
        const vi = i * 2;
        spArr[vi * 3] = topX; spArr[vi * 3 + 1] = topY; spArr[vi * 3 + 2] = 0;
        spArr[(vi + 1) * 3] = botX; spArr[(vi + 1) * 3 + 1] = botY; spArr[(vi + 1) * 3 + 2] = 0;
      }
      shuttlePosAttr.needsUpdate = true;
      shuttleMesh.visible = true;

      // Crisp silver rim & glowing bobbin inside shuttle
      addDynSeg(P.x - tx * L * 0.28, P.y - ty * L * 0.28, P.x + tx * L * 0.28, P.y + ty * L * 0.28, 2.4 * k, 0.95);
    } else if (shuttleMesh) {
      shuttleMesh.visible = false;
    }

    if (segCount > 0) {
      dynPosRange.count = segCount * 12;
      dynPosAttr!.updateRanges.length = 0;
      dynPosAttr!.updateRanges.push(dynPosRange);
      dynPosAttr!.needsUpdate = true;
      dynSideRange.count = segCount * 8;
      dynSideAttr!.updateRanges.length = 0;
      dynSideAttr!.updateRanges.push(dynSideRange);
      dynSideAttr!.needsUpdate = true;
    }
    dynGeo!.setDrawRange(0, segCount * 6);

    if (headCount > 0) {
      headPosRange.count = headCount * 3;
      headPosAttr!.updateRanges.length = 0;
      headPosAttr!.updateRanges.push(headPosRange);
      headPosAttr!.needsUpdate = true;
      headParamRange.count = headCount * 4;
      headParamAttr!.updateRanges.length = 0;
      headParamAttr!.updateRanges.push(headParamRange);
      headParamAttr!.needsUpdate = true;
    }
    headGeo!.setDrawRange(0, headCount);

    glRenderer.render(threeScene, camera);

    if (typeof performance !== 'undefined') {
      const elapsedMs = performance.now() - tStartMs;
      const dtSec = Number.isFinite(lastT) ? t - lastT : 0.016;
      budget.record(elapsedMs, dtSec);
    }
    lastT = t;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', onContextLost);
    clearSceneResources();
    try { glRenderer.forceContextLoss(); } catch { /* ignore */ }
    glRenderer.dispose();
  };

  return {
    layout,
    frame,
    lost: () => isLost,
    dispose,
  };
}
