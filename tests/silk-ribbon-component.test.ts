import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as React from 'react';
import type { SilkRibbonHandle, SilkRibbonProps } from '@/components/silk/SilkRibbon';
import type { RibbonPoint } from '@/lib/silk-ribbon';

// Node has no DOM renderer. Retain the real component and run its hooks across
// committed renders, replacing only React scheduling and the GPU boundary.
const hooks = vi.hoisted(() => ({ cursor: 0, slots: [] as unknown[], effects: [] as (() => void)[] }));
const runtime = vi.hoisted(() => ({ create: vi.fn(), setPath: vi.fn(), dispose: vi.fn(), supported: true as boolean | null }));
vi.mock('@/components/silk/useSilkSupport', () => ({ useSilkSupport: () => runtime.supported }));
vi.mock('@/components/silk/silk-renderer', () => ({ createSilkRenderer: runtime.create }));
vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return {
    ...actual,
    useRef: (initial: unknown) => {
      const index = hooks.cursor++;
      return hooks.slots[index] ?? (hooks.slots[index] = { current: initial });
    },
    useState: (initial: unknown) => {
      const index = hooks.cursor++;
      const state = (hooks.slots[index] ?? (hooks.slots[index] = { value: initial })) as { value: unknown };
      return [state.value, (value: unknown) => { state.value = value; }];
    },
    useImperativeHandle: (ref: { current: unknown }, create: () => unknown) => { hooks.cursor++; ref.current = create(); },
    useEffect: (effect: () => (() => void) | undefined, deps: unknown[]) => {
      const index = hooks.cursor++;
      const prior = hooks.slots[index] as { deps: unknown[]; cleanup?: () => void } | undefined;
      if (!prior || deps.some((value, i) => !Object.is(value, prior.deps[i]))) {
        hooks.effects.push(() => { prior?.cleanup?.(); hooks.slots[index] = { deps, cleanup: effect() }; });
      }
    },
  };
});
import { SilkRibbon } from '@/components/silk/SilkRibbon';

