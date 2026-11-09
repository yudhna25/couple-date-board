import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildStrip, layoutRibbonText } from '@/lib/silk-ribbon';
import { shouldUseSilk } from '@/components/silk/useSilkSupport';
import { WORLD_PACKS } from '@/worlds';
import { contrastRatio } from '@/lib/theme';
import type { SilkMaterial } from '@/worlds/types';
import { readFileSync } from 'node:fs';
import { renderTemplate } from '../scripts/world-scaffold.mjs';

describe('silk strip', () => {
  const path: [number, number, number][] = [[0, 0, 0], [5, 2, 1], [10, 0, 3]];
  it('builds an indexed strip with two vertices per station and monotonic length UVs', () => {
    const strip = buildStrip(path, { width: 2, twist: 1, segments: 40 });
    expect(strip.positions).toHaveLength(246);
    expect(strip.normals).toHaveLength(246);
    expect(strip.uvs).toHaveLength(164);
    expect(strip.indices).toHaveLength(240);
    expect(Math.max(...strip.indices)).toBe(81);
    for (let i = 0; i <= 40; i++) {
      expect(strip.uvs[i * 4]).toBeGreaterThanOrEqual(i ? strip.uvs[(i - 1) * 4] : 0);
      expect(strip.uvs[i * 4 + 1]).toBe(0);
      expect(strip.uvs[i * 4 + 3]).toBe(1);
      const a = strip.positions.slice(i * 6, i * 6 + 3);
      const b = strip.positions.slice(i * 6 + 3, i * 6 + 6);
      expect(Math.hypot(...a.map((v, k) => v - b[k]))).toBeCloseTo(2, 5);
    }
    expect(strip.uvs[160]).toBe(1);
  });
  it('keeps normals finite and unit length through bends and repeated points', () => {
    for (const points of [path, [[0, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 10, 0]]] as typeof path[]) {
      const { normals } = buildStrip(points, { width: 2, twist: Math.PI, segments: 30 });
      for (let i = 0; i < normals.length; i += 3) {
        expect(Math.hypot(...normals.slice(i, i + 3))).toBeCloseTo(1, 5);
      }
    }
  });
  it('rotates a straight strip normal by the requested total twist', () => {
    const { normals } = buildStrip([[0, 0, 0], [10, 0, 0]], { width: 2, twist: Math.PI / 2, segments: 20 });
    expect([...normals.slice(0, 3)]).toEqual([0, 0, 1]);
    expect(normals[120]).toBeCloseTo(0);
    expect(normals[121]).toBeCloseTo(-1);
    expect(normals[122]).toBeCloseTo(0);
  });
  it('caps the phone mesh budget and rejects invalid geometry inputs', () => {
    expect(buildStrip(path, { width: 1, twist: 0, segments: 400 }).positions.length).toBe(966);
    expect(() => buildStrip([], { width: 1, twist: 0, segments: 10 })).toThrow();
    expect(() => buildStrip(path, { width: 0, twist: 0, segments: 10 })).toThrow();
    expect(() => buildStrip(path, { width: 1, twist: NaN, segments: 10 })).toThrow();
  });
});

