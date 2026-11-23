import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as React from 'react';
import type { SilkRibbonProps, SilkRibbonHandle } from '@/components/silk/SilkRibbon';
import type { DatePlan } from '@/types/domain';

// Exercise the hero's own effects/RAF in node; only hook scheduling and DOM/GPU
// boundaries are substituted (there is no browser renderer in this repository).
const hooks = vi.hoisted(() => ({ cursor: 0, slots: [] as unknown[], layoutEffects: [] as (() => void)[], effects: [] as (() => void)[] }));
const world = vi.hoisted(() => ({ style: 'illustration' }));
vi.mock('@/components/ArtWorldProvider', () => ({ useArtStyle: () => world.style, useArtWorld: () => ({ id: world.style }) }));
vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return { ...actual,
    useId: () => 'hero-test',
    useMemo: (make: () => unknown) => make(),
    useRef: (initial: unknown) => {
      const i = hooks.cursor++;
      return hooks.slots[i] ?? (hooks.slots[i] = { current: initial });
    },
    useState: (initial: unknown) => {
      const i = hooks.cursor++;
      const state = (hooks.slots[i] ?? (hooks.slots[i] = { value: initial })) as { value: unknown };
      return [state.value, (value: unknown) => { state.value = value; }];
    },
    useLayoutEffect: (effect: () => void | (() => void), deps: unknown[]) => {
      const i = hooks.cursor++;
      const prior = hooks.slots[i] as { deps: unknown[]; cleanup?: () => void } | undefined;
      if (!prior || deps.some((d, k) => !Object.is(d, prior.deps[k]))) {
        hooks.layoutEffects.push(() => { prior?.cleanup?.(); hooks.slots[i] = { deps, cleanup: effect() }; });
      }
    },
    useEffect: (effect: () => void | (() => void), deps: unknown[]) => {
      const i = hooks.cursor++;
      const prior = hooks.slots[i] as { deps: unknown[]; cleanup?: () => void } | undefined;
      if (!prior || deps.some((d, k) => !Object.is(d, prior.deps[k]))) {
        hooks.effects.push(() => { prior?.cleanup?.(); hooks.slots[i] = { deps, cleanup: effect() }; });
      }
    },
  };
});
import { HangingSignsHero } from '@/components/tab1-current/HangingSignsHero';
import { SilkRibbon } from '@/components/silk/SilkRibbon';

type Element = React.ReactElement<Record<string, any>>;
const dates: DatePlan[] = ['a', 'b'].map((id) => ({ id, creatorId: 'partner_a', title: id,
  visibility: 'public', revealAt: null, vibe: null, status: 'scheduled', createdAt: '', stages: [] }));
