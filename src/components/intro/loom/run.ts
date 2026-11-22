import { fillRibbonSplineBuffer } from '@/lib/ribbon-math';
import {
  acquireHeroHandoff,
  subscribeHeroHandoff,
  type HeroHandoffLease,
} from '@/lib/hero-handoff';
import type { LoomAsset } from '@/lib/loom/asset';
import { scheduleChildren, timeRoute, type SegKind, type TimedPath } from '@/lib/loom/timing';
import type { Chain, Pt } from '@/lib/loom/trace';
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
import { LOOM, loomClock, type LoomClock } from './timeline';

export interface LoomRenderer {
  layout(scene: LoomScene): void;
  frame(t: number, clock: LoomClock): void;
  lost(): boolean;
  dispose(): void;
}

export interface LoomScene {
  w: number;
  h: number;
  dpr: number;
  moon: { x: number; y: number; r: number };
  painting: { rect: { x: number; y: number; w: number; h: number }; ink: HTMLImageElement } | null;
  strands: { name: StrandName; main: TimedPath; children: TimedPath[]; ta: number; tb: number }[];
  weave: Weave;
  ribbonPath: RibbonPoint[] | null;
}

const WAIT_DEADLINE_MS = 2500;
const MOON_IN_PAINTING = { x: 500.2 / 1024, y: 397.8 / 1536, r: 76.2 / 1024 } as const;
const PAINTING_STRANDS = new Set<StrandName>(['trang', 'nang', 'chang', 'trai', 'phai']);
const SCENE_LAUNCH_ORDER: readonly StrandName[] = ['trang', 'nang', 'chang', 'bang', 'trai', 'phai', 'ten'];

function quadBezier(a: Pt, c: Pt, b: Pt, u: number): Pt {
  const v = 1 - u;
  return [
    v * v * a[0] + 2 * v * u * c[0] + u * u * b[0],
    v * v * a[1] + 2 * v * u * c[1] + u * u * b[1],
  ];
}

function unflattenChain(flat: readonly number[], rect: { x: number; y: number; w: number; h: number }, sw: number, sh: number): Chain {
  const sx = rect.w / sw;
  const sy = rect.h / sh;
  const chain: Chain = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    chain.push([rect.x + flat[i] * sx, rect.y + flat[i + 1] * sy]);
  }
  return chain;
}

