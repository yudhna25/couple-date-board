import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { registerHeroHandoff } from '@/lib/hero-handoff';
import { introDuration } from '@/components/intro/sequence';
import { SCENE_LOADERS } from '@/components/intro/scenes';
import type { IntroScene } from '@/components/intro/scenes/types';
import { sceneVars } from '@/components/intro/scenes/stage';
import { getWorldPack } from '@/worlds';

const hooks = vi.hoisted(() => ({
  lastRan: false,
  cursor: 0,
  slots: [] as any[],
  effects: [] as (() => void)[],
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

import { Intro } from '@/components/intro/Intro';

type FakeAnimation = {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  effect: { setKeyframes: (keyframes: Keyframe[]) => void };
  cancelled: boolean;
  cancel: ReturnType<typeof vi.fn>;
  finish: ReturnType<typeof vi.fn>;
  onfinish: (() => void) | null;
};

class FakeNode extends EventTarget {
  clientWidth = 375;
  clientHeight = 812;
  isConnected = true;
  style: Record<string, any> = {
    opacity: '',
    overflow: '',
    transform: '',
    translate: '',
    scale: '',
    rotate: '',
    strokeDasharray: '',
    strokeDashoffset: '',
    setProperty(name: string, value: string) {
      this[name] = value;
    },
  };
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  animations: FakeAnimation[] = [];
  innerHTMLAssignments = 0;
  private markup = '';
  get innerHTML() {
    return this.markup;
  }
  set innerHTML(value: string) {
    this.markup = value;
    this.innerHTMLAssignments++;
  }
  focus = vi.fn();
  remove = vi.fn(() => {
    this.isConnected = false;
  });
  decode = vi.fn(() => Promise.resolve());
  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
    if (name.startsWith('data-')) {
      const camel = name
        .slice(5)
        .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      this.dataset[camel] = value;
    }
  }
  getAttribute(name: string) {
    return this.attrs[name] ?? null;
  }
  removeAttribute(name: string) {
    delete this.attrs[name];
    if (name.startsWith('data-')) {
      const camel = name
        .slice(5)
        .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      delete this.dataset[camel];
    }
  }
  getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    width: this.clientWidth,
    height: this.clientHeight,
    right: this.clientWidth,
    bottom: this.clientHeight,
    toJSON() {},
  });
  animate(keyframes: Keyframe[], options: KeyframeAnimationOptions = {}): Animation {
    const anim: FakeAnimation = {
      keyframes,
      options,
      effect: { setKeyframes: (frames) => { anim.keyframes = frames; } },
      cancelled: false,
      onfinish: null,
      cancel: vi.fn(() => {
        anim.cancelled = true;
      }),
      finish: vi.fn(),
    };
    this.animations.push(anim);
    allAnimations.push(anim);
    return anim as unknown as Animation;
  }
  children: FakeNode[] = [];
  className = '';
  textContent: string | null = null;
  appendChild(child: FakeNode) {
    this.children.push(child);
    return child;
  }
  querySelector(sel: string) {
    return getNode(sel);
  }
  querySelectorAll(sel: string) {
    return [getNode(sel)];
  }
}

let nodes: Map<string, FakeNode>;
let allAnimations: FakeAnimation[];
let doc: EventTarget & Record<string, any>;
let win: EventTarget & Record<string, any>;
let motion: EventTarget & { matches: boolean };
let stored: Map<string, string>;
let onReveal: ReturnType<typeof vi.fn>;
let onComplete: ReturnType<typeof vi.fn>;
let cleanHero: (() => void) | undefined;
let rootNode: FakeNode;

function getNode(key: string): FakeNode {
  if (!nodes.has(key)) nodes.set(key, new FakeNode());
  return nodes.get(key)!;
}

// Render until no layout/effects are queued, the way React settles a commit:
// the first pass is the hydration-safe shell, the second mounts the stage.
function renderIntro(replay = false): React.ReactElement<Record<string, any>> | null {
  let tree = renderOnce(replay);
  for (let i = 0; i < 3 && hooks.lastRan; i++) tree = renderOnce(replay);
  return tree;
}

let ribbonText = 'Thương nhau mỗi ngày';

