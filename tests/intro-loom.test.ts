import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { readFileSync } from 'node:fs';
import { registerHeroHandoff, acquireHeroHandoff } from '@/lib/hero-handoff';
import { SCENE_LOADERS } from '@/components/intro/scenes';
import { getWorldPack } from '@/worlds';
import type { SilkWeave } from '@/components/silk/silk-renderer';
import type { GothicSoundEvent, SoundHandle } from '@/components/gothic/sound';
import type { LoomAsset } from '@/lib/loom/asset';
import type { TextRaster } from '@/components/intro/loom/dom-routes';
import { LOOM, LOOM_STRETCH, loomClock } from '@/components/intro/loom/timeline';
import { runLoomIntro, type LoomRenderer, type LoomScene } from '@/components/intro/loom/run';

const hooks = vi.hoisted(() => ({
  lastRan: false,
  cursor: 0,
  slots: [] as any[],
  effects: [] as (() => void)[],
}));

const rendererMock = vi.hoisted(() => ({
  factory: vi.fn<(canvas: HTMLCanvasElement) => LoomRenderer | null>(() => null),
}));

const assetMock = vi.hoisted(() => ({
  load: vi.fn<() => Promise<LoomAsset | null>>(async () => null),
}));

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return {
    ...actual,
    useRef(initial: unknown) {
      const i = hooks.cursor++;
      return hooks.slots[i] ?? (hooks.slots[i] = { current: initial });
    },
    useState(initial: unknown) {
      const i = hooks.cursor++;
      const state = hooks.slots[i] ?? (hooks.slots[i] = { value: typeof initial === 'function' ? (initial as () => unknown)() : initial });
      return [
        state.value,
        (v: unknown) => {
          state.value = typeof v === 'function' ? (v as (prev: unknown) => unknown)(state.value) : v;
        },
      ];
    },
    useLayoutEffect(effect: () => void | (() => void), deps?: unknown[]) {
      const i = hooks.cursor++;
      const old = hooks.slots[i];
      if (!old || !deps || deps.some((d, k) => !Object.is(d, old.deps?.[k]))) {
        hooks.effects.push(() => {
          old?.cleanup?.();
          hooks.slots[i] = { deps, cleanup: effect() };
        });
      }
    },
    useEffect(effect: () => void | (() => void), deps?: unknown[]) {
      const i = hooks.cursor++;
      const old = hooks.slots[i];
      if (!old || !deps || deps.some((d, k) => !Object.is(d, old.deps?.[k]))) {
        hooks.effects.push(() => {
          old?.cleanup?.();
          hooks.slots[i] = { deps, cleanup: effect() };
        });
      }
    },
  };
});

vi.mock('@/components/intro/loom/renderer', () => ({
  createLoomRenderer: (canvas: HTMLCanvasElement) => rendererMock.factory(canvas),
}));

vi.mock('@/lib/loom/asset', () => ({
  loadLoomAsset: () => assetMock.load(),
}));

import { Intro } from '@/components/intro/Intro';

class FakeNode extends EventTarget {
  clientWidth = 390;
  clientHeight = 844;
  isConnected = true;
  complete = true;
  naturalWidth = 1024;
  naturalHeight = 1536;
  src = '';
  className = '';
  textContent: string | null = null;
  parentElement: FakeNode | null = null;
  children: FakeNode[] = [];
  style: Record<string, any> = {
    opacity: '',
    overflow: '',
    visibility: '',
    pointerEvents: '',
    background: '',
    display: '',
    setProperty(name: string, value: string) {
      this[name] = value;
    },
  };
  classList = {
    set: new Set<string>(),
    add: (...names: string[]) => names.forEach((n) => this.classList.set.add(n)),
    remove: (...names: string[]) => names.forEach((n) => this.classList.set.delete(n)),
    contains: (name: string) => this.classList.set.has(name),
  };
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  focus = vi.fn();
  remove = vi.fn(() => { this.isConnected = false; });
  decode = vi.fn(() => Promise.resolve());
  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
    if (name.startsWith('data-')) {
      const camel = name.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      this.dataset[camel] = value;
    }
  }
  getAttribute(name: string) {
    return this.attrs[name] ?? null;
  }
  removeAttribute(name: string) {
    delete this.attrs[name];
    if (name.startsWith('data-')) {
      const camel = name.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      delete this.dataset[camel];
    }
  }
  rect = { x: 0, y: 0, left: 0, top: 0, width: 390, height: 844, right: 390, bottom: 844 };
  getBoundingClientRect = () => ({ ...this.rect, toJSON() {} });
  animate = vi.fn(() => ({ cancel: vi.fn(), finish: vi.fn() }));
  querySelector(_sel: string): any { return null; }
  querySelectorAll(_sel: string): any[] { return []; }
}

const emptyRaster: TextRaster = (_text, _font, w, h, scale) => ({
  w: Math.max(4, Math.ceil(w * scale)),
  h: Math.max(4, Math.ceil(h * scale)),
  data: new Float32Array(Math.max(4, Math.ceil(w * scale)) * Math.max(4, Math.ceil(h * scale))).fill(1),
});

function sampleAsset(): LoomAsset {
  const make = (name: LoomAsset['strands'][number]['name'], x: number, y: number) => ({
    name,
    entry: [x, y] as [number, number],
    main: [[x, y, x + 40, y + 10, x + 80, y + 30]],
    children: [{ at: 0.5, chains: [[x + 40, y + 10, x + 50, y + 25]] }],
  });
  return {
    version: 1,
    size: [1024, 1536],
    coverage: 0.96,
    strands: [
      make('trang', 500, 323),
      make('nang', 476, 580),
      make('chang', 516, 525),
      make('trai', 200, 268),
      make('phai', 824, 268),
    ],
  };
}

function makeFakeRenderer() {
  let isLost = false;
  const scenes: LoomScene[] = [];
  const frames: { t: number; clock: ReturnType<typeof loomClock> }[] = [];
  const renderer: LoomRenderer = {
    layout: vi.fn((scene: LoomScene) => { scenes.push(scene); }),
    frame: vi.fn((t: number, clock) => { frames.push({ t, clock }); }),
    lost: vi.fn(() => isLost),
    dispose: vi.fn(),
  };
  return {
    renderer,
    scenes,
    frames,
    lose() { isLost = true; },
  };
}

let nodes: Map<string, FakeNode>;
let doc: EventTarget & Record<string, any>;
let win: EventTarget & Record<string, any>;
let motion: EventTarget & { matches: boolean };
let stored: Map<string, string>;
let onReveal: ReturnType<typeof vi.fn>;
let onComplete: ReturnType<typeof vi.fn>;
let cleanHero: (() => void) | undefined;
let rootNode: FakeNode;
let loomCanvasNode: FakeNode;
let loomWrapNode: FakeNode;

function getNode(key: string): FakeNode {
  if (!nodes.has(key)) nodes.set(key, new FakeNode());
  return nodes.get(key)!;
}

function renderOnce(replay = false): React.ReactElement<Record<string, any>> | null {
  hooks.cursor = 0;
  const tree = Intro({
    replay,
    ribbonText: 'Minthư ♥ Jue ✦ OUR DATE BOARD',
    onReveal,
    onComplete,
  }) as React.ReactElement<Record<string, any>> | null;

  function visit(node: React.ReactNode) {
    if (!React.isValidElement(node)) {
      if (Array.isArray(node)) node.forEach(visit);
      return;
    }
    const el = node as React.ReactElement<Record<string, any>>;
    if (el.props.ref) {
      const key = el.props.className || String(el.type);
      let target: FakeNode;
      if (typeof key === 'string' && key.startsWith('intro ')) target = rootNode;
      else if (el.type === 'canvas') target = loomCanvasNode;
      else target = getNode(key);
      if (typeof el.props.ref === 'function') el.props.ref(target);
      else el.props.ref.current = target;
    }
    React.Children.forEach(el.props.children, visit);
  }

  if (tree) visit(tree);
  const queued = hooks.effects.splice(0);
  hooks.lastRan = queued.length > 0;
  queued.forEach((fn) => fn());
  return tree;
}

