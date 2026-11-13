import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as React from 'react';
import type { SilkRibbonProps } from '@/components/silk/SilkRibbon';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import { pageRibbonPath, revealAtY, joinFromHeroPath, pageRibbonFronts, pageRibbonSegments } from '@/lib/page-ribbon';

// Run the component's own effects in node: only hook scheduling, the DOM, the
// hero handoff registry and the GPU boundary (SilkRibbon's handle) are faked.
const hooks = vi.hoisted(() => ({ cursor: 0, slots: [] as unknown[], effects: [] as (() => void)[] }));
const hero = vi.hoisted(() => ({ path: null as RibbonPoint[] | null, listeners: new Set<() => void>() }));
vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return { ...actual,
    useRef: (initial: unknown) => { const i = hooks.cursor++; return hooks.slots[i] ?? (hooks.slots[i] = { current: initial }); },
    useState: (initial: unknown) => {
      const i = hooks.cursor++;
      const state = (hooks.slots[i] ?? (hooks.slots[i] = { value: typeof initial === 'function' ? (initial as () => unknown)() : initial })) as { value: unknown };
      return [state.value, (v: unknown) => { state.value = typeof v === 'function' ? (v as (p: unknown) => unknown)(state.value) : v; }];
    },
    useEffect: (effect: () => void | (() => void), deps: unknown[]) => {
      const i = hooks.cursor++;
      const prior = hooks.slots[i] as { deps: unknown[]; cleanup?: () => void } | undefined;
      if (!prior || deps.some((d, k) => !Object.is(d, prior.deps[k]))) hooks.effects.push(() => { prior?.cleanup?.(); hooks.slots[i] = { deps, cleanup: effect() }; });
    },
  };
});
vi.mock('@/lib/hero-handoff', () => ({
  // Like the real registry: viewport px, so the hero moves up as the page scrolls.
  getHeroHandoff: () => {
    const w = globalThis.window as unknown as { scrollX: number; scrollY: number };
    return { signRect: null, ribbonPath: hero.path?.map(p => [p[0] - w.scrollX, p[1] - w.scrollY, p[2]]) ?? null, ribbonViewport: null };
  },
  subscribeHeroHandoff: (fn: () => void) => { hero.listeners.add(fn); if (hero.path) fn(); return () => hero.listeners.delete(fn); },
}));
import { PageRibbon } from '@/components/silk/PageRibbon';
import { SilkRibbon } from '@/components/silk/SilkRibbon';

type El = React.ReactElement<Record<string, any>>;
const handle = { setPath: vi.fn(), setReveal: vi.fn(), setViewOffset: vi.fn(), setMasks: vi.fn() };
let frames: Map<number, FrameRequestCallback>, serial: number;
let win: EventTarget & Record<string, any>, doc: EventTarget & Record<string, any>;
let resize: ResizeObserverCallback, mutate: MutationCallback, intersect: IntersectionObserverCallback;
let observed: unknown[]; let ioOptions: IntersectionObserverInit | undefined; let sideColumn: { x: number; y: number; w: number; h: number } | null;
const heroStage = { getBoundingClientRect: () => rect(0, 0, 375, 400) };
let cards: Array<{ x: number; y: number; w: number; h: number }>;
let silkProps: SilkRibbonProps | undefined;
let lastTree: El | null;
const HERO_PATH: RibbonPoint[] = [[32, 500, 0], [132, 400, 0], [300, 200, 0]];

const rect = (x: number, y: number, w: number, h: number) => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON() {} });
function cardNodes() {
  // viewport rects = document rects − scroll
  return cards.map(c => ({ getBoundingClientRect: () => rect(c.x - win.scrollX, c.y - win.scrollY, c.w, c.h) }));
}
function render() {
  hooks.cursor = 0; silkProps = undefined;
  const tree = PageRibbon({ ribbonText: 'Thương nhau' }) as El | null;
  const visit = (v: React.ReactNode) => {
    if (!React.isValidElement(v)) { if (Array.isArray(v)) v.forEach(visit); return; }
    const el = v as El;
    if (el.type === SilkRibbon) { silkProps = el.props as SilkRibbonProps; (el.props as any).ref.current = handle; }
    else if (el.props.ref && typeof el.props.ref === 'object') el.props.ref.current = { style: {}, setAttribute() {} };
    React.Children.forEach(el.props.children, visit);
  };
  if (tree) visit(tree);
  hooks.effects.splice(0).forEach(e => e());
  lastTree = tree;
  return tree;
}
/** Render until state settles, like React commits. */
function settle() { let t = render(); for (let i = 0; i < 3; i++) t = render(); return t; }
/** Mount, measure in a frame, commit the measured tree, paint in the next frame. */
function run() { settle(); tick(); const t = settle(); tick(); return t; }
const tick = () => { const p = [...frames.values()]; frames.clear(); p.forEach(fn => fn(0)); };
const expectedPath = () => {
  const band = Math.max(64, Math.min(116, Math.round(win.innerWidth * 0.075 / 8) * 8));
  // HERO_PATH is in document px, so the join never depends on scroll.
  return pageRibbonPath({ join: joinFromHeroPath(HERO_PATH, 0, 0)!, cards, band, pageW: win.innerWidth });
};

