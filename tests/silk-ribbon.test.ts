import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildStrip, fillStrip, layoutRibbonText, ribbonTipAt } from '@/lib/silk-ribbon';
import { shouldUseSilk } from '@/components/silk/useSilkSupport';
import { WORLD_PACKS } from '@/worlds';
import { contrastRatio } from '@/lib/theme';
import type { SilkMaterial } from '@/worlds/types';
import { readFileSync } from 'node:fs';
import { renderTemplate } from '../scripts/world-scaffold.mjs';
import { silkFragment } from '@/components/silk/silk-shaders';

// Execute the scalar GLSL print branch with a coordinate-encoded texture. This
// checks its sampled UV/alpha without a browser, GPU, or duplicate print logic.
function samplePrint(direction: number, sideDirection: number, front = true, normalZ = 1) {
  const branch = silkFragment.slice(silkFragment.indexOf('vec4 print ='), silkFragment.indexOf('gl_FragColor = vec4(mix(lit'));
  const evaluate = new Function('vScreenDirection', 'vScreenSideDirection', 'gl_FrontFacing', 'vNormal', 'vUv', 'uRepeat', 'uOffset', 'uText', 'fract', 'abs', 'smoothstep', 'vec2', 'vec4', 'texture2D',
    `${branch.replace(/\b(?:float|vec4)\s+(\w+)\s*=/g, 'let $1 =')} return print;`);
  return evaluate(direction, sideDirection, front, { z: normalZ }, { x: .125, y: .2 }, 2, .125, null,
    (x: number) => x - Math.floor(x), Math.abs,
    (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); },
    (x: number, y: number) => ({ x, y }), (x: number) => ({ r: x, g: x, b: x, a: x }),
    (_texture: unknown, uv: { x: number; y: number }) => ({ r: uv.x, g: uv.y, b: 0, a: 1 })) as { r: number; g: number; a: number };
}

const stripFills = vi.hoisted(() => vi.fn());
vi.mock('@/lib/silk-ribbon', async original => {
  const actual = await original<typeof import('@/lib/silk-ribbon')>();
  return { ...actual, fillStrip: (...args: Parameters<typeof actual.fillStrip>) => { stripFills(); return actual.fillStrip(...args); } };
});