function renderOnce(replay: boolean): React.ReactElement<Record<string, any>> | null {
  hooks.cursor = 0;
  const tree = Intro({
    replay,
    ribbonText,
    onReveal,
    onComplete,
  }) as React.ReactElement<Record<string, any>> | null;

  let wordIdx = 0;
  function visit(node: React.ReactNode) {
    if (!React.isValidElement(node)) {
      if (Array.isArray(node)) node.forEach(visit);
      return;
    }
    const el = node as React.ReactElement<Record<string, any>>;
    if (el.props.ref) {
      let key = el.props.className || String(el.type);
      if (typeof key === 'string' && key.startsWith('intro ')) {
        if (typeof el.props.ref === 'function') el.props.ref(rootNode);
        else el.props.ref.current = rootNode;
      } else {
        if (key.includes('intro-word')) key = `intro-word-${wordIdx++}`;
        const target = getNode(key);
        if (typeof el.props.ref === 'function') el.props.ref(target);
        else el.props.ref.current = target;
      }
    }
    React.Children.forEach(el.props.children, visit);
  }

  if (tree) visit(tree);
  const queued = hooks.effects.splice(0);
  hooks.lastRan = queued.length > 0;
  queued.forEach((fn) => fn());
  return tree;
}

function setupHeroTarget(opts?: { silkReady?: boolean }) {
  const sign = getNode('hero-sign');
  sign.getBoundingClientRect = () => ({
    x: 30,
    y: 120,
    left: 30,
    top: 120,
    width: 315,
    height: 184,
    right: 345,
    bottom: 304,
    toJSON() {},
  });
  const ribbon = getNode('.ribbon');
  ribbon.dataset.silkReady = opts?.silkReady === false ? 'false' : 'true';
  ribbon.getBoundingClientRect = () => ({
    x: 0,
    y: 80,
    left: 0,
    top: 80,
    width: 375,
    height: 480,
    right: 375,
    bottom: 560,
    toJSON() {},
  });
  const strings = getNode('hero-strings');
  const svgOutline = getNode('svg-outline');
  const svgBody = getNode('svg-body');
  const svgText = getNode('svg-text');

  let currentReveal = 1;
  const resume = vi.fn();
  const hold = vi.fn(() => resume);
  const land = vi.fn();
  const reveal = vi.fn((r: number, onTip?: (x: number, y: number, tx: number, ty: number) => void) => {
    currentReveal = r;
    const cut = r < 1;
    for (const s of [svgOutline, svgBody, svgText]) {
      s.style.strokeDasharray = cut ? '400 400' : '';
      s.style.strokeDashoffset = cut ? String(Math.round(400 * (1 - r))) : '';
    }
    if (onTip) {
      onTip(30 + r * 300, 200, 1, 0);
    }
  });

  const triggerSilkFallback = () => {
    ribbon.dataset.silkReady = 'false';
  };

  cleanHero = registerHeroHandoff(() => ({
    sign: sign as unknown as HTMLElement,
    ribbon: ribbon as unknown as HTMLElement,
    strings: strings as unknown as SVGSVGElement,
    points: [
      [0, 120, 0],
      [180, 140, 8],
      [375, 120, 0],
    ],
    hold,
    land,
    reveal,
  }));

  return {
    sign,
    ribbon,
    strings,
    svgOutline,
    svgBody,
    svgText,
    hold,
    resume,
    land,
    reveal,
    getCurrentReveal: () => currentReveal,
    triggerSilkFallback,
  };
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

async function prepIntro() {
  await vi.dynamicImportSettled();
  // Flush the font and decode promises before firing the playback timer.
  await Promise.resolve();
  await Promise.resolve();
  await vi.advanceTimersByTimeAsync(0);
}

function spyOnIllustrationLoader() {
  return vi.spyOn(SCENE_LOADERS as { illustration: () => Promise<IntroScene> }, 'illustration');
}

beforeEach(() => {
  vi.useFakeTimers();
  ribbonText = 'Thương nhau mỗi ngày';
  hooks.cursor = 0;
  hooks.slots = [];
  hooks.effects = [];
  nodes = new Map();
  allAnimations = [];
  stored = new Map();
  onReveal = vi.fn();
  onComplete = vi.fn();
  rootNode = new FakeNode();

  motion = Object.assign(new EventTarget(), { matches: false });
  const docEl = new FakeNode();
  doc = Object.assign(new EventTarget(), {
    hidden: false,
    activeElement: getNode('previous-focus'),
    body: new FakeNode(),
    documentElement: docEl,
    fonts: { ready: Promise.resolve() },
    querySelector: (sel: string) => (nodes.has(sel) ? nodes.get(sel)! : null),
    createElement: () => new FakeNode(),
  });
  win = Object.assign(new EventTarget(), {
    innerWidth: 375,
    innerHeight: 812,
    matchMedia: () => motion,
  });

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => {
      stored.set(k, v);
    },
  });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => {
      stored.set(k, v);
    },
  });
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    return setTimeout(() => fn(performance.now()), 16) as unknown as number;
  });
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

