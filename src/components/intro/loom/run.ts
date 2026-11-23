import { fillRibbonSplineBuffer } from '@/lib/ribbon-math';
import {
  acquireHeroHandoff,
  subscribeHeroHandoff,
  type HeroHandoffLease,
} from '@/lib/hero-handoff';
import type { LoomAsset } from '@/lib/loom/asset';
import { scheduleChildren, timeRoute, type SegKind, type TimedPath } from '@/lib/loom/timing';
import { smoothChain, type Chain, type Pt } from '@/lib/loom/trace';
import { buildWeave, type Weave } from '@/lib/loom/weave';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import type { SilkWeave } from '@/components/silk/silk-renderer';
import type { GothicSoundEvent, SoundHandle } from '@/components/gothic/sound';
import {
  boardRoute,
  headerRoutes,
  measureHome,
  namesRoute,
  tabRoutes,
  type StrandName,
  type StrandRoute,
  type TextRaster,
} from './dom-routes';
import { LOOM, LOOM_STRETCH, loomClock, type LoomClock } from './timeline';
import { nearBranch, readMoonBranch } from './moon-branch';
import { readMoonSky, type MoonSky } from './moon-sky';

export interface LoomRenderer {
  layout(scene: LoomScene): void;
  frame(t: number, clock: LoomClock): void;
  lost(): boolean;
  dispose(): void;
}

export interface LoomBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface LoomScene {
  w: number;
  h: number;
  dpr: number;
  moon: { x: number; y: number; r: number };
  painting: {
    rect: { x: number; y: number; w: number; h: number };
    ink: HTMLImageElement;
    image?: HTMLImageElement;
    clip?: LoomBox;
    stage?: { rect: { x: number; y: number; w: number; h: number }; desktop: boolean };
    /** The painting's sky around the moon without its objects (moon-sky.ts), in the ink map's px. */
    sky?: MoonSky;
  } | null;
  strands: { name: StrandName; main: TimedPath; children: TimedPath[]; ta: number; tb: number }[];
  weave: Weave;
  ribbonPath: RibbonPoint[] | null;
  ribbonViewport?: { left: number; right: number; width: number } | null;
  chrome?: {
    headerBottom: number;
    tabTop: number;
    excludeRects: LoomBox[];
  };
}

const WAIT_DEADLINE_MS = 2500;
const INTRO_AUDIO_TAIL_MS = 600;
const MOON_IN_PAINTING = { x: 500.2 / 1024, y: 397.8 / 1536, r: 76.2 / 1024 } as const;
const PAINTING_STRANDS = new Set<StrandName>(['trang', 'nang', 'chang', 'trai', 'phai']);
const SCENE_LAUNCH_ORDER: readonly StrandName[] = ['trang', 'nang', 'chang', 'bang', 'trai', 'phai', 'ten'];
const FAR_CHILD_THRESHOLD_PX = 30;

function quadBezier(a: Pt, c: Pt, b: Pt, u: number): Pt {
  const v = 1 - u;
  return [
    v * v * a[0] + 2 * v * u * c[0] + u * u * b[0],
    v * v * a[1] + 2 * v * u * c[1] + u * u * b[1],
  ];
}

function unflattenSmoothPaintingChain(
  flat: readonly number[],
  rect: { x: number; y: number; w: number; h: number },
  sw: number,
  sh: number,
): Chain {
  const raw: Chain = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    raw.push([flat[i], flat[i + 1]]);
  }
  if (raw.length < 2) return [];
  // Route cleanup + smoothing in painting pixel space before timing:
  // remove closed sub-loops (< 16 painting px), drop spurs (< 5 painting px), merge collinear stair runs,
  // then RDP (ε = 0.6 painting px) + corner-preserving Chaikin ×2.
  const smoothed = smoothChain(raw, {
    epsilon: 0.6,
    iterations: 2,
    keepCorners: true,
    cornerAngleDeg: 100,
    cornerMinLeg: 4,
    maxLoopPerimeter: 16,
    minChainLength: 5,
  });
  if (smoothed.length < 2) return [];
  const sx = rect.w / sw;
  const sy = rect.h / sh;
  const chain: Chain = [];
  for (let i = 0; i < smoothed.length; i++) {
    chain.push([rect.x + smoothed[i][0] * sx, rect.y + smoothed[i][1] * sy]);
  }
  return chain;
}

/** Liang-Barsky segment-box intersection interval [t0, t1] ⊆ [0, 1], or null if disjoint. */
function segmentBoxInterval(ax: number, ay: number, bx: number, by: number, box: LoomBox): [number, number] | null {
  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-12) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  if (
    !clip(-dx, ax - box.x0) ||
    !clip(dx, box.x1 - ax) ||
    !clip(-dy, ay - box.y0) ||
    !clip(dy, box.y1 - ay)
  ) {
    return null;
  }
  return t1 >= t0 ? [t0, t1] : null;
}

/** Clip segment A→B to `bounds` minus all `excludes`, returning ordered surviving [u0, u1] intervals. */
function visibleSegmentIntervals(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  bounds: LoomBox,
  excludes: readonly LoomBox[],
): [number, number][] {
  const base = segmentBoxInterval(ax, ay, bx, by, bounds);
  if (!base || base[1] - base[0] <= 1e-6) return [];
  let intervals: [number, number][] = [base];
  for (let e = 0; e < excludes.length && intervals.length > 0; e++) {
    const cut = segmentBoxInterval(ax, ay, bx, by, excludes[e]);
    if (!cut || cut[1] - cut[0] <= 1e-6) continue;
    const next: [number, number][] = [];
    for (let i = 0; i < intervals.length; i++) {
      const [a, b] = intervals[i];
      if (cut[1] <= a + 1e-6 || cut[0] >= b - 1e-6) {
        next.push([a, b]);
      } else {
        if (cut[0] > a + 1e-6) next.push([a, cut[0]]);
        if (cut[1] < b - 1e-6) next.push([cut[1], b]);
      }
    }
    intervals = next;
  }
  return intervals;
}

