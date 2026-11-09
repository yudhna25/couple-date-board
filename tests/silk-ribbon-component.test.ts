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
async function render(points: RibbonPoint[], width = 48, onReady?: () => void, onFallback?: () => void) {
  hooks.cursor = 0;
  const component = SilkRibbon as unknown as { render: (props: SilkRibbonProps, ref: unknown) => { props: { ref: { current: unknown } } } };
  const element = component.render({ points, width, ribbonText: 'Silk', onReady, onFallback }, ref);
  if (element) element.props.ref.current = {};
  hooks.effects.splice(0).forEach((effect) => effect());
  await vi.dynamicImportSettled();
}
beforeEach(() => {
  vi.stubGlobal('React', React);
  hooks.slots = []; hooks.effects = []; hooks.cursor = 0;
  runtime.supported = true;
  runtime.create.mockReset(); runtime.setPath.mockReset(); runtime.dispose.mockReset();
  runtime.create.mockReturnValue({ setPath: runtime.setPath, setProgress: vi.fn(), setPaused: vi.fn(), dispose: runtime.dispose });
});
afterEach(() => vi.unstubAllGlobals());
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
  runtime.create.mock.calls.at(-1)![1].onFallback();
  await render(seed(), 48, undefined, fallback);
  expect(fallback).toHaveBeenCalledTimes(2);
  await render(seed(), 48, undefined, fallback);
  expect(fallback).toHaveBeenCalledTimes(2);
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
