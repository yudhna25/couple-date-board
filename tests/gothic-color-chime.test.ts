import * as React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getArtWorld } from '@/lib/art-worlds';
import type { ThemeConfig } from '@/types/domain';

const hooks = vi.hoisted(() => ({ cursor: 0, slots: [] as unknown[], effects: [] as (() => void)[] }));
const soundPlay = vi.hoisted(() => vi.fn());

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return {
    ...actual,
    useId: () => 'theme-test',
    useRef: (initial: unknown) => {
      const i = hooks.cursor++;
      return hooks.slots[i] ?? (hooks.slots[i] = { current: initial });
    },
    useState: (initial: unknown) => {
      const i = hooks.cursor++;
      const state = (hooks.slots[i] ?? (hooks.slots[i] = { value: typeof initial === 'function' ? (initial as () => unknown)() : initial })) as { value: unknown };
      return [
        state.value,
        (next: unknown) => {
          state.value = typeof next === 'function' ? (next as (prev: unknown) => unknown)(state.value) : next;
        },
      ];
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

vi.mock('@/components/gothic/sound', () => ({
  gothicSound: { play: soundPlay, setEnabled: vi.fn(), setMusic: vi.fn() },
  readSoundPrefs: () => ({ sound: true, music: false }),
  writeSoundPrefs: vi.fn(),
}));

import { ThemeStudioView } from '@/components/tab5-theme/ThemeStudioView';

type AnyEl = React.ReactElement<Record<string, any>>;

function findColorInput(node: React.ReactNode): AnyEl | null {
  if (!React.isValidElement(node)) {
    if (Array.isArray(node)) {
      for (const child of node) {
        const hit = findColorInput(child);
        if (hit) return hit;
      }
    }
    return null;
  }
  const el = node as AnyEl;
  if (el.type === 'input' && el.props.type === 'color') return el;
  return findColorInput(el.props.children);
}

beforeEach(() => {
  hooks.cursor = 0;
  hooks.slots = [];
  hooks.effects = [];
  soundPlay.mockReset();
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
});

afterEach(() => {
  for (const slot of hooks.slots) (slot as { cleanup?: () => void })?.cleanup?.();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('chimes at most every 250 ms while dragging the gothic colour picker', () => {
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const theme: ThemeConfig = {
    artStyle: 'gothic',
    palettePreset: 'custom',
    customVars: { '--hot': '#cc4e63' },
    mascotPack: 'elements',
    ribbonText: 'OUR DATE BOARD',
    fontPair: getArtWorld('gothic').fontPair,
    applyScope: 'both',
    lowScoreThreshold: 6,
  };
  const onPreviewTheme = vi.fn();

  const render = () => {
    hooks.cursor = 0;
    const tree = ThemeStudioView({
      theme,
      onSaveTheme: vi.fn(),
      onPreviewTheme,
    });
    hooks.effects.splice(0).forEach((fn) => fn());
    return tree;
  };

  let tree = render();
  const drag = (atMs: number, hex: string) => {
    now = atMs;
    const input = findColorInput(tree)!;
    expect(input).not.toBeNull();
    input.props.onChange({ target: { value: hex } });
    tree = render();
  };

  drag(1000, '#cc4e64');
  drag(1060, '#cc4e65');
  drag(1120, '#cc4e66');
  drag(1249, '#cc4e67');
  expect(soundPlay).toHaveBeenCalledTimes(1);

  drag(1250, '#cc4e68');
  expect(soundPlay).toHaveBeenCalledTimes(2);

  drag(1350, '#cc4e69');
  expect(soundPlay).toHaveBeenCalledTimes(2);

  drag(1500, '#cc4e6a');
  expect(soundPlay).toHaveBeenCalledTimes(3);
  expect(soundPlay).toHaveBeenCalledWith('swatch');
  // Every drag step still updates the draft colour preview.
  expect(onPreviewTheme.mock.calls.at(-1)![0].customVars['--hot']).toBe('#cc4e6a');
});