const seed = (): RibbonPoint[] => [[0, 0, 0], [100, 0, 0]];
const ref: { current: SilkRibbonHandle | null } = { current: null };
async function render(points: RibbonPoint[], width = 48, onReady?: () => void, onFallback?: () => void, onNotReady?: () => void, overrides: Partial<SilkRibbonProps> = {}) {
  hooks.cursor = 0;
  const component = SilkRibbon as unknown as { render: (props: SilkRibbonProps, ref: unknown) => React.ReactElement<{ ref: { current: unknown } }> };
  const element = component.render({ points, width, ribbonText: 'Silk', onReady, onFallback, onNotReady, ...overrides }, ref);
  if (element) element.props.ref.current = {};
  hooks.effects.splice(0).forEach((effect) => effect());
  await vi.dynamicImportSettled();
  return element;
}
beforeEach(() => {
  vi.stubGlobal('React', React);
  hooks.slots = []; hooks.effects = []; hooks.cursor = 0;
  runtime.supported = true;
  runtime.create.mockReset(); runtime.setPath.mockReset(); runtime.dispose.mockReset();
  runtime.create.mockReturnValue({ setPath: runtime.setPath, setReveal: vi.fn(), setPaused: vi.fn(), dispose: runtime.dispose });
});
it('retains an external phase and print offset through renderer recreation for seamless handoff', async () => {
  await render(seed());
  expect(ref.current!.setFrame).toBeTypeOf('function');
  const setFrame = vi.fn(); runtime.create.mock.results[0].value.setFrame = setFrame;
  const frame = {phase:1.2,offset:.3};
  ref.current!.setFrame!(frame);
  expect(setFrame).toHaveBeenLastCalledWith(frame);
  await render(seed(),80);
  expect(runtime.create.mock.calls.at(-1)![1].frame).toEqual(frame);
});
it('forwards a batched story update and retains its path/frame through renderer recreation', async () => {
  await render(seed());
  const batch = vi.fn(); runtime.create.mock.results[0].value.setPathAndFrame = batch;
  const points: RibbonPoint[] = [[0,40,0],[100,80,20]], frame = {phase:1.2,offset:.3};
  expect(ref.current!.setPathAndFrame).toBeTypeOf('function');
  ref.current!.setPathAndFrame!(points,frame);
  expect(batch).toHaveBeenLastCalledWith(points,frame,false);
  await render(seed(),80);
  expect(runtime.create.mock.calls.at(-1)![1]).toMatchObject({points,frame});
});
it.each([{ width: 80 }, { ribbonText: 'New print' }, { lite: true }, { artStyle: 'pixel' }])('resets readiness before disposing/recreating with %j and ignores late paints', async (change) => {
  const ready = vi.fn(), notReady = vi.fn();
  await render(seed(), 48, ready, undefined, notReady);
  const old = runtime.create.mock.calls[0][1];
  old.onReady(); ready.mockClear(); notReady.mockClear();
  runtime.dispose.mockImplementationOnce(() => expect(notReady).toHaveBeenCalled());
  await render(seed(), 48, ready, undefined, notReady, change);
  expect(notReady).toHaveBeenCalled();
  expect(runtime.dispose).toHaveBeenCalledOnce();
  old.onReady(); expect(ready).not.toHaveBeenCalled();
  runtime.create.mock.calls.at(-1)![1].onReady(); expect(ready).toHaveBeenCalledOnce();
});
it('resets readiness synchronously on GPU failure before React commits fallback', async () => {
  const notReady = vi.fn();
  await render(seed(), 48, undefined, undefined, notReady);
  notReady.mockClear();
  runtime.create.mock.calls[0][1].onFallback('error');
  expect(notReady).toHaveBeenCalledOnce();
});
it('replaces the canvas for a recreated renderer so it cannot inherit the released WebGL context', async () => {
  const first = await render(seed());
  const paused = await render(seed(), 48, undefined, undefined, undefined, { paused: true });
  expect(paused.key).toBe(first.key);
  const resized = await render(seed(), 80);
  expect(resized.key).not.toBe(first.key);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
it('delivers first-paint readiness to the latest committed callback', async () => {
  const first = vi.fn(), latest = vi.fn();
  await render(seed(), 48, first);
  await render(seed(), 48, latest);
  runtime.create.mock.calls[0][1].onReady();
  expect(first).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledOnce();
});
it('reports a later GPU fallback after reduced motion has been disabled again', async () => {
  const fallback = vi.fn();
  runtime.supported = false;
  await render(seed(), 48, undefined, fallback);
  expect(fallback).toHaveBeenCalledOnce();
  runtime.supported = true;
  await render(seed(), 48, undefined, fallback);
  runtime.create.mock.calls.at(-1)![1].onFallback('slow');
  await render(seed(), 48, undefined, fallback);
  expect(fallback).toHaveBeenCalledTimes(2);
  await render(seed(), 48, undefined, fallback);
  expect(fallback).toHaveBeenCalledTimes(2);
});
it('rebuilds the WebGL ribbon after a context loss in gothic once the page is visible', async () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', doc);
  const ready = vi.fn(), fallback = vi.fn(), notReady = vi.fn();
  const first = await render(seed(), 48, ready, fallback, notReady, { artStyle: 'gothic' });
  expect(first).not.toBeNull();
  expect(runtime.create).toHaveBeenCalledTimes(1);

  // Visible now: falls back to SVG, then retries after 1000 ms.
  runtime.create.mock.calls[0][1].onFallback('context-lost');
  const fallen = await render(seed(), 48, ready, fallback, notReady, { artStyle: 'gothic' });
  expect(fallen).toBeNull();
  expect(fallback).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(999);
  expect(await render(seed(), 48, ready, fallback, notReady, { artStyle: 'gothic' })).toBeNull();
  vi.advanceTimersByTime(1);
  const rebuilt = await render(seed(), 48, ready, fallback, notReady, { artStyle: 'gothic' });
  expect(rebuilt).not.toBeNull();
  expect(rebuilt.key).not.toBe(first.key);
  expect(runtime.create).toHaveBeenCalledTimes(2);
  runtime.create.mock.calls[1][1].onReady();
  expect(ready).toHaveBeenCalledTimes(1);

  // Hidden now: waits for visibilitychange back to visible before retrying.
  doc.hidden = true;
  runtime.create.mock.calls[1][1].onFallback('context-lost');
  expect(await render(seed(), 48, ready, fallback, notReady, { artStyle: 'gothic' })).toBeNull();
  vi.advanceTimersByTime(5000);
  expect(await render(seed(), 48, ready, fallback, notReady, { artStyle: 'gothic' })).toBeNull();
  expect(runtime.create).toHaveBeenCalledTimes(2);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  const rebuiltVisible = await render(seed(), 48, ready, fallback, notReady, { artStyle: 'gothic' });
  expect(rebuiltVisible).not.toBeNull();
  expect(runtime.create).toHaveBeenCalledTimes(3);
  runtime.create.mock.calls[2][1].onReady();
  expect(ready).toHaveBeenCalledTimes(2);
});
it('does not retry after a context loss outside gothic (spec §13)', async () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', doc);
  const fallback = vi.fn();
  await render(seed(), 48, undefined, fallback, undefined, { artStyle: 'illustration' });
  expect(runtime.create).toHaveBeenCalledTimes(1);
  runtime.create.mock.calls[0][1].onFallback('context-lost');
  expect(await render(seed(), 48, undefined, fallback, undefined, { artStyle: 'illustration' })).toBeNull();
  expect(fallback).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(5000);
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(await render(seed(), 48, undefined, fallback, undefined, { artStyle: 'illustration' })).toBeNull();
  expect(runtime.create).toHaveBeenCalledTimes(1);
});
it('stops retrying after three context losses in gothic', async () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', doc);
  await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' });
  expect(runtime.create).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 3; i++) {
    runtime.create.mock.calls.at(-1)![1].onFallback('context-lost');
    expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).not.toBeNull();
  }
  expect(runtime.create).toHaveBeenCalledTimes(4);
  // A fourth context loss exceeds the 3-retry budget and stays on SVG.
  runtime.create.mock.calls.at(-1)![1].onFallback('context-lost');
  expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).toBeNull();
  vi.advanceTimersByTime(5000);
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).toBeNull();
  expect(runtime.create).toHaveBeenCalledTimes(4);
});
it('resets the context-loss retry budget after 60 s of continuous readiness, not immediately on ready', async () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', doc);
  const first = await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' });
  expect(runtime.create).toHaveBeenCalledTimes(1);

  // Crash right after onReady twice, then recover and stay ready for 60 s.
  for (let i = 0; i < 2; i++) {
    runtime.create.mock.calls.at(-1)![1].onReady();
    vi.advanceTimersByTime(59_999);
    runtime.create.mock.calls.at(-1)![1].onFallback('context-lost');
    expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).not.toBeNull();
  }
  expect(runtime.create).toHaveBeenCalledTimes(3);

  // Staying ready for 60 s resets the retry budget.
  runtime.create.mock.calls.at(-1)![1].onReady();
  vi.advanceTimersByTime(60_000);

  let prevKey = first.key;
  for (let i = 0; i < 3; i++) {
    runtime.create.mock.calls.at(-1)![1].onFallback('context-lost');
    expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).toBeNull();
    vi.advanceTimersByTime(1000);
    const rebuilt = await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' });
    expect(rebuilt).not.toBeNull();
    expect(rebuilt.key).not.toBe(prevKey);
    prevKey = rebuilt.key;
    // Crash immediately after onReady: must NOT reset the budget.
    runtime.create.mock.calls.at(-1)![1].onReady();
  }
  expect(runtime.create).toHaveBeenCalledTimes(6);

  // Fourth loss without 60 s of readiness hits the cap and stops retrying.
  runtime.create.mock.calls.at(-1)![1].onFallback('context-lost');
  expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).toBeNull();
  vi.advanceTimersByTime(5000);
  expect(await render(seed(), 48, undefined, undefined, undefined, { artStyle: 'gothic' })).toBeNull();
  expect(runtime.create).toHaveBeenCalledTimes(6);
});
it('an init error stays on the SVG fallback', async () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', doc);
  const fallback = vi.fn();
  await render(seed(), 48, undefined, fallback);
  expect(runtime.create).toHaveBeenCalledTimes(1);
  runtime.create.mock.calls[0][1].onFallback('error');
  expect(await render(seed(), 48, undefined, fallback)).toBeNull();
  expect(fallback).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(5000);
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(await render(seed(), 48, undefined, fallback)).toBeNull();
  expect(runtime.create).toHaveBeenCalledTimes(1);
});
it('preserves an imperative path across fresh equal props and renderer recreation', async () => {
  await render(seed());
  const animated: RibbonPoint[] = [[0, 40, 0], [100, 40, 20]];
  ref.current!.setPath(animated);
  runtime.setPath.mockClear();
  await render(seed());
  expect(runtime.setPath).not.toHaveBeenCalled();
  await render(seed(), 60);
  expect(runtime.create.mock.calls.at(-1)![1].points).toBe(animated);
  const replacement: RibbonPoint[] = [[0, 80, 0], [100, 80, 0]];
  await render(replacement, 60);
  expect(runtime.setPath).toHaveBeenLastCalledWith(replacement);
});
it('keeps the last committed props snapshot even when an imperative caller mutates its path', async () => {
  const points = seed();
  await render(points);
  ref.current!.setPath(points);
  points[0][1] = points[1][1] = 40;
  ref.current!.setPath(points);
  runtime.setPath.mockClear();
  await render(seed());
  expect(runtime.setPath).not.toHaveBeenCalled();
  await render(seed(), 60);
  expect(runtime.create.mock.calls.at(-1)![1].points).toBe(points);
});