describe('fabric and printed text', () => {
  it('keeps newly scaffolded worlds usable by the shared silk renderer', async () => {
    const ts = await import('typescript');
    const source = renderTemplate(readFileSync('scripts/world-template/world.ts.tpl', 'utf8'), 'silk-test');
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
    const exports: Record<string, import('@/worlds/types').WorldPack> = {};
    new Function('exports', outputText)(exports);
    const world = exports.silkTestWorld;
    expect(world.silk).toBeDefined();
    const layout = layoutRibbonText('Thương nhau', () => 400, world.colors, world.silk);
    expect(contrastRatio(layout.ink, layout.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(WORLD_PACKS)('$id declares token-only fabric colours and readable printed ink', (world) => {
    const fabric: SilkMaterial = world.silk;
    expect(fabric).toBeDefined();
    for (const token of [fabric.base, fabric.edge, fabric.stripe].filter(Boolean)) {
      expect(token).toMatch(/^--[a-z][a-z0-9-]*$/);
      expect(world.colors).toHaveProperty(token!);
    }
    const layout = layoutRibbonText('Hẹn nhau qua bốn mùa, thương nhau thêm mỗi ngày', (text) => text.length * 40, world.colors, fabric);
    expect(contrastRatio(layout.ink, layout.surface)).toBeGreaterThanOrEqual(4.5);
    expect(layout.width).toBeLessThanOrEqual(2048);
    expect(layout.fontSize * 0.7).toBeGreaterThan(0);
    expect(layout.textWidth + layout.padding * 2).toBeLessThanOrEqual(layout.width);
  });
  it('uses only custom palette colours and rejects an unreadable monochrome palette', () => {
    const material = WORLD_PACKS[0].silk;
    const colors = { '--hot': '#777777', '--ink': '#111111', '--card': '#eeeeee' };
    const layout = layoutRibbonText('Thương', () => 200, colors, material);
    expect(Object.values(colors)).toContain(layout.ink);
    expect(Object.values(colors)).toContain(layout.surface);
    expect(contrastRatio(layout.ink, layout.surface)).toBeGreaterThanOrEqual(4.5);
    expect(() => layoutRibbonText('Thương', () => 200, { '--hot': '#777777' }, material)).toThrow();
  });
});

describe('silk fallback decision', () => {
  it.each([
    [{ webgl: false, reducedMotion: false }, false],
    [{ webgl: true, reducedMotion: true }, false],
    [{ webgl: true, reducedMotion: false }, true],
    [{ webgl: true, reducedMotion: false, averageFrameMs: 24 }, true],
    [{ webgl: true, reducedMotion: false, averageFrameMs: 24.01 }, false],
  ] as const)('decides for %j', (env, expected) => {
    expect(shouldUseSilk(env)).toBe(expected);
  });
});

// Node has no GPU or DOM. Keep three's real geometry, materials and textures;
// replace only the GPU renderer and browser scheduling/canvas boundaries.
const gpu = vi.hoisted(() => ({ instances: [] as Array<{ render: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn>; forceContextLoss: ReturnType<typeof vi.fn>; setPixelRatio: ReturnType<typeof vi.fn> }> }));
vi.mock('three', async (original) => {
  const actual = await original<typeof import('three')>();
  return { ...actual, WebGLRenderer: class {
    render = vi.fn(); dispose = vi.fn(); forceContextLoss = vi.fn(); setPixelRatio = vi.fn(); setSize = vi.fn();
    constructor() { gpu.instances.push(this); }
  } };
});

describe('silk renderer lifecycle', () => {
  let frames: Map<number, FrameRequestCallback>;
  let serial: number;
  let doc: EventTarget & { hidden: boolean; documentElement: { dataset: { artStyle: string } }; fonts: { ready: Promise<void> }; createElement: ReturnType<typeof vi.fn> };
  let win: EventTarget;
  let visible: IntersectionObserverCallback;
  let mutation: MutationCallback;
  let styles: Record<string, string>;
  let context: { font: string; fillStyle: string; strokeStyle: string; lineWidth: number; textBaseline: string; measureText: ReturnType<typeof vi.fn>; fillText: ReturnType<typeof vi.fn>; strokeText: ReturnType<typeof vi.fn>; clearRect: ReturnType<typeof vi.fn> };
  const tick = (time: number) => { const pending = [...frames.values()]; frames.clear(); pending.forEach((fn) => fn(time)); };
  beforeEach(() => {
    frames = new Map(); serial = 0; gpu.instances.length = 0;
    styles = { ...WORLD_PACKS[0].colors, '--font-display': '"Patrick Hand", cursive' };
    context = { font: '', fillStyle: '', strokeStyle: '', lineWidth: 0, textBaseline: '', measureText: vi.fn((s: string) => ({ width: s.length * 30 })), fillText: vi.fn(), strokeText: vi.fn(), clearRect: vi.fn() };
    doc = Object.assign(new EventTarget(), { hidden: false, documentElement: { dataset: { artStyle: 'illustration' } }, fonts: { ready: Promise.resolve() }, createElement: vi.fn(() => ({ getContext: () => context, width: 0, height: 0 })) });
    win = new EventTarget();
    vi.stubGlobal('document', doc); vi.stubGlobal('window', win);
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (name: string) => styles[name] ?? '' }));
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.set(++serial, fn); return serial; });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    vi.stubGlobal('IntersectionObserver', class { constructor(fn: IntersectionObserverCallback) { visible = fn; } observe() {} disconnect() {} });
    vi.stubGlobal('MutationObserver', class { constructor(fn: MutationCallback) { mutation = fn; } observe() {} disconnect() {} });
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('devicePixelRatio', 3);
    vi.stubGlobal('innerWidth', 375);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });
  afterEach(() => vi.unstubAllGlobals());
  async function start(onFallback = vi.fn()) {
    const { createSilkRenderer } = await import('@/components/silk/silk-renderer');
    const canvas = Object.assign(new EventTarget(), { clientWidth: 375, clientHeight: 200, getBoundingClientRect: () => ({ width: 375, height: 200 }) }) as unknown as HTMLCanvasElement;
    const controller = createSilkRenderer(canvas, { points: [[0, 100, 0], [375, 100, 0]], ribbonText: 'Thương nhau', width: 40, twist: 1, segments: 400, onFallback });
    await Promise.resolve();
    return { controller, canvas };
  }
  it('caps DPR, updates the existing mesh through the handle, and releases every GPU resource', async () => {
    const { controller } = await start();
    tick(0); tick(16);
    const renderer = gpu.instances[0];
    expect(renderer.setPixelRatio).toHaveBeenCalledWith(1.5);
    const scene = renderer.render.mock.calls[0][0] as import('three').Scene;
    const mesh = scene.children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    expect(mesh.geometry.getAttribute('position').count).toBeLessThanOrEqual(322);
    expect(mesh.material.depthWrite).toBe(true);
    controller.setPath([[0, 40, 0], [375, 40, 20]]);
    controller.setProgress(0.5);
    expect(mesh.geometry.getAttribute('position').getY(0)).toBeCloseTo(20);
    expect(mesh.material.uniforms.uProgress.value).toBe(0.5);
    const geometry = vi.spyOn(mesh.geometry, 'dispose');
    const material = vi.spyOn(mesh.material, 'dispose');
    const edgeMaterial = vi.spyOn((scene.children[1] as typeof mesh).material, 'dispose');
    const texture = vi.spyOn(mesh.material.uniforms.uText.value, 'dispose');
    controller.dispose(); controller.dispose();
    expect(geometry).toHaveBeenCalledTimes(1);
    expect(material).toHaveBeenCalledTimes(1);
    expect(edgeMaterial).toHaveBeenCalledTimes(1);
    expect(texture).toHaveBeenCalledTimes(1);
    expect(renderer.dispose).toHaveBeenCalledTimes(1);
    expect(renderer.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
  });
  it('stops scheduling while hidden, offscreen or scrolling, then resumes without counting idle time', async () => {
    const { controller } = await start();
    tick(0);
    doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
    doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(1);
    visible([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(frames.size).toBe(0);
    visible([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    tick(5000); tick(5016);
    expect(frames.size).toBe(1);
    controller.setPaused(true); expect(frames.size).toBe(0);
    controller.setPaused(false); expect(frames.size).toBe(1);
    win.dispatchEvent(new Event('scroll')); expect(frames.size).toBe(0);
    controller.dispose();
  });
  it('falls back once after slow active frames in the first second and after context loss', async () => {
    const fallback = vi.fn();
    const { controller, canvas } = await start(fallback);
    for (let time = 0; time <= 1050; time += 30) tick(time);
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(fallback).toHaveBeenCalledTimes(1);
    controller.dispose();
  });
  it('falls back immediately on context loss without waiting for slow-frame detection', async () => {
    const fallback = vi.fn();
    const { controller, canvas } = await start(fallback);
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(fallback).toHaveBeenCalledOnce();
    expect(frames.size).toBe(0);
    controller.dispose();
  });
  it('keeps fast frames running past the first second and excludes a long hidden interval', async () => {
    const fallback = vi.fn();
    const { controller } = await start(fallback);
    for (let time = 0; time <= 512; time += 16) tick(time);
    doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange'));
    doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange'));
    for (let time = 10000; time <= 10600; time += 16) tick(time);
    expect(fallback).not.toHaveBeenCalled();
    expect(frames.size).toBe(1);
    controller.dispose();
  });
  it('throttles lite idle drawing but draws a new physics path on the next frame', async () => {
    const fallback = vi.fn();
    const { controller } = await start(fallback);
    for (let time = 0; time <= 160; time += 16) tick(time);
    expect(gpu.instances[0].render).toHaveBeenCalledTimes(4);
    controller.setPath([[0, 40, 0], [375, 40, 20]]); tick(176);
    expect(gpu.instances[0].render).toHaveBeenCalledTimes(5);
    expect(fallback).not.toHaveBeenCalled();
    controller.dispose();
  });
  it('uses an additive edge pass only for neon and keeps its fabric nearly transparent', async () => {
    doc.documentElement.dataset.artStyle = 'cyberpunk';
    styles = { ...WORLD_PACKS[2].colors, '--font-display': 'Tektur' };
    const { controller } = await start(); tick(0);
    const scene = gpu.instances[0].render.mock.calls[0][0] as import('three').Scene;
    const mesh = scene.children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    const edges = scene.children[1] as typeof mesh;
    const THREE = await import('three');
    expect(mesh.material.transparent).toBe(true);
    expect(mesh.material.depthWrite).toBe(false);
    expect(edges.visible).toBe(true);
    expect(edges.material.blending).toBe(THREE.AdditiveBlending);
    controller.dispose();
  });
  it('waits for display fonts and refreshes custom colours and pixel filtering after theme mutations', async () => {
    let ready!: () => void;
    doc.fonts.ready = new Promise<void>((resolve) => { ready = resolve; });
    const { controller } = await start();
    expect(context.fillText).not.toHaveBeenCalled();
    ready(); await Promise.resolve(); tick(0);
    expect(context.font).toContain('Patrick Hand');
    expect(context.fillText).toHaveBeenCalledWith('Thương nhau', expect.any(Number), expect.any(Number));
    const scene = gpu.instances[0].render.mock.calls[0][0] as import('three').Scene;
    const mesh = scene.children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    expect(mesh.material.uniforms.uText.value.flipY).toBe(false);
    const old = vi.spyOn(mesh.material.uniforms.uText.value, 'dispose');
    styles = { ...WORLD_PACKS[5].colors, '--hot': '#a12255', '--font-display': 'Tiny5' };
    doc.documentElement.dataset.artStyle = 'pixel';
    mutation([], {} as MutationObserver); await Promise.resolve();
    const THREE = await import('three');
    expect(old).toHaveBeenCalledOnce();
    expect(mesh.material.uniforms.uText.value.magFilter).toBe(THREE.NearestFilter);
    expect(mesh.material.uniforms.uBase.value.getHexString()).toBe('a12255');
    expect(mesh.material.uniforms.uKind.value).toBe(5);
    expect(context.font).toContain('Tiny5');
    controller.dispose();
  });
  it('does not allocate textures after disposal while fonts are pending', async () => {
    let ready!: () => void;
    doc.fonts.ready = new Promise<void>((resolve) => { ready = resolve; });
    const { controller } = await start(); controller.dispose();
    ready(); await Promise.resolve();
    expect(context.fillText).not.toHaveBeenCalled();
  });
});