let frames: Map<number, FrameRequestCallback>, serial: number, now: number, reduced: boolean;
let win: EventTarget, doc: EventTarget & { hidden: boolean };
let intersect: IntersectionObserverCallback;
let resize: ResizeObserverCallback;
let resizeTargets: unknown[];
let motion: EventTarget & { matches: boolean; addListener: () => void; removeListener: () => void };
let nodes: Map<string, ReturnType<typeof node>>;
let silkProps: (SilkRibbonProps & { ref: React.RefObject<SilkRibbonHandle> }) | undefined;
const setPath = vi.fn(), setReveal = vi.fn();
function rect(x: number, y: number, width: number, height: number): DOMRect {
  return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height, toJSON() {} };
}
function node(key: string) {
  const attrs: Record<string, string> = {};
  const properties: Record<string, string> = {};
  const style: Record<string, string> & {
    setProperty(name: string, value: string): void;
    getPropertyValue(name: string): string;
    removeProperty(name: string): string;
  } = Object.assign(
    {} as Record<string, string>,
    {
      setProperty: (name: string, value: string) => { properties[name] = value; },
      getPropertyValue: (name: string) => properties[name] ?? '',
      removeProperty: (name: string) => { const prev = properties[name] ?? ''; delete properties[name]; return prev; },
    },
  );
  return { style, properties,
    dataset: {} as Record<string, string>, clientWidth: key === 'hero-stage' ? 343 : 375,
    clientHeight: 520, offsetWidth: 300, offsetHeight: 240, offsetTop: 52,
    scrollLeft: 0, scrollTo: vi.fn(),
    parentElement: { offsetLeft: key === 'signwrap1' ? 750 : 250, offsetWidth: 420, querySelector: () => null },
    getBoundingClientRect: () => key.startsWith('signwrap') ? rect(25, 150, 300, 240) : rect(-16, 100, 375, 520),
    setAttribute: (name: string, value: string) => { attrs[name] = value; }, attrs,
    getTotalLength: () => 400, getPointAtLength: (length: number) => ({ x: length, y: 50 }),
  };
}
function render(selectedDateId = 'a', afterLayout?: () => void) {
  hooks.cursor = 0; silkProps = undefined;
  const tree = HangingSignsHero({ heroDates: dates, selectedDateId, onSelectDateId: vi.fn(), viewerId: 'partner_a',
    ribbonText: 'Thương nhau mỗi ngày', nowMs: 0 });
  const found: Element[] = [];
  let sign = 0, path = 0;
  function visit(value: React.ReactNode) {
    if (!React.isValidElement(value)) { if (Array.isArray(value)) value.forEach(visit); return; }
    const el = value as Element; found.push(el);
    if (el.type === SilkRibbon) {
      silkProps = el.props as typeof silkProps;
      silkProps!.ref.current = { setPath, setReveal };
    } else if (el.props.ref) {
      let key = el.props.className || el.type;
      if (key === 'signwrap') key += sign++;
      if (key === 'path') key += path++;
      if (!nodes.has(key)) nodes.set(key, node(key));
      const target = nodes.get(key);
      if (typeof el.props.ref === 'function') el.props.ref(target);
      else el.props.ref.current = target;
    }
    React.Children.forEach(el.props.children, visit);
  }
  visit(tree);
  hooks.layoutEffects.splice(0).forEach((effect) => effect());
  afterLayout?.();
  hooks.effects.splice(0).forEach((effect) => effect());
  return found;
}
function tick(time: number) {
  now = time;
  const pending = [...frames.values()]; frames.clear(); pending.forEach((fn) => fn(time));
}
beforeEach(() => {
  hooks.cursor = 0; hooks.slots = []; hooks.layoutEffects = []; hooks.effects = [];
  world.style = 'illustration';
  nodes = new Map(); frames = new Map(); resizeTargets = []; serial = 0; now = 0; reduced = false; setPath.mockReset(); setReveal.mockReset();
  win = Object.assign(new EventTarget(), { innerWidth: 375, devicePixelRatio: 3,
    matchMedia: (query: string) => {
      if (query.includes('reduce')) { motion.matches = reduced; return motion; }
      return { matches: true };
    } });
  motion = Object.assign(new EventTarget(), { matches: false, addListener() {}, removeListener() {} });
  doc = Object.assign(new EventTarget(), {
    hidden: false,
    documentElement: { classList: { contains: () => false } },
  });
  vi.stubGlobal('window', win); vi.stubGlobal('document', doc);
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.set(++serial, fn); return serial; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class { constructor(fn: ResizeObserverCallback) { resize = fn; } observe(target: unknown) { resizeTargets.push(target); } disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { constructor(fn: IntersectionObserverCallback) { intersect = fn; } observe() {} disconnect() {} });
});