function measureChainLen(chain: Chain): number {
  let len = 0;
  for (let i = 1; i < chain.length; i++) {
    len += Math.hypot(chain[i][0] - chain[i - 1][0], chain[i][1] - chain[i - 1][1]);
  }
  return len;
}

/** Clip a chain to `bounds \ ⋃ excludes`, splitting wherever it leaves the visible region. */
function clipChainToVisible(chain: Chain, bounds: LoomBox, excludes: readonly LoomBox[]): Chain[] {
  if (chain.length < 2) return [];
  const out: Chain[] = [];
  let current: Chain = [];
  const flush = () => {
    if (current.length >= 2 && measureChainLen(current) >= 0.25) out.push(current);
    current = [];
  };
  for (let i = 0; i + 1 < chain.length; i++) {
    const [ax, ay] = chain[i];
    const [bx, by] = chain[i + 1];
    const segLen = Math.hypot(bx - ax, by - ay);
    if (segLen < 1e-6) continue;
    const spans = visibleSegmentIntervals(ax, ay, bx, by, bounds, excludes);
    if (!spans.length) {
      flush();
      continue;
    }
    for (let s = 0; s < spans.length; s++) {
      const [u0, u1] = spans[s];
      const p0: Pt = [ax + (bx - ax) * u0, ay + (by - ay) * u0];
      const p1: Pt = [ax + (bx - ax) * u1, ay + (by - ay) * u1];
      if (u0 <= 1e-5 && current.length > 0) {
        const last = current[current.length - 1];
        if (Math.hypot(last[0] - p0[0], last[1] - p0[1]) <= 1e-2) {
          current.push(p1);
        } else {
          flush();
          current = [p0, p1];
        }
      } else {
        flush();
        current = [p0, p1];
      }
      if (u1 < 1 - 1e-5) {
        flush();
      }
    }
  }
  flush();
  return out;
}

/** Clip every main and child chain of a StrandRoute to `bounds`, remapping surviving child `at` values. */
function clipRouteToBounds(route: StrandRoute, bounds: LoomBox): StrandRoute | null {
  if (bounds.x1 <= bounds.x0 || bounds.y1 <= bounds.y0) return null;
  const clippedMain: Chain[] = [];
  const origMarks: number[] = [0];
  const clipMarks: number[] = [0];
  let origTotal = 0;
  let clipTotal = 0;

  for (const chain of route.main) {
    if (chain.length < 2) continue;
    origTotal += measureChainLen(chain);
    const pieces = clipChainToVisible(chain, bounds, []);
    for (const piece of pieces) {
      clippedMain.push(piece);
      clipTotal += measureChainLen(piece);
    }
    origMarks.push(origTotal);
    clipMarks.push(clipTotal);
  }

  if (!clippedMain.length) return null;

  const remapAt = (u: number): number => {
    const clamped = Math.min(1, Math.max(0, u));
    if (!(origTotal > 0) || !(clipTotal > 0)) return clamped;
    const target = clamped * origTotal;
    let lo = 0;
    let hi = origMarks.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (origMarks[mid] < target) lo = mid;
      else hi = mid;
    }
    const span = origMarks[hi] - origMarks[lo];
    const f = span > 0 ? (target - origMarks[lo]) / span : 0;
    const mapped = clipMarks[lo] + (clipMarks[hi] - clipMarks[lo]) * f;
    return Math.min(1, Math.max(0, mapped / clipTotal));
  };

  const clippedChildren: { at: number; chains: Chain[] }[] = [];
  for (const cluster of route.children) {
    const pieces: Chain[] = [];
    for (const chain of cluster.chains) {
      if (chain.length < 2) continue;
      pieces.push(...clipChainToVisible(chain, bounds, []));
    }
    if (pieces.length > 0) {
      clippedChildren.push({ at: remapAt(cluster.at), chains: pieces });
    }
  }

  return {
    name: route.name,
    start: route.start,
    main: clippedMain,
    children: clippedChildren,
  };
}

function mapAssetToRoutes(
  asset: LoomAsset,
  rect: { x: number; y: number; w: number; h: number },
  clipBounds: LoomBox,
  excludeRects: readonly LoomBox[],
): StrandRoute[] {
  if (clipBounds.x1 <= clipBounds.x0 || clipBounds.y1 <= clipBounds.y0) return [];
  const [sw, sh] = asset.size;
  const routes: StrandRoute[] = [];

  for (const s of asset.strands) {
    const rawMain = s.main.map((c) => unflattenSmoothPaintingChain(c, rect, sw, sh)).filter((c) => c.length >= 2);
    const clippedMain: Chain[] = [];
    // Track original vs clipped cumulative arc length to remap surviving child cluster `at` values.
    const origMarks: number[] = [0];
    const clipMarks: number[] = [0];
    let origTotal = 0;
    let clipTotal = 0;

    for (const chain of rawMain) {
      origTotal += measureChainLen(chain);
      const pieces = clipChainToVisible(chain, clipBounds, excludeRects);
      for (const piece of pieces) {
        clippedMain.push(piece);
        clipTotal += measureChainLen(piece);
      }
      origMarks.push(origTotal);
      clipMarks.push(clipTotal);
    }

    if (!clippedMain.length) continue;

    const remapAt = (u: number): number => {
      const clamped = Math.min(1, Math.max(0, u));
      if (!(origTotal > 0) || !(clipTotal > 0)) return clamped;
      const target = clamped * origTotal;
      let lo = 0;
      let hi = origMarks.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (origMarks[mid] < target) lo = mid;
        else hi = mid;
      }
      const span = origMarks[hi] - origMarks[lo];
      const f = span > 0 ? (target - origMarks[lo]) / span : 0;
      const mapped = clipMarks[lo] + (clipMarks[hi] - clipMarks[lo]) * f;
      return Math.min(1, Math.max(0, mapped / clipTotal));
    };

    const clippedChildren: { at: number; chains: Chain[] }[] = [];
    for (const cluster of s.children) {
      const pieces: Chain[] = [];
      for (const flat of cluster.chains) {
        const chain = unflattenSmoothPaintingChain(flat, rect, sw, sh);
        if (chain.length < 2) continue;
        pieces.push(...clipChainToVisible(chain, clipBounds, excludeRects));
      }
      if (pieces.length > 0) {
        clippedChildren.push({ at: remapAt(cluster.at), chains: pieces });
      }
    }

    routes.push({
      name: s.name,
      start: null,
      main: clippedMain,
      children: clippedChildren,
    });
  }

  return routes;
}

