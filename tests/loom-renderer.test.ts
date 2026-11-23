import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { LoomScene } from '@/components/intro/loom/run';
import { loomClock } from '@/components/intro/loom/timeline';
import {
  buildLoomFrameGeometryData,
  createLoomRenderer,
  createPerfBudget,
  strandBuffers,
} from '@/components/intro/loom/renderer';
import { STRAND_LOOK } from '@/components/intro/loom/strand-look';
import {
  coverFragment,
  dustFragment,
  dustVertex,
  glowFragment,
  headFragment,
  sparkVertex,
  strandFragment,
  strandVertex,
} from '@/components/intro/loom/shaders';

const glMockState = vi.hoisted(() => ({
  enabled: false,
  ctorCalls: 0,
  renderCalls: 0,
  disposeCalls: 0,
  forceContextLossCalls: 0,
  lifecycleOrder: [] as string[],
}));

vi.mock('three', async (original) => {
  const actual = await original<typeof import('three')>();
  class MockWebGLRenderer {
    setClearColor = vi.fn();
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    autoClear = true;
    render = vi.fn(() => { glMockState.renderCalls++; });
    forceContextLoss = vi.fn(() => {
      glMockState.forceContextLossCalls++;
      glMockState.lifecycleOrder.push('forceContextLoss');
    });
    dispose = vi.fn(() => {
      glMockState.disposeCalls++;
      glMockState.lifecycleOrder.push('dispose');
    });
    constructor(opts?: { canvas?: HTMLCanvasElement }) {
      glMockState.ctorCalls++;
      if (!glMockState.enabled) {
        if (!opts?.canvas?.getContext?.('webgl2') && !opts?.canvas?.getContext?.('webgl')) {
          throw new Error('No WebGL');
        }
      }
    }
  }
  return {
    ...actual,
    WebGLRenderer: MockWebGLRenderer,
  };
});

afterEach(() => {
  glMockState.enabled = false;
  glMockState.ctorCalls = 0;
  glMockState.renderCalls = 0;
  glMockState.disposeCalls = 0;
  glMockState.forceContextLossCalls = 0;
  glMockState.lifecycleOrder.length = 0;
  vi.unstubAllGlobals();
});

function makeTimedPath(pts: [number, number][], kinds: number[], tt: number[]) {
  const flat = new Float32Array(pts.length * 2);
  for (let i = 0; i < pts.length; i++) {
    flat[2 * i] = pts[i][0];
    flat[2 * i + 1] = pts[i][1];
  }
  return {
    pts: flat,
    kinds: Uint8Array.from(kinds),
    tt: Float32Array.from(tt),
  };
}

function sceneFixture(): LoomScene {
  return {
    w: 390,
    h: 844,
    dpr: 2,
    moon: { x: 189, y: 367, r: 38 },
    painting: null,
    strands: [
      {
        name: 'trang',
        ta: 2.15,
        tb: 4.75,
        main: makeTimedPath(
          [[190, 70], [190, 320], [189, 329], [220, 367], [189, 405]],
          [0, 1, 2, 2],
          [2.15, 2.35, 2.5, 3.6, 4.75],
        ),
        children: [
          makeTimedPath([[220, 367], [228, 372], [234, 380]], [2, 2], [3.6, 3.7, 3.8]),
        ],
      },
      {
        name: 'bang',
        ta: 2.36,
        tb: 5.7,
        main: makeTimedPath(
          [[80, 70], [80, 140], [80, 152], [338, 152], [338, 331]],
          [0, 1, 2, 2],
          [2.36, 2.56, 2.7, 4.2, 5.7],
        ),
        children: [
          makeTimedPath([[120, 180], [160, 180]], [2], [3.1, 3.35]),
          makeTimedPath([[120, 210], [170, 210]], [2], [3.4, 3.65]),
        ],
      },
    ],
    weave: {
      gw: 10,
      gh: 10,
      cell: 40,
      T: new Float32Array(100).fill(5.8),
      D: new Float32Array(100).fill(10),
    },
    ribbonPath: null,
  };
}

function segmentCount(scene: LoomScene): number {
  let count = 0;
  for (const s of scene.strands) {
    count += s.main.kinds.length;
    for (const c of s.children) count += c.kinds.length;
  }
  return count;
}

function isNonDecreasingPerStrand(times: Float32Array, ids: Float32Array): boolean {
  const lastStart = new Map<number, number>();
  for (let i = 0; i + 1 < times.length; i += 2) {
    const t0 = times[i];
    const t1 = times[i + 1];
    const id = ids[i];
    if (ids[i + 1] !== id) return false;
    if (t1 < t0 - 1e-6) return false;
    const prev = lastStart.get(id);
    if (prev !== undefined && t0 < prev - 1e-6) return false;
    lastStart.set(id, t0);
  }
  return true;
}