describe('Intro component', () => {
  it.each([true, false])('renders nothing and calls onReveal and onComplete once under reduced motion (hasTarget=%s)', (withTarget) => {
    if (withTarget) setupHeroTarget();
    motion.matches = true;
    const tree = renderIntro();
    expect(tree).toBeNull();
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it('takes the board pill from the ribbon tag line only when it is short and not the title', async () => {
    const { introPill } = await import('@/components/intro/Intro');
    expect(introPill('minthuw ♥ jue  ✦  OUR DATE BOARD')).toBe('minthuw ♥ jue');
    expect(introPill('Thương nhau mỗi ngày')).toBe('Thương nhau mỗi ngày');
    expect(introPill('OUR DATE BOARD ✦ x')).toBeNull();
    expect(introPill('a very long tag line that would crowd the board ✦ x')).toBeNull();
    expect(introPill('   ')).toBeNull();
  });

  it('first render matches the server even when already seen in a non-default world (no hydration mismatch)', () => {
    stored.set('cdb-preloader-seen', '1');
    doc.documentElement.setAttribute('data-art-style', 'pixel');
    hooks.cursor = 0;
    const first = renderOnce(false);
    expect(first).not.toBeNull();
    expect(first!.props.className).toBe('intro intro-world-illustration');
    // settling then skips without ever playing
    renderIntro();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(renderIntro()).toBeNull();
  });

  it('reveals at 4370 ms, lands at 5450 ms, and completes with the ribbon at 6900 ms', async () => {
    const hero = setupHeroTarget();
    const tree = renderIntro();
    expect(tree).not.toBeNull();
    expect(doc.documentElement.dataset.intro).toBe('on');

    await prepIntro();

    await vi.advanceTimersByTimeAsync(4369);
    expect(onReveal).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onReveal).toHaveBeenCalledOnce();
    expect(doc.documentElement.dataset.intro).toBe('reveal');

    await vi.advanceTimersByTimeAsync(5449 - 4370);
    expect(hero.land).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(hero.land).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(6100 - 5450);
    expect(hero.getCurrentReveal()).toBeGreaterThan(0);
    expect(hero.getCurrentReveal()).toBeLessThan(1);

    await vi.advanceTimersByTimeAsync(6899 - 6100);
    expect(onComplete).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(hero.getCurrentReveal()).toBe(1);
    expect(renderIntro()).toBeNull();
  });

  it('drops the title off the board at take-off and rides the pair inside the ribbon layer, removing it at the end', async () => {
    const hero = setupHeroTarget();
    renderIntro();
    await prepIntro();

    await vi.advanceTimersByTimeAsync(4210);
    const title = getNode('display-title sign-title intro-title');
    const fall = title.animations.at(-1)!;
    expect(fall.keyframes.at(-1)).toMatchObject({ opacity: 0 });

    await vi.advanceTimersByTimeAsync(6100 - 4210);
    expect(hero.ribbon.children).toHaveLength(1);
    const rider = hero.ribbon.children[0];
    expect(rider.className).toContain('intro-rider');
    // tip at viewport (x, 200) minus the layer origin (0, 80)
    expect(rider.style.translate).toMatch(/px 120px$/);
    expect(rider.style.opacity).toBe('1');

    await vi.advanceTimersByTimeAsync(10_000);
    expect(onComplete).toHaveBeenCalledOnce();
    expect(rider.remove).toHaveBeenCalled();
  });

  it('rides the pair inside the ribbon layer on phones too (behind the sign)', async () => {
    const hero = setupHeroTarget();
    const stageNode = new FakeNode();
    (hero.ribbon as unknown as { parentElement: FakeNode }).parentElement = stageNode;
    expect(win.innerWidth).toBe(375);
    renderIntro();
    await prepIntro();
    await vi.advanceTimersByTimeAsync(6100);
    expect(hero.ribbon.children).toHaveLength(1);
    expect(stageNode.children).toHaveLength(0);
    expect(hero.ribbon.children[0].className).not.toContain('is-front');
  });

  it('reveals at 4370 ms and completes at 5450 ms without a hero target', async () => {
    const tree = renderIntro();
    expect(tree).not.toBeNull();
    await prepIntro();

    await vi.advanceTimersByTimeAsync(4370);
    expect(onReveal).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(5449 - 4370);
    expect(onComplete).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onComplete).toHaveBeenCalledOnce();
    expect(onReveal).toHaveBeenCalledOnce();
    expect(renderIntro()).toBeNull();
  });

  it('mounts the Illustration scene in an aria-hidden canvas without the retired characters and particles', async () => {
    const elements = renderedElements(renderIntro());
    await prepIntro();

    expect(getNode('intro-scene-canvas').innerHTML).toContain('Chuyện');
    expect(elements.find((el) => el.props.className === 'intro-scene intro-scene-illustration')?.props['aria-hidden']).toBe('true');
    expect(elements.some((el) => /\bintro-(char|particle)\b/.test(el.props.className ?? ''))).toBe(false);
  });

  it('scopes the scene to its world\'s own colours and fonts whatever palette and font pair the couple chose', () => {
    const elements = renderedElements(renderIntro());
    const root = elements.find((el) => el.props.className === 'intro-scene intro-scene-illustration');
    expect(root?.props.style).toEqual(sceneVars(getWorldPack('illustration')));
  });

  it('plays the Illustration tracks and board arrival, and fades the scene at take-off', async () => {
    renderIntro();
    await prepIntro();

    expect(getNode('.il-closed').animations.map((anim) => anim.options.delay)).toEqual([500, 3570]);
    expect(getNode('.il-strokes').animations[0]?.options.delay).toBe(1320);
    expect(getNode('intro-board-dip').animations[0]?.options.delay).toBe(3910);
    const scene = getNode('intro-scene intro-scene-illustration');
    await vi.advanceTimersByTimeAsync(4199);
    expect(scene.animations).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(scene.animations).toHaveLength(1);
    expect(scene.animations[0].keyframes.map((frame) => frame.opacity)).toEqual([1, 0]);
    expect(scene.animations[0].options.duration).toBe(560);
  });

  it('lands the board before it takes off, even when its arrival started late', async () => {
    renderIntro();
    await prepIntro();
    const arrival = getNode('intro-board-dip').animations[0];
    await vi.advanceTimersByTimeAsync(4199);
    expect(arrival.finish).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(arrival.finish).toHaveBeenCalledOnce();
  });

  it('keeps the Cyberpunk card names in step with the ribbon text the couple saved', async () => {
    doc.documentElement.setAttribute('data-art-style', 'cyberpunk');
    ribbonText = 'minthuw ♥ jue  ✦  OUR DATE BOARD';
    renderIntro();
    // The saved theme lands while the scene chunk is still loading.
    ribbonText = 'An ♥ Bình  ✦  OUR DATE BOARD';
    renderIntro();
    await prepIntro();
    expect(getNode('[data-name="girl"]').textContent).toBe('An');
    expect(getNode('[data-name="boy"]').textContent).toBe('Bình');

    ribbonText = 'Thương nhau mỗi ngày';
    renderIntro();
    expect(getNode('[data-name="girl"]').textContent).toBe('');
    expect(getNode('[data-name="boy"]').textContent).toBe('');
  });

  it('finishes at the 2500 ms deadline when the scene chunk never arrives', async () => {
    const loader = spyOnIllustrationLoader().mockImplementation(() => new Promise(() => {}));
    renderIntro();

    await vi.advanceTimersByTimeAsync(2499);
    expect(loader).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(getNode('intro-scene-canvas').innerHTML).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('finishes immediately when the scene chunk rejects', async () => {
    spyOnIllustrationLoader().mockRejectedValue(new Error('chunk unavailable'));
    renderIntro();
    await prepIntro();
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('finishes immediately for a scene world without a registered loader', async () => {
    const loader = SCENE_LOADERS.illustration;
    delete SCENE_LOADERS.illustration;
    try {
      renderIntro();
      await prepIntro();
      expect(onReveal).toHaveBeenCalledOnce();
      expect(onComplete).toHaveBeenCalledOnce();
      expect(getNode('intro-scene-canvas').innerHTMLAssignments).toBe(0);
    } finally {
      SCENE_LOADERS.illustration = loader;
    }
  });

  it('never mounts a scene chunk that arrives after a tap skips the intro', async () => {
    const { scene } = await import('@/components/intro/scenes/illustration');
    const chunk = Promise.withResolvers<IntroScene>();
    const loader = spyOnIllustrationLoader().mockReturnValue(chunk.promise);
    const tree = renderIntro();
    const canvas = getNode('intro-scene-canvas');

    tree?.props.onClick();
    chunk.resolve(scene);
    await prepIntro();

    expect(loader).toHaveBeenCalledOnce();
    expect(canvas.innerHTMLAssignments).toBe(0);
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancels all animations and stops ticking when skipped at 1500 ms', async () => {
    const { scene } = await import('@/components/intro/scenes/illustration');
    const tick = vi.fn();
    spyOnIllustrationLoader().mockResolvedValue({ ...scene, tick });
    const tree = renderIntro();
    await prepIntro();

    await vi.advanceTimersByTimeAsync(1500);
    expect(tick).toHaveBeenCalled();
    const count = tick.mock.calls.length;
    tree?.props.onClick();
    expect(allAnimations.length).toBeGreaterThan(0);
    expect(allAnimations.every((anim) => anim.cancelled)).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    expect(tick).toHaveBeenCalledTimes(count);
  });

  it('replays a cached scene from the beginning in a fresh canvas, mounting once', async () => {
    renderIntro();
    await prepIntro();
    await vi.advanceTimersByTimeAsync(5450);
    expect(renderIntro()).toBeNull();
    const firstCanvas = getNode('intro-scene-canvas');
    expect(firstCanvas.innerHTMLAssignments).toBe(1);

    hooks.slots = [];
    nodes = new Map();
    rootNode = new FakeNode();
    onComplete.mockClear();
    renderIntro(true);
    await prepIntro();
    const replayCanvas = getNode('intro-scene-canvas');
    expect(replayCanvas).not.toBe(firstCanvas);
    expect(replayCanvas.innerHTMLAssignments).toBe(1);
    expect(replayCanvas.innerHTML).toBe(firstCanvas.innerHTML);
    expect(getNode('.il-closed').animations.map((anim) => anim.options.delay)).toEqual([500, 3570]);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it.each([0.2, 1.5, 3.1, 3.8, 5.4])(
    'skips cleanly at %s s with a hero target: cancels animations, clears timers, removes overlay, releases lease, calls callbacks once',
    async (skipSec) => {
      const hero = setupHeroTarget();
      const tree = renderIntro();
      await prepIntro();

      await vi.advanceTimersByTimeAsync(Math.round(skipSec * 1000));
      tree?.props.onClick();

      expect(onReveal).toHaveBeenCalledOnce();
      expect(onComplete).toHaveBeenCalledOnce();
      // React owns the overlay node: the intro hides it and lets React unmount it.
      // Removing it by hand makes React's own removeChild throw and crashes the app.
      expect(rootNode.remove).not.toHaveBeenCalled();
      expect(rootNode.style.visibility).toBe('hidden');
      expect(hero.sign.style.opacity).toBe('');
      expect(hero.ribbon.style.opacity).toBe('');
      expect(hero.getCurrentReveal()).toBe(1);
      expect(allAnimations.length).toBeGreaterThan(0);
      for (const anim of allAnimations) {
        expect(anim.cancelled).toBe(true);
      }

      // Advancing further fires nothing more
      await vi.advanceTimersByTimeAsync(10_000);
      expect(onReveal).toHaveBeenCalledOnce();
      expect(onComplete).toHaveBeenCalledOnce();
      expect(renderIntro()).toBeNull();
    },
  );

  it.each([0.2, 1.5, 3.1, 3.8, 5.4])(
    'skips cleanly at %s s without a hero target',
    async (skipSec) => {
      const tree = renderIntro();
      await prepIntro();

      await vi.advanceTimersByTimeAsync(Math.round(skipSec * 1000));
      tree?.props.onClick();

      expect(onReveal).toHaveBeenCalledOnce();
      expect(onComplete).toHaveBeenCalledOnce();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(onReveal).toHaveBeenCalledOnce();
      expect(onComplete).toHaveBeenCalledOnce();
    },
  );

  it('stays on the guest path when the hero registers at 3950 ms after board arrival starts', async () => {
    renderIntro();
    await prepIntro();

    await vi.advanceTimersByTimeAsync(3950);
    const hero = setupHeroTarget();

    await vi.advanceTimersByTimeAsync(5449 - 3950);

    expect(hero.hold).not.toHaveBeenCalled();
    expect(hero.land).not.toHaveBeenCalled();
    expect(hero.reveal).not.toHaveBeenCalled();
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it('keeps the board in its slot when a hero registers before board arrival', async () => {
    renderIntro();
    await prepIntro();
    await vi.advanceTimersByTimeAsync(3800);
    const hero = setupHeroTarget();
    expect(hero.hold).toHaveBeenCalledOnce();

    const boardX = getNode('intro-board-x');
    const boardY = getNode('intro-board-y');
    const fittedScale = 375 / 390;
    const fittedY = (812 - 844 * fittedScale) / 2;
    expect(parseFloat(boardX.style.width) * Number(boardY.style.scale)).toBeCloseTo(316 * fittedScale);
    const dy = parseFloat(boardY.style.translate.split(' ')[1]);
    const centerY = parseFloat(boardX.style.top) + parseFloat(boardX.style.height) / 2 + dy;
    expect(centerY).toBeCloseTo(fittedY + (320 + 170 / 2) * fittedScale);

    const arrival = getNode('intro-board-dip').animations[0];
    expect(arrival.options.delay).toBe(3910);
    expect(arrival.keyframes[0].transform).toContain(`translateY(${30 * (315 / 316)}px)`);

    await vi.advanceTimersByTimeAsync(4200 - 3800);
    const takeOff = boardY.animations[0].keyframes[0];
    expect(Number(takeOff.scale)).toBeCloseTo(Number(boardY.style.scale), 3);
    await vi.advanceTimersByTimeAsync(1250);
    expect(hero.land).toHaveBeenCalledOnce();
  });

  it.each([0.2, 1.5, 3.1, 3.8, 5.4])('ends as a skip when a resize event fires at %s s', async (resizeSec) => {
    const hero = setupHeroTarget();
    renderIntro();
    await prepIntro();

    await vi.advanceTimersByTimeAsync(Math.round(resizeSec * 1000));
    expect(onComplete).not.toHaveBeenCalled();

    win.innerWidth = 812;
    win.innerHeight = 375;
    win.dispatchEvent(new Event('resize'));

    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(hero.getCurrentReveal()).toBe(1);
    expect(hero.sign.style.opacity).toBe('');
  });

  it('reveals the SVG path fully and ends cleanly if silk triggers onFallback during the pull', async () => {
    const hero = setupHeroTarget({ silkReady: true });
    renderIntro();
    await prepIntro();

    await vi.advanceTimersByTimeAsync(6200);
    expect(onComplete).not.toHaveBeenCalled();

    hero.triggerSilkFallback();
    await vi.advanceTimersByTimeAsync(32);

    expect(onComplete).toHaveBeenCalledOnce();
    expect(hero.getCurrentReveal()).toBe(1);
    expect(hero.svgBody.style.strokeDasharray).toBe('');
    expect(hero.svgBody.style.strokeDashoffset).toBe('');
  });

  it('waits when mounted while hidden, plays when shown, and ends when hidden mid-intro', async () => {
    const loader = spyOnIllustrationLoader();
    doc.hidden = true;
    renderIntro();

    await prepIntro();
    await vi.advanceTimersByTimeAsync(8000);
    expect(loader).toHaveBeenCalledOnce();
    expect(getNode('intro-scene-canvas').innerHTMLAssignments).toBe(0);
    expect(onReveal).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();

    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    await prepIntro();
    expect(loader).toHaveBeenCalledOnce();
    expect(getNode('intro-scene-canvas').innerHTMLAssignments).toBe(1);

    await vi.advanceTimersByTimeAsync(1200);
    expect(onComplete).not.toHaveBeenCalled();

    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(onReveal).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it('swallows Tab and Arrow keys and ends on Escape, Enter, or Space', async () => {
    renderIntro();
    await prepIntro();

    for (const key of ['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageDown', 'Home', 'End']) {
      const ev = new Event('keydown', { cancelable: true });
      Object.assign(ev, { key });
      doc.dispatchEvent(ev);
      expect(ev.defaultPrevented, `expected ${key} to be preventDefaulted`).toBe(true);
      expect(onComplete).not.toHaveBeenCalled();
    }

    for (const endKey of ['Escape', 'Enter', ' ']) {
      for (const slot of hooks.slots) slot?.cleanup?.();
      hooks.slots = [];
      hooks.effects = [];
      stored.clear();
      onReveal.mockClear();
      onComplete.mockClear();
      renderIntro(true);
      await prepIntro();

      const ev = new Event('keydown', { cancelable: true });
      Object.assign(ev, { key: endKey });
      doc.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(true);
      expect(onReveal).toHaveBeenCalledOnce();
      expect(onComplete).toHaveBeenCalledOnce();
    }
  });

  describe('manga script (anime world)', () => {
    const all = (tree: React.ReactNode): React.ReactElement<Record<string, any>>[] => {
      const out: React.ReactElement<Record<string, any>>[] = [];
      const v = (n: React.ReactNode) => {
        if (!React.isValidElement(n)) { if (Array.isArray(n)) n.forEach(v); return; }
        out.push(n as React.ReactElement<Record<string, any>>);
        React.Children.forEach((n as React.ReactElement<Record<string, any>>).props.children, v);
      };
      v(tree);
      return out;
    };
    const cls = (e: React.ReactElement<Record<string, any>>) => String(e.props.className ?? '');

    it('draws four manga panels instead of the couple, with decorative SFX', () => {
      doc.documentElement.setAttribute('data-art-style', 'anime');
      const els = all(renderIntro());
      expect(els.filter((e) => /(^| )manga-panel( |$)/.test(cls(e)))).toHaveLength(4);
      expect(els.some((e) => cls(e).includes('intro-char'))).toBe(false);
      const lines = els.filter((e) => /(^| )manga-(sfx|line)( |$)/.test(cls(e)));
      expect(lines).toHaveLength(5);
      for (const l of lines) expect(l.props['aria-hidden']).toBe('true');
    });

    it('inks panel 1 first, then flies the board off at 4.2 s even with no hero to land on', async () => {
      doc.documentElement.setAttribute('data-art-style', 'anime');
      renderIntro();
      await prepIntro();
      await vi.advanceTimersByTimeAsync(10);
      const border1 = getNode('manga-panel-border manga-panel-border-1');
      expect(border1.animations.some((a) => (a.keyframes[0] as any).strokeDashoffset === 1)).toBe(true);
      expect(getNode('manga-panel-art manga-panel-art-1').animations.length).toBeGreaterThan(0);
      // The frame is drawn in real pixels (no viewBox stretch), so the stroke dash covers the whole edge.
      const panel1 = getNode('manga-panel manga-panel-1');
      expect(parseFloat(border1.getAttribute('width') ?? '0')).toBeCloseTo(parseFloat(panel1.style.width) - 3, 1);
      expect(parseFloat(border1.getAttribute('height') ?? '0')).toBeCloseTo(parseFloat(panel1.style.height) - 3, 1);
      const flightsBefore = getNode('intro-board-x').animations.length;
      await vi.advanceTimersByTimeAsync(4200);
      expect(getNode('intro-board-x').animations.length).toBeGreaterThan(flightsBefore);
      const total = Math.round(introDuration({ desktop: false, ribbon: false }) * 1000);
      await vi.advanceTimersByTimeAsync(total - 4210 + 50);
      expect(onComplete).toHaveBeenCalledOnce();
    });

    it('renders art object-position from panel data and hot tone classes on heart SFX', () => {
      doc.documentElement.setAttribute('data-art-style', 'anime');
      const els = all(renderIntro());
      const arts = els.filter((e) => cls(e).includes('manga-panel-art'));
      expect(arts.map((a) => a.props.style?.objectPosition)).toEqual([
        '50% 50%',
        '50% 20%',
        '50% 18%',
        '50% 100%',
      ]);
      const lines = els.filter((e) => /(^| )manga-(sfx|line)( |$)/.test(cls(e)));
      expect(lines.filter((l) => cls(l).includes('is-hot')).map((l) => l.props.children)).toEqual([
        'ドキッ♡',
        'きゅん♡',
      ]);
    });

    it.each([
      [375, 812],
      [390, 844],
      [1440, 900],
    ])('positions every SFX and speech line at runtime inside its panel with zero face overlap at %sx%s', async (vw, vh) => {
      const {
        MANGA_SCRIPT,
        boxesOverlap,
        coverCropRect,
        estimateMangaLineSize,
        mangaPage,
        projectImageBox,
      } = await import('@/components/intro/manga/script');
      const { introStage } = await import('@/lib/intro-stage');

      win.innerWidth = vw;
      win.innerHeight = vh;
      doc.documentElement.setAttribute('data-art-style', 'anime');
      setupHeroTarget();
      renderIntro();
      await prepIntro();
      await vi.advanceTimersByTimeAsync(10);

      const stage = introStage({
        vw,
        vh,
        signRect: { x: 30, y: 120, w: 315, h: 184 },
        girlAspect: 1,
        boyAspect: 1,
      });
      const { panels, boardSlot } = mangaPage(stage, vw);

      MANGA_SCRIPT.forEach((entry, i) => {
        const panel = panels[i];
        const crop = coverCropRect(panel, entry.size, entry.position);
        const faces = entry.faces.map((f) => projectImageBox(crop, f));
        const placedBoxes: { x: number; y: number; w: number; h: number }[] = [];

        entry.sfx.forEach((line, j) => {
          const hot = line.tone === 'hot' ? ' is-hot' : '';
          const node = getNode(`manga-${line.kind} manga-${line.kind}-${entry.panel}-${j}${hot}`);
          const left = parseFloat(node.style.left);
          const top = parseFloat(node.style.top);
          expect(Number.isFinite(left), `P${entry.panel}:${line.text} style.left`).toBe(true);
          expect(Number.isFinite(top), `P${entry.panel}:${line.text} style.top`).toBe(true);
          const base = estimateMangaLineSize(line, vw);
          const fontSize = node.style.fontSize ? parseFloat(node.style.fontSize) : base.fontSize;
          const scale = fontSize / base.fontSize;
          const dim = estimateMangaLineSize(line, vw, scale);
          const box = { x: left, y: top, w: dim.w, h: dim.h };
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.x + box.w).toBeLessThanOrEqual(panel.w + 0.5);
          expect(box.y + box.h).toBeLessThanOrEqual(panel.h + 0.5);
          for (const f of faces) {
            expect(boxesOverlap(box, f), `P${entry.panel}:${line.text} at ${vw}x${vh}`).toBe(false);
          }
          if (entry.panel === 4) {
            const localSlot = { x: boardSlot.x - panel.x, y: boardSlot.y - panel.y, w: boardSlot.w, h: boardSlot.h };
            expect(boxesOverlap(box, localSlot), `P4:${line.text} behind board`).toBe(false);
          }
          for (const prev of placedBoxes) {
            expect(boxesOverlap(box, prev), `P${entry.panel} sibling overlap`).toBe(false);
          }
          placedBoxes.push(box);
        });
      });
    });

    it('shrinks further if measured DOM offsetWidth still grazes a projected face after first pass', async () => {
      const { MANGA_SCRIPT, boxesOverlap, coverCropRect, mangaPage, projectImageBox } = await import('@/components/intro/manga/script');
      const { introStage } = await import('@/lib/intro-stage');
      win.innerWidth = 1440;
      win.innerHeight = 900;
      doc.documentElement.setAttribute('data-art-style', 'anime');
      // Simulate a desktop Panel 2 balloon whose real DOM width only drops below 51px
      // when fontSize drops below 16px (after first-pass box.scale = 0.72 gives ~18.7px).
      const line2 = getNode('manga-line manga-line-2-0') as FakeNode & { offsetWidth?: number; offsetHeight?: number };
      Object.defineProperty(line2, 'offsetWidth', {
        get() {
          const fs = parseFloat(this.style.fontSize);
          return Number.isFinite(fs) && fs < 16 ? 38 : 54;
        },
      });
      Object.defineProperty(line2, 'offsetHeight', { get: () => 95 });
      setupHeroTarget();
      renderIntro();
      await prepIntro();
      await vi.advanceTimersByTimeAsync(10);

      const stage = introStage({ vw: 1440, vh: 900, signRect: { x: 30, y: 120, w: 315, h: 184 }, girlAspect: 1, boyAspect: 1 });
      const panel2 = mangaPage(stage, 1440).panels[1];
      const face2 = projectImageBox(coverCropRect(panel2, MANGA_SCRIPT[1].size, MANGA_SCRIPT[1].position), MANGA_SCRIPT[1].faces[0]);
      const placed = { x: parseFloat(line2.style.left), y: parseFloat(line2.style.top), w: line2.offsetWidth!, h: line2.offsetHeight! };
      expect(placed.w).toBe(38);
      expect(boxesOverlap(placed, face2)).toBe(false);
    });
  });
});