/** Sample a TimedPath's position at time t. */
function sampleTimedPath(path: TimedPath, t: number): Pt {
  const { pts, tt } = path;
  const n = tt.length;
  if (n === 0) return [0, 0];
  if (n === 1 || t <= tt[0]) return [pts[0], pts[1]];
  if (t >= tt[n - 1]) return [pts[2 * (n - 1)], pts[2 * (n - 1) + 1]];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (tt[mid] <= t) lo = mid;
    else hi = mid;
  }
  const span = tt[hi] - tt[lo];
  const f = span > 0 ? Math.min(1, Math.max(0, (t - tt[lo]) / span)) : 0;
  return [
    pts[2 * lo] + (pts[2 * hi] - pts[2 * lo]) * f,
    pts[2 * lo + 1] + (pts[2 * hi + 1] - pts[2 * lo + 1]) * f,
  ];
}

/** Prepend a faint lifted hop arc (kind 1) whenever a child starts > 30 px from both the main head and any recently active sibling child. */
function bridgeFarChildren(main: TimedPath, children: TimedPath[], strandEnd: number): TimedPath[] {
  const recentTips: { x: number; y: number; t: number }[] = [];
  return children.map((child) => {
    if (child.tt.length < 2) return child;
    const tStart = child.tt[0];
    const target: Pt = [child.pts[0], child.pts[1]];
    const lastIdx = child.tt.length - 1;
    const endX = child.pts[2 * lastIdx];
    const endY = child.pts[2 * lastIdx + 1];
    const endT = child.tt[lastIdx];

    const mainPos = sampleTimedPath(main, tStart);
    const dx = target[0] - mainPos[0];
    const dy = target[1] - mainPos[1];
    const dMain = Math.hypot(dx, dy);

    // If an active sibling child on the same strand just passed within 30 px (e.g. previous letter of a word),
    // the light is already adjacent to this detail — no redundant long-distance bridge from the main head.
    let nearSibling = false;
    if (dMain > FAR_CHILD_THRESHOLD_PX) {
      for (let i = recentTips.length - 1; i >= 0; i--) {
        const tip = recentTips[i];
        if (tStart - tip.t > 0.45) continue;
        if (Math.hypot(target[0] - tip.x, target[1] - tip.y) <= FAR_CHILD_THRESHOLD_PX) {
          nearSibling = true;
          break;
        }
      }
    }

    recentTips.push({ x: endX, y: endY, t: endT });
    if (!(dMain > FAR_CHILD_THRESHOLD_PX) || nearSibling) return child;

    const steps = Math.max(4, Math.min(20, Math.round(dMain / 10)));
    const ctrl: Pt = [
      mainPos[0] + dx * 0.5 + (dy / dMain) * dMain * 0.14,
      mainPos[1] + dy * 0.5 - (dx / dMain) * dMain * 0.14 - dMain * 0.08,
    ];
    const rawDur = Math.min(0.16, Math.max(0.05, dMain / 1300));
    const childEnd = child.tt[lastIdx];
    const avail = Math.max(0.02, strandEnd - tStart);
    const hopDur = Math.min(rawDur, avail * 0.45);
    const drawnStart = tStart + hopDur;
    const origSpan = Math.max(1e-4, childEnd - tStart);
    const newEnd = Math.min(strandEnd, drawnStart + origSpan);
    const newSpan = Math.max(0, newEnd - drawnStart);

    const oldN = child.tt.length;
    const newN = steps + oldN;
    const pts = new Float32Array(newN * 2);
    const kinds = new Uint8Array(newN - 1);
    const tt = new Float32Array(newN);

    pts[0] = mainPos[0];
    pts[1] = mainPos[1];
    tt[0] = tStart;
    for (let q = 1; q < steps; q++) {
      const u = q / steps;
      const p = quadBezier(mainPos, ctrl, target, u);
      pts[2 * q] = p[0];
      pts[2 * q + 1] = p[1];
      tt[q] = tStart + hopDur * u;
      kinds[q - 1] = 1;
    }
    kinds[steps - 1] = 1;

    for (let i = 0; i < oldN; i++) {
      pts[2 * (steps + i)] = child.pts[2 * i];
      pts[2 * (steps + i) + 1] = child.pts[2 * i + 1];
      const frac = (child.tt[i] - tStart) / origSpan;
      tt[steps + i] = drawnStart + newSpan * frac;
      if (i < child.kinds.length) kinds[steps + i] = child.kinds[i];
    }

    recentTips[recentTips.length - 1] = { x: endX, y: endY, t: tt[newN - 1] };
    return { pts, kinds, tt };
  });
}