function renderIntro(replay = false): React.ReactElement<Record<string, any>> | null {
  let tree = renderOnce(replay);
  for (let i = 0; i < 3 && hooks.lastRan; i++) tree = renderOnce(replay);
  return tree;
}

function setupHeroTarget() {
  const sign = getNode('hero-sign');
  sign.style.opacity = '1';
  sign.rect = { x: 51, y: 152, left: 51, top: 152, width: 288, height: 179, right: 339, bottom: 331 };
  const strings = getNode('hero-strings');
  strings.style.opacity = '1';
  const ribbon = getNode('.ribbon');
  ribbon.dataset.silkReady = 'true';
  ribbon.rect = { x: 0, y: 82, left: 0, top: 82, width: 390, height: 718, right: 390, bottom: 800 };

  const weaves: (SilkWeave | null)[] = [];
  const resume = vi.fn();
  const hold = vi.fn(() => resume);
  const weave = vi.fn((w: SilkWeave | null) => { weaves.push(w); });

  cleanHero = registerHeroHandoff(() => ({
    sign: sign as unknown as HTMLElement,
    strings: strings as unknown as SVGSVGElement,
    ribbon: ribbon as unknown as HTMLElement,
    points: [
      [-54, 718, 0],
      [90, 560, 0],
      [195, 515, 0],
      [300, 465, 0],
      [444, 415, 0],
    ],
    hold,
    weave,
  }));

  return { sign, strings, ribbon, weaves, hold, resume, weave };
}

function setupPaintingImg(decode?: () => Promise<void>) {
  const img = getNode('.gothic-hero-art img');
  img.rect = { x: -61, y: 168, left: -61, top: 168, width: 512, height: 768, right: 451, bottom: 936 };
  img.naturalWidth = 1024;
  img.naturalHeight = 1536;
  img.complete = true;
  if (decode) img.decode = vi.fn(decode);
  return img;
}

function renderedElements(tree: React.ReactNode): React.ReactElement<Record<string, any>>[] {
  const elements: React.ReactElement<Record<string, any>>[] = [];
  React.Children.forEach(tree, (node) => {
    if (!React.isValidElement<Record<string, any>>(node)) return;
    elements.push(node);
    elements.push(...renderedElements(node.props.children));
  });
  return elements;
}

beforeEach(() => {
  vi.useFakeTimers();
  hooks.cursor = 0;
  hooks.slots = [];
  hooks.effects = [];
  nodes = new Map();
  stored = new Map();
  onReveal = vi.fn();
  onComplete = vi.fn();
  rootNode = new FakeNode();
  loomWrapNode = new FakeNode();
  loomCanvasNode = new FakeNode();
  loomCanvasNode.parentElement = loomWrapNode;
  rendererMock.factory.mockReset().mockReturnValue(null);
  assetMock.load.mockReset().mockResolvedValue(sampleAsset());

  motion = Object.assign(new EventTarget(), { matches: false });
  const docEl = new FakeNode();
  docEl.setAttribute('data-art-style', 'gothic');

  win = Object.assign(new EventTarget(), {
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 2,
    matchMedia: () => motion,
  });

  doc = Object.assign(new EventTarget(), {
    hidden: false,
    defaultView: win,
    activeElement: getNode('previous-focus'),
    body: new FakeNode(),
    documentElement: docEl,
    fonts: { ready: Promise.resolve() },
    querySelector: (sel: string) => {
      if (nodes.has(sel)) return nodes.get(sel)!;
      if (sel.includes('gothic-hero-art') && nodes.has('.gothic-hero-art img')) return nodes.get('.gothic-hero-art img')!;
      return null;
    },
    querySelectorAll: (sel: string) => (nodes.has(sel) ? [nodes.get(sel)!] : []),
    createElement: () => new FakeNode(),
  });

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => { stored.set(k, v); },
  });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => { stored.set(k, v); },
  });
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) =>
    setTimeout(() => fn(Date.now()), 16) as unknown as number);
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
  });
});