describe('silk strip', () => {
  const path: [number, number, number][] = [[0, 0, 0], [5, 2, 1], [10, 0, 3]];
  const turn: typeof path = [[0, 0, 0], [100, 0, 0], [150, 50, 0], [100, 100, 0], [0, 100, 0], [-100, 100, 0]];
  it('samples glyph tops toward screen-up on a leftward pass with side up', () => {
    const print = samplePrint(-1, -1);
    expect(print.r).toBe(.625);
    expect(print.g).toBe(.8);
  });
  it.each([
    { name: 'rightward hero with side down: no flips', points: [[0, 0, 0], [100, 0, 0]], phase: 0, tangent: 1, side: 1, printU: .375, printV: .2 },
    { name: 'leftward U-turn with side up: both flips', points: turn, phase: 0, tangent: -1, side: -1, printU: .625, printV: .8 },
    { name: 'leftward half twist with side down: u only', points: turn, phase: Math.PI, tangent: -1, side: 1, printU: .625, printV: .2 },
  ])('orients print for $name', ({ points, phase, tangent, side, printU, printV }) => {
    const strip = fillStrip(points as typeof path, { width: 64, twist: 0, segments: 120, phase });
    expect(strip.screenSideDirections).toHaveLength(242);
    expect(strip.screenDirections[240]).toBeCloseTo(tangent, 5);
    expect(strip.screenSideDirections[240]).toBeCloseTo(side, 5);
    for (let i = 0; i <= 120; i++) {
      const dx = strip.positions[i * 6 + 3] - strip.positions[i * 6];
      const dy = strip.positions[i * 6 + 4] - strip.positions[i * 6 + 1];
      expect(strip.screenSideDirections[i * 2]).toBeCloseTo(dy / Math.hypot(dx, dy), 5);
      expect(strip.screenSideDirections[i * 2 + 1]).toBe(strip.screenSideDirections[i * 2]);
    }
    const print = samplePrint(strip.screenDirections[240], strip.screenSideDirections[240]);
    expect(print.r).toBeCloseTo(printU);
    expect(print.g).toBeCloseTo(printV);
    expect(print.a).toBe(1);
  });
  it('suppresses print through either orientation switch and prints the reverse face upright', () => {
    for (const direction of [-.1, 0, .1]) expect(samplePrint(direction, 1).a).toBe(0);
    for (const side of [-.1, 0, .1]) expect(samplePrint(1, side).a).toBe(0);
    expect(samplePrint(1, .21).a).toBeCloseTo(.5);
    expect(samplePrint(1, -.21).a).toBeCloseTo(.5);
    // The reverse face carries the same upright, unmirrored print as the front.
    const back = samplePrint(-1, -1, false), front = samplePrint(-1, -1, true);
    expect(back.a).toBe(1);
    expect([back.r, back.g]).toEqual([front.r, front.g]);
    expect(samplePrint(1, 1, true, 0).a).toBe(0);
  });
  it('uses zero side direction when the twisted width has no screen projection', () => {
    const strip = fillStrip([[0, 0, 0], [100, 0, 0]], { width: 64, twist: 0, segments: 40, phase: Math.PI / 2 });
    expect(strip.screenSideDirections).toHaveLength(82);
    for (const side of strip.screenSideDirections) expect(side).toBe(0);
  });
  it('fades a projected horizontal side even when the tangent remains diagonal', () => {
    const strip = fillStrip([[0, 0, 0], [100, 100, 100]], { width: 64, twist: 0, segments: 40, phase: Math.PI / 2 });
    expect(strip.screenSideDirections).toHaveLength(82);
    for (let i = 0; i <= 40; i++) {
      expect(strip.screenDirections[i * 2]).toBeCloseTo(Math.SQRT1_2);
      expect(strip.screenSideDirections[i * 2]).toBeCloseTo(0);
      expect(samplePrint(strip.screenDirections[i * 2], strip.screenSideDirections[i * 2]).a).toBe(0);
    }
  });
  it.each([
    {points:[[0,0,0],[100,0,40]],want:1},
    {points:[[100,0,40],[0,0,0]],want:-1},
    {points:[[0,0,0],[0,100,40]],want:0},
    {points:[[0,0,0],[60,80,40]],want:.6},
    {points:[[0,0,0],[0,0,0]],want:0},
  ])('passes the projected horizontal text direction $want to both vertices',({points,want})=>{
    const strip=fillStrip(points as [number,number,number][],{width:64,twist:Math.PI*2.5,segments:40,phase:1.2});
    expect(strip.screenDirections).toHaveLength(82);
    for(const direction of strip.screenDirections)expect(direction).toBeCloseTo(want,5);
  });
  it('changes text direction smoothly through a wrap turnaround using the same buffer',()=>{
    const opts={width:64,twist:0,segments:40};
    const strip=fillStrip([[0,0,0],[100,0,0]],opts);
    const directions=strip.screenDirections;
    fillStrip([[0,0,0],[100,100,0],[0,200,0]],opts,strip);
    expect(strip.screenDirections).toBe(directions);
    expect(directions[0]).toBeGreaterThan(.5);
    expect(directions[40]).toBeCloseTo(0);
    expect(directions[80]).toBeLessThan(-.5);
    for(let i=0;i<=40;i++)expect(directions[i*2]).toBe(directions[i*2+1]);
  });
  it('travels the roll phase while retaining width, centerline and buffer storage', () => {
    const straight: typeof path = [[0, 0, 0], [100, 0, 0]];
    const opts = { width: 64, twist: 2.5 * Math.PI, segments: 120, phase: 0 };
    const strip = fillStrip(straight, opts);
    const positions = strip.positions, normals = strip.normals;
    opts.phase = Math.PI / 2;
    fillStrip(straight, opts, strip);
    expect(strip.positions).toBe(positions); expect(strip.normals).toBe(normals);
    expect(positions[1]).toBeCloseTo(0); expect(positions[2]).toBeCloseTo(-32);
    expect(positions[4]).toBeCloseTo(0); expect(positions[5]).toBeCloseTo(32);
    expect(normals[1]).toBeCloseTo(-1); expect(normals[2]).toBeCloseTo(0);
    for (let i = 0; i <= 120; i++) {
      const at = i * 6;
      expect(Math.hypot(positions[at + 3] - positions[at], positions[at + 4] - positions[at + 1], positions[at + 5] - positions[at + 2])).toBeCloseTo(64, 4);
      expect(positions[at + 1] + positions[at + 4]).toBeCloseTo(0);
      expect(positions[at + 2] + positions[at + 5]).toBeCloseTo(0);
    }
  });
  it('fills consecutive paths without replacing any buffers and matches the pure builder', () => {
    const opts = { width: 2, twist: 1, segments: 160 };
    const first = fillStrip(path, opts);
    const arrays = [first.positions, first.normals, first.uvs, first.indices, first.centers, first.distances, first.screenDirections, first.screenSideDirections];
    const next: typeof path = [[0, 4, 0], [4, 8, 2], [12, 1, 5]];
    const second = fillStrip(next, opts, first);
    expect(second).toBe(first);
    [second.positions, second.normals, second.uvs, second.indices, second.centers, second.distances, second.screenDirections, second.screenSideDirections].forEach((array, i) => expect(array).toBe(arrays[i]));
    const expected = buildStrip(next, opts);
    expect(second.positions).toEqual(expected.positions);
    expect(second.normals).toEqual(expected.normals);
    expect(second.uvs).toEqual(expected.uvs);
    expect(second.indices).toEqual(expected.indices);
    expect(second.totalLength).toBeGreaterThan(12);
  });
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

describe('ribbon tip', () => {
  it('follows the strip centreline by arc length and reuses the output buffer', () => {
    const out = new Float32Array(4);
    const straight: [number, number, number][] = [[0, 0, 0], [100, 0, 0]];
    ribbonTipAt(straight, 0.5, out);
    const half = [...out];
    expect(half[0]).toBeCloseTo(50, 0); expect(Math.abs(half[1])).toBeLessThan(0.5);
    expect(half[2]).toBeCloseTo(1); expect(half[3]).toBeCloseTo(0);
    const buffer = out;
    ribbonTipAt(straight, 0, out);
    expect(out).toBe(buffer);
    expect(out[0]).toBeCloseTo(0); expect(out[1]).toBeCloseTo(0); expect(out[2]).toBeCloseTo(1);
    ribbonTipAt(straight, 1, out);
    expect(out[0]).toBeCloseTo(100); expect(out[1]).toBeCloseTo(0); expect(out[2]).toBeCloseTo(1);
    ribbonTipAt([[0, 0, 0], [0, 100, 0]], 2, out);
    expect(out[1]).toBeCloseTo(100); expect(out[2]).toBeCloseTo(0); expect(out[3]).toBeCloseTo(1);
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
const gpu = vi.hoisted(() => ({ failConstruction: false, instances: [] as Array<{ render: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn>; forceContextLoss: ReturnType<typeof vi.fn>; setPixelRatio: ReturnType<typeof vi.fn> }> }));
vi.mock('three', async (original) => {
  const actual = await original<typeof import('three')>();
  return { ...actual, Mesh: class extends actual.Mesh {
    constructor(...args: ConstructorParameters<typeof actual.Mesh>) {
      super(...args);
      if (gpu.failConstruction) throw new Error('Mesh allocation failed');
    }
  }, WebGLRenderer: class {
    render = vi.fn(); dispose = vi.fn(); forceContextLoss = vi.fn(); setPixelRatio = vi.fn(); setSize = vi.fn();
    getPixelRatio = () => 1.5; capabilities = { getMaxAnisotropy: () => 1 };
    constructor() { gpu.instances.push(this); }
  } };
});

describe('silk renderer lifecycle', () => {
  let frames: Map<number, FrameRequestCallback>;
  let serial: number;
  let doc: EventTarget & { hidden: boolean; documentElement: { dataset: { artStyle: string } }; fonts: { ready: Promise<void>; load: ReturnType<typeof vi.fn> }; createElement: ReturnType<typeof vi.fn> };
  let win: EventTarget;
  let visible: IntersectionObserverCallback;
  let mutation: MutationCallback;
  let styles: Record<string, string>;
  let context: { font: string; fillStyle: string; strokeStyle: string; lineWidth: number; textBaseline: string; measureText: ReturnType<typeof vi.fn>; fillText: ReturnType<typeof vi.fn>; strokeText: ReturnType<typeof vi.fn>; clearRect: ReturnType<typeof vi.fn> };
  const tick = (time: number) => { const pending = [...frames.values()]; frames.clear(); pending.forEach((fn) => fn(time)); };
  beforeEach(() => {
    frames = new Map(); serial = 0; gpu.instances.length = 0; gpu.failConstruction = false;
    styles = { ...WORLD_PACKS[0].colors, '--font-display': '"Patrick Hand", cursive' };
    context = { font: '', fillStyle: '', strokeStyle: '', lineWidth: 0, textBaseline: '', measureText: vi.fn((s: string) => ({ width: s.length * 30 })), fillText: vi.fn(), strokeText: vi.fn(), clearRect: vi.fn() };
    doc = Object.assign(new EventTarget(), { hidden: false, documentElement: { dataset: { artStyle: 'illustration' } }, fonts: { ready: Promise.resolve(), load: vi.fn().mockResolvedValue([]) }, createElement: vi.fn(() => ({ getContext: () => context, width: 0, height: 0 })) });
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
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  async function start(onFallback = vi.fn(), overrides: Partial<import('@/components/silk/silk-renderer').SilkRendererOptions> = {}) {
    const { createSilkRenderer } = await import('@/components/silk/silk-renderer');
    const canvas = Object.assign(new EventTarget(), { clientWidth: 375, clientHeight: 200, getBoundingClientRect: () => ({ width: 375, height: 200 }) }) as unknown as HTMLCanvasElement;
    const controller = createSilkRenderer(canvas, { points: [[0, 100, 0], [375, 100, 0]], ribbonText: 'Thương nhau', width: 40, twist: 1, segments: 400, onFallback, ...overrides });
    for (let i = 0; i < 4; i++) await Promise.resolve();
    return { controller, canvas };
  }
  it('uploads changing screen direction to the shared print shader without replacing the attribute',async()=>{
    const {controller}=await start();tick(0);
    const mesh=gpu.instances[0].render.mock.calls[0][0].children[0] as import('three').Mesh<import('three').BufferGeometry,import('three').ShaderMaterial>;
    const direction=mesh.geometry.getAttribute('screenDirection') as import('three').BufferAttribute;
    expect(direction).toBeDefined();
    expect(direction.itemSize).toBe(1);
    expect(direction.count).toBe(mesh.geometry.getAttribute('position').count);
    expect([...direction.array].every(value=>value===1)).toBe(true);
    const array=direction.array,version=direction.version;
    controller.setPathAndFrame([[375,100,0],[0,100,0]],{phase:0,offset:.3});tick(64);
    expect(mesh.geometry.getAttribute('screenDirection')).toBe(direction);
    expect(direction.array).toBe(array);
    expect([...direction.array].every(value=>value===-1)).toBe(true);
    expect(direction.version).toBeGreaterThan(version);
    controller.dispose();
  });
  it('uploads twisted screen side direction while retaining its buffer and GPU attribute', async () => {
    const { controller } = await start(vi.fn(), { twist: 0 }); tick(0);
    const mesh = gpu.instances[0].render.mock.calls[0][0].children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    const side = mesh.geometry.getAttribute('screenSideDirection') as import('three').BufferAttribute;
    expect(side).toBeDefined();
    expect(side.itemSize).toBe(1);
    expect(side.count).toBe(mesh.geometry.getAttribute('position').count);
    expect([...side.array].every(value => value === 1)).toBe(true);
    const array = side.array, version = side.version;
    controller.setPathAndFrame([[0, 100, 0], [375, 100, 0]], { phase: Math.PI, offset: .3 }); tick(64);
    expect(mesh.geometry.getAttribute('screenSideDirection')).toBe(side);
    expect(side.array).toBe(array);
    expect([...side.array].every(value => value === -1)).toBe(true);
    expect(side.version).toBeGreaterThan(version);
    controller.dispose();
  });
  it('animates folds in reused geometry only during active draw time', async () => {
    const { controller } = await start(vi.fn(), { twist: 2.5 * Math.PI, twistSpeed: 0.2 });
    tick(0);
    const mesh = gpu.instances[0].render.mock.calls[0][0].children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    const positions = mesh.geometry.getAttribute('position');
    const initialZ = positions.getZ(0);
    tick(64);
    expect(positions.getZ(0)).not.toBe(initialZ);
    expect(mesh.geometry.getAttribute('position')).toBe(positions);
    const activeZ = positions.getZ(0);
    controller.setPaused(true); tick(4000); controller.setPaused(false); tick(5000);
    expect(positions.getZ(0)).toBe(activeZ);
    tick(5064); expect(positions.getZ(0)).not.toBe(activeZ);
    controller.dispose();
  });
  it('caps DPR, updates the existing mesh through the handle, and releases every GPU resource', async () => {
    const { controller } = await start();
    tick(0); tick(16);
    const renderer = gpu.instances[0];
    expect(renderer.setPixelRatio).toHaveBeenCalledWith(1.5);
    const scene = renderer.render.mock.calls[0][0] as import('three').Scene;
    const mesh = scene.children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    expect(mesh.geometry.getAttribute('position').count).toBeLessThanOrEqual(322);
    expect(mesh.material.depthWrite).toBe(true);
    const position = mesh.geometry.getAttribute('position');
    const normal = mesh.geometry.getAttribute('normal');
    const uv = mesh.geometry.getAttribute('uv');
    const arrays = [position.array, normal.array, uv.array];
    controller.setPath([[0, 40, 0], [375, 40, 20]]);
    controller.setReveal(0.5);
    expect(mesh.geometry.getAttribute('position').getY(0)).toBeCloseTo(20);
    expect(mesh.material.uniforms.uProgress.value).toBe(0.5);
    expect(mesh.geometry.getAttribute('position')).toBe(position);
    expect(mesh.geometry.getAttribute('normal')).toBe(normal);
    expect(mesh.geometry.getAttribute('uv')).toBe(uv);
    expect(position.array).toBe(arrays[0]);
    expect(normal.array).toBe(arrays[1]);
    expect(uv.array).toBe(arrays[2]);
    expect((position as import('three').BufferAttribute).version).toBeGreaterThan(0);
    expect(mesh.material.uniforms.uRepeat.value).toBeGreaterThan(0);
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
  it('paints an external handoff phase and print offset immediately and resumes from that frame', async () => {
    const { controller } = await start(vi.fn(), { twistSpeed: .22 }); tick(0);
    expect(controller.setFrame).toBeTypeOf('function');
    const mesh = gpu.instances[0].render.mock.calls[0][0].children[0];
    controller.setFrame({ phase: 1.25, offset: .42 });
    expect(mesh.material.uniforms.uOffset.value).toBe(.42);
    const z = mesh.geometry.getAttribute('position').getZ(0);
    tick(64); expect(mesh.geometry.getAttribute('position').getZ(0)).toBe(z);
    controller.setFrame(null); tick(128);
    expect(mesh.geometry.getAttribute('position').getZ(0)).toBe(z);
    tick(192); expect(mesh.geometry.getAttribute('position').getZ(0)).not.toBe(z);
    controller.dispose();
  });
  it('paints the retained external phase on the first frame after renderer recreation', async () => {
    const {controller}=await start(vi.fn(),{frame:{phase:1.25,offset:.42},twistSpeed:.22});tick(0);
    const mesh=gpu.instances[0].render.mock.calls[0][0].children[0];
    const expected=buildStrip([[0,100,0],[375,100,0]],{width:40,twist:1,segments:120,phase:1.25});
    expect(mesh.geometry.getAttribute('position').getZ(0)).toBeCloseTo(expected.positions[2]);
    expect(mesh.material.uniforms.uOffset.value).toBe(.42);controller.dispose();
  });
  it('coalesces story writes into one strip fill and one render per canvas RAF, flushing only at handoff', async () => {
    const { controller } = await start(vi.fn(), { twistSpeed: .22 }); tick(0);
    const renderer = gpu.instances[0];
    stripFills.mockClear(); renderer.render.mockClear();
    expect(controller.setPathAndFrame).toBeTypeOf('function');
    for (let time = 16; time <= 64; time += 16) {
      const path: [number,number,number][] = [[0,time,0],[375,time,10]];
      controller.setPathAndFrame(path, {phase:time*.00022,offset:time*.000035});
      controller.setReveal(time/64);
      expect(stripFills).toHaveBeenCalledTimes(time/16-1);
      expect(renderer.render).toHaveBeenCalledTimes(time/16-1);
      tick(time);
      expect(stripFills).toHaveBeenCalledTimes(time/16);
      expect(renderer.render).toHaveBeenCalledTimes(time/16);
    }
    controller.setPathAndFrame([[0,100,0],[375,100,0]],{phase:1,offset:.3},true);
    expect(stripFills).toHaveBeenCalledTimes(5); expect(renderer.render).toHaveBeenCalledTimes(5);
    tick(80); expect(stripFills).toHaveBeenCalledTimes(5); expect(renderer.render).toHaveBeenCalledTimes(5);
    controller.dispose();
  });
  it('signals ready only after the first successful painted path', async () => {
    const ready = vi.fn();
    const { controller } = await start(vi.fn(), { onReady: ready, points: [] });
    tick(0); expect(ready).not.toHaveBeenCalled();
    controller.setPath([[0, 40, 0], [375, 40, 0]]);
    expect(ready).not.toHaveBeenCalled();
    tick(0); expect(ready).toHaveBeenCalledOnce();
    tick(16); tick(64); expect(ready).toHaveBeenCalledOnce();
    controller.dispose();
  });
  it('stops scheduling while hidden or offscreen and keeps scrolling by default', async () => {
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
    win.dispatchEvent(new Event('scroll')); expect(frames.size).toBe(1);
    controller.dispose();
  });
  it('opts into scroll pause and draws the latest path on the very first resumed frame', async () => {
    vi.useFakeTimers();
    const { controller } = await start(vi.fn(), { pauseWhileScrolling: true });
    tick(0);
    const renderer = gpu.instances[0];
    win.dispatchEvent(new Event('scroll')); expect(frames.size).toBe(0);
    controller.setPath([[0, 60, 0], [375, 60, 0]]);
    controller.setPath([[0, 80, 0], [375, 80, 0]]);
    vi.advanceTimersByTime(179); expect(frames.size).toBe(0);
    vi.advanceTimersByTime(1); tick(180);
    expect(renderer.render).toHaveBeenCalledTimes(2);
    const scene = renderer.render.mock.calls[1][0] as import('three').Scene;
    const mesh = scene.children[0] as import('three').Mesh;
    expect(mesh.geometry.getAttribute('position').getY(0)).toBeCloseTo(60);
    controller.dispose();
  });
  it.each(([[], [[1, 2, 3]], [[NaN, 0, 0], [1, 0, 0]]] as [number, number, number][][]).map((points) => ({ points })))('accepts a pending/invalid initial path $points and recovers without fallback', async ({ points }) => {
    const fallback = vi.fn();
    const { controller } = await start(fallback, { points });
    tick(0); expect(gpu.instances[0].render).not.toHaveBeenCalled();
    controller.setPath([[0, 40, 0], [375, 40, 0]]); tick(16);
    expect(gpu.instances[0].render).toHaveBeenCalledOnce();
    controller.setPath([]); tick(64);
    expect(gpu.instances[0].render).toHaveBeenCalledTimes(2);
    const scene = gpu.instances[0].render.mock.calls[1][0] as import('three').Scene;
    expect((scene.children[0] as import('three').Mesh).geometry.drawRange.count).toBe(0);
    controller.setPath([[0, 80, 0], [375, 80, 0]]); tick(80);
    expect(fallback).not.toHaveBeenCalled();
    controller.dispose();
  });
  it('releases the renderer and partial resources if mesh construction throws', async () => {
    gpu.failConstruction = true;
    const THREE = await import('three');
    const geometry = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const material = vi.spyOn(THREE.ShaderMaterial.prototype, 'dispose');
    await expect(start()).rejects.toThrow('Mesh allocation failed');
    expect(gpu.instances[0].dispose).toHaveBeenCalledOnce();
    expect(gpu.instances[0].forceContextLoss).toHaveBeenCalledOnce();
    expect(geometry).toHaveBeenCalledOnce();
    expect(material).toHaveBeenCalledOnce();
    geometry.mockRestore(); material.mockRestore();
  });
  it('still detects slow frames while choreography supplies an external fabric frame every tick', async () => {
    const fallback=vi.fn();
    const {controller}=await start(fallback,{twistSpeed:.22});
    const fabric={phase:0,offset:0};
    for(let time=0;time<=1050;time+=30) {
      fabric.phase=time*.00022;
      controller.setFrame(fabric);
      tick(time);
    }
    expect(fallback).toHaveBeenCalledOnce();
    controller.dispose();
  });
  it('falls back once after slow active frames in the first second and after context loss', async () => {
    const fallback = vi.fn();
    const { controller, canvas } = await start(fallback);
    for (let time = 0; time <= 1050; time += 30) tick(time);
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(fallback).toHaveBeenCalledWith('slow');
    expect(frames.size).toBe(0);
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(fallback).toHaveBeenCalledTimes(1);
    controller.dispose();
  });
  it('draws the velvet on every frame while the loom weaves it on a lite phone, even without an external frame (final review, 23/11)', async () => {
    const any: ProxyHandler<object> = { get: (_t, key) => key === 'measureText' ? (s: string) => ({ width: s.length * 30, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 20 }) : (key === 'canvas' ? {} : vi.fn()), set: () => true };
    doc.createElement = vi.fn(() => ({ getContext: () => new Proxy({}, any), width: 0, height: 0 }));
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('Path2D', class {});
    const { controller } = await start(vi.fn(), { artStyle: 'gothic', lite: true });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    tick(0); tick(16);
    // The loom attaches one weave object once and mutates it in place; no external frame is set.
    controller.setWeave?.({ lanes: [0, 0, 0, 0, 0], form: -1e4, amp: 0 });
    const render = gpu.instances[0].render;
    const before = render.mock.calls.length;
    for (let time = 32; time <= 192; time += 16) tick(time);
    expect(render.mock.calls.length - before).toBe(11);
    controller.dispose();
  });
  it('paints the weave in the same turn the loom hands it over, so the stale finished frame never shows', async () => {
    const any: ProxyHandler<object> = { get: (_t, key) => key === 'measureText' ? (s: string) => ({ width: s.length * 30, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 20 }) : (key === 'canvas' ? {} : vi.fn()), set: () => true };
    doc.createElement = vi.fn(() => ({ getContext: () => new Proxy({}, any), width: 0, height: 0 }));
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('Path2D', class {});
    const { controller } = await start(vi.fn(), { artStyle: 'gothic', lite: true });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    tick(0); tick(16); tick(80);
    const render = gpu.instances[0].render;
    const before = render.mock.calls.length;
    controller.setWeave?.({ lanes: [0, 0, 0, 0, 0], form: -1e4, amp: 0 });
    // No animation frame has run: the weave must already be on the canvas.
    expect(render.mock.calls.length).toBe(before + 1);
    controller.dispose();
  });
  it('keeps a slow velvet ribbon moving at the lite cadence', async () => {
    const { LITE_IDLE_FRAME_MS } = await import('@/lib/physics');
    const fallback = vi.fn();
    const any: ProxyHandler<object> = { get: (_t, key) => key === 'measureText' ? (s: string) => ({ width: s.length * 30, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 20 }) : (key === 'canvas' ? {} : vi.fn()), set: () => true };
    doc.createElement = vi.fn(() => ({ getContext: () => new Proxy({}, any), width: 0, height: 0 }));
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('Path2D', class {});
    const { controller } = await start(fallback, { artStyle: 'gothic', lite: false });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    for (let time = 0; time <= 1050; time += 30) tick(time);
    expect(fallback).not.toHaveBeenCalled();
    const render = gpu.instances[0].render;
    const scene = render.mock.calls[0][0] as import('three').Scene;
    const velvetGroup = scene.children[2] as import('three').Group;
    const velvetMesh = velvetGroup.children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    const startTime = velvetMesh.material.uniforms.uTime.value as number;
    const drawTimes: number[] = [];
    let prevCalls = render.mock.calls.length;
    for (let time = 1066; time <= 1400; time += 16) {
      tick(time);
      if (render.mock.calls.length > prevCalls) {
        drawTimes.push(time);
        prevCalls = render.mock.calls.length;
      }
    }
    expect(drawTimes.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < drawTimes.length; i++) {
      expect(drawTimes[i] - drawTimes[i - 1]).toBeGreaterThanOrEqual(LITE_IDLE_FRAME_MS);
    }
    expect(velvetMesh.material.uniforms.uTime.value).toBeGreaterThan(startTime + 0.25);
    controller.dispose();
  });
  it('a velvet ribbon stands still only under reduced motion', async () => {
    const fallback = vi.fn();
    const any: ProxyHandler<object> = { get: (_t, key) => key === 'measureText' ? (s: string) => ({ width: s.length * 30, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 20 }) : (key === 'canvas' ? {} : vi.fn()), set: () => true };
    doc.createElement = vi.fn(() => ({ getContext: () => new Proxy({}, any), width: 0, height: 0 }));
    const motionListeners = new Set<() => void>();
    const motionQuery = {
      matches: false,
      addEventListener: (_: string, fn: () => void) => motionListeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => motionListeners.delete(fn),
    };
    vi.stubGlobal('matchMedia', () => motionQuery);
    vi.stubGlobal('Path2D', class {});
    const { controller } = await start(fallback, { artStyle: 'gothic', lite: false });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    // Even after slow frames, velvet keeps moving when reduced motion is off.
    for (let time = 0; time <= 1200; time += 30) tick(time);
    const render = gpu.instances[0].render;
    const scene = render.mock.calls[0][0] as import('three').Scene;
    const velvetMesh = (scene.children[2] as import('three').Group).children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    const movingTime = velvetMesh.material.uniforms.uTime.value as number;
    expect(movingTime).toBeGreaterThan(1.0);
    expect(frames.size).toBe(1);
    // Turning on reduced motion draws one still frame and stops advancing.
    motionQuery.matches = true;
    motionListeners.forEach((fn) => fn());
    tick(1260);
    const stilledCalls = render.mock.calls.length;
    expect(velvetMesh.material.uniforms.uTime.value).toBe(6);
    expect(velvetMesh.material.uniforms.uSparkle.value).toBe(0);
    expect(frames.size).toBe(0);
    tick(1320); tick(1400);
    expect(render.mock.calls.length).toBe(stilledCalls);
    // Turning reduced motion off resumes animation.
    motionQuery.matches = false;
    motionListeners.forEach((fn) => fn());
    tick(1460); tick(1520);
    expect(render.mock.calls.length).toBeGreaterThan(stilledCalls);
    expect(frames.size).toBe(1);
    controller.dispose();
  });
  it('falls back immediately on context loss without waiting for slow-frame detection', async () => {
    const fallback = vi.fn();
    const { controller, canvas } = await start(fallback);
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(fallback).toHaveBeenCalledOnce();
    expect(fallback).toHaveBeenCalledWith('context-lost');
    expect(frames.size).toBe(0);
    controller.dispose();
  });
  it('cuts the strip at the reveal and reports the moving tip once per rendered frame', async () => {
    const { controller } = await start(); tick(0);
    const renderer = gpu.instances[0];
    const mesh = renderer.render.mock.calls[0][0].children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    expect(mesh.material.uniforms.uProgress.value).toBe(1);
    renderer.render.mockClear();
    controller.setReveal(0.4);
    expect(mesh.material.uniforms.uProgress.value).toBe(0.4);
    tick(16); expect(renderer.render).toHaveBeenCalledOnce();
    const tip = vi.fn();
    controller.setReveal(0.4, tip);
    tick(32);
    expect(tip).toHaveBeenCalledOnce();
    const [x, y, tx, ty] = tip.mock.calls[0];
    for (const value of [x, y, tx, ty]) expect(Number.isFinite(value)).toBe(true);
    expect(x).toBeCloseTo(150, 0); expect(y).toBeCloseTo(100, 0);
    expect(tx).toBeCloseTo(1); expect(ty).toBeCloseTo(0);
    controller.setReveal(7);
    expect(mesh.material.uniforms.uProgress.value).toBe(1);
    for (let time = 48; time <= 400; time += 16) tick(time);
    expect(tip).toHaveBeenCalledOnce();
    controller.dispose();
  });
  it('never reports the tip again after a context loss', async () => {
    const fallback = vi.fn(), tip = vi.fn();
    const { controller, canvas } = await start(fallback); tick(0);
    controller.setReveal(0.5, tip); tick(16);
    expect(tip).toHaveBeenCalledOnce();
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(fallback).toHaveBeenCalledOnce();
    controller.setReveal(0.6, tip);
    controller.setFrame({ phase: 1, offset: .2 });
    controller.setPathAndFrame([[0, 50, 0], [375, 50, 0]], { phase: 1, offset: .2 }, true);
    for (let time = 32; time <= 200; time += 16) tick(time);
    expect(tip).toHaveBeenCalledOnce();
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
    expect(mesh.material.premultipliedAlpha).toBe(true);
    expect(edges.visible).toBe(true);
    expect(edges.material.blending).toBe(THREE.AdditiveBlending);
    controller.dispose();
  });
  it('waits for display fonts and refreshes custom colours and pixel filtering after theme mutations', async () => {
    let ready!: () => void;
    doc.fonts.ready = new Promise<void>((resolve) => { ready = resolve; });
    const { controller } = await start();
    expect(context.fillText).not.toHaveBeenCalled();
    ready(); for (let i = 0; i < 4; i++) await Promise.resolve(); tick(0);
    expect(context.font).toContain('Patrick Hand');
    expect(context.fillText).toHaveBeenCalledWith('Thương nhau', expect.any(Number), expect.any(Number));
    const scene = gpu.instances[0].render.mock.calls[0][0] as import('three').Scene;
    const mesh = scene.children[0] as import('three').Mesh<import('three').BufferGeometry, import('three').ShaderMaterial>;
    expect(mesh.material.uniforms.uText.value.flipY).toBe(false);
    const old = vi.spyOn(mesh.material.uniforms.uText.value, 'dispose');
    styles = { ...WORLD_PACKS[5].colors, '--hot': '#a12255', '--font-display': 'Tiny5' };
    doc.documentElement.dataset.artStyle = 'pixel';
    mutation([], {} as MutationObserver); tick(16);
    for (let i = 0; i < 4; i++) await Promise.resolve();
    const THREE = await import('three');
    expect(old).toHaveBeenCalledOnce();
    expect(mesh.material.uniforms.uText.value.magFilter).toBe(THREE.NearestFilter);
    expect(mesh.material.uniforms.uBase.value.getHexString()).toBe('a12255');
    expect(mesh.material.uniforms.uKind.value).toBe(5);
    expect(context.font).toContain('Tiny5');
    controller.dispose();
  });
  it('coalesces theme mutations and skips identical resolved colours and fonts', async () => {
    const { controller } = await start(); tick(0);
    const initialDraws = context.fillText.mock.calls.length;
    for (let i = 0; i < 10; i++) mutation([], {} as MutationObserver);
    tick(16); for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(context.fillText).toHaveBeenCalledTimes(initialDraws);
    styles['--hot'] = '#a12255';
    for (let i = 0; i < 10; i++) mutation([], {} as MutationObserver);
    tick(32); for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(context.fillText).toHaveBeenCalledTimes(initialDraws + 1);
    controller.dispose();
  });
  it('explicitly loads the display font with the ribbon text before measuring or drawing', async () => {
    let loaded!: () => void;
    doc.fonts.load.mockReturnValue(new Promise<void>((resolve) => { loaded = resolve; }));
    const { controller } = await start();
    expect(doc.fonts.load).toHaveBeenCalledWith('64px "Patrick Hand", cursive', 'Thương nhau');
    expect(context.measureText).not.toHaveBeenCalled();
    loaded(); for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(context.fillText).toHaveBeenCalledOnce();
    controller.dispose();
  });
  it('does not allocate textures after disposal while fonts are pending', async () => {
    let ready!: () => void;
    doc.fonts.ready = new Promise<void>((resolve) => { ready = resolve; });
    const { controller } = await start(); controller.dispose();
    ready(); await Promise.resolve();
    expect(context.fillText).not.toHaveBeenCalled();
  });
  it('cancels a queued theme refresh and ignores a pending explicit font load after disposal', async () => {
    let loaded!: () => void;
    doc.fonts.load.mockReturnValue(new Promise<void>((resolve) => { loaded = resolve; }));
    const { controller } = await start();
    doc.createElement.mockClear();
    mutation([], {} as MutationObserver);
    controller.dispose();
    expect(frames.size).toBe(0);
    loaded(); for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(context.fillText).not.toHaveBeenCalled();
    expect(doc.createElement).not.toHaveBeenCalled();
  });

  it('never opens a throwaway WebGL context before the real renderer (iPhone context churn, 23/11)', async () => {
    const probed: string[] = [];
    doc.createElement = vi.fn(() => ({
      getContext: (kind: string) => { probed.push(kind); return null; },
      width: 0,
      height: 0,
    }));
    const { controller } = await start(vi.fn());
    expect(probed.filter((kind) => /webgl/.test(kind))).toEqual([]);
    expect(gpu.instances).toHaveLength(1);
    controller.dispose();
  });

  it('reuses the cached velvet tile canvas across two gothic renderer creations', async () => {
    const { clearVelvetTileCache } = await import('@/components/silk/velvet-tile');
    clearVelvetTileCache();
    const any: ProxyHandler<object> = { get: (_t, key) => key === 'measureText' ? (s: string) => ({ width: s.length * 30, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 20 }) : (key === 'canvas' ? {} : vi.fn()), set: () => true };
    const created: object[] = [];
    doc.createElement = vi.fn(() => {
      const c = { getContext: () => new Proxy({}, any), width: 0, height: 0 };
      created.push(c);
      return c;
    });
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('Path2D', class {});

    const first = await start(vi.fn(), { artStyle: 'gothic', lite: true });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    tick(0);
    expect(created).toHaveLength(1);
    first.controller.dispose();

    const second = await start(vi.fn(), { artStyle: 'gothic', lite: true });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    tick(16);
    expect(created).toHaveLength(1);
    second.controller.dispose();
    clearVelvetTileCache();
  });

  it('parks and reuses the gothic velvet WebGL renderer across clean anchor unmounts, and disposes on context loss', async () => {
    const { clearVelvetTileCache } = await import('@/components/silk/velvet-tile');
    const { createSilkRenderer, disposeParkedGothicSilk } = await import('@/components/silk/silk-renderer');
    clearVelvetTileCache();
    disposeParkedGothicSilk();
    const any: ProxyHandler<object> = { get: (_t, key) => key === 'measureText' ? (s: string) => ({ width: s.length * 30, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 20 }) : (key === 'canvas' ? {} : vi.fn()), set: () => true };
    doc.createElement = vi.fn(() => {
      const el = Object.assign(new EventTarget(), {
        tagName: 'CANVAS',
        width: 0,
        height: 0,
        className: '',
        style: {} as Record<string, string>,
        parentNode: null as { removeChild: (n: unknown) => void } | null,
        setAttribute: vi.fn(),
        remove() { this.parentNode?.removeChild(this); },
        getBoundingClientRect: () => ({ width: 390, height: 600 }),
        getContext: () => new Proxy({}, any),
      });
      return el;
    });
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('Path2D', class {});

    const children: unknown[] = [];
    const parent = {
      insertBefore(node: { parentNode: unknown }) { node.parentNode = parent; children.push(node); return node; },
      removeChild(node: { parentNode: unknown }) { const idx = children.indexOf(node); if (idx >= 0) children.splice(idx, 1); node.parentNode = null; return node; },
    };
    const makeAnchor = () => ({ tagName: 'SPAN', parentElement: parent, className: '', style: {} } as unknown as HTMLCanvasElement);

    const ready1 = vi.fn();
    const c1 = createSilkRenderer(makeAnchor(), {
      points: [[0, 100, 0], [390, 100, 0]], ribbonText: 'Thương nhau', width: 36, twist: 0, segments: 120,
      artStyle: 'gothic', lite: true, onReady: ready1, onFallback: vi.fn(),
    });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    tick(0);
    expect(gpu.instances).toHaveLength(1);
    expect(children).toHaveLength(1);
    expect(ready1).toHaveBeenCalledOnce();

    // Clean unmount parks the renderer and removes the canvas from the DOM without losing the WebGL context.
    c1.dispose();
    expect(children).toHaveLength(0);
    expect(gpu.instances[0].forceContextLoss).not.toHaveBeenCalled();

    // Remounting reattaches the warm canvas and reuses the single WebGLRenderer.
    const ready2 = vi.fn();
    const fallback2 = vi.fn();
    const c2 = createSilkRenderer(makeAnchor(), {
      points: [[0, 100, 0], [390, 100, 0]], ribbonText: 'Thương nhau', width: 36, twist: 0, segments: 120,
      artStyle: 'gothic', lite: true, onReady: ready2, onFallback: fallback2,
    });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    tick(16);
    expect(gpu.instances).toHaveLength(1);
    expect(children).toHaveLength(1);
    expect(ready2).toHaveBeenCalledOnce();

    // Context loss invalidates the parked renderer and forces full cleanup.
    (children[0] as EventTarget).dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(fallback2).toHaveBeenCalledWith('context-lost');
    c2.dispose();
    expect(gpu.instances[0].forceContextLoss).toHaveBeenCalledOnce();
    disposeParkedGothicSilk();
    clearVelvetTileCache();
  });

  it('wave twist bends the band like silk but never turns its back', () => {
    const path: [number, number, number][] = [[0, 0, 0], [300, 120, 0], [700, -40, 0], [1100, 160, 0]];
    for (const phase of [0, 0.7, 2.1, 4.4, 6.1]) {
      const strip = fillStrip(path, { width: 56, twist: 0, wave: 1.45, segments: 160, phase });
      let minAbsCos = 1;
      const first = Math.sign(strip.normals[2]);
      for (let i = 0; i <= 160; i++) {
        const nz = strip.normals[i * 6 + 2];
        expect(Math.sign(nz)).toBe(first);
        minAbsCos = Math.min(minAbsCos, Math.abs(nz));
      }
      // it still visibly folds somewhere (narrows), the way silk does
      expect(minAbsCos).toBeLessThan(0.6);
    }
  });
});

describe('page ribbon removal', () => {
  it('renderer exposes no page-ribbon API', async () => {
    expect(silkFragment).not.toContain('uMask');
    expect(silkFragment).not.toContain('uFront');
    const renderer = await import('@/components/silk/silk-renderer');
    expect('MAX_MASKS' in renderer).toBe(false);
  });
});