beforeEach(() => {
  vi.stubGlobal('React', React);
  hooks.cursor = 0; hooks.slots = []; hooks.effects = [];
  frames = new Map(); serial = 0; hero.path = HERO_PATH; hero.listeners.clear();
  Object.values(handle).forEach(f => f.mockReset());
  cards = [{ x: 48, y: 700, w: 310, h: 180 }, { x: 48, y: 898, w: 310, h: 220 }];
  win = Object.assign(new EventTarget(), { innerWidth: 375, innerHeight: 812, scrollX: 0, scrollY: 0,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  const docEl = { dataset: {} as Record<string, string>, scrollWidth: 375, scrollHeight: 2000 };
  doc = Object.assign(new EventTarget(), { documentElement: docEl, hidden: false,
    querySelector: (sel: string) => (sel === '.tl' ? (cards.length ? { getBoundingClientRect: () => rect(48, 700 - win.scrollY, 310, 600) } : null)
      : sel === '.hero-stage' ? heroStage
      : sel === '.tab1-grid > :nth-child(2)' ? (sideColumn ? { getBoundingClientRect: () => rect(sideColumn!.x - win.scrollX, sideColumn!.y - win.scrollY, sideColumn!.w, sideColumn!.h) } : null)
      : null),
    querySelectorAll: (sel: string) => (sel === '.tl > .st' ? cardNodes() : []),
    fonts: { ready: Promise.resolve() } });
  vi.stubGlobal('window', win); vi.stubGlobal('document', doc);
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.set(++serial, fn); return serial; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  observed = []; ioOptions = undefined; sideColumn = null;
  vi.stubGlobal('ResizeObserver', class { constructor(fn: ResizeObserverCallback) { resize = fn; } observe(t: unknown) { observed.push(t); } disconnect() {} });
  vi.stubGlobal('MutationObserver', class { constructor(fn: MutationCallback) { mutate = fn; } observe() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { constructor(fn: IntersectionObserverCallback, o?: IntersectionObserverInit) { intersect = fn; ioOptions = o; } observe() {} disconnect() {} });
});
afterEach(() => {
  for (const slot of hooks.slots) (slot as { cleanup?: () => void })?.cleanup?.();
  vi.unstubAllGlobals();
});

it('renders nothing without stage cards', () => {
  cards = [];
  run();
  expect(silkProps).toBeUndefined();
});

it('waits while the intro is on, then mounts when it ends', () => {
  doc.documentElement.dataset.intro = 'on';
  run();
  expect(silkProps).toBeUndefined();
  doc.documentElement.dataset.intro = 'reveal';
  mutate([], {} as MutationObserver);
  run();
  expect(silkProps).toBeDefined();
});

it('draws the page path with the hero band settings', () => {
  run();
  expect(silkProps!.points).toEqual(expectedPath());
  expect(silkProps!.width).toBe(64);
  expect(silkProps!.wave).toBe(1.45);
  expect(silkProps!.tieStart).toBe(true);
  expect(silkProps!.twist).toBe(0);
  expect(silkProps!.ribbonText).toBe('Thương nhau');
  // dense enough that corner folds stay smooth
  expect(silkProps!.segments).toBe(pageRibbonSegments(expectedPath()));
});

it('first frame matches the current scroll', () => {
  win.scrollY = 900;
  run();
  const path = expectedPath();
  expect(handle.setViewOffset).toHaveBeenLastCalledWith(0, 900);
  expect(handle.setReveal.mock.calls.at(-1)![0]).toBeCloseTo(revealAtY(path, 900 + 0.75 * 812), 6);
});

it('scroll drives view offset, reveal and masks in one frame', () => {
  run();
  [handle.setViewOffset, handle.setReveal, handle.setMasks].forEach(f => f.mockClear());
  win.scrollY = 300; win.dispatchEvent(new Event('scroll'));
  win.dispatchEvent(new Event('scroll'));
  expect(handle.setReveal).not.toHaveBeenCalled();
  tick();
  expect(handle.setViewOffset).toHaveBeenCalledTimes(1);
  expect(handle.setViewOffset).toHaveBeenLastCalledWith(0, 300);
  expect(handle.setReveal.mock.calls.at(-1)![0]).toBeCloseTo(revealAtY(expectedPath(), 300 + 609), 6);
  const [rects, fronts] = handle.setMasks.mock.calls.at(-1)!;
  expect(rects).toEqual(cards);
  expect(fronts).toEqual(pageRibbonFronts(expectedPath(), cards.length));
});

it('a card resize rebuilds the path and keeps the same tip', () => {
  win.scrollY = 400;
  run();
  handle.setPath.mockClear();
  cards[0] = { ...cards[0], h: 320 };
  cards[1] = { ...cards[1], y: 1038 };
  resize([], {} as ResizeObserver); tick();
  expect(handle.setPath).toHaveBeenCalledTimes(1);
  expect(handle.setPath.mock.calls[0][0]).toEqual(expectedPath());
  expect(handle.setReveal.mock.calls.at(-1)![0]).toBeCloseTo(revealAtY(expectedPath(), 400 + 609), 6);
});

it('a window resize refreshes path, masks and view together', () => {
  run();
  [handle.setPath, handle.setMasks, handle.setViewOffset].forEach(f => f.mockClear());
  win.innerWidth = 1440; win.innerHeight = 900;
  cards = [{ x: 140, y: 760, w: 360, h: 180 }];
  win.dispatchEvent(new Event('resize')); tick();
  expect(handle.setPath).toHaveBeenCalledTimes(1);
  expect(handle.setMasks).toHaveBeenCalledTimes(1);
  expect(handle.setViewOffset).toHaveBeenCalledTimes(1);
  expect(handle.setPath.mock.calls[0][0]).toEqual(expectedPath());
});

it('waits for the hero join, then draws when the handoff notifies', () => {
  hero.path = null;
  run();
  expect(silkProps).toBeUndefined();
  hero.path = HERO_PATH;
  hero.listeners.forEach(fn => fn());
  run();
  expect(silkProps).toBeDefined();
  expect(silkProps!.points).toEqual(expectedPath());
});

it('masks only the 16 cards nearest the viewport', () => {
  cards = Array.from({ length: 30 }, (_, i) => ({ x: 48, y: 700 + i * 200, w: 310, h: 180 }));
  win.scrollY = 3000;
  run();
  const [rects] = handle.setMasks.mock.calls.at(-1)!;
  expect(rects.length).toBeLessThanOrEqual(16);
  for (const r of rects) {
    expect(r.y + r.h).toBeGreaterThan(3000 - 812);
    expect(r.y).toBeLessThan(3000 + 2 * 812);
  }
});

it('pauses while the timeline is off screen', () => {
  run();
  intersect([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
  settle();
  expect(silkProps!.paused).toBe(true);
});

it('falls back to a masked SVG revealed by dashoffset', () => {
  win.scrollY = 300;
  run();
  silkProps!.onFallback!();
  const tree = run();
  const found: El[] = [];
  const visit = (v: React.ReactNode) => { if (!React.isValidElement(v)) { if (Array.isArray(v)) v.forEach(visit); return; } found.push(v as El); React.Children.forEach((v as El).props.children, visit); };
  visit(tree);
  expect(found.some(e => e.type === SilkRibbon)).toBe(false);
  const mask = found.find(e => e.type === 'mask');
  expect(mask).toBeDefined();
  const body = found.find(e => e.type === 'path' && e.props.pathLength === 1);
  expect(body!.props.mask).toMatch(/^url\(#/);
  expect(body!.props.d).toMatch(/^M32\.0,500\.0 /);
});

it('reduced motion pins the reveal at 1', () => {
  win.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  win.scrollY = 0;
  run();
  expect(handle.setReveal.mock.calls.at(-1)?.[0] ?? 1).toBe(1);
});

it('unmount stops listening', () => {
  run();
  for (const slot of hooks.slots) (slot as { cleanup?: () => void })?.cleanup?.();
  handle.setViewOffset.mockClear();
  win.scrollY = 50; win.dispatchEvent(new Event('scroll')); tick();
  expect(handle.setViewOffset).not.toHaveBeenCalled();
  void lastTree;
});

it('renders through a Portal so fixed means the viewport, not the animated tab page', async () => {
  const { Portal } = await import('@/components/Portal');
  const tree = run();
  expect(tree!.type).toBe(Portal);
});

it('re-measures when entrance animations end (cards measured mid-animation otherwise)', () => {
  run();
  handle.setPath.mockClear();
  cards[0] = { ...cards[0], y: 724 };
  doc.dispatchEvent(new Event('animationend')); tick();
  expect(handle.setPath).toHaveBeenCalledTimes(1);
  expect(handle.setPath.mock.calls[0][0]).toEqual(expectedPath());
});

it('watches the hero stage, whose height moves the timeline without resizing it', () => {
  run();
  expect(observed).toContain(heroStage);
});

it('hides the canvas while paused and only pauses once well off screen', () => {
  run();
  expect(ioOptions?.rootMargin).toBe('50% 0px');
  intersect([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
  const tree = settle();
  const wrapper = (tree as El).props.children as El;
  expect(wrapper.props.style?.visibility).toBe('hidden');
});

it('masks the side column so straps run behind it, never in front', () => {
  sideColumn = { x: 382, y: 700, w: 330, h: 500 };
  run();
  const [rects, fronts] = handle.setMasks.mock.calls.at(-1)!;
  expect(rects.at(-1)).toEqual(sideColumn);
  expect(fronts.at(-1)).toEqual([2, 2, 2, 2]);
});

it('rounds the band to 8 px so window drags do not recreate the WebGL context each pixel', () => {
  win.innerWidth = 1440; win.innerHeight = 900;
  run();
  expect(silkProps!.width).toBe(112);
});