describe('loom renderer geometry and lifecycle', () => {
  it('uploads every segment once, children flagged, times rising along each strand', () => {
    const fixture = sceneFixture();
    const b = strandBuffers(fixture);
    expect(b.positions.length / 4).toBe(segmentCount(fixture));
    expect(b.times.length).toBe(segmentCount(fixture) * 2);
    expect(b.ids.length).toBe(segmentCount(fixture) * 2);
    expect(b.kinds.length).toBe(segmentCount(fixture) * 2);
    expect(b.child.length).toBe(segmentCount(fixture) * 2);
    expect(isNonDecreasingPerStrand(b.times, b.ids)).toBe(true);
    expect(b.child.some((c) => c === 1)).toBe(true);
    expect(b.child.some((c) => c === 0)).toBe(true);
  });

  it('keeps the loom beam strictly inside or at the posts (no cross overhang)', () => {
    for (const [w, h] of [[375, 812], [1440, 900]] as const) {
      const xL = 0.075 * w;
      const xR = 0.925 * w;
      const frame = buildLoomFrameGeometryData({ w, h, headerBottom: 56, tabTop: h - 74 });
      expect(frame.beamMinX).toBeGreaterThanOrEqual(xL - 0.01);
      expect(frame.beamMaxX).toBeLessThanOrEqual(xR + 0.01);
      expect(frame.barMinX).toBeGreaterThan(xL);
      expect(frame.barMaxX).toBeLessThan(xR);
      expect(frame.threadCount).toBeGreaterThanOrEqual(17);
      expect(frame.threadCount).toBeLessThanOrEqual(33);
    }
  });

  it('drops dust first, then sparks, then shards, and never drops lines when frames exceed 34 ms (spec 9c)', () => {
    const budget = createPerfBudget();
    expect(budget.dust).toBe(true);
    expect(budget.sparks).toBe(true);
    expect(budget.shards).toBe(true);
    for (let i = 0; i < 6; i++) budget.record(40, 0.016);
    expect(budget.dust).toBe(false);
    expect(budget.sparks).toBe(true);
    for (let i = 0; i < 6; i++) budget.record(40, 0.016);
    expect(budget.sparks).toBe(false);
    expect(budget.shards).toBe(true);
    for (let i = 0; i < 6; i++) budget.record(40, 0.016);
    expect(budget.sparks).toBe(false);
    expect(budget.shards).toBe(false);
    // Discontinuous seeks (|dt| > 0.2) do not trigger false degradation
    const fresh = createPerfBudget();
    for (let i = 0; i < 10; i++) fresh.record(80, 1.0);
    expect(fresh.sparks).toBe(true);
    expect(fresh.shards).toBe(true);
  });

  it('returns null without WebGL', () => {
    const fakeCanvas = {
      getContext: vi.fn(() => null),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as HTMLCanvasElement;
    expect(createLoomRenderer(fakeCanvas)).toBeNull();
  });

  it('never opens a throwaway WebGL context before the real renderer (iPhone context churn, 23/11)', () => {
    glMockState.enabled = true;
    const probed: string[] = [];
    vi.stubGlobal('document', {
      createElement: vi.fn(() => ({
        getContext: (kind: string) => { probed.push(kind); return null; },
      })),
    });
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const renderer = createLoomRenderer(canvas);
    expect(probed.filter((kind) => /webgl/.test(kind))).toEqual([]);
    expect(glMockState.ctorCalls).toBe(1);
    renderer?.dispose();
  });

  it('marks lost() true on webglcontextlost and disposes every GL resource', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const geoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matDispose = vi.spyOn(THREE.ShaderMaterial.prototype, 'dispose');
    const texDispose = vi.spyOn(THREE.Texture.prototype, 'dispose');

    const renderer = createLoomRenderer(canvas)!;
    expect(renderer).not.toBeNull();
    expect(renderer.lost()).toBe(false);

    renderer.layout(sceneFixture());
    const afterLayout = glMockState.renderCalls;
    renderer.frame(3.2, loomClock(3.2));
    expect(glMockState.renderCalls).toBe(afterLayout + 1);

    const lostEvent = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(lostEvent);
    expect(lostEvent.defaultPrevented).toBe(true);
    expect(renderer.lost()).toBe(true);

    // No further renders after context loss
    renderer.frame(3.5, loomClock(3.5));
    expect(glMockState.renderCalls).toBe(afterLayout + 1);

    renderer.dispose();
    expect(glMockState.disposeCalls).toBe(1);
    expect(geoDispose.mock.calls.length).toBeGreaterThanOrEqual(7);
    expect(matDispose.mock.calls.length).toBeGreaterThanOrEqual(8);
    expect(texDispose.mock.calls.length).toBeGreaterThanOrEqual(2);

    geoDispose.mockRestore();
    matDispose.mockRestore();
    texDispose.mockRestore();
  });

  it('lights the moon through its own window in a moonlit sky that shows no shape of the painting before its strand', () => {
    expect(coverFragment).toContain('uPaintTex');
    expect(coverFragment).toContain('sampleWeave');
    expect(coverFragment).toContain('uStageRect');
    expect(coverFragment).toContain('uInkTex');
    // One-source rule: coverFragment does not split moon rendering on occluded vs unoccluded cells
    expect(coverFragment).not.toContain('if (occluded > 0.5)');
    // The sky around the moon (out to 3.4 r) depends on the distance alone, so no head, arch or thorn shows in it
    // before its strand passes (spec §9a): no painted sky behind the heads, no ink-masked painting in the annulus.
    expect(coverFragment).toMatch(/smoothstep\s*\(\s*0\.94\s*,\s*[23]\.\d+/);
    expect(coverFragment).toContain('moonSkyLum(md)');
    // With the painting's sky map (moon-sky.ts) the sky matches the painting around the heads; by distance is the fallback.
    expect(coverFragment).toContain('uSkyTex');
    expect(coverFragment).toContain('uHasSky');
    expect(coverFragment).not.toContain('headSkyPass');
    expect(coverFragment).not.toContain('sampleAnnulusSharpInk');
    // The disc feathers from 0.88 r into the sky, and paints the moon over the thorn branch until the branch's cells open.
    expect(coverFragment).toContain('smoothstep(0.88, 1.00, md)');
    expect(coverFragment).toContain('branchInk(pUv)');
    // Moon aura in glowFragment stays outside the interior disc so overlay moon luminance matches the DOM moon
    // and is masked by coverAlpha = 1.0 - open so once a board cell's T arrives, nothing of the moon window draws over the board
    expect(glowFragment).toContain('smoothstep(0.94, 1.12, md)');
    expect(glowFragment).toContain('1.0 - open');
  });

  it('STRAND_LOOK matches spec 9c', () => {
    // (a) Twisted plies
    expect(STRAND_LOOK.plies.mainCount).toBe(3);
    expect(STRAND_LOOK.plies.childCount).toBe(2);
    expect(STRAND_LOOK.plies.mainPaintHalfW).toBe(4.5);
    expect(STRAND_LOOK.plies.mainDomHalfW).toBe(4.0);
    expect(STRAND_LOOK.plies.mainAirHalfW).toBe(2.4);
    expect(STRAND_LOOK.plies.childHalfW).toBe(2.6);
    expect(STRAND_LOOK.plies.twistPeriodPx).toBe(9);
    expect(STRAND_LOOK.plies.twistSpeed).toBe(3.0);
    expect(STRAND_LOOK.plies.offsetFrac).toBe(0.38);
    expect(STRAND_LOOK.plies.mainSigma).toBe(0.55);
    expect(STRAND_LOOK.plies.childSigma).toBe(0.45);
    expect(STRAND_LOOK.plies.depthBase).toBe(0.55);
    expect(STRAND_LOOK.plies.depthAmp).toBe(0.45);
    expect(STRAND_LOOK.plies.haloRadiusPx).toBe(4.5);
    expect(STRAND_LOOK.plies.haloAlpha).toBeLessThanOrEqual(0.14);

    // (b) Glitter dust
    expect(STRAND_LOOK.dust.spacingPx).toBe(6);
    expect(STRAND_LOOK.dust.maxPerStrandPerSec).toBe(40);
    expect(STRAND_LOOK.dust.maxSpeedPx).toBeLessThanOrEqual(12);
    expect(STRAND_LOOK.dust.gravityPx).toBe(26);
    expect(STRAND_LOOK.dust.lifeMin).toBe(1.1);
    expect(STRAND_LOOK.dust.lifeMax).toBe(1.8);
    expect(STRAND_LOOK.dust.sizeMinPx).toBe(1.0);
    expect(STRAND_LOOK.dust.sizeMaxPx).toBe(2.2);
    expect(STRAND_LOOK.dust.alphaPow).toBe(1.6);
    expect(STRAND_LOOK.dust.twinkleBase).toBe(0.55);
    expect(STRAND_LOOK.dust.twinkleAmp).toBe(0.45);
    expect(STRAND_LOOK.dust.twinkleFreqMin).toBe(9);
    expect(STRAND_LOOK.dust.twinkleFreqMax).toBe(15);
    expect(STRAND_LOOK.dust.capMobile).toBe(1800);
    expect(STRAND_LOOK.dust.capDesktop).toBe(2400);

    // (c) Bead head with sparks
    expect(STRAND_LOOK.head.mainPaintCoreRadiusPx).toBe(2.2);
    expect(STRAND_LOOK.head.mainDomCoreRadiusPx).toBe(2.6);
    expect(STRAND_LOOK.head.mainCoronaRadiusPx).toBe(9);
    expect(STRAND_LOOK.head.mainCoronaAlpha).toBeLessThanOrEqual(0.35);
    expect(STRAND_LOOK.head.breatheMin).toBe(0.9);
    expect(STRAND_LOOK.head.breatheMax).toBe(1.0);
    expect(STRAND_LOOK.head.breatheHz).toBe(6);
    expect(STRAND_LOOK.head.childCoreRadiusPx).toBe(1.2);
    expect(STRAND_LOOK.head.childCoronaRadiusPx).toBe(4);
    expect(STRAND_LOOK.sparks.rateMinPerSec).toBe(10);
    expect(STRAND_LOOK.sparks.rateMaxPerSec).toBe(14);
    expect(STRAND_LOOK.sparks.speedMinPx).toBe(30);
    expect(STRAND_LOOK.sparks.speedMaxPx).toBe(70);
    expect(STRAND_LOOK.sparks.coneHalfDeg).toBe(70);
    expect(STRAND_LOOK.sparks.gravityPx).toBe(30);
    expect(STRAND_LOOK.sparks.lifeMin).toBe(0.25);
    expect(STRAND_LOOK.sparks.lifeMax).toBe(0.5);
    expect(STRAND_LOOK.sparks.sizeMinPx).toBe(1.0);
    expect(STRAND_LOOK.sparks.sizeMaxPx).toBe(1.6);

    // (d) Cooling trail
    expect(STRAND_LOOK.trail.mainSpan).toBe(2.4);
    expect(STRAND_LOOK.trail.childSpan).toBe(1.4);
    expect(STRAND_LOOK.trail.smallSpan).toBe(1.2);
    expect(STRAND_LOOK.trail.colorWhite).toEqual([0.97, 0.98, 1.0]);
    expect(STRAND_LOOK.trail.colorInk).toEqual([0.42, 0.47, 0.56]);
    expect(STRAND_LOOK.trail.tSilver).toBe(0.5);
    expect(STRAND_LOOK.trail.tInk).toBe(1.6);
    expect(STRAND_LOOK.trail.lumHead).toBe(0.95);
    expect(STRAND_LOOK.trail.lumSilver).toBe(0.45);
    expect(STRAND_LOOK.trail.lumInk).toBe(0.18);
    expect(STRAND_LOOK.trail.lumEnd).toBe(0);
  });

  it('strand shaders are built from STRAND_LOOK', () => {
    expect(strandVertex).toContain(STRAND_LOOK.plies.mainPaintHalfW.toFixed(1));
    expect(strandVertex).toContain(STRAND_LOOK.plies.mainDomHalfW.toFixed(1));
    expect(strandVertex).toContain(STRAND_LOOK.plies.mainAirHalfW.toFixed(1));
    expect(strandVertex).toContain(STRAND_LOOK.plies.childHalfW.toFixed(1));
    expect(strandFragment).toContain(String(STRAND_LOOK.plies.offsetFrac));
    expect(strandFragment).toContain(String(STRAND_LOOK.plies.mainSigma));
    expect(strandFragment).toContain(String(STRAND_LOOK.plies.childSigma));
    expect(strandFragment).toContain(String(STRAND_LOOK.plies.haloAlpha));
    expect(strandFragment).toContain(String(STRAND_LOOK.trail.mainSpan));
    expect(strandFragment).toContain(String(STRAND_LOOK.trail.childSpan));
    expect(strandFragment).toContain(String(STRAND_LOOK.trail.smallSpan));
    expect(strandFragment).toContain(String(STRAND_LOOK.trail.lumHead));
    expect(strandFragment).toContain(String(STRAND_LOOK.trail.lumSilver));
    expect(strandFragment).toContain(String(STRAND_LOOK.trail.lumInk));
    expect(strandFragment).toContain(`${STRAND_LOOK.trail.colorInk[0]}, ${STRAND_LOOK.trail.colorInk[1]}, ${STRAND_LOOK.trail.colorInk[2]}`);
    expect(dustVertex).toContain(STRAND_LOOK.dust.gravityPx.toFixed(1));
    expect(dustVertex).toContain(String(STRAND_LOOK.dust.alphaPow));
    expect(dustVertex).toContain(String(STRAND_LOOK.dust.twinkleBase));
    expect(dustFragment).toContain('vTwinkle');
    expect(sparkVertex).toContain(STRAND_LOOK.sparks.gravityPx.toFixed(1));
    expect(sparkVertex).toContain(STRAND_LOOK.sparks.sizeMaxPx.toFixed(1));
    // Bead head shader must be strictly round (no cross/rays/angular spikes)
    expect(headFragment).toContain('length(gl_PointCoord - 0.5)');
    expect(headFragment).not.toContain('atan(');
  });

  it('dust is capped at 1800 particles on a 390 px layout', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const addSpy = vi.spyOn(THREE.Scene.prototype, 'add');
    const renderer = createLoomRenderer(canvas)!;

    // Build a dense 390 px fixture whose 7 main strands travel far enough to exceed 1800 uncapped dust particles
    const makeDensePath = (y0: number, ta: number, tb: number) => {
      const pts: [number, number][] = [];
      const kinds: number[] = [];
      const tt: number[] = [];
      const steps = 80;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        pts.push([20 + (i % 2 ? 350 : 0), y0 + u * 200]);
        tt.push(ta + u * (tb - ta));
        if (i < steps) kinds.push(2);
      }
      return makeTimedPath(pts, kinds, tt);
    };

    const mobileFixture = sceneFixture();
    mobileFixture.w = 390;
    mobileFixture.h = 844;
    mobileFixture.strands = (['trang', 'nang', 'chang', 'bang', 'trai', 'phai', 'ten'] as const).map((name, idx) => ({
      name,
      ta: 2.15 + idx * 0.07,
      tb: 5.5 + idx * 0.05,
      main: makeDensePath(100 + idx * 40, 2.15 + idx * 0.07, 5.5 + idx * 0.05),
      children: [],
    }));
    // Add a few more main-length strides so raw candidates exceed 2400 for desktop cap test too
    for (const s of mobileFixture.strands) {
      s.tb += 7.0;
      s.main = makeDensePath(120, s.ta, s.tb);
    }

    renderer.layout(mobileFixture);
    const dustObj = addSpy.mock.calls
      .map((c) => c[0])
      .find((obj: any) => obj?.isPoints && obj?.geometry?.getAttribute?.('aFreq')) as THREE.Points | undefined;
    expect(dustObj).toBeTruthy();
    const dParams = dustObj!.geometry.getAttribute('aParams').array as Float32Array;
    const dVel = dustObj!.geometry.getAttribute('aVel').array as Float32Array;
    const dFreq = dustObj!.geometry.getAttribute('aFreq').array as Float32Array;
    const mobCount = dParams.length / 4;
    expect(mobCount).toBeGreaterThan(0);
    expect(mobCount).toBeLessThanOrEqual(1800);
    for (let i = 0; i < mobCount; i++) {
      const life = dParams[i * 4 + 1];
      const sz = dParams[i * 4 + 2];
      const sp = Math.hypot(dVel[i * 2], dVel[i * 2 + 1]);
      expect(life).toBeGreaterThanOrEqual(STRAND_LOOK.dust.lifeMin - 1e-5);
      expect(life).toBeLessThanOrEqual(STRAND_LOOK.dust.lifeMax + 1e-5);
      expect(sz).toBeGreaterThanOrEqual(STRAND_LOOK.dust.sizeMinPx - 1e-5);
      expect(sz).toBeLessThanOrEqual(STRAND_LOOK.dust.sizeMaxPx + 1e-5);
      expect(sp).toBeLessThanOrEqual(STRAND_LOOK.dust.maxSpeedPx + 1e-5);
      expect(dFreq[i]).toBeGreaterThanOrEqual(STRAND_LOOK.dust.twinkleFreqMin - 1e-5);
      expect(dFreq[i]).toBeLessThanOrEqual(STRAND_LOOK.dust.twinkleFreqMax + 1e-5);
    }

    // Desktop layout (1440 px) allows up to 2400 particles
    addSpy.mockClear();
    const deskFixture = { ...mobileFixture, w: 1440, h: 900 };
    renderer.layout(deskFixture);
    const deskDust = addSpy.mock.calls
      .map((c) => c[0])
      .find((obj: any) => obj?.isPoints && obj?.geometry?.getAttribute?.('aFreq')) as THREE.Points | undefined;
    expect(deskDust).toBeTruthy();
    const deskCount = (deskDust!.geometry.getAttribute('aParams').array as Float32Array).length / 4;
    expect(deskCount).toBeGreaterThan(1800);
    expect(deskCount).toBeLessThanOrEqual(2400);

    renderer.dispose();
    addSpy.mockRestore();
  });

  it('each main head emits 10–14 sparks per beat second, backwards within 70°', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const addSpy = vi.spyOn(THREE.Scene.prototype, 'add');
    const renderer = createLoomRenderer(canvas)!;
    const fixture = sceneFixture();
    renderer.layout(fixture);

    // Find the spark Points object (has aOrigin, aVel, aParams, and no aFreq)
    const sparkObj = addSpy.mock.calls
      .map((c) => c[0])
      .find((obj: any) => obj?.isPoints && obj?.geometry?.getAttribute?.('aOrigin') && !obj?.geometry?.getAttribute?.('aFreq')) as THREE.Points | undefined;
    expect(sparkObj).toBeTruthy();
    const origins = sparkObj!.geometry.getAttribute('aOrigin').array as Float32Array;
    const vels = sparkObj!.geometry.getAttribute('aVel').array as Float32Array;
    const params = sparkObj!.geometry.getAttribute('aParams').array as Float32Array;
    const count = params.length / 3;
    expect(count).toBeGreaterThan(0);

    const sampleMainHead = (path: typeof fixture.strands[number]['main'], t: number) => {
      const { pts, tt } = path;
      let lo = 0;
      for (let i = 0; i < tt.length - 1; i++) {
        if (tt[i] <= t) lo = i;
      }
      const hi = Math.min(tt.length - 1, lo + 1);
      const span = Math.max(1e-5, tt[hi] - tt[lo]);
      const f = Math.min(1, Math.max(0, (t - tt[lo]) / span));
      const dx = pts[2 * hi] - pts[2 * lo];
      const dy = pts[2 * hi + 1] - pts[2 * lo + 1];
      const l = Math.hypot(dx, dy) || 1;
      return { x: pts[2 * lo] + dx * f, y: pts[2 * lo + 1] + dy * f, tx: dx / l, ty: dy / l };
    };

    const minCos = Math.cos((STRAND_LOOK.sparks.coneHalfDeg * Math.PI) / 180) - 1e-4;
    const perStrandCounts = fixture.strands.map(() => 0);

    for (let i = 0; i < count; i++) {
      const ox = origins[i * 2];
      const oy = origins[i * 2 + 1];
      const vx = vels[i * 2];
      const vy = vels[i * 2 + 1];
      const te = params[i * 3];
      const life = params[i * 3 + 1];
      const sz = params[i * 3 + 2];

      const speed = Math.hypot(vx, vy);
      expect(speed).toBeGreaterThanOrEqual(STRAND_LOOK.sparks.speedMinPx - 1e-4);
      expect(speed).toBeLessThanOrEqual(STRAND_LOOK.sparks.speedMaxPx + 1e-4);
      expect(life).toBeGreaterThanOrEqual(STRAND_LOOK.sparks.lifeMin - 1e-5);
      expect(life).toBeLessThanOrEqual(STRAND_LOOK.sparks.lifeMax + 1e-5);
      expect(sz).toBeGreaterThanOrEqual(STRAND_LOOK.sparks.sizeMinPx - 1e-5);
      expect(sz).toBeLessThanOrEqual(STRAND_LOOK.sparks.sizeMaxPx + 1e-5);

      // Match to one of the main heads at time te (proves no child-head sparks too)
      let matched = -1;
      let matchedHead: { tx: number; ty: number } | null = null;
      for (let si = 0; si < fixture.strands.length; si++) {
        const st = fixture.strands[si];
        if (te < st.ta - 1e-4 || te > st.tb + 1e-4) continue;
        const h = sampleMainHead(st.main, te);
        if (Math.hypot(h.x - ox, h.y - oy) < 1.0) {
          matched = si;
          matchedHead = h;
          break;
        }
      }
      expect(matched).toBeGreaterThanOrEqual(0);
      perStrandCounts[matched]++;
      const backDot = ((vx / speed) * -matchedHead!.tx) + ((vy / speed) * -matchedHead!.ty);
      expect(backDot).toBeGreaterThanOrEqual(minCos);
    }

    for (let si = 0; si < fixture.strands.length; si++) {
      const span = fixture.strands[si].tb - fixture.strands[si].ta;
      const rate = perStrandCounts[si] / span;
      expect(rate).toBeGreaterThanOrEqual(STRAND_LOOK.sparks.rateMinPerSec);
      expect(rate).toBeLessThanOrEqual(STRAND_LOOK.sparks.rateMaxPerSec);
    }

    renderer.dispose();
    addSpy.mockRestore();
  });

  it('sharpens painting ink glow with ~2 px distance falloff, no +0.06 base, and caps added light at 0.25', () => {
    expect(glowFragment).toContain('smoothstep(0.35, 0.75, ink)');
    expect(glowFragment).toContain('exp(-D / 2.0)');
    expect(glowFragment).not.toContain('+ 0.06');
    expect(glowFragment).toContain('0.25');
  });

  it('flags small DOM parts (< 32 px) and keeps icon halos non-saturating (max-blend, <= 3 px, <= 0.12 alpha)', () => {
    const fixture = sceneFixture();
    // Add a small 20x20 header icon on dauPhai
    fixture.strands.push({
      name: 'dauPhai',
      ta: 8.59,
      tb: 9.5,
      main: makeTimedPath(
        [[360, 60], [360, 61], [300, 20], [318, 20], [318, 38], [300, 38], [300, 20]],
        [0, 1, 2, 2, 2, 2],
        [8.59, 8.65, 8.75, 8.95, 9.15, 9.35, 9.5],
      ),
      children: [],
    });
    const b = strandBuffers(fixture);
    expect(b.small).toBeDefined();
    expect(b.small.some((v) => v === 1)).toBe(true);
    // Large board outer frame (> 32 px) must NOT be flagged small
    const boardIdx = fixture.strands.findIndex((s) => s.name === 'bang');
    let boardMainNonSmall = false;
    for (let i = 0; i < b.ids.length; i += 2) {
      if (b.ids[i] === boardIdx && b.child[i] === 0 && b.kinds[i] === 2 && b.small[i] === 0) {
        boardMainNonSmall = true;
      }
    }
    expect(boardMainNonSmall).toBe(true);
    expect(strandVertex).toContain('3.0');
    expect(strandFragment).toContain('0.12');
  });

  it('uses max-blending on the strand mesh so overlapping strokes cannot saturate to white', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const addSpy = vi.spyOn(THREE.Scene.prototype, 'add');
    const renderer = createLoomRenderer(canvas)!;
    renderer.layout(sceneFixture());
    const strandMesh = addSpy.mock.calls
      .map((c) => c[0])
      .find((obj: any) => obj?.isMesh && obj?.material?.fragmentShader === strandFragment) as THREE.Mesh | undefined;
    expect(strandMesh).toBeTruthy();
    const mat = strandMesh!.material as THREE.ShaderMaterial;
    expect(mat.blendEquation).toBe(THREE.MaxEquation);
    const coverMesh = addSpy.mock.calls
      .map((c) => c[0])
      .find((obj: any) => obj?.isMesh && obj?.material?.fragmentShader === coverFragment) as THREE.Mesh | undefined;
    const weaveTex = (coverMesh!.material as THREE.ShaderMaterial).uniforms.uWeaveTex.value as THREE.DataTexture;
    expect(weaveTex.format).toBe(THREE.RGFormat);
    expect(weaveTex.type).toBe(THREE.HalfFloatType);
    expect(weaveTex.magFilter).toBe(THREE.LinearFilter);
    renderer.dispose();
    addSpy.mockRestore();
  });

  it('renders cleanly across multiple frames even after Three.js clears attribute updateRanges', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const addSpy = vi.spyOn(THREE.Scene.prototype, 'add');
    const renderer = createLoomRenderer(canvas)!;
    renderer.layout(sceneFixture());

    const objs = addSpy.mock.calls.map((c) => c[0]);
    for (const t of [0.5, 1.2, 2.6, 3.8, 6.2, 9.2]) {
      renderer.frame(t, loomClock(t));
      // Simulate Three.js WebGLAttributes clearing updateRanges after each GPU upload
      for (const obj of objs) {
        const attrs = (obj as { geometry?: THREE.BufferGeometry })?.geometry?.attributes;
        if (!attrs) continue;
        for (const attr of Object.values(attrs) as THREE.BufferAttribute[]) {
          attr.clearUpdateRanges?.();
        }
      }
    }
    renderer.dispose();
    addSpy.mockRestore();
  });

  it('the strand gate covers the 2.4 s cooling trail and dust lives', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const addSpy = vi.spyOn(THREE.Scene.prototype, 'add');
    const renderer = createLoomRenderer(canvas)!;

    // Build segments across painting, large DOM, and small-part DOM strands whose cooling trails end at known times:
    // - painting main drawn segment ending at t1 = 4.75 -> cools for 2.4 s -> ends at 7.15 s
    // - large DOM main drawn segment ('bang') ending at t1 = 5.70 -> cools for 2.4 s -> ends at 8.10 s
    // - small 16 px child drawn segment ending at t1 = 3.20 -> extends laid glow to 1.2 s -> ends at 4.40 s
    const fixture = sceneFixture();
    fixture.strands = [
      {
        name: 'trang',
        ta: 2.15,
        tb: 4.75,
        main: makeTimedPath([[190, 70], [190, 320], [189, 405]], [0, 2], [2.15, 2.5, 4.75]),
        children: [],
      },
      {
        name: 'bang',
        ta: 2.36,
        tb: 5.7,
        main: makeTimedPath([[80, 152], [338, 152], [338, 331]], [2, 2], [2.36, 4.2, 5.7]),
        children: [
          makeTimedPath([[120, 180], [136, 180]], [2], [2.9, 3.2]),
        ],
      },
    ];
    renderer.layout(fixture);

    const added = addSpy.mock.calls.map((c) => c[0]);
    const strandMesh = added.find((obj: any) => obj?.isMesh && obj?.material?.fragmentShader === strandFragment) as THREE.Mesh | undefined;
    const dustPoints = added.find((obj: any) => obj?.isPoints && obj?.geometry?.getAttribute?.('aFreq')) as THREE.Points | undefined;
    const sparkPoints = added.find((obj: any) => obj?.isPoints && obj?.geometry?.getAttribute?.('aOrigin') && !obj?.geometry?.getAttribute?.('aFreq')) as THREE.Points | undefined;
    expect(strandMesh).toBeTruthy();
    expect(dustPoints).toBeTruthy();
    expect(sparkPoints).toBeTruthy();

    // Known last visible time for the bang main cooling trail: 5.70 + 2.40 = 8.10 s
    const expectedLastVisible = 5.7 + STRAND_LOOK.trail.mainSpan;
    for (const t of [3.5, 5.75, 6.85, 7.5, expectedLastVisible - 0.01]) {
      renderer.frame(t, loomClock(t));
      expect(strandMesh!.visible).toBe(true);
    }

    // Past the 2.4 s cooling trail and before dauTrai[0] (8.55 s), the strand mesh hides cleanly
    renderer.frame(expectedLastVisible + 0.05, loomClock(expectedLastVisible + 0.05));
    expect(strandMesh!.visible).toBe(false);

    // Re-shows at LOOM.strands.dauTrai[0] (8.55 s)
    renderer.frame(8.55, loomClock(8.55));
    expect(strandMesh!.visible).toBe(true);

    // Dust gate covers the full life of every emitted dust particle
    const dParams = dustPoints!.geometry.getAttribute('aParams').array as Float32Array;
    let maxDustEnd = 0;
    for (let i = 0; i < dParams.length; i += 4) {
      const end = dParams[i] + dParams[i + 1];
      if (end > maxDustEnd) maxDustEnd = end;
    }
    expect(maxDustEnd).toBeGreaterThan(5.7 + STRAND_LOOK.dust.lifeMin - 0.2);
    renderer.frame(maxDustEnd - 0.01, loomClock(maxDustEnd - 0.01));
    expect(dustPoints!.visible).toBe(true);
    renderer.frame(maxDustEnd + 0.05, loomClock(maxDustEnd + 0.05));
    expect(dustPoints!.visible).toBe(false);

    // Spark gate covers the full life of every emitted spark
    const sParams = sparkPoints!.geometry.getAttribute('aParams').array as Float32Array;
    let maxSparkEnd = 0;
    for (let i = 0; i < sParams.length; i += 3) {
      const end = sParams[i] + sParams[i + 1];
      if (end > maxSparkEnd) maxSparkEnd = end;
    }
    renderer.frame(maxSparkEnd - 0.01, loomClock(maxSparkEnd - 0.01));
    expect(sparkPoints!.visible).toBe(true);

    renderer.dispose();
    addSpy.mockRestore();
  });

  it('hoists addDynSeg and addHead outside frame() so frame() allocates no per-frame closures', () => {
    const src = readFileSync('src/components/intro/loom/renderer.ts', 'utf8');
    const frameIdx = src.indexOf('const frame = (t: number, clock: LoomClock) => {');
    const disposeIdx = src.indexOf('const dispose = () => {', frameIdx);
    expect(frameIdx).toBeGreaterThan(0);
    expect(disposeIdx).toBeGreaterThan(frameIdx);
    const frameBody = src.slice(frameIdx, disposeIdx);
    expect(frameBody).not.toMatch(/\b(?:const|let|var|function)\s+addDynSeg\b/);
    expect(frameBody).not.toMatch(/\b(?:const|let|var|function)\s+addHead\b/);
    expect(src.slice(0, frameIdx)).toMatch(/\b(?:const|function)\s+addDynSeg\b/);
    expect(src.slice(0, frameIdx)).toMatch(/\b(?:const|function)\s+addHead\b/);

    // Verify dynamic segments and heads still populate across frames after hoisting.
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const addSpy = vi.spyOn(THREE.Scene.prototype, 'add');
    const renderer = createLoomRenderer(canvas)!;
    renderer.layout(sceneFixture());
    const added = addSpy.mock.calls.map((c) => c[0]);
    const dynMesh = added.find((obj: any) => obj?.isMesh && obj?.geometry?.getAttribute?.('aSideAlpha')) as THREE.Mesh | undefined;
    const headPts = added.find((obj: any) => obj?.isPoints && obj?.geometry?.getAttribute?.('aHead')) as THREE.Points | undefined;
    expect(dynMesh).toBeTruthy();
    expect(headPts).toBeTruthy();
    renderer.frame(3.2, loomClock(3.2));
    expect(dynMesh!.geometry.drawRange.count).toBeGreaterThan(0);
    expect(headPts!.geometry.drawRange.count).toBeGreaterThan(0);
    renderer.dispose();
    addSpy.mockRestore();
  });

  it('calls forceContextLoss() before dispose() so replays cannot hit the WebGL context cap', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const renderer = createLoomRenderer(canvas)!;
    renderer.layout(sceneFixture());
    renderer.dispose();
    expect(glMockState.forceContextLossCalls).toBe(1);
    expect(glMockState.disposeCalls).toBe(1);
    expect(glMockState.lifecycleOrder).toEqual(['forceContextLoss', 'dispose']);
  });
});
