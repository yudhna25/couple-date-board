import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { LoomScene } from '@/components/intro/loom/run';
import { loomClock } from '@/components/intro/loom/timeline';
import {
  buildLoomFrameGeometryData,
  createLoomRenderer,
  createPerfBudget,
  strandBuffers,
} from '@/components/intro/loom/renderer';
import { coverFragment, glowFragment, strandFragment, strandVertex } from '@/components/intro/loom/shaders';

const glMockState = vi.hoisted(() => ({
  enabled: false,
  renderCalls: 0,
  disposeCalls: 0,
}));

vi.mock('three', async (original) => {
  const actual = await original<typeof import('three')>();
  class MockWebGLRenderer {
    setClearColor = vi.fn();
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    autoClear = true;
    render = vi.fn(() => { glMockState.renderCalls++; });
    dispose = vi.fn(() => { glMockState.disposeCalls++; });
    constructor(opts?: { canvas?: HTMLCanvasElement }) {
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
  glMockState.renderCalls = 0;
  glMockState.disposeCalls = 0;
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

  it('drops sparks first, then shards, and never drops lines when frames exceed 34 ms', () => {
    const budget = createPerfBudget();
    expect(budget.sparks).toBe(true);
    expect(budget.shards).toBe(true);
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

  it('draws the whole moon and its painted radial glow from one calibrated painting source without an occlusion seam', () => {
    expect(coverFragment).toContain('uPaintTex');
    expect(coverFragment).toContain('sampleWeave');
    expect(coverFragment).toContain('uStageRect');
    expect(coverFragment).toContain('uInkTex');
    // One-source rule: coverFragment does not split moon rendering on occluded vs unoccluded cells
    expect(coverFragment).not.toContain('if (occluded > 0.5)');
    // Soft painted moonlight glow extends past 0.94 r (within the 3.4 r aura) multiplied by 1 - sharpInk so arch/thorn lines stay covered until T
    expect(coverFragment).toMatch(/smoothstep\s*\(\s*0\.94\s*,\s*[23]\.\d+/);
    expect(coverFragment).toContain('1.0 - sharpInk');
    // Rim band (0.94 r to ~1.25 r) is excluded from the ink mask so the moon's bright limb is not treated as a dark ring,
    // and the disc feathers smoothly into the annulus
    expect(coverFragment).toContain('smoothstep(1.18, 1.32, md)');
    expect(coverFragment).toContain('smoothstep(0.88, 1.00, md)');
    // Moon aura in glowFragment stays outside the interior disc so overlay moon luminance matches the DOM moon
    // and is masked by coverAlpha = 1.0 - open so once a board cell's T arrives, nothing of the moon window draws over the board
    expect(glowFragment).toContain('smoothstep(0.94, 1.12, md)');
    expect(glowFragment).toContain('1.0 - open');
  });

  it('trail core is full brightness only near the head', () => {
    // Full-brightness comet head covers only the leading <= 0.15 s (or 24 css px) behind each head,
    // then falls within <= 0.20 s to the silver ink-glow level (<= 0.25) before decaying
    expect(strandFragment).toContain('cometHeadDur');
    expect(strandFragment).toContain('cometFallDur');
    expect(strandFragment).toContain('0.25');
    expect(strandFragment).toContain('0.12');
    expect(strandVertex).toContain('3.0');
  });

  it('caps live sparks at <= 6 per strand head, size <= 1.5 css px, and life <= 0.45 s', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const addSpy = vi.spyOn(THREE.Scene.prototype, 'add');
    const renderer = createLoomRenderer(canvas)!;
    const fixture = sceneFixture();
    renderer.layout(fixture);

    // Find the spark Points object (has aOrigin, aVel, aParams attributes)
    const sparkObj = addSpy.mock.calls
      .map((c) => c[0])
      .find((obj: any) => obj?.isPoints && obj?.geometry?.getAttribute?.('aOrigin')) as THREE.Points | undefined;
    expect(sparkObj).toBeTruthy();
    const params = sparkObj!.geometry.getAttribute('aParams').array as Float32Array;
    const count = params.length / 3;
    expect(count).toBeGreaterThan(0);

    const sparks: { te: number; life: number; sz: number }[] = [];
    for (let i = 0; i < count; i++) {
      const te = params[i * 3];
      const life = params[i * 3 + 1];
      const sz = params[i * 3 + 2];
      expect(life).toBeLessThanOrEqual(0.45 + 1e-6);
      expect(sz).toBeLessThanOrEqual(1.5 + 1e-6);
      sparks.push({ te, life, sz });
    }

    // Check max simultaneous live sparks across the 2 strands in fixture: <= 6 per strand head
    for (let t = 2.0; t <= 6.0; t += 0.02) {
      let live = 0;
      for (const sp of sparks) {
        if (t >= sp.te && t <= sp.te + sp.life) live++;
      }
      expect(live).toBeLessThanOrEqual(fixture.strands.length * 6);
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

  it('strand mesh stays visible until every trail has decayed', () => {
    glMockState.enabled = true;
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const addSpy = vi.spyOn(THREE.Scene.prototype, 'add');
    const renderer = createLoomRenderer(canvas)!;

    // Build segments across painting, large DOM, and small-part DOM strands whose trails end at known times:
    // - painting main drawn segment ending at t1 = 4.75: comet heroDur = 0.22, decaySpan = 0.80 -> ends at 4.75 + 1.02 = 5.77 s
    // - large DOM main drawn segment ('bang') ending at t1 = 5.70: tau = 1.1, settledSpan = tau + 0.57 = 1.67 -> ends at 5.70 + 1.67 = 7.37 s
    // - small 16 px child drawn segment ending at t1 = 3.20: tau = 0.55, settledSpan = 0.55 + 0.27 = 0.82 -> ends at 4.02 s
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

    const strandMesh = addSpy.mock.calls
      .map((c) => c[0])
      .find((obj: any) => obj?.isMesh && obj?.material?.fragmentShader === strandFragment) as THREE.Mesh | undefined;
    expect(strandMesh).toBeTruthy();

    // Known last visible time for the bang main segment: 5.70 + 1.1 + 0.57 = 7.37 s
    const expectedLastVisible = 5.7 + 1.1 + 0.57;
    for (const t of [3.5, 5.75, 6.25, 6.85, expectedLastVisible - 0.01]) {
      renderer.frame(t, loomClock(t));
      expect(strandMesh!.visible).toBe(true);
    }

    // Past the last segment's decay and before dauTrai[0] (8.55 s), the mesh hides cleanly
    renderer.frame(expectedLastVisible + 0.05, loomClock(expectedLastVisible + 0.05));
    expect(strandMesh!.visible).toBe(false);

    // Re-shows at LOOM.strands.dauTrai[0] (8.55 s)
    renderer.frame(8.55, loomClock(8.55));
    expect(strandMesh!.visible).toBe(true);

    renderer.dispose();
    addSpy.mockRestore();
  });
});