interface RibbonMetrics {
  L: number;
  s0: number;
  s1: number;
  k: number;
}

function measureRibbonMetrics(
  ribbonPath: RibbonPoint[] | null,
  viewport: DOMRect | null,
  vw: number,
): RibbonMetrics | null {
  if (!ribbonPath || ribbonPath.length < 2) return null;
  const segments = 120;
  const count = segments + 1;
  const centers = new Float32Array(count * 3);
  const distances = new Float32Array(count);
  fillRibbonSplineBuffer(ribbonPath, centers, segments);
  for (let i = 1; i < count; i++) {
    const p = i * 3;
    distances[i] = distances[i - 1] + Math.hypot(centers[p] - centers[p - 3], centers[p + 1] - centers[p - 2]);
  }
  const L = distances[segments];
  if (!(L > 0)) return null;
  const ribbonW = viewport && viewport.width > 0 ? viewport.width : vw;
  const band = ribbonW < 600 ? 36 : 52;
  const k = band / 32;
  const leftEdge = (viewport ? viewport.left : 0) - band;
  const rightEdge = (viewport ? viewport.right : vw) + band;
  let s0 = 0;
  let s1 = L;
  for (let i = 0; i < count; i++) if (centers[i * 3] < leftEdge) s0 = distances[i];
  for (let i = count - 1; i >= 0; i--) if (centers[i * 3] > rightEdge) s1 = distances[i];
  if (s1 <= s0) {
    s0 = 0;
    s1 = L;
  }
  return { L, s0, s1, k };
}

function writeClockToSilkWeave(
  clock: LoomClock,
  m: RibbonMetrics,
  out: { lanes: [number, number, number, number, number]; form: number; amp: number },
): void {
  const span = m.s1 - m.s0;
  for (let j = 0; j < 5; j++) {
    const p = clock.lanes[j];
    const even = (j & 1) === 0;
    out.lanes[j] =
      p >= 1 ? (even ? 1e5 : -1e5) : p <= 0 ? (even ? -1e5 : 1e5) : even ? m.s0 + p * span : m.s1 - p * span;
  }
  const fa = m.s0 - 150 * m.k;
  const fb = m.s1 + 260 * m.k;
  out.form = clock.form >= 1 ? m.L + 1e4 : clock.form <= 0 ? -1e4 : fa + (fb - fa) * clock.form;
  out.amp = clock.amp;
}

function buildTimedStrand(
  route: StrandRoute,
  warpTop: number,
  weightY: number,
  threadCount: number,
  threadX: (i: number) => number,
  takenThreads: Set<number>,
): { name: StrandName; main: TimedPath; children: TimedPath[]; ta: number; tb: number } | null {
  const chains = route.main.filter((c) => c.length >= 2);
  if (!chains.length) return null;

  const [ta, tb] = LOOM.strands[route.name];
  const entry = chains[0][0];
  const ptsList: Pt[] = [];
  const kindsList: SegKind[] = [];
  const push = (p: Pt, kind: SegKind) => {
    ptsList.push(p);
    kindsList.push(kind);
  };

  let hasWarp = false;
  let warpDur = 0;
  if (route.start) {
    ptsList.push(route.start);
  } else {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < threadCount; i++) {
      if (takenThreads.has(i)) continue;
      const d = Math.abs(threadX(i) - entry[0]);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    if (best < 0) best = 0;
    takenThreads.add(best);
    const tx = threadX(best);
    const warpEndY = Math.max(warpTop + 6, Math.min(weightY, entry[1] - 12));
    ptsList.push([tx, warpTop]);
    push([tx, warpEndY], 0);
    hasWarp = true;
    warpDur = Math.min(0.55, Math.max(0.18, Math.abs(warpEndY - warpTop) / 1300));
    warpDur = Math.min(warpDur, (tb - ta) * 0.25);
  }

  let cur = ptsList[ptsList.length - 1];
  for (let ci = 0; ci < chains.length; ci++) {
    const chain = chains[ci];
    const to = chain[0];
    const dx = to[0] - cur[0];
    const dy = to[1] - cur[1];
    const d = Math.hypot(dx, dy);
    if (d >= 1e-3) {
      if (ci > 0 && d < 5) {
        push(to, 2);
      } else {
        const ctrl: Pt = [
          cur[0] + dx * 0.5 + (dy / d) * d * 0.16,
          cur[1] + dy * 0.5 - (dx / d) * d * 0.16 - d * 0.1,
        ];
        const steps = Math.max(3, Math.round(d / 6));
        for (let q = 1; q <= steps; q++) push(quadBezier(cur, ctrl, to, q / steps), 1);
      }
    }
    for (let i = 1; i < chain.length; i++) push(chain[i], 2);
    cur = chain[chain.length - 1];
  }

  const n = ptsList.length;
  const pts = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    pts[2 * i] = ptsList[i][0];
    pts[2 * i + 1] = ptsList[i][1];
  }
  const kinds = Uint8Array.from(kindsList);

  let tt: Float32Array;
  if (hasWarp && n > 2) {
    const t1 = ta + warpDur;
    const subPts = pts.subarray(2);
    const subKinds = kinds.subarray(1);
    const subTt = timeRoute(subPts, subKinds, t1, tb, { hop: 0.45, curve: 0.6 });
    tt = new Float32Array(n);
    tt[0] = ta;
    tt.set(subTt, 1);
  } else {
    tt = timeRoute(pts, kinds, ta, tb, { hop: 0.45, curve: 0.6 });
  }

  // Cumulative drawn length (kind === 2) for mapping cluster `at` ∈ [0, 1] to main time.
  const drawnCum = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    const segLen = kinds[i - 1] === 2
      ? Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1])
      : 0;
    drawnCum[i] = drawnCum[i - 1] + segLen;
  }
  const totalDrawn = drawnCum[n - 1];
  const mainTimeAt = (u: number): number => {
    const clamped = Math.min(1, Math.max(0, u));
    if (!(totalDrawn > 0)) return ta + (tb - ta) * clamped;
    const target = clamped * totalDrawn;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (drawnCum[mid] < target) lo = mid;
      else hi = mid;
    }
    const span = drawnCum[hi] - drawnCum[lo];
    const f = span > 0 ? (target - drawnCum[lo]) / span : 0;
    return tt[lo] + (tt[hi] - tt[lo]) * f;
  };

  const mainPath: TimedPath = { pts, kinds, tt };
  const concurrent = PAINTING_STRANDS.has(route.name) ? 12 : 8;
  const rawChildren = scheduleChildren(route.children, mainTimeAt, tb, {
    speed: 140,
    maxSpeed: 400,
    stagger: 0.04,
    concurrent,
  });
  const children = bridgeFarChildren(mainPath, rawChildren, tb);

  return { name: route.name, main: mainPath, children, ta, tb };
}