afterEach(() => {
  for (const slot of hooks.slots) slot?.cleanup?.();
  cleanHero?.();
  cleanHero = undefined;
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('loomClock and LOOM constants', () => {
  it('matches spec §9 timeline beats and eases lanes, form, amp, shed and fade', () => {
    expect(LOOM.end).toBe(10.2);
    expect(LOOM.passes).toEqual([[6.0, 6.5], [6.56, 7.0], [7.06, 7.46], [7.52, 7.89], [7.95, 8.35]]);
    expect(LOOM.speed).toEqual([24, 40, 45, 60, 60]);
    expect(LOOM.maxSpread).toBe(12);
    expect(LOOM.feather).toBe(0.34);

    const before = loomClock(5.8);
    expect(before.lanes).toEqual([0, 0, 0, 0, 0]);
    expect(before.form).toBe(0);
    expect(before.amp).toBe(0);
    expect(before.shed).toBe(0);
    expect(before.shedPass).toBeNull();
    expect(before.fade).toBe(1);

    const midPass0 = loomClock(6.25);
    expect(midPass0.lanes[0]).toBeCloseTo(0.5, 4);
    expect(midPass0.lanes[1]).toBe(0);
    expect(midPass0.shed).toBe(1);
    expect(midPass0.shedPass).toBe(0);

    const midPass1 = loomClock(6.78);
    expect(midPass1.lanes[0]).toBe(1);
    expect(midPass1.lanes[1]).toBeCloseTo(0.5, 4);
    expect(midPass1.shed).toBe(-1);
    expect(midPass1.shedPass).toBe(1);

    const forming = loomClock(8.825);
    expect(forming.lanes).toEqual([1, 1, 1, 1, 1]);
    expect(forming.form).toBeCloseTo(0.5, 4);
    expect(forming.fade).toBeGreaterThan(0);
    expect(forming.fade).toBeLessThan(1);

    const end = loomClock(10.2);
    expect(end.form).toBe(1);
    expect(end.fade).toBe(0);
    expect(end.amp).toBeGreaterThan(0.9);
  });
});

describe('loom intro orchestration and integration', () => {
  it('uses the loom, not a scene or the shared flight, for gothic', async () => {
    expect(getWorldPack('gothic').introScript).toBe('loom');
    expect(SCENE_LOADERS.gothic).toBeUndefined();
    setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    rendererMock.factory.mockReturnValue(fake.renderer);

    const tree = renderIntro();
    expect(tree).not.toBeNull();
    const classes = renderedElements(tree).map((el) => el.props.className).filter(Boolean);
    expect(classes).toContain('intro-loom');
    expect(classes).not.toContain('intro-backdrop');
    expect(classes).not.toContain('intro-board-x');
    expect(classes).not.toContain('intro-pair');
    expect(classes.some((c: string) => c.includes('intro-scene'))).toBe(false);
    expect(doc.documentElement.getAttribute('data-intro-script')).toBe('loom');
    expect(rendererMock.factory).toHaveBeenCalledOnce();
    expect(getNode('intro-pair').animate).not.toHaveBeenCalled();

    const css = readFileSync('src/styles/intro.css', 'utf8');
    expect(css).toContain(":root[data-intro='on'][data-intro-script='loom']");
  });

  it('keeps the board visible and the ribbon unwoven until the first pass', async () => {
    const hero = setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const onDone = vi.fn();

    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone,
    });

    const at = async (sec: number) => {
      const target = Math.round(sec * 1000);
      await vi.advanceTimersByTimeAsync(target);
    };

    await vi.advanceTimersByTimeAsync(0);
    await at(5.9 * LOOM_STRETCH);
    expect(hero.weaves.at(-1)?.lanes.every((p) => p === 0) ?? true).toBe(true);
    expect(hero.sign.style.opacity).not.toBe('0');

    await at(0.4 * LOOM_STRETCH); // beat 6.3 s (9.45 s real)
    expect(hero.weaves.at(-1)).toBeTruthy();
    expect(hero.weaves.at(-1)!.lanes[0]).toBeGreaterThan(0);
    expect(hero.weaves.at(-1)!.lanes[0]).toBeLessThan(1e4);
    expect(hero.weaves.at(-1)!.amp).toBe(0);

    ctrl.dispose();
    lease.release();
  });

  it('the loom clock runs at 1/1.5 real speed and the intro ends at 15.3 s', async () => {
    expect(LOOM_STRETCH).toBe(1.5);
    expect(LOOM.end).toBe(10.2);
    setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const onDone = vi.fn();

    runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone,
    });

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(6000);
    expect(fake.frames.at(-1)!.t).toBeCloseTo(4.0, 1);

    await vi.advanceTimersByTimeAsync(9200); // 15.2 s real
    expect(onDone).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(150); // 15.35 s real (crosses 15.3 s)
    expect(onDone).toHaveBeenCalledOnce();
    lease.release();
  });

  it('sound cues fire at stretched real times', async () => {
    setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const played: { event: GothicSoundEvent; args: number[]; t: number }[] = [];
    const stops = new Map<GothicSoundEvent, ReturnType<typeof vi.fn>>();
    let t0: number | null = null;
    const sound = {
      play: vi.fn((event: GothicSoundEvent, ...args: number[]): SoundHandle | null => {
        if (t0 === null) t0 = Date.now();
        played.push({ event, args, t: (Date.now() - t0) / 1000 });
        if (event === 'intro' || event === 'loomShimmer') {
          const stop = vi.fn();
          stops.set(event, stop);
          return { stop };
        }
        return null;
      }),
    };

    const onDone = vi.fn();
    runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound,
      now: () => Date.now(),
      onDone,
    });

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(15400);

    const cue = (name: GothicSoundEvent) => played.find((p) => p.event === name)?.t;
    const cues = (name: GothicSoundEvent) => played.filter((p) => p.event === name).map((p) => p.t);

    expect(cue('intro')).toBe(0);
    expect(played.find((p) => p.event === 'intro')?.args).toEqual([LOOM_STRETCH]);
    const expectedLaunches = [2.15, 2.22, 2.29, 2.36, 2.43, 2.5, 2.57].map((b) => b * LOOM_STRETCH);
    const actualLaunches = cues('loomLaunch');
    expect(actualLaunches).toHaveLength(7);
    actualLaunches.forEach((t, i) => expect(t).toBeCloseTo(expectedLaunches[i], 2));
    expect(played.filter((p) => p.event === 'loomLaunch').map((p) => p.args[0])).toEqual([0, 1, 2, 3, 4, 5, 6]);
    const expectedPasses = [6.0, 6.56, 7.06, 7.52, 7.95].map((b) => b * LOOM_STRETCH);
    const actualPasses = cues('loomPass');
    expect(actualPasses).toHaveLength(5);
    actualPasses.forEach((t, i) => expect(t).toBeCloseTo(expectedPasses[i], 2));
    expect(played.filter((p) => p.event === 'loomPass').map((p) => p.args[0])).toEqual([0, 1, 2, 3, 4]);
    expect(cue('loomVelvet')).toBeCloseTo(8.4 * LOOM_STRETCH, 2);
    expect(cue('loomChrome')).toBeCloseTo(8.55 * LOOM_STRETCH, 2);
    expect(stops.get('loomShimmer')).toHaveBeenCalled();

    lease.release();
  });

  it('stops the intro wind after the fade-out when the intro ends on its own, and at once on skip', async () => {
    setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const introStop = vi.fn();
    const sound = {
      play: vi.fn((event: GothicSoundEvent): SoundHandle | null =>
        event === 'intro' ? { stop: introStop } : null),
    };
    const onDone = vi.fn();

    runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound,
      now: () => Date.now(),
      onDone,
    });

    await vi.advanceTimersByTimeAsync(0);
    // Natural completion at LOOM.end * LOOM_STRETCH (15.3 s): fade-out finishes first, then stop fires at +0.6 s.
    await vi.advanceTimersByTimeAsync(Math.round(LOOM.end * LOOM_STRETCH * 1000) + 50);
    expect(onDone).toHaveBeenCalledOnce();
    expect(introStop).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(600);
    expect(introStop).toHaveBeenCalledOnce();

    // Skip stops the intro wind immediately.
    const skipStop = vi.fn();
    const fake2 = makeFakeRenderer();
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake2.renderer,
      raster: emptyRaster,
      sound: { play: (event) => (event === 'intro' ? { stop: skipStop } : null) },
      now: () => Date.now(),
      onDone: vi.fn(),
    });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(skipStop).not.toHaveBeenCalled();
    ctrl.skip();
    expect(skipStop).toHaveBeenCalledOnce();

    lease.release();
  });

  it('completes at 15.3 s: reveal, complete, lease released with the ribbon finished', async () => {
    const hero = setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    rendererMock.factory.mockReturnValue(fake.renderer);

    renderIntro();
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(15250);
    expect(onReveal).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(100);
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(doc.documentElement.getAttribute('data-intro')).toBe('reveal');
    expect(doc.documentElement.getAttribute('data-intro-script')).toBeNull();
    expect(hero.weaves.at(-1)).toBeNull();
    expect(hero.resume).toHaveBeenCalledOnce();
    expect(doc.body.style.overflow).toBe('');
  });

  it('waits for the painting and the board, then plays without them at 2500 ms', async () => {
    setupPaintingImg(() => new Promise(() => {})); // decode never resolves
    const fake = makeFakeRenderer();
    const onDone = vi.fn();

    runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease: null,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone,
    });

    await vi.advanceTimersByTimeAsync(2400);
    expect(fake.renderer.layout).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(150); // crosses 2500 ms
    expect(fake.renderer.layout).toHaveBeenCalledOnce();
    expect(fake.scenes[0].painting).toBeNull();

    // Clock starts at t = 0 after layout: not done at +15.1 s, done at +15.3 s
    await vi.advanceTimersByTimeAsync(15100);
    expect(onDone).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(250);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('keeps asking for the hero when its board is not mounted yet, so a replay still weaves the ribbon (Jue, 23/11)', async () => {
    // On a replay the home registers before its selected board exists: the first acquire fails.
    const sign = getNode('hero-sign');
    sign.rect = { x: 51, y: 152, left: 51, top: 152, width: 288, height: 179, right: 339, bottom: 331 };
    const ribbon = getNode('.ribbon');
    ribbon.dataset.silkReady = 'true';
    ribbon.rect = { x: 0, y: 82, left: 0, top: 82, width: 390, height: 718, right: 390, bottom: 800 };
    let boardMounted = false;
    const weave = vi.fn();
    cleanHero = registerHeroHandoff(() => ({
      sign: boardMounted ? (sign as unknown as HTMLElement) : null,
      ribbon: ribbon as unknown as HTMLElement,
      points: [[-54, 718, 0], [90, 560, 0], [195, 515, 0], [300, 465, 0], [444, 415, 0]],
      hold: vi.fn(() => vi.fn()),
      weave,
    }));
    setupPaintingImg();
    const fake = makeFakeRenderer();
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease: null,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });
    await vi.advanceTimersByTimeAsync(300);
    expect(fake.renderer.layout).not.toHaveBeenCalled();
    boardMounted = true;
    await vi.advanceTimersByTimeAsync(400);
    // The loom got the hero (ribbon hidden for the weave) and laid out long before the 2.5 s deadline.
    expect(ribbon.style.opacity).toBe('0');
    expect(fake.renderer.layout).toHaveBeenCalledOnce();
    expect(fake.scenes[0].ribbonPath).not.toBeNull();
    ctrl.dispose();
  });

  it('waits for document.fonts.ready before measuring', async () => {
    setupHeroTarget();
    setupPaintingImg();
    let resolveFonts!: () => void;
    doc.fonts = { ready: new Promise<void>((r) => { resolveFonts = r; }) };
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const onDone = vi.fn();

    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone,
    });

    await vi.advanceTimersByTimeAsync(500);
    expect(fake.renderer.layout).not.toHaveBeenCalled();

    resolveFonts();
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.renderer.layout).toHaveBeenCalledOnce();

    ctrl.dispose();
    lease.release();
  });

  it('completes with no painting and no board', async () => {
    const fake = makeFakeRenderer();
    const onDone = vi.fn();

    runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease: null,
      asset: async () => null,
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone,
    });

    // Waits up to 2500 ms for hero handoff, then lays out and runs 15.3 s
    await vi.advanceTimersByTimeAsync(2500);
    expect(fake.scenes).toHaveLength(1);
    const { weave } = fake.scenes[0];
    expect(fake.scenes[0].painting).toBeNull();
    // One expect over the latest cell (330k cells): a per-cell expect made this test take seconds.
    let latest = -Infinity;
    for (let i = 0; i < weave.T.length; i++) latest = Math.max(latest, weave.T[i]);
    expect(latest).toBeLessThanOrEqual(6.1);

    await vi.advanceTimersByTimeAsync(15350);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('fetches home-loom.json only when the home painting is present on screen', async () => {
    const hero = setupHeroTarget();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const fakeNoPainting = makeFakeRenderer();
    const assetSpy = vi.fn(async () => sampleAsset());

    // Case 1: no painting in the DOM -> asset must NOT be fetched.
    const ctrl1 = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: assetSpy,
      renderer: () => fakeNoPainting.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(fakeNoPainting.renderer.layout).toHaveBeenCalledOnce();
    expect(assetSpy).not.toHaveBeenCalled();
    ctrl1.dispose();
    lease.release();
    cleanHero?.();
    cleanHero = undefined;

    // Case 2: no painting initially (hero not mounted yet), then hero mounts with painting -> asset fetches once.
    const fakeLatePainting = makeFakeRenderer();
    const lateAssetSpy = vi.fn(async () => sampleAsset());
    const ctrl2 = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease: null,
      asset: lateAssetSpy,
      renderer: () => fakeLatePainting.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });
    await vi.advanceTimersByTimeAsync(100);
    expect(lateAssetSpy).not.toHaveBeenCalled();

    setupPaintingImg();
    setupHeroTarget();
    await vi.advanceTimersByTimeAsync(0);
    expect(lateAssetSpy).toHaveBeenCalledOnce();
    expect(fakeLatePainting.scenes).toHaveLength(1);
    expect(fakeLatePainting.scenes[0].painting).not.toBeNull();
    expect(fakeLatePainting.scenes[0].strands.some((s) => s.name === 'trang')).toBe(true);
    ctrl2.dispose();
    expect(hero).toBeTruthy();
  });

  it.each(['resize', 'hide'] as const)('finishes cleanly on %s', async (trigger) => {
    const hero = setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    rendererMock.factory.mockReturnValue(fake.renderer);

    renderIntro();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(3000);
    expect(onComplete).not.toHaveBeenCalled();

    if (trigger === 'resize') {
      win.innerWidth = 844;
      win.innerHeight = 390;
      win.dispatchEvent(new Event('resize'));
    } else {
      doc.hidden = true;
      doc.dispatchEvent(new Event('visibilitychange'));
    }

    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(hero.weaves.at(-1)).toBeNull();
    expect(doc.body.style.overflow).toBe('');
    expect(doc.documentElement.style.overflow).toBe('');
    expect(doc.documentElement.getAttribute('data-intro-script')).toBeNull();
    expect(fake.renderer.dispose).toHaveBeenCalledOnce();
  });

  it('skips when the renderer is unavailable or lost', async () => {
    const hero = setupHeroTarget();
    setupPaintingImg();
    rendererMock.factory.mockReturnValue(null);

    renderIntro();
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(hero.weaves.at(-1)).toBeNull();
    expect(doc.documentElement.getAttribute('data-intro-script')).toBeNull();

    // Now test context lost mid-run
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const onDone = vi.fn();
    runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone,
    });

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(onDone).not.toHaveBeenCalled();

    fake.lose();
    await vi.advanceTimersByTimeAsync(32);
    expect(onDone).toHaveBeenCalledOnce();
    expect(hero.weaves.at(-1)).toBeNull();
    expect(fake.renderer.dispose).toHaveBeenCalledOnce();
    lease.release();
  });

  it('finishes instead of holding the black cover when laying out the weave throws', async () => {
    const hero = setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    vi.mocked(fake.renderer.layout).mockImplementation(() => { throw new Error('layout failed'); });
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const onDone = vi.fn();
    runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone,
    });

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(3000);
    expect(onDone).toHaveBeenCalledOnce();
    expect(hero.weaves.at(-1)).toBeNull();
    expect(fake.renderer.dispose).toHaveBeenCalledOnce();
    lease.release();
  });

  it.each(['tap', 'Escape', 'Enter', ' '] as const)('ends at once on %s', async (input) => {
    const hero = setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    rendererMock.factory.mockReturnValue(fake.renderer);

    const tree = renderIntro();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(onComplete).not.toHaveBeenCalled();

    if (input === 'tap') {
      tree!.props.onClick();
    } else {
      const event = new Event('keydown') as KeyboardEvent;
      Object.defineProperty(event, 'key', { value: input });
      event.preventDefault = vi.fn();
      doc.dispatchEvent(event);
    }

    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(hero.weaves.at(-1)).toBeNull();
    expect(doc.documentElement.getAttribute('data-intro-script')).toBeNull();
    expect(fake.renderer.dispose).toHaveBeenCalledOnce();
  });

  it('skips under reduced motion and runs on replay', async () => {
    setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    rendererMock.factory.mockReturnValue(fake.renderer);

    motion.matches = true;
    const reducedTree = renderIntro();
    expect(reducedTree).toBeNull();
    expect(rendererMock.factory).not.toHaveBeenCalled();
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();

    // Replay runs the loom even when already seen
    motion.matches = false;
    stored.set('cdb-preloader-seen', '1');
    hooks.cursor = 0;
    hooks.slots = [];
    hooks.effects = [];
    onReveal = vi.fn();
    onComplete = vi.fn();
    const replayTree = renderIntro(true);
    expect(replayTree).not.toBeNull();
    expect(rendererMock.factory).toHaveBeenCalledOnce();
  });

  it('clips painting routes to the visible painting (column edges, bottom, under the board)', async () => {
    win.innerWidth = 1440;
    win.innerHeight = 900;
    win.devicePixelRatio = 1;

    // Visible painting column: [440..1000, 60..800] (560px wide); img overflows ~53px each side & 19% at bottom
    const heroArt = getNode('.gothic-home-stage > .hero-art');
    heroArt.rect = { x: 440, y: 60, left: 440, top: 60, width: 560, height: 740, right: 1000, bottom: 800 };

    const img = getNode('.gothic-hero-art img');
    img.rect = { x: 387, y: 84, left: 387, top: 84, width: 666, height: 999, right: 1053, bottom: 1083 };
    img.naturalWidth = 1024;
    img.naturalHeight = 1536;
    img.complete = true;

    const header = getNode('.gothic-header');
    header.rect = { x: 0, y: 0, left: 0, top: 0, width: 1440, height: 56, right: 1440, bottom: 56 };
    const tabbar = getNode('.gothic-tabbar');
    tabbar.rect = { x: 400, y: 820, left: 400, top: 820, width: 640, height: 80, right: 1040, bottom: 900 };

    // Selected board and peek board sit over the painting
    const selSlot = getNode('.hang-slot.is-selected');
    selSlot.rect = { x: 550, y: 90, left: 550, top: 90, width: 340, height: 240, right: 890, bottom: 330 };
    const selSign = getNode('sel-sign');
    selSign.rect = { x: 550, y: 150, left: 550, top: 150, width: 340, height: 180, right: 890, bottom: 330 };
    selSlot.querySelector = (s: string) => (s === '.sign' ? selSign : null);

    const peekSlot = getNode('.hang-slot:not(.is-selected)');
    peekSlot.rect = { x: 910, y: 90, left: 910, top: 90, width: 110, height: 240, right: 1020, bottom: 330 };
    const peekSign = getNode('peek-sign');
    peekSign.rect = { x: 910, y: 150, left: 910, top: 150, width: 110, height: 180, right: 1020, bottom: 330 };
    peekSlot.querySelector = (s: string) => (s === '.sign' ? peekSign : null);

    // Map screen coordinates back to painting px (1024x1536 inside img.rect)
    const toPaint = (sx: number, sy: number): [number, number] => [
      ((sx - img.rect.left) / img.rect.width) * 1024,
      ((sy - img.rect.top) / img.rect.height) * 1536,
    ];
    const flat = (pts: [number, number][]) => pts.flatMap(([x, y]) => toPaint(x, y));

    const clippingAsset: LoomAsset = {
      version: 1,
      size: [1024, 1536],
      coverage: 0.96,
      strands: [
        {
          name: 'trai',
          entry: toPaint(400, 240),
          main: [
            // Crosses left column edge (400->480), then straight through selected board (550..890) and peek (910..1020) and right column edge (1040)
            flat([[400, 240], [500, 240], [900, 240], [1040, 240]]),
            // Crosses bottom stage edge (y=750 -> y=950)
            flat([[500, 750], [500, 950]]),
          ],
          children: [
            // Completely hidden under selected board -> cluster must be dropped
            { at: 0.2, chains: [flat([[600, 200], [700, 200]])] },
            // Partially outside left edge -> must be clipped inside x >= 440
            { at: 0.5, chains: [flat([[410, 500], [490, 500]])] },
          ],
        },
        {
          name: 'trang',
          entry: toPaint(720, 400),
          main: [flat([[660, 400], [780, 400]])],
          children: [],
        },
      ],
    };

    setupHeroTarget();
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const onDone = vi.fn();

    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => clippingAsset,
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone,
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(fake.scenes).toHaveLength(1);
    const trai = fake.scenes[0].strands.find((s) => s.name === 'trai')!;
    expect(trai).toBeTruthy();

    const insideBox = (x: number, y: number, b: { left: number; top: number; right: number; bottom: number }) =>
      x > b.left + 0.5 && x < b.right - 0.5 && y > b.top + 0.5 && y < b.bottom - 0.5;

    const assertDrawnVisible = (path: typeof trai.main) => {
      for (let i = 0; i < path.kinds.length; i++) {
        if (path.kinds[i] !== 2) continue;
        const ax = path.pts[2 * i], ay = path.pts[2 * i + 1];
        const bx = path.pts[2 * i + 2], by = path.pts[2 * i + 3];
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        for (const [px, py] of [[ax, ay], [bx, by], [mx, my]]) {
          expect(px).toBeGreaterThanOrEqual(440 - 0.5);
          expect(px).toBeLessThanOrEqual(1000 + 0.5);
          expect(py).toBeGreaterThanOrEqual(60 - 0.5);
          expect(py).toBeLessThanOrEqual(800 + 0.5);
          expect(insideBox(px, py, selSign.rect)).toBe(false);
          expect(insideBox(px, py, peekSign.rect)).toBe(false);
          expect(insideBox(px, py, header.rect)).toBe(false);
          expect(insideBox(px, py, tabbar.rect)).toBe(false);
        }
      }
    };

    assertDrawnVisible(trai.main);
    for (const child of trai.children) assertDrawnVisible(child);

    // The horizontal chain split around the selected board (440..550 and 890..910) must be connected by a hop (kind 1) in order
    const drawnHorizontalPieces: [number, number][] = [];
    let hopAcrossBoard = false;
    for (let i = 0; i < trai.main.kinds.length; i++) {
      const ax = trai.main.pts[2 * i], ay = trai.main.pts[2 * i + 1];
      const bx = trai.main.pts[2 * i + 2], by = trai.main.pts[2 * i + 3];
      if (trai.main.kinds[i] === 2 && Math.abs(ay - 240) < 1 && Math.abs(by - 240) < 1) {
        const last = drawnHorizontalPieces[drawnHorizontalPieces.length - 1];
        if (last && Math.abs(last[1] - ax) < 0.5) last[1] = bx;
        else drawnHorizontalPieces.push([ax, bx]);
      }
      if (trai.main.kinds[i] === 1 && ax >= 548 && ax <= 912 && bx >= 548 && bx <= 912) {
        hopAcrossBoard = true;
      }
    }
    expect(drawnHorizontalPieces).toHaveLength(2);
    expect(drawnHorizontalPieces[0][0]).toBeCloseTo(440, 0);
    expect(drawnHorizontalPieces[0][1]).toBeCloseTo(550, 0);
    expect(drawnHorizontalPieces[1][0]).toBeCloseTo(890, 0);
    expect(drawnHorizontalPieces[1][1]).toBeCloseTo(910, 0);
    expect(hopAcrossBoard).toBe(true);

    // Hidden child cluster was dropped; only the clipped left-edge child remains
    expect(trai.children).toHaveLength(1);
    const drawnChildXs: number[] = [];
    for (let i = 0; i < trai.children[0].kinds.length; i++) {
      if (trai.children[0].kinds[i] === 2) {
        drawnChildXs.push(trai.children[0].pts[2 * i], trai.children[0].pts[2 * i + 2]);
      }
    }
    expect(Math.min(...drawnChildXs)).toBeCloseTo(440, 0);
    expect(Math.max(...drawnChildXs)).toBeCloseTo(490, 0);

    ctrl.dispose();
    lease.release();
  });

  it('bridges far children (> 30 px from main head at child start) with a lifted hop thread', async () => {
    setupHeroTarget();
    const img = setupPaintingImg();
    img.rect = { x: 0, y: 0, left: 0, top: 0, width: 390, height: 844, right: 390, bottom: 844 };

    const toPaint = (sx: number, sy: number): [number, number] => [
      (sx / 390) * 1024,
      (sy / 844) * 1536,
    ];
    const flat = (pts: [number, number][]) => pts.flatMap(([x, y]) => toPaint(x, y));

    const farChildAsset: LoomAsset = {
      version: 1,
      size: [1024, 1536],
      coverage: 0.96,
      strands: [
        {
          name: 'nang',
          entry: toPaint(100, 400),
          main: [flat([[100, 400], [180, 400], [260, 400]])],
          children: [
            // Near child (~10 px from main midpoint [180, 400]) -> no bridge hop
            { at: 0.5, chains: [flat([[180, 410], [190, 420]])] },
            // Far child (~100 px below main midpoint [180, 400]) -> must have a leading kind=1 lifted arc
            { at: 0.5, chains: [flat([[180, 500], [200, 520]])] },
          ],
        },
      ],
    };

    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => farChildAsset,
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });

    await vi.advanceTimersByTimeAsync(0);
    const nang = fake.scenes[0].strands.find((s) => s.name === 'nang')!;
    expect(nang.children).toHaveLength(2);

    const nearChild = nang.children.find((c) => Math.abs(c.pts[c.pts.length - 1] - 420) < 2)!;
    const farChild = nang.children.find((c) => Math.abs(c.pts[c.pts.length - 1] - 520) < 2)!;
    expect(nearChild.kinds[0]).toBe(2);
    expect(farChild.kinds[0]).toBe(1);
    // Bridge starts near the main strand (y ≈ 400) and arrives at the child's first drawn point [180, 500]
    expect(Math.abs(farChild.pts[1] - 400)).toBeLessThan(2);
    const firstDrawnIdx = Array.from(farChild.kinds).findIndex((k) => k === 2);
    expect(firstDrawnIdx).toBeGreaterThan(0);
    expect(farChild.pts[2 * firstDrawnIdx]).toBeCloseTo(180, 0);
    expect(farChild.pts[2 * firstDrawnIdx + 1]).toBeCloseTo(500, 0);
    // Non-decreasing vertex times across the bridged child
    for (let i = 1; i < farChild.tt.length; i++) {
      expect(farChild.tt[i]).toBeGreaterThanOrEqual(farChild.tt[i - 1]);
    }

    ctrl.dispose();
    lease.release();
  });

  it('passes the painting image to the renderer so the full moon shows through the board until its line weaves it', async () => {
    setupHeroTarget();
    const img = setupPaintingImg();
    // Place board directly overlapping the upper half of the moon
    const selSlot = getNode('.hang-slot.is-selected');
    selSlot.rect = { x: 40, y: 80, left: 40, top: 80, width: 310, height: 300, right: 350, bottom: 380 };
    const selSign = getNode('sel-sign');
    selSign.rect = { x: 40, y: 120, left: 40, top: 120, width: 310, height: 260, right: 350, bottom: 380 };
    selSlot.querySelector = (s: string) => (s === '.sign' ? selSign : null);

    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(fake.scenes).toHaveLength(1);
    const scene = fake.scenes[0];
    expect(scene.painting?.image).toBe(img);
    // Without a readable canvas there is no sky map: the cover falls back to the sky by distance.
    expect(scene.painting?.sky).toBeUndefined();

    // Moon center is around y ≈ 367: upper moon (y = 350) overlaps the board (<= 380), so the board weaves over it (finite T);
    // lower moon (y = 390) is outside the board (> 380), walled (T = Infinity), so the moon shines through its own window.
    const { gw, cell, T } = scene.weave;
    const gx = Math.floor(scene.moon.x / cell);
    const upperY = Math.floor((scene.moon.y - 10) / cell);
    const lowerY = Math.floor((scene.moon.y + 20) / cell);
    expect(Number.isFinite(T[upperY * gw + gx])).toBe(true);
    expect(T[lowerY * gw + gx]).toBe(Infinity);

    ctrl.dispose();
    lease.release();
  });

  it('keeps the thorn branch across the moon covered until its strand opens it, while the rest of the moon stays its own window', async () => {
    setupHeroTarget();
    const img = setupPaintingImg();
    // Ink map: one strong line across the moon at painting y = 380, x 460..520 (the moon sits at (500, 398), r 76).
    let dx = 0, dy = 0;
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        drawImage: (_img: unknown, x: number, y: number) => { dx = x; dy = y; },
        getImageData: (sx: number, sy: number, w: number, h: number) => {
          const data = new Uint8ClampedArray(w * h * 4);
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const px = sx + x - dx, py = sy + y - dy;
              const v = py === 380 && px >= 460 && px <= 520 ? 160 : 0;
              const i = (y * w + x) * 4;
              data[i] = data[i + 1] = data[i + 2] = v;
              data[i + 3] = 255;
            }
          }
          return { data, width: w, height: h };
        },
      }),
    };
    doc.createElement = (tag?: string) => (tag === 'canvas' ? canvas : new FakeNode());

    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(fake.scenes).toHaveLength(1);
    const { gw, cell, T } = fake.scenes[0].weave;
    const at = (px: number, py: number) => {
      const x = img.rect.left + (px / 1024) * img.rect.width;
      const y = img.rect.top + (py / 1536) * img.rect.height;
      return T[Math.floor(y / cell) * gw + Math.floor(x / cell)];
    };
    // The branch leaves the moon's wall: it opens with the weave, after the moon has shown.
    expect(Number.isFinite(at(490, 380))).toBe(true);
    expect(at(490, 380)).toBeGreaterThan(LOOM.moon[1]);
    // The moon away from the branch is still its own window.
    expect(at(500, 440)).toBe(Infinity);
    // The cover gets the painting's sky around the moon, read through the same canvas.
    expect(fake.scenes[0].painting?.sky?.lum.length).toBeGreaterThan(0);

    ctrl.dispose();
    lease.release();
  });

  it('does not open board cells over the moon before the board line passes them', async () => {
    setupHeroTarget();
    setupPaintingImg();
    // Place board overlapping the upper moon (moon center ~ (189, 367), r ~ 38 -> yTopMoon ~ 327)
    const selSlot = getNode('.hang-slot.is-selected');
    selSlot.rect = { x: 40, y: 80, left: 40, top: 80, width: 310, height: 300, right: 350, bottom: 380 };
    const selSign = getNode('sel-sign');
    selSign.rect = { x: 40, y: 120, left: 40, top: 120, width: 310, height: 260, right: 350, bottom: 380 };
    selSlot.querySelector = (s: string) => (s === '.sign' ? selSign : null);

    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });

    await vi.advanceTimersByTimeAsync(0);
    const scene = fake.scenes[0];
    const bang = scene.strands.find((s) => s.name === 'bang')!;
    expect(bang).toBeTruthy();

    // Find the earliest time any drawn board segment enters a cell near the left side at y = 340
    // In spec order, the clockwise loop visits top -> right -> bottom (R-to-L) -> left (B-to-T),
    // so the left side around (44, 340) is reached late (> 4.7 s), never opened early at 4.25 s by the top-down front override.
    const { gw, cell, T } = scene.weave;
    const leftEdgeGx = Math.floor(44 / cell);
    const leftEdgeGy = Math.floor(340 / cell);
    // Find actual time the board line passes near (44, 340)
    let lineAtLeft = Infinity;
    for (const p of [bang.main, ...bang.children]) {
      for (let i = 0; i < p.kinds.length; i++) {
        if (p.kinds[i] !== 2) continue;
        const ax = p.pts[2 * i], ay = p.pts[2 * i + 1];
        const bx = p.pts[2 * i + 2], by = p.pts[2 * i + 3];
        if (Math.min(ax, bx) <= 50 && Math.max(ay, by) >= 335 && Math.min(ay, by) <= 345) {
          lineAtLeft = Math.min(lineAtLeft, p.tt[i]);
        }
      }
    }
    expect(Number.isFinite(lineAtLeft)).toBe(true);
    expect(lineAtLeft).toBeGreaterThan(4.6);
    expect(T[leftEdgeGy * gw + leftEdgeGx]).toBeGreaterThanOrEqual(lineAtLeft - 0.05);

    ctrl.dispose();
    lease.release();
  });

  it('painting strands are timed along the smoothed path', async () => {
    setupHeroTarget();
    const img = setupPaintingImg();
    img.rect = { x: 0, y: 0, left: 0, top: 0, width: 512, height: 768, right: 512, bottom: 768 };

    // Build a raw 1-px pixel staircase (30 steps) in painting coordinates (1024x1536) plus a real >100° corner with long legs
    const stairFlat: number[] = [];
    for (let i = 0; i <= 40; i++) {
      stairFlat.push(300 + Math.ceil(i / 2), 600 + Math.floor(i / 2));
    }
    const cornerFlat = [400, 620, 440, 620, 420, 650]; // turn ~123.7°, legs 40 and 36 painting px

    const stairAsset: LoomAsset = {
      version: 1,
      size: [1024, 1536],
      coverage: 0.96,
      strands: [
        {
          name: 'nang',
          entry: [300, 600],
          main: [stairFlat],
          children: [{ at: 0.5, chains: [stairFlat.map((v, i) => (i % 2 === 0 ? v + 60 : v + 40)), cornerFlat] }],
        },
      ],
    };

    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => stairAsset,
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });

    await vi.advanceTimersByTimeAsync(0);
    const nang = fake.scenes[0].strands.find((s) => s.name === 'nang')!;
    expect(nang).toBeTruthy();

    // Extract drawn (kind === 2) vertices on main and check no 45°+ stair turns remain
    const drawnMain: [number, number][] = [];
    for (let i = 0; i < nang.main.kinds.length; i++) {
      if (nang.main.kinds[i] === 2) {
        if (drawnMain.length === 0) drawnMain.push([nang.main.pts[2 * i], nang.main.pts[2 * i + 1]]);
        drawnMain.push([nang.main.pts[2 * i + 2], nang.main.pts[2 * i + 3]]);
      }
    }
    expect(drawnMain.length).toBeGreaterThanOrEqual(2);
    let maxDeg = 0;
    for (let i = 1; i < drawnMain.length - 1; i++) {
      const [a, b, c] = [drawnMain[i - 1], drawnMain[i], drawnMain[i + 1]];
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      const deg = (Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy) * 180) / Math.PI;
      if (deg > maxDeg) maxDeg = deg;
    }
    expect(maxDeg).toBeLessThan(30);

    // Verify vertex timestamps strictly increase along the smoothed drawn segments
    for (let i = 1; i < nang.main.tt.length; i++) {
      expect(nang.main.tt[i]).toBeGreaterThanOrEqual(nang.main.tt[i - 1]);
    }

    // Real corner on child ([440, 620] painting -> [220, 310] screen) is preserved
    const cornerChild = nang.children.find((ch) => {
      for (let i = 0; i < ch.tt.length; i++) {
        if (Math.hypot(ch.pts[2 * i] - 220, ch.pts[2 * i + 1] - 310) < 0.5) return true;
      }
      return false;
    });
    expect(cornerChild).toBeTruthy();

    ctrl.dispose();
    lease.release();
  });

  it('clips the names strand ("ten") so nothing draws below the tab bar top', async () => {
    win.innerWidth = 430;
    win.innerHeight = 740;
    win.devicePixelRatio = 2;

    const tabbar = getNode('.gothic-tabbar');
    tabbar.rect = { x: 0, y: 668, left: 0, top: 668, width: 430, height: 72, right: 430, bottom: 740 };

    const namesEl = getNode('.gothic-hero-names');
    namesEl.rect = { x: 140, y: 510, left: 140, top: 510, width: 150, height: 50, right: 290, bottom: 560 };
    const nameText = { nodeType: 3, textContent: 'A', parentElement: namesEl };
    (namesEl as any).nodeType = 1;
    (namesEl as any).ownerDocument = doc;
    (namesEl as any).childNodes = [nameText];

    const ruleEl = getNode('.gothic-hero-foot .gothic-sheet-rule');
    ruleEl.rect = { x: 95, y: 580, left: 95, top: 580, width: 240, height: 18, right: 335, bottom: 598 };
    (ruleEl as any).ownerDocument = doc;

    // Link sits completely below tabTop (668), as happens on 430x740 with +65 px ribbon room.
    const linkEl = getNode('.gothic-home-link');
    linkEl.rect = { x: 140, y: 676, left: 140, top: 676, width: 150, height: 44, right: 290, bottom: 720 };
    const linkText = { nodeType: 3, textContent: 'X', parentElement: linkEl };
    (linkEl as any).nodeType = 1;
    (linkEl as any).ownerDocument = doc;
    (linkEl as any).childNodes = [linkText];

    doc.createRange = () => {
      let target: any = null;
      return {
        setStart(node: any) { target = node; },
        setEnd() {},
        getClientRects() {
          if (target === nameText) return [{ left: 190, top: 520, right: 220, bottom: 550, width: 30, height: 30 }];
          if (target === linkText) return [{ left: 190, top: 685, right: 220, bottom: 710, width: 30, height: 25 }];
          return [];
        },
      };
    };

    setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });

    await vi.advanceTimersByTimeAsync(0);
    const ten = fake.scenes[0].strands.find((s) => s.name === 'ten');
    expect(ten).toBeTruthy();

    for (const path of [ten!.main, ...ten!.children]) {
      for (let i = 0; i < path.kinds.length; i++) {
        if (path.kinds[i] !== 2) continue;
        expect(path.pts[2 * i + 1]).toBeLessThanOrEqual(668);
        expect(path.pts[2 * i + 3]).toBeLessThanOrEqual(668);
      }
    }

    ctrl.dispose();
    lease.release();
  });

  it('computes loom ribbon band width from the ribbon layer width (< 600 -> 36, >= 600 -> 52), not the viewport width', async () => {
    win.innerWidth = 1440;
    win.innerHeight = 900;
    win.devicePixelRatio = 1;

    // Desktop viewport (1440 px), but the ribbon layer itself is 560 px wide (< 600 -> band 36, k = 36/32 = 1.125).
    const hero = setupHeroTarget();
    hero.ribbon.rect = { x: 440, y: 80, left: 440, top: 80, width: 560, height: 700, right: 1000, bottom: 780 };
    // Re-register with a clean horizontal ribbon path spanning the ribbon layer [400..1040] in viewport coords.
    cleanHero?.();
    const weaves: (SilkWeave | null)[] = [];
    cleanHero = registerHeroHandoff(() => ({
      sign: hero.sign as unknown as HTMLElement,
      strings: hero.strings as unknown as SVGSVGElement,
      ribbon: hero.ribbon as unknown as HTMLElement,
      points: [
        [-40, 500, 0],
        [140, 500, 0],
        [280, 500, 0],
        [420, 500, 0],
        [600, 500, 0],
      ],
      hold: hero.hold,
      weave: (w: SilkWeave | null) => { weaves.push(w); },
    }));

    setupPaintingImg();
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => sampleAsset(),
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(fake.scenes).toHaveLength(1);
    expect(fake.scenes[0].ribbonViewport?.width).toBe(560);

    // Advance to the exact midpoint of LOOM.form (beat 8.825 s -> clock.form = 0.5).
    // On a horizontal path [400..1040] (L=640) with viewport [440..1000]:
    // With band=36 (k=1.125): leftEdge=404 -> s0≈4, rightEdge=1036 -> s1≈636, formMid ≈ 320 + 55*1.125 = 381.875.
    // With band=52 (k=1.625, viewport bug): leftEdge=388 -> s0=0, rightEdge=1052 -> s1=640, formMid ≈ 320 + 55*1.625 = 409.375.
    await vi.advanceTimersByTimeAsync(Math.round(8.825 * LOOM_STRETCH * 1000));
    const latestWeave = weaves.at(-1)!;
    expect(latestWeave).toBeTruthy();
    expect(latestWeave.form).toBeLessThan(395);
    expect(latestWeave.form).toBeGreaterThan(370);

    ctrl.dispose();
    lease.release();
  });

  it('weaves the shipped home-loom.json painting by beat 6.1 and both bars by beat 9.85 on 390x844 (spec §12)', async () => {
    const shippedAsset: LoomAsset = JSON.parse(readFileSync('public/worlds/gothic/home-loom.json', 'utf8'));
    win.innerWidth = 390;
    win.innerHeight = 844;
    win.devicePixelRatio = 2;

    const header = getNode('.gothic-header');
    header.rect = { x: 0, y: 0, left: 0, top: 0, width: 390, height: 56, right: 390, bottom: 56 };
    const brand = getNode('.gothic-brand');
    brand.rect = { x: 16, y: 14, left: 16, top: 14, width: 120, height: 28, right: 136, bottom: 42 };
    const brandText = { nodeType: 3, textContent: 'D', parentElement: brand };
    (brand as any).nodeType = 1;
    (brand as any).ownerDocument = doc;
    (brand as any).childNodes = [brandText];
    const avatar = getNode('.partner-switch .avatar');
    avatar.rect = { x: 336, y: 10, left: 336, top: 10, width: 36, height: 36, right: 372, bottom: 46 };
    (avatar as any).ownerDocument = doc;
    header.querySelector = (s: string) => {
      if (s === '.gothic-brand') return brand;
      if (s === '.partner-switch .avatar') return avatar;
      return null;
    };

    const tabbar = getNode('.gothic-tabbar');
    tabbar.rect = { x: 0, y: 770, left: 0, top: 770, width: 390, height: 74, right: 390, bottom: 844 };
    (tabbar as any).ownerDocument = doc;
    const diamond = getNode('.gothic-diamond');
    diamond.rect = { x: 34, y: 774, left: 34, top: 774, width: 10, height: 14, right: 44, bottom: 788 };
    (diamond as any).ownerDocument = doc;
    tabbar.querySelector = (s: string) => (s === '.gothic-diamond' ? diamond : null);
    tabbar.querySelectorAll = () => [];

    const stageArt = getNode('.gothic-home-stage > .hero-art');
    stageArt.rect = { x: 0, y: 56, left: 0, top: 56, width: 390, height: 714, right: 390, bottom: 770 };

    const img = setupPaintingImg();
    img.rect = { x: -61, y: 168, left: -61, top: 168, width: 512, height: 768, right: 451, bottom: 936 };

    const selSlot = getNode('.hang-slot.is-selected');
    selSlot.rect = { x: 51, y: 110, left: 51, top: 110, width: 288, height: 221, right: 339, bottom: 331 };
    const selSign = getNode('sel-sign-390');
    selSign.rect = { x: 51, y: 152, left: 51, top: 152, width: 288, height: 179, right: 339, bottom: 331 };
    selSlot.querySelector = (s: string) => (s === '.sign' ? selSign : null);

    const namesEl = getNode('.gothic-hero-names');
    namesEl.rect = { x: 90, y: 610, left: 90, top: 610, width: 210, height: 48, right: 300, bottom: 658 };
    const namesText = { nodeType: 3, textContent: 'A', parentElement: namesEl };
    (namesEl as any).nodeType = 1;
    (namesEl as any).ownerDocument = doc;
    (namesEl as any).childNodes = [namesText];
    const footEl = getNode('.gothic-hero-foot');
    footEl.rect = { x: 0, y: 595, left: 0, top: 595, width: 390, height: 170, right: 390, bottom: 765 };

    doc.createRange = () => {
      let target: any = null;
      return {
        setStart(node: any) { target = node; },
        setEnd() {},
        getClientRects() {
          if (target === brandText) return [{ left: 20, top: 18, right: 40, bottom: 38, width: 20, height: 20 }];
          if (target === namesText) return [{ left: 170, top: 616, right: 200, bottom: 650, width: 30, height: 34 }];
          return [];
        },
      };
    };

    setupHeroTarget();
    const fake = makeFakeRenderer();
    const lease = acquireHeroHandoff({ keepSign: true })!;
    const ctrl = runLoomIntro({
      canvas: loomCanvasNode as unknown as HTMLCanvasElement,
      doc: doc as unknown as Document,
      lease,
      asset: async () => shippedAsset,
      renderer: () => fake.renderer,
      raster: emptyRaster,
      sound: { play: () => null },
      now: () => Date.now(),
      onDone: vi.fn(),
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(fake.scenes).toHaveLength(1);
    const scene = fake.scenes[0];
    const strandNames = new Set(scene.strands.map((s) => s.name));
    for (const required of ['trang', 'nang', 'chang', 'trai', 'phai', 'dauTrai', 'dauPhai', 'tabTrai', 'tabPhai'] as const) {
      expect(strandNames.has(required), `missing strand ${required}`).toBe(true);
    }

    const { gw, gh, cell, T } = scene.weave;
    const moonWallR = scene.moon.r * 0.88;
    let maxPaintingT = -Infinity;
    let maxBarT = -Infinity;
    let paintingCells = 0;
    let barCells = 0;

    for (let gy = 0; gy < gh; gy++) {
      const y = (gy + 0.5) * cell;
      for (let gx = 0; gx < gw; gx++) {
        const x = (gx + 0.5) * cell;
        const t = T[gy * gw + gx];
        if (y < 56 || y >= 770) {
          barCells++;
          expect(Number.isFinite(t), `bar cell (${x},${y}) never woven`).toBe(true);
          if (t > maxBarT) maxBarT = t;
        } else {
          // Skip the moon's own open window (walled from t = 0 outside the board).
          const inBoard = x >= selSign.rect.left - 2 && x <= selSign.rect.right + 2 && y >= 110 && y <= selSign.rect.bottom + 2;
          const inMoonWall = !inBoard && Math.hypot(x - scene.moon.x, y - scene.moon.y) < moonWallR;
          if (inMoonWall) continue;
          paintingCells++;
          expect(Number.isFinite(t), `home cell (${x},${y}) never woven`).toBe(true);
          if (t > maxPaintingT) maxPaintingT = t;
        }
      }
    }

    expect(paintingCells).toBeGreaterThan(100_000);
    expect(barCells).toBeGreaterThan(30_000);
    expect(maxPaintingT).toBeLessThanOrEqual(6.1);
    expect(maxBarT).toBeLessThanOrEqual(9.85);

    ctrl.dispose();
    lease.release();
  });
});