it('nails Anime strings to the rule and fades swing ink in the spring loop', () => {
  world.style = 'anime';
  render();
  const sign = nodes.get('signwrap0')!;
  const opacity = () => Number(sign.properties['--manga-swing-opacity']);
  expect(nodes.get('path0')!.attrs.d).toMatch(/^M39,0 .*34\.0,74\.0$/);
  expect(opacity()).toBe(0);
  tick(16);
  expect(opacity()).toBeGreaterThan(0);
  expect(nodes.get('path0')!.attrs.d).toMatch(/^M39,0 (?!.*34\.0,74\.0$)/);
  for (let t = 32; t <= 3000; t += 16) tick(t);
  expect(opacity()).toBe(0);
  render('b');
  tick(3024);
  expect(Number(nodes.get('signwrap1')!.properties['--manga-swing-opacity'])).toBeGreaterThan(0);
  motion.matches = true;
  motion.dispatchEvent(new Event('change'));
  expect(Number(nodes.get('signwrap1')!.properties['--manga-swing-opacity'])).toBe(0);
});

it('centres the selected chapter in the desktop splash rail', () => {
  world.style = 'anime';
  Object.assign(win, { innerWidth: 1440 });
  nodes.set('sign-rail count-2', { ...node('sign-rail count-2'), clientWidth: 920 });
  render();
  const rail = nodes.get('sign-rail count-2')!;
  expect(rail.scrollTo).not.toHaveBeenCalled();
  render('b');
  expect(rail.scrollTo).toHaveBeenCalledWith({ left: 500, behavior: 'smooth' });
});
afterEach(() => {
  for (const slot of hooks.slots) (slot as { cleanup?: () => void })?.cleanup?.();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});

it('retains a rendered SVG until silk is ready and restores it on fallback', () => {
  const tree = render();
  expect(tree.some((el) => el.type === 'svg' && el.props.className === 'ribbon-fallback')).toBe(true);
  expect(silkProps).toBeDefined();
  expect(silkProps!.ribbonText).toBe('Thương nhau mỗi ngày');
  expect(silkProps!.pauseWhileScrolling).toBe(true);
  const layer = nodes.get('ribbon')!;
  expect(layer.dataset.silkReady).not.toBe('true');
  silkProps!.onReady!();
  expect(layer.dataset.silkReady).toBe('true');
  silkProps!.onFallback!();
  expect(layer.dataset.silkReady).toBe('false');
  expect(nodes.get('ribbon-body')!.attrs.d).toMatch(/^M/);
});