interface RectBox { x0: number; y0: number; x1: number; y1: number }

function readRect(el: Element | null): DOMRect | null {
  if (!el || typeof el.getBoundingClientRect !== 'function') return null;
  const r = el.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? r : null;
}

export function runLoomIntro(o: {
  canvas: HTMLCanvasElement;
  doc: Document;
  lease: HeroHandoffLease | null;
  asset: () => Promise<LoomAsset | null>;
  renderer: (c: HTMLCanvasElement) => LoomRenderer | null;
  raster: TextRaster;
  sound: { play(e: GothicSoundEvent, ...a: number[]): SoundHandle | null };
  now(): number;
  onDone(): void;
}): { skip(): void; dispose(): void } {
  let renderer: LoomRenderer | null = null;
  try {
    renderer = o.renderer(o.canvas);
  } catch {
    renderer = null;
  }

  let ended = false;
  let activeLease: HeroHandoffLease | null = o.lease;
  let ownsLease = false;
  let unsubHero: (() => void) | null = null;
  let rafId: number | null = null;
  let introHandle: SoundHandle | null = null;
  let introTailTimer: ReturnType<typeof setTimeout> | null = null;
  let shimmerHandle: SoundHandle | null = null;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const win = o.doc.defaultView ?? (typeof window !== 'undefined' ? window : null);

  const stopIntroNow = () => {
    if (introTailTimer !== null) {
      clearTimeout(introTailTimer);
      introTailTimer = null;
    }
    if (introHandle) {
      const handle = introHandle;
      introHandle = null;
      try { handle.stop(); } catch { /* ignore */ }
    }
  };

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!ended) fn();
    }, ms);
    timers.add(id);
    return id;
  };

  const cleanup = (stopIntroAudio: boolean) => {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (unsubHero) {
      unsubHero();
      unsubHero = null;
    }
    o.doc.removeEventListener?.('visibilitychange', onVisibilityChange);
    win?.removeEventListener?.('resize', onResize);

    if (shimmerHandle) {
      try { shimmerHandle.stop(); } catch { /* ignore */ }
      shimmerHandle = null;
    }
    if (stopIntroAudio) {
      stopIntroNow();
    } else if (introHandle && introTailTimer === null) {
      introTailTimer = setTimeout(stopIntroNow, INTRO_AUDIO_TAIL_MS);
    }
    if (activeLease) {
      try { activeLease.setRibbonWeave(null); } catch { /* ignore */ }
      if (ownsLease) {
        const mine = activeLease;
        activeLease = null;
        ownsLease = false;
        try { mine.release(); } catch { /* ignore */ }
      }
    }
    if (renderer) {
      const r = renderer;
      renderer = null;
      try { r.dispose(); } catch { /* ignore */ }
    }
  };

  const finish = (notify: boolean, stopIntroAudio: boolean) => {
    if (ended) {
      if (stopIntroAudio) stopIntroNow();
      return;
    }
    ended = true;
    cleanup(stopIntroAudio);
    if (notify) o.onDone();
  };

  const skip = () => finish(true, true);
  const dispose = () => finish(false, true);

  const onVisibilityChange = () => {
    if (o.doc.hidden) skip();
  };
  const onResize = () => {
    skip();
  };

  if (!renderer || o.doc.hidden) {
    finish(true, true);
    return { skip, dispose };
  }

  o.doc.addEventListener?.('visibilitychange', onVisibilityChange);
  win?.addEventListener?.('resize', onResize);

  // Phase 1: Wait (behind `.intro-loom`'s black cover) for img.decode(), hero handoff,
  // document.fonts.ready and the painting asset, up to WAIT_DEADLINE_MS.
  const findPaintingImg = (): HTMLImageElement | null =>
    (o.doc.querySelector?.('.gothic-hero-art img') ??
      o.doc.querySelector?.('img[src*="worlds/gothic/home"]')) as HTMLImageElement | null;

  let loadedAsset: LoomAsset | null = null;
  let assetStarted = false;
  let assetSettled = true;
  let fontsSettled = false;
  let heroImg: HTMLImageElement | null = findPaintingImg();
  let decodingImg: HTMLImageElement | null = null;
  let imgDecoded = false;
  let imgFailed = false;
  let inkImg: HTMLImageElement | null = null;
  let inkSettled = true;
  let waitDone = false;

  const startImgDecode = (img: HTMLImageElement | null) => {
    if (!img || img === decodingImg) return;
    decodingImg = img;
    if (typeof img.decode === 'function') {
      void Promise.resolve(img.decode()).then(
        () => {
          if (decodingImg === img) {
            imgDecoded = true;
            checkReady();
          }
        },
        () => {
          if (decodingImg === img) {
            imgFailed = true;
            checkReady();
          }
        },
      );
    } else {
      imgDecoded = img.complete !== false;
      checkReady();
    }
  };

  // Only fetch home-loom.json (597 KB) and home-ink.webp when the home painting is present.
  const startPaintingAssets = (img: HTMLImageElement | null) => {
    if (!img) return;
    startImgDecode(img);
    if (!inkImg && typeof o.doc.createElement === 'function') {
      inkImg = o.doc.createElement('img') as HTMLImageElement;
      inkImg.src = '/worlds/gothic/home-ink.webp';
      if (typeof inkImg.decode === 'function') {
        inkSettled = false;
        void Promise.resolve(inkImg.decode()).catch(() => {}).then(() => {
          inkSettled = true;
          checkReady();
        });
      }
    }
    if (!assetStarted) {
      assetStarted = true;
      assetSettled = false;
      void Promise.resolve()
        .then(() => o.asset())
        .catch(() => null)
        .then((res) => {
          loadedAsset = res;
          assetSettled = true;
          checkReady();
        });
    }
  };

  const isPaintingSettled = () => {
    if (!heroImg) return true;
    return imgDecoded || imgFailed;
  };

  const checkReady = () => {
    if (ended || waitDone) return;
    if (assetSettled && fontsSettled && activeLease !== null && isPaintingSettled() && (!heroImg || inkSettled)) {
      beginLayoutAndPlay();
    }
  };

  let deadlineId: ReturnType<typeof setTimeout> | undefined;

  // Any failure while measuring or laying out ends the intro rather than leaving the black cover up.
  const beginLayoutAndPlay = () => {
    try {
      layoutAndPlay();
    } catch {
      skip();
    }
  };

  const layoutAndPlay = () => {
    if (ended || waitDone) return;
    waitDone = true;
    if (deadlineId !== undefined) {
      clearTimeout(deadlineId);
      timers.delete(deadlineId);
      deadlineId = undefined;
    }
    if (unsubHero) {
      unsubHero();
      unsubHero = null;
    }
    if (o.doc.hidden || renderer?.lost()) {
      skip();
      return;
    }

    const w = win?.innerWidth || o.canvas.clientWidth || 390;
    const h = win?.innerHeight || o.canvas.clientHeight || 844;
    const dpr = Math.min(2, win?.devicePixelRatio || 1);

    // Measure painting rect (only if the image decoded cleanly)
    const imgRect = heroImg && imgDecoded && !imgFailed ? readRect(heroImg) : null;
    const paintingRect = imgRect
      ? { x: imgRect.left, y: imgRect.top, w: imgRect.width, h: imgRect.height }
      : null;

    const moon = paintingRect
      ? {
          x: paintingRect.x + MOON_IN_PAINTING.x * paintingRect.w,
          y: paintingRect.y + MOON_IN_PAINTING.y * paintingRect.h,
          r: MOON_IN_PAINTING.r * paintingRect.w,
        }
      : {
          x: w * (189.1 / 390),
          y: h * (367.1 / 844),
          r: Math.min(w, h) * (38.1 / 390),
        };

    // Measure live DOM chrome rects for loom anchors, painting clip, and weave pieces
    const headerRect = readRect(o.doc.querySelector?.('.gothic-header') ?? null);
    const tabRect = readRect(o.doc.querySelector?.('.gothic-tabbar') ?? null);
    const headerBottom = headerRect ? headerRect.bottom : 0;
    const tabTop = tabRect ? tabRect.top : h;

    const stageArtRect = readRect(
      o.doc.querySelector?.('.gothic-home-stage > .hero-art') ??
      o.doc.querySelector?.('.gothic-hero-art') ??
      null,
    );
    const paintingClip: LoomBox = stageArtRect
      ? {
          x0: Math.max(0, stageArtRect.left),
          y0: Math.max(0, stageArtRect.top),
          x1: Math.min(w, stageArtRect.right),
          y1: Math.min(h, stageArtRect.bottom),
        }
      : { x0: 0, y0: 0, x1: w, y1: h };

    // Build piece map boundaries and opaque rects that occlude the painting
    const boardBoxes: RectBox[] = [];
    const paintingExcludes: LoomBox[] = [];
    if (headerRect) {
      paintingExcludes.push({ x0: headerRect.left, y0: headerRect.top, x1: headerRect.right, y1: headerRect.bottom });
    }
    if (tabRect) {
      paintingExcludes.push({ x0: tabRect.left, y0: tabRect.top, x1: tabRect.right, y1: tabRect.bottom });
    }
    const selectedSlot = o.doc.querySelector?.('.hang-slot.is-selected') ?? null;
    const selectedSignRect = readRect(selectedSlot?.querySelector?.('.sign') ?? null);
    if (selectedSignRect) {
      const slotRect = readRect(selectedSlot);
      const topY = slotRect ? Math.max(headerBottom, Math.min(selectedSignRect.top - 2, slotRect.top)) : selectedSignRect.top - 2;
      boardBoxes.push({
        x0: selectedSignRect.left - 2,
        y0: topY,
        x1: selectedSignRect.right + 2,
        y1: selectedSignRect.bottom + 2,
      });
      paintingExcludes.push({
        x0: selectedSignRect.left,
        y0: selectedSignRect.top,
        x1: selectedSignRect.right,
        y1: selectedSignRect.bottom,
      });
    }
    const otherSlots = o.doc.querySelectorAll?.('.hang-slot:not(.is-selected)') ?? [];
    for (const slot of Array.from(otherSlots)) {
      const sr = readRect(slot.querySelector?.('.sign') ?? null);
      if (!sr || sr.right <= 0 || sr.left >= w || sr.bottom <= 0 || sr.top >= h) continue;
      boardBoxes.push({ x0: sr.left - 2, y0: sr.top - 2, x1: sr.right + 2, y1: sr.bottom + 2 });
      paintingExcludes.push({ x0: sr.left, y0: sr.top, x1: sr.right, y1: sr.bottom });
    }
    const stageEl = o.doc.querySelector?.('.gothic-home-stage') ?? null;
    const stageRect = readRect(stageEl);
    const heroBlockRect = readRect(o.doc.querySelector?.('.hero-block') ?? null);
    const desktopShade = (heroBlockRect?.width ?? stageRect?.width ?? w) >= 900;
    const stageMeta = (stageArtRect ?? stageRect)
      ? {
          rect: {
            x: (stageArtRect ?? stageRect)!.left,
            y: (stageArtRect ?? stageRect)!.top,
            w: (stageArtRect ?? stageRect)!.width,
            h: (stageArtRect ?? stageRect)!.height,
          },
          desktop: desktopShade,
        }
      : undefined;
    const painting: LoomScene['painting'] = paintingRect && inkImg
      ? { rect: paintingRect, ink: inkImg, image: heroImg ?? undefined, clip: paintingClip, stage: stageMeta }
      : null;

    const xL = 0.075 * w;
    const xR = 0.925 * w;
    const yBeam = headerBottom > 0 ? headerBottom + 4 : 0.075 * h;
    const warpTop = yBeam + 3.2;
    const weightY = tabTop < h ? Math.min(h - 14, tabTop + 15) : 0.93 * h;
    const threadCount = Math.min(33, Math.max(17, Math.round((w * 0.74) / 40) + 1));
    const threadX = (i: number) => w * (0.13 + (0.74 * i) / (threadCount - 1));

    const beam = { left: [xL, yBeam] as Pt, right: [xR, yBeam] as Pt };
    const weights = { left: [threadX(0), weightY] as Pt, right: [threadX(threadCount - 1), weightY] as Pt };

    // Measure DOM routes (runs once behind the black cover, before t = 0)
    const measured = measureHome(o.doc, o.raster);

    const routeList: StrandRoute[] = [];
    if (paintingRect && loadedAsset) {
      routeList.push(...mapAssetToRoutes(loadedAsset, paintingRect, paintingClip, paintingExcludes));
    }
    if (measured.board) routeList.push(boardRoute(measured.board));
    if (measured.names) {
      const namesClip: LoomBox = { x0: -1e6, y0: -1e6, x1: 1e6, y1: tabTop - 0.5 };
      const clippedNames = clipRouteToBounds(namesRoute(measured.names), namesClip);
      if (clippedNames) routeList.push(clippedNames);
    }
    if (measured.header) routeList.push(...headerRoutes(measured.header, beam));
    if (measured.tabs) routeList.push(...tabRoutes(measured.tabs, weights));

    // Order scene strands consistently so warp-thread assignment is deterministic
    const orderRank = (name: StrandName): number => {
      const idx = SCENE_LAUNCH_ORDER.indexOf(name);
      return idx >= 0 ? idx : 100;
    };
    routeList.sort((a, b) => orderRank(a.name) - orderRank(b.name));

    const takenThreads = new Set<number>();
    const strands: LoomScene['strands'] = [];
    for (const route of routeList) {
      const built = buildTimedStrand(route, warpTop, weightY, threadCount, threadX, takenThreads);
      if (built) strands.push(built);
    }

    const namesEl = o.doc.querySelector?.('.gothic-hero-foot') ?? o.doc.querySelector?.('.gothic-hero-names') ?? null;
    const namesRect = readRect(namesEl);
    const namesTop = namesRect ? namesRect.top : h;

    const lines: TimedPath[] = [];
    for (const s of strands) {
      lines.push(s.main);
      for (const c of s.children) lines.push(c);
    }

    const cell = w * h <= 500_000 ? 1 : 2;
    const moonWallR = moon.r * 0.88;
    // The thorn branch across the moon leaves the moon's wall so it opens when its strand passes (spec §9a).
    const inkW = inkImg?.naturalWidth || 1024;
    const inkH = inkImg?.naturalHeight || 1536;
    const moonInInk = { x: MOON_IN_PAINTING.x * inkW, y: MOON_IN_PAINTING.y * inkH, r: MOON_IN_PAINTING.r * inkW };
    const branch = painting ? readMoonBranch(o.doc, painting.ink, moonInInk) : null;
    // The moonlit sky the cover shows before the weave: the painting's own, with its objects taken out.
    const sky = painting?.image ? readMoonSky(o.doc, painting.image, painting.ink, moonInInk) : null;
    if (painting && sky) painting.sky = sky;
    const weave = buildWeave({
      w,
      h,
      cell,
      lines,
      piece(x, y) {
        if (headerBottom > 0 && y < headerBottom) return 3;
        if (tabTop < h && y >= tabTop) return 4;
        for (let i = 0; i < boardBoxes.length; i++) {
          const b = boardBoxes[i];
          if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return 1;
        }
        if (y >= namesTop) return 2;
        return 0;
      },
      wall: painting
        ? (x, y) => {
            if (Math.hypot(x - moon.x, y - moon.y) >= moonWallR) return false;
            for (let i = 0; i < paintingExcludes.length; i++) {
              const e = paintingExcludes[i];
              if (x >= e.x0 && x <= e.x1 && y >= e.y0 && y <= e.y1) return false;
            }
            if (branch && nearBranch(branch, ((x - painting.rect.x) / painting.rect.w) * inkW, ((y - painting.rect.y) / painting.rect.h) * inkH)) {
              return false;
            }
            return true;
          }
        : () => false,
      speed: LOOM.speed,
      finale: LOOM.finale,
      maxSpread: LOOM.maxSpread,
    });


    const ribbonPath = activeLease?.ribbonPath ?? null;
    const ribbonViewport = activeLease?.ribbonViewport ?? null;
    const ribbonMetrics = measureRibbonMetrics(ribbonPath, ribbonViewport, w);

    const scene: LoomScene = {
      w,
      h,
      dpr,
      moon,
      painting,
      strands,
      weave,
      ribbonPath,
      ribbonViewport,
      chrome: {
        headerBottom,
        tabTop,
        excludeRects: paintingExcludes,
      },
    };

    renderer!.layout(scene);
    if (ended || renderer!.lost()) {
      skip();
      return;
    }

    // Start the clock at t = 0 AFTER layout & first cover frame, then hand over the black cover to WebGL.
    const t0 = o.now();
    renderer!.frame(0, loomClock(0));
    o.canvas.parentElement?.classList?.add('is-live');

    // Sound cues on the exact spec §9 beats, stretched by LOOM_STRETCH in wall-clock time
    introHandle = o.sound.play('intro', LOOM_STRETCH);

    type Cue = { at: number; fired: boolean; run: () => void };
    const cues: Cue[] = [
      ...SCENE_LAUNCH_ORDER.map((name, i) => ({
        at: LOOM.strands[name][0],
        fired: false,
        run: () => {
          o.sound.play('loomLaunch', i);
          if (i === 0 && !shimmerHandle) shimmerHandle = o.sound.play('loomShimmer');
        },
      })),
      {
        at: LOOM.strands.ten[1],
        fired: false,
        run: () => {
          if (shimmerHandle) {
            try { shimmerHandle.stop(); } catch { /* ignore */ }
            shimmerHandle = null;
          }
        },
      },
      ...LOOM.passes.map(([start], i) => ({
        at: start,
        fired: false,
        run: () => {
          o.sound.play('loomPass', i);
        },
      })),
      {
        at: LOOM.form[0],
        fired: false,
        run: () => {
          o.sound.play('loomVelvet');
        },
      },
      {
        at: LOOM.strands.dauTrai[0],
        fired: false,
        run: () => {
          o.sound.play('loomChrome');
        },
      },
    ];

    const fireDueCues = (t: number) => {
      for (const cue of cues) {
        if (!cue.fired && t >= cue.at) {
          cue.fired = true;
          cue.run();
        }
      }
    };

    for (const cue of cues) {
      scheduleTimer(() => {
        if (!cue.fired) {
          cue.fired = true;
          cue.run();
        }
      }, Math.round(cue.at * LOOM_STRETCH * 1000));
    }

    scheduleTimer(() => {
      fireDueCues(LOOM.end);
      finish(true, false);
    }, Math.round(LOOM.end * LOOM_STRETCH * 1000));

    const silkLanes: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    const silkWeaveScratch: { lanes: [number, number, number, number, number]; form: number; amp: number } = {
      lanes: silkLanes,
      form: 0,
      amp: 0,
    };
    let weaveAttached = false;

    const tick = () => {
      rafId = null;
      if (ended) return;
      if (!renderer || renderer.lost() || o.doc.hidden) {
        skip();
        return;
      }
      const t = Math.max(0, (o.now() - t0) / 1000 / LOOM_STRETCH);
      fireDueCues(t);
      if (t >= LOOM.end) {
        finish(true, false);
        return;
      }
      const clock = loomClock(t);
      renderer.frame(t, clock);
      if (t >= LOOM.passes[0][0] && activeLease && ribbonMetrics) {
        writeClockToSilkWeave(clock, ribbonMetrics, silkWeaveScratch);
        if (!weaveAttached) {
          weaveAttached = true;
          activeLease.setRibbonWeave(silkWeaveScratch);
        }
      }
      if (!ended) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
  };

  // Launch async waits
  deadlineId = scheduleTimer(() => {
    beginLayoutAndPlay();
  }, WAIT_DEADLINE_MS);

  const fontsReady = o.doc.fonts?.ready;
  if (fontsReady && typeof fontsReady.then === 'function') {
    void Promise.resolve(fontsReady).catch(() => {}).then(() => {
      fontsSettled = true;
      checkReady();
    });
  } else {
    fontsSettled = true;
  }

  startPaintingAssets(heroImg);

  if (!activeLease) {
    // The home can register before its selected board is mounted (an intro replay, with every asset cached):
    // that first acquire fails, so keep asking every 120 ms until the wait ends (Jue, 23/11).
    let acquireRetry: ReturnType<typeof setTimeout> | null = null;
    const tryAcquire = () => {
      if (ended || waitDone || activeLease) return;
      const acquired = acquireHeroHandoff({ keepSign: true });
      if (!acquired) {
        if (acquireRetry === null) {
          acquireRetry = scheduleTimer(() => { acquireRetry = null; tryAcquire(); }, 120);
        }
        return;
      }
      activeLease = acquired;
      ownsLease = true;
      if (unsubHero) {
        unsubHero();
        unsubHero = null;
      }
      if (!heroImg) {
        heroImg = findPaintingImg();
        startPaintingAssets(heroImg);
      }
      checkReady();
    };
    unsubHero = subscribeHeroHandoff(tryAcquire);
  }

  checkReady();

  return { skip, dispose };
}
