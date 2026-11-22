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
import { LOOM, loomClock } from '@/components/intro/loom/timeline';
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
    await at(5.9);
    expect(hero.weaves.at(-1)?.lanes.every((p) => p === 0) ?? true).toBe(true);
    expect(hero.sign.style.opacity).not.toBe('0');

    await at(0.4); // 6.3 s
    expect(hero.weaves.at(-1)).toBeTruthy();
    expect(hero.weaves.at(-1)!.lanes[0]).toBeGreaterThan(0);
    expect(hero.weaves.at(-1)!.lanes[0]).toBeLessThan(1e4);
    expect(hero.weaves.at(-1)!.amp).toBe(0);

    ctrl.dispose();
    lease.release();
  });

  it('plays the sound cues on the beats', async () => {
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
    await vi.advanceTimersByTimeAsync(10300);

    const cue = (name: GothicSoundEvent) => played.find((p) => p.event === name)?.t;
    const cues = (name: GothicSoundEvent) => played.filter((p) => p.event === name).map((p) => p.t);

    expect(cue('intro')).toBe(0);
    expect(cues('loomLaunch')).toEqual([2.15, 2.22, 2.29, 2.36, 2.43, 2.5, 2.57]);
    expect(played.filter((p) => p.event === 'loomLaunch').map((p) => p.args[0])).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(cues('loomPass')).toEqual([6.0, 6.56, 7.06, 7.52, 7.95]);
    expect(played.filter((p) => p.event === 'loomPass').map((p) => p.args[0])).toEqual([0, 1, 2, 3, 4]);
    expect(cue('loomVelvet')).toBeCloseTo(8.4, 2);
    expect(cue('loomChrome')).toBeCloseTo(8.55, 2);
    expect(stops.get('loomShimmer')).toHaveBeenCalled();

    lease.release();
  });

  it('completes at 10.2 s: reveal, complete, lease released with the ribbon finished', async () => {
    const hero = setupHeroTarget();
    setupPaintingImg();
    const fake = makeFakeRenderer();
    rendererMock.factory.mockReturnValue(fake.renderer);

    renderIntro();
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(10150);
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

    // Clock starts at t = 0 after layout: not done at +10.0 s, done at +10.2 s
    await vi.advanceTimersByTimeAsync(10000);
    expect(onDone).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(250);
    expect(onDone).toHaveBeenCalledOnce();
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

    // Waits up to 2500 ms for hero handoff, then lays out and runs 10.2 s
    await vi.advanceTimersByTimeAsync(2500);
    expect(fake.scenes).toHaveLength(1);
    const { weave } = fake.scenes[0];
    expect(fake.scenes[0].painting).toBeNull();
    for (let i = 0; i < weave.T.length; i++) {
      expect(weave.T[i]).toBeLessThanOrEqual(6.1);
    }

    await vi.advanceTimersByTimeAsync(10250);
    expect(onDone).toHaveBeenCalledOnce();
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
});