it('feeds physics into the same reusable CSS-pixel path and respects pause/resume', () => {
  render();
  expect(setPath).toHaveBeenCalledOnce();
  const path = setPath.mock.calls[0][0];
  const tuples = [...path];
  // Phone runs bottom-left → top-right like desktop: point 0 is the on-screen join
  // at (0.5·band, H − 0.5·band); the right end climbs well above the hero's midline.
  expect(path[0][0]).toBe(32); expect(path[0][1]).toBe(488); expect(path[0][2]).toBe(0);
  expect(path[4][0]).toBe(397.5); expect(path[4][1]).toBeLessThan(488 - 0.5 * 520); expect(Math.abs(path[4][2])).toBeGreaterThan(5);
  tick(16); tick(32);
  expect(setPath.mock.calls.at(-1)![0]).toBe(path);
  path.forEach((p: unknown, i: number) => expect(p).toBe(tuples[i]));
  const calls = setPath.mock.calls.length;
  doc.hidden = true; tick(48);
  expect(frames.size).toBe(0); expect(setPath).toHaveBeenCalledTimes(calls);
  doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange')); tick(64);
  expect(setPath.mock.calls.length).toBeGreaterThan(calls);
  intersect([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver); tick(80);
  const offscreenCalls = setPath.mock.calls.length;
  tick(96); expect(setPath).toHaveBeenCalledTimes(offscreenCalls);
  intersect([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  // Let the selection spring settle, then idle drawing pauses during scroll.
  for (let t = 112; t <= 5000; t += 16) tick(t);
  win.dispatchEvent(new Event('scroll'));
  const beforeScroll = setPath.mock.calls.length;
  tick(now + 64); expect(setPath).toHaveBeenCalledTimes(beforeScroll);
  tick(now + 180); expect(setPath.mock.calls.length).toBeGreaterThan(beforeScroll);
});

it.each([[375, 64], [1440, 112], [1920, 116]])('sizes the rolling silk for a %i px viewport', (viewport, width) => {
  Object.assign(win, { innerWidth: viewport });
  render(); render();
  expect(silkProps!.width).toBe(width);
  // A full roll shows the blank back; a bounded flex keeps the print facing out.
  expect(silkProps!.twist).toBe(0);
  expect(silkProps!.wave).toBeGreaterThan(1);
  expect(silkProps!.wave).toBeLessThan(Math.PI / 2);
  expect(silkProps!.twistSpeed).toBeGreaterThan(0);
});

it('tracks full-bleed viewport resizing even when the centered hero dimensions stay fixed', () => {
  render();
  expect(resizeTargets).toContain(nodes.get('ribbon'));
  Object.assign(win, { innerWidth: 1440 });
  nodes.get('ribbon')!.clientWidth = 1440;
  resize([], {} as ResizeObserver); render();
  expect(silkProps!.width).toBe(112);
  // desktop join is on screen too: 0.5 × 112 (band rounded to 8 px)
  expect(setPath.mock.calls.at(-1)![0][0][0]).toBe(56);
});

it('restores a current SVG immediately when a painted renderer becomes unavailable offscreen', () => {
  render(); silkProps!.onReady!();
  intersect([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver); tick(80);
  nodes.get('ribbon-body')!.attrs.d = '';
  nodes.get('ribbon')!.clientWidth = 500;
  expect(silkProps!.onNotReady).toBeTypeOf('function');
  silkProps!.onNotReady!();
  expect(nodes.get('ribbon')!.dataset.silkReady).toBe('false');
  // rebuilt for the current 500 px layer: the right end sits at 1.06 × 500
  expect(nodes.get('ribbon-body')!.attrs.d).toMatch(/^M32\.0,/);
  expect(nodes.get('ribbon-body')!.attrs.d).toMatch(/ 530\.0,[\d.-]+$/);
  expect(frames.size).toBe(0);
});

it('refreshes the handoff centerline on read while the physics loop is idle', async () => {
  const { getHeroHandoff } = await import('@/lib/hero-handoff');
  render();
  const previous = getHeroHandoff().ribbonPath![2][2];
  intersect([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver); tick(80);
  now = 3000;
  nodes.get('ribbon')!.clientWidth = 500;
  const current = getHeroHandoff().ribbonPath!;
  // the join stays pinned; the right end follows the new 500 px width (530 − 16 viewport offset)
  expect(current[0][0]).toBe(16);
  expect(current[4][0]).toBe(514);
  expect(current[2][2]).not.toBe(previous);
});

it('resumes the hero wave from the held frame rather than jumping over the intro interval', async () => {
  const { acquireHeroHandoff, getHeroHandoff } = await import('@/lib/hero-handoff');
  render(); tick(80);
  const lease = acquireHeroHandoff()!;
  const point = [...lease.ribbonPath![2]];
  now = 3580; tick(now);
  expect(getHeroHandoff().ribbonPath![2]).toEqual(point);
  lease.release();
  expect(getHeroHandoff().ribbonPath![2]).toEqual(point);
  tick(3596);
  expect(Math.abs(getHeroHandoff().ribbonPath![2][2]-point[2])).toBeLessThan(1);
});

it('publishes ready layout, reads the selected sign and current viewport path, and clears on unmount', async () => {
  const { getHeroHandoff, subscribeHeroHandoff } = await import('@/lib/hero-handoff');
  expect(getHeroHandoff()).toEqual({ signRect: null, ribbonPath: null, ribbonViewport: null });
  const ready = vi.fn(); const unsubscribe = subscribeHeroHandoff(ready);
  render(); expect(ready).toHaveBeenCalledOnce();
  let handoff = getHeroHandoff();
  expect(handoff.signRect).toMatchObject({ x: 25, y: 150, width: 300, height: 240 });
  expect(handoff.ribbonViewport).toMatchObject({ x: -16, y: 100, width: 375, height: 520 });
  expect(handoff.ribbonPath![0][0]).toBe(16);
  expect(handoff.ribbonPath![0][1]).toBe(588);
  nodes.get('signwrap1')!.getBoundingClientRect = () => rect(40, 180, 250, 200);
  render('b'); handoff = getHeroHandoff();
  expect(handoff.signRect).toMatchObject({ x: 40, y: 180 });
  const beforeScroll = handoff.ribbonPath![0][1];
  // A 200 px scroll moves the layer and the sign together; the viewport path follows.
  nodes.get('ribbon')!.getBoundingClientRect = () => rect(-16, -100, 375, 520);
  nodes.get('signwrap1')!.getBoundingClientRect = () => rect(40, -20, 250, 200);
  expect(getHeroHandoff().ribbonPath![0][1]).toBeCloseTo(beforeScroll - 200);
  const late = vi.fn(); const stopLate = subscribeHeroHandoff(late); expect(late).toHaveBeenCalledOnce();
  unsubscribe(); stopLate();
  for (const slot of hooks.slots) (slot as { cleanup?: () => void })?.cleanup?.();
  expect(getHeroHandoff()).toEqual({ signRect: null, ribbonPath: null, ribbonViewport: null });
});

it('keeps the SVG static and stops idle RAF under reduced motion', () => {
  reduced = true; render(); tick(16);
  expect(nodes.get('ribbon-body')!.attrs.d).toMatch(/^M/);
  expect(nodes.get('ribbon')!.dataset.silkReady).not.toBe('true');
  expect(frames.size).toBe(0);
});

it('waits for a nonzero first layout before notifying the intro', async () => {
  const { getHeroHandoff, subscribeHeroHandoff } = await import('@/lib/hero-handoff');
  nodes.set('hero-stage', { ...node('hero-stage'), clientWidth: 0 });
  nodes.set('ribbon', { ...node('ribbon'), clientWidth: 0 });
  const ready = vi.fn(); const stop = subscribeHeroHandoff(ready);
  render();
  expect(ready).not.toHaveBeenCalled();
  expect(getHeroHandoff().ribbonPath).toBeNull();
  nodes.get('hero-stage')!.clientWidth = 343; nodes.get('ribbon')!.clientWidth = 375;
  resize([], {} as ResizeObserver);
  expect(ready).toHaveBeenCalledOnce();
  expect(getHeroHandoff().ribbonPath).toHaveLength(5);
  stop();
});

it('switches an already painted ribbon to a static SVG when reduced motion changes', () => {
  render(); silkProps!.onReady!(); tick(16);
  motion.matches = true; motion.dispatchEvent(new Event('change'));
  expect(nodes.get('ribbon')!.dataset.silkReady).toBe('false');
  const path = nodes.get('ribbon-body')!.attrs.d;
  for (let t = 32; t < 2000; t += 16) tick(t);
  expect(nodes.get('ribbon-body')!.attrs.d).toBe(path);
  expect(frames.size).toBe(0);
});

it('lets an intro lease reveal the silk with viewport tips, and release it fully revealed', async () => {
  const { acquireHeroHandoff } = await import('@/lib/hero-handoff');
  render(); silkProps!.onReady!(); tick(16);
  expect(setReveal).not.toHaveBeenCalled();
  const lease = acquireHeroHandoff()!;
  const tip = vi.fn();
  lease.setRibbonReveal(0.3, tip);
  expect(setReveal).toHaveBeenLastCalledWith(0.3, expect.any(Function));
  setReveal.mock.calls.at(-1)![1](10, 20, 1, 0);
  expect(tip).toHaveBeenCalledWith(-6, 120, 1, 0);
  lease.release();
  expect(setReveal).toHaveBeenLastCalledWith(1, undefined);
});

it('reveals the SVG fallback with one shared dash offset and a tip from the stroke', async () => {
  const { acquireHeroHandoff } = await import('@/lib/hero-handoff');
  render(); tick(16);
  const lease = acquireHeroHandoff()!;
  const tip = vi.fn();
  lease.setRibbonReveal(0.3, tip);
  const body = nodes.get('ribbon-body')!.style as Record<string, string>;
  for (const key of ['ribbon-outline', 'ribbon-body', 'textPath']) {
    const style = nodes.get(key)!.style as Record<string, string>;
    expect(style.strokeDasharray).toBe('400 400');
    expect(style.strokeDashoffset).toBe('280');
  }
  expect(tip).toHaveBeenCalledOnce();
  const [x, y, tx, ty] = tip.mock.calls[0];
  expect(x).toBeCloseTo(104); expect(y).toBeCloseTo(150); expect(tx).toBeCloseTo(1); expect(ty).toBeCloseTo(0);
  lease.release();
  expect(body.strokeDashoffset).toBe('');
  expect(body.strokeDasharray).toBe('');
});

it('lands the held sign: shows it and starts its spring with the given kick', async () => {
  const { acquireHeroHandoff } = await import('@/lib/hero-handoff');
  render(); for (let t = 16; t <= 5000; t += 16) tick(t);
  const lease = acquireHeroHandoff()!;
  const sign = nodes.get('signwrap0')!.style as Record<string, string>;
  expect(sign.opacity).toBe('0');
  lease.land({ vx: 0, vy: 760, vr: 0.9 });
  expect(sign.opacity).toBeUndefined();
  tick(now + 16);
  const y = Number(/translate3d\([-\d.]+px, ([-\d.]+)px/.exec(sign.transform)![1]);
  expect(y).toBeGreaterThan(5);
  lease.release();
});

it('keepSign hold puts the selected sign at rest before measuring', async () => {
  const { acquireHeroHandoff } = await import('@/lib/hero-handoff');
  world.style = 'gothic';
  render();
  // On mount the selection swing kicks the selected sign; tick a few frames so it is mid-swing with 3D rotation
  tick(16);
  tick(32);
  tick(48);
  const signNode = nodes.get('signwrap0')!;
  const swingingTransform = signNode.style.transform;
  expect(swingingTransform).toMatch(/rotateZ\((?!0\.00deg)/);
  expect(swingingTransform).toMatch(/rotateX\((?!0\.0deg)/);

  // Regular intro hold (keepSign: false) must still freeze the swinging pose in place
  const frozenLease = acquireHeroHandoff()!;
  expect(signNode.style.transform).toBe(swingingTransform);
  frozenLease.release();

  // Re-kick mid-swing via fresh tick, then acquire with keepSign: true
  tick(64);
  expect(signNode.style.transform).toMatch(/rotateZ\((?!0\.00deg)/);

  const restTransformsSeen: string[] = [];
  const origRect = signNode.getBoundingClientRect;
  signNode.getBoundingClientRect = () => {
    restTransformsSeen.push(signNode.style.transform);
    return origRect();
  };

  const keptLease = acquireHeroHandoff({ keepSign: true })!;
  // Sign must be at rest with no 3D rotation BEFORE signRect is measured
  expect(restTransformsSeen.length).toBeGreaterThan(0);
  for (const tf of restTransformsSeen) {
    expect(tf).not.toMatch(/rotate[XYZ]\((?!0(?:\.0+)?deg)/);
    expect(tf).not.toContain('perspective(');
  }
  expect(signNode.style.transform).toBe('none');
  // Strings also snapped back to rest
  const restVine = nodes.get('path0')!.attrs.d;

  // Ticking while held keeps sign at rest
  tick(120);
  expect(signNode.style.transform).toBe('none');

  // Even if HangingSignsHero re-runs its effect while held (e.g. cold-load resize or ribbon update), the sign stays at rest
  resize([], {} as ResizeObserver);
  tick(128);
  expect(signNode.style.transform).toBe('none');

  // Releasing resumes from rest without a kick
  keptLease.release();
  tick(136);
  tick(152);
  const afterTransform = signNode.style.transform;
  expect(afterTransform === 'none' || /translate3d\(0\.0px, 0\.0px, 0\) rotateZ\(0\.00deg\) rotateY\(0\.0deg\) rotateX\(0\.0deg\)/.test(afterTransform)).toBe(true);
  expect(nodes.get('path0')!.attrs.d).toBe(restVine);
});

it('sets --gothic-ribbon-room on the gothic stage and stays stable when re-measured with room applied', () => {
  world.style = 'gothic';
  Object.assign(win, { innerWidth: 430 });

  let appliedRoom = 0;
  const stage = node('hero-stage gothic-home-stage');
  const setPropSpy = vi.fn((name: string, value: string) => {
    stage.properties[name] = value;
    if (name === '--gothic-ribbon-room') appliedRoom = parseFloat(value) || 0;
  });
  stage.style.setProperty = setPropSpy;
  stage.clientWidth = 430;
  Object.defineProperty(stage, 'clientHeight', { get: () => 614 + appliedRoom });
  stage.getBoundingClientRect = () => rect(0, 56, 430, 614 + appliedRoom);

  const imgEl = {
    getBoundingClientRect: () => rect(-42, 56 + 73.7, 438, 657),
  };
  const namesEl = {
    getBoundingClientRect: () => rect(16, 56 + 445.6 + appliedRoom, 398, 54),
  };
  Object.assign(stage, {
    querySelector: (sel: string) => {
      if (sel === '.gothic-hero-art img') return imgEl;
      if (sel === '.gothic-hero-names') return namesEl;
      return null;
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  Object.assign(doc, {
    createRange: () => ({
      selectNodeContents: () => {},
      getBoundingClientRect: () => rect(144, 56 + 445.6 + appliedRoom, 142, 54),
    }),
  });

  const ribbon = node('ribbon');
  ribbon.clientWidth = 430;
  ribbon.getBoundingClientRect = () => rect(0, 56, 430, 614 + appliedRoom);
  nodes.set('hero-stage gothic-home-stage', stage);
  nodes.set('ribbon', ribbon);

  render();

  const firstRoom = parseFloat(stage.properties['--gothic-ribbon-room']);
  expect(firstRoom).toBeGreaterThanOrEqual(60);
  expect(stage.properties['--gothic-ribbon-room']).toBe(`${firstRoom}px`);
  const callsAfterMount = setPropSpy.mock.calls.filter(([k]) => k === '--gothic-ribbon-room').length;
  expect(callsAfterMount).toBe(1);

  // Re-measuring after layout applies --gothic-ribbon-room (stage taller, names shifted down by room) must not change it.
  resize([], {} as ResizeObserver);
  expect(stage.properties['--gothic-ribbon-room']).toBe(`${firstRoom}px`);
  expect(setPropSpy.mock.calls.filter(([k]) => k === '--gothic-ribbon-room').length).toBe(1);
});

it('measures the hem from layout, so the scroll parallax on the painting never changes the room (final review, 23/11)', () => {
  world.style = 'gothic';
  Object.assign(win, { innerWidth: 430 });

  let appliedRoom = 0;
  const stage = node('hero-stage gothic-home-stage');
  stage.style.setProperty = vi.fn((name: string, value: string) => {
    stage.properties[name] = value;
    if (name === '--gothic-ribbon-room') appliedRoom = parseFloat(value) || 0;
  });
  stage.clientWidth = 430;
  Object.defineProperty(stage, 'clientHeight', { get: () => 614 + appliedRoom });
  stage.getBoundingClientRect = () => rect(0, 56, 430, 614 + appliedRoom);

  // The page is scrolled: the painting's scroll-driven `translate` moves its on-screen rect 200 px down,
  // while its layout box (offsetTop / offsetHeight inside the art box) stays put.
  const artEl = { getBoundingClientRect: () => rect(0, 56, 430, 614) };
  const imgEl = {
    offsetParent: artEl,
    offsetTop: 73.7,
    offsetHeight: 657,
    getBoundingClientRect: () => rect(-42, 56 + 73.7 + 200, 438, 657),
  };
  const namesEl = { getBoundingClientRect: () => rect(16, 56 + 445.6 + appliedRoom, 398, 54) };
  Object.assign(stage, {
    querySelector: (sel: string) => (sel === '.gothic-hero-art img' ? imgEl : sel === '.gothic-hero-names' ? namesEl : null),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  Object.assign(doc, {
    createRange: () => ({
      selectNodeContents: () => {},
      getBoundingClientRect: () => rect(144, 56 + 445.6 + appliedRoom, 142, 54),
    }),
  });
  const ribbon = node('ribbon');
  ribbon.clientWidth = 430;
  ribbon.getBoundingClientRect = () => rect(0, 56, 430, 614 + appliedRoom);
  nodes.set('hero-stage gothic-home-stage', stage);
  nodes.set('ribbon', ribbon);

  render();

  // Unscrolled, this layout needs about 69 px (hem 441.6, names top 445.6); the parallax must not add 200 px.
  const room = parseFloat(stage.properties['--gothic-ribbon-room']);
  expect(room).toBeGreaterThanOrEqual(60);
  expect(room).toBeLessThanOrEqual(80);
});

it('sets --gothic-ribbon-room during the layout-effect phase before paint', () => {
  world.style = 'gothic';
  Object.assign(win, { innerWidth: 430 });

  let appliedRoom = 0;
  const stage = node('hero-stage gothic-home-stage');
  stage.style.setProperty = vi.fn((name: string, value: string) => {
    stage.properties[name] = value;
    if (name === '--gothic-ribbon-room') appliedRoom = parseFloat(value) || 0;
  });
  stage.clientWidth = 430;
  Object.defineProperty(stage, 'clientHeight', { get: () => 614 + appliedRoom });
  stage.getBoundingClientRect = () => rect(0, 56, 430, 614 + appliedRoom);

  const artEl = { getBoundingClientRect: () => rect(0, 56, 430, 614) };
  const imgEl = {
    offsetParent: artEl,
    offsetTop: 73.7,
    offsetHeight: 657,
    getBoundingClientRect: () => rect(-42, 56 + 73.7, 438, 657),
  };
  const namesEl = { getBoundingClientRect: () => rect(16, 56 + 445.6 + appliedRoom, 398, 54) };
  Object.assign(stage, {
    querySelector: (sel: string) => (sel === '.gothic-hero-art img' ? imgEl : sel === '.gothic-hero-names' ? namesEl : null),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  Object.assign(doc, {
    createRange: () => ({
      selectNodeContents: () => {},
      getBoundingClientRect: () => rect(144, 56 + 445.6 + appliedRoom, 142, 54),
    }),
  });
  const ribbon = node('ribbon');
  ribbon.clientWidth = 430;
  ribbon.getBoundingClientRect = () => rect(0, 56, 430, 614 + appliedRoom);
  nodes.set('hero-stage gothic-home-stage', stage);
  nodes.set('ribbon', ribbon);

  let roomAfterLayout: string | undefined;
  render('a', () => {
    roomAfterLayout = stage.properties['--gothic-ribbon-room'];
  });

  expect(roomAfterLayout).toBeDefined();
  expect(parseFloat(roomAfterLayout!)).toBeGreaterThanOrEqual(60);
  expect(stage.properties['--gothic-ribbon-room']).toBe(roomAfterLayout);
});

it('registers for the intro even when gothic velvet is ready before the first hero frame (replay, Jue 23/11)', async () => {
  const { subscribeHeroHandoff } = await import('@/lib/hero-handoff');
  world.style = 'gothic';
  const ready = vi.fn(); const stop = subscribeHeroHandoff(ready);
  // On an intro replay everything is cached: the velvet reports ready before the hero loop has drawn once.
  render(undefined, () => { nodes.get('ribbon')!.dataset.silkReady = 'true'; });
  silkProps?.onReady?.();
  tick(4); tick(8); tick(12);
  expect(ready).toHaveBeenCalled();
  stop();
  for (const slot of hooks.slots) (slot as { cleanup?: () => void })?.cleanup?.();
});