function mapAssetToRoutes(asset: LoomAsset, rect: { x: number; y: number; w: number; h: number }): StrandRoute[] {
  const [sw, sh] = asset.size;
  return asset.strands.map((s) => ({
    name: s.name,
    start: null,
    main: s.main.map((c) => unflattenChain(c, rect, sw, sh)).filter((c) => c.length >= 2),
    children: s.children.map((cluster) => ({
      at: cluster.at,
      chains: cluster.chains.map((c) => unflattenChain(c, rect, sw, sh)).filter((c) => c.length >= 2),
    })).filter((cluster) => cluster.chains.length > 0),
  }));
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
  const band = vw < 600 ? 36 : 52;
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

function mapClockToSilkWeave(clock: LoomClock, m: RibbonMetrics): SilkWeave {
  const span = m.s1 - m.s0;
  const laneAt = (p: number, j: number): number => {
    const even = j % 2 === 0;
    if (p >= 1) return even ? 1e5 : -1e5;
    if (p <= 0) return even ? -1e5 : 1e5;
    return even ? m.s0 + p * span : m.s1 - p * span;
  };
  const lanes: [number, number, number, number, number] = [
    laneAt(clock.lanes[0], 0),
    laneAt(clock.lanes[1], 1),
    laneAt(clock.lanes[2], 2),
    laneAt(clock.lanes[3], 3),
    laneAt(clock.lanes[4], 4),
  ];
  const fa = m.s0 - 150 * m.k;
  const fb = m.s1 + 260 * m.k;
  const form = clock.form >= 1 ? m.L + 1e4 : clock.form <= 0 ? -1e4 : fa + (fb - fa) * clock.form;
  return { lanes, form, amp: clock.amp };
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

  const concurrent = PAINTING_STRANDS.has(route.name) ? 12 : 8;
  const children = scheduleChildren(route.children, mainTimeAt, tb, {
    speed: 140,
    maxSpeed: 400,
    stagger: 0.04,
    concurrent,
  });

  return { name: route.name, main: { pts, kinds, tt }, children, ta, tb };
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
  let shimmerHandle: SoundHandle | null = null;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const win = o.doc.defaultView ?? (typeof window !== 'undefined' ? window : null);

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
    if (stopIntroAudio && introHandle) {
      try { introHandle.stop(); } catch { /* ignore */ }
      introHandle = null;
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
    if (ended) return;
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
  let assetSettled = false;
  let fontsSettled = false;
  let heroImg: HTMLImageElement | null = findPaintingImg();
  let decodingImg: HTMLImageElement | null = null;
  let imgDecoded = false;
  let imgFailed = false;
  let inkImg: HTMLImageElement | null = null;
  let inkSettled = true;
  let waitDone = false;

  if (typeof o.doc.createElement === 'function') {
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

  const beginLayoutAndPlay = () => {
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
    const painting = paintingRect && inkImg ? { rect: paintingRect, ink: inkImg } : null;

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

    // Measure live DOM chrome rects for loom anchors and weave pieces
    const headerRect = readRect(o.doc.querySelector?.('.gothic-header') ?? null);
    const tabRect = readRect(o.doc.querySelector?.('.gothic-tabbar') ?? null);
    const headerBottom = headerRect ? headerRect.bottom : 0;
    const tabTop = tabRect ? tabRect.top : h;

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
      routeList.push(...mapAssetToRoutes(loadedAsset, paintingRect));
    }
    if (measured.board) routeList.push(boardRoute(measured.board));
    if (measured.names) routeList.push(namesRoute(measured.names));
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

    // Build piece map boundaries: 3 header, 4 tab bar, 1 board, 2 names, 0 painting/rest
    const boardBoxes: RectBox[] = [];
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
    }
    const otherSlots = o.doc.querySelectorAll?.('.hang-slot:not(.is-selected)') ?? [];
    for (const slot of Array.from(otherSlots)) {
      const sr = readRect(slot.querySelector?.('.sign') ?? null);
      if (!sr || sr.right <= 0 || sr.left >= w || sr.bottom <= 0 || sr.top >= h) continue;
      boardBoxes.push({ x0: sr.left - 2, y0: sr.top - 2, x1: sr.right + 2, y1: sr.bottom + 2 });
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
        ? (x, y) => Math.hypot(x - moon.x, y - moon.y) < moonWallR
        : () => false,
      speed: LOOM.speed,
      finale: LOOM.finale,
      maxSpread: LOOM.maxSpread,
    });

    const ribbonPath = activeLease?.ribbonPath ?? null;
    const ribbonMetrics = measureRibbonMetrics(ribbonPath, activeLease?.ribbonViewport ?? null, w);

    const scene: LoomScene = {
      w,
      h,
      dpr,
      moon,
      painting,
      strands,
      weave,
      ribbonPath,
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

    // Sound cues on the exact spec §9 beats
    introHandle = o.sound.play('intro');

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
      }, Math.round(cue.at * 1000));
    }

    scheduleTimer(() => {
      fireDueCues(LOOM.end);
      finish(true, false);
    }, Math.round(LOOM.end * 1000));

    const tick = () => {
      rafId = null;
      if (ended) return;
      if (!renderer || renderer.lost() || o.doc.hidden) {
        skip();
        return;
      }
      const t = Math.max(0, (o.now() - t0) / 1000);
      fireDueCues(t);
      if (t >= LOOM.end) {
        finish(true, false);
        return;
      }
      const clock = loomClock(t);
      renderer.frame(t, clock);
      if (t >= LOOM.passes[0][0] && activeLease && ribbonMetrics) {
        activeLease.setRibbonWeave(mapClockToSilkWeave(clock, ribbonMetrics));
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

  void Promise.resolve()
    .then(() => o.asset())
    .catch(() => null)
    .then((res) => {
      loadedAsset = res;
      assetSettled = true;
      checkReady();
    });

  const fontsReady = o.doc.fonts?.ready;
  if (fontsReady && typeof fontsReady.then === 'function') {
    void Promise.resolve(fontsReady).catch(() => {}).then(() => {
      fontsSettled = true;
      checkReady();
    });
  } else {
    fontsSettled = true;
  }

  startImgDecode(heroImg);

  if (!activeLease) {
    unsubHero = subscribeHeroHandoff(() => {
      if (ended || waitDone || activeLease) return;
      const acquired = acquireHeroHandoff({ keepSign: true });
      if (!acquired) return;
      activeLease = acquired;
      ownsLease = true;
      if (unsubHero) {
        unsubHero();
        unsubHero = null;
      }
      if (!heroImg) {
        heroImg = findPaintingImg();
        startImgDecode(heroImg);
      }
      checkReady();
    });
  }

  checkReady();

  return { skip, dispose };
}
