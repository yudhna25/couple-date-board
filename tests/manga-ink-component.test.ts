import { readFileSync } from 'node:fs';
import React, { type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { MangaInk, type MangaInkProps } from '@/components/manga/MangaInk';
import { InkBalloon } from '@/components/manga/InkBalloon';

// Use the real SSR renderer for markup and drive committed hooks for the ResizeObserver test.
const hooks = vi.hoisted(() => ({
  manual: false,
  size: { width: 0, height: 0 },
  ref: { current: {} },
  effect: undefined as undefined | (() => void | (() => void)),
  memo: undefined as undefined | { deps: readonly unknown[]; value: unknown },
}));

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return {
    ...actual,
    useEffect: (effect: () => void | (() => void), deps: readonly unknown[]) => {
      if (hooks.manual) hooks.effect = effect;
      else actual.useEffect(effect, deps);
    },
    useRef: (initial: unknown) => hooks.manual ? hooks.ref : actual.useRef(initial),
    useState: (initial: unknown) => hooks.manual
      ? [hooks.size, (change: (prev: typeof hooks.size) => typeof hooks.size) => { hooks.size = change(hooks.size); }]
      : actual.useState(initial),
    useMemo: (draw: () => unknown, deps: readonly unknown[]) => {
      if (!hooks.manual) return actual.useMemo(draw, deps);
      if (!hooks.memo || deps.some((dep, i) => !Object.is(dep, hooks.memo?.deps[i]))) {
        hooks.memo = { deps, value: draw() };
      }
      return hooks.memo.value;
    },
  };
});

type Svg = ReactElement<{ children: ReactElement<{ d: string; fill: string }>; viewBox: string; 'aria-hidden': boolean }>;
const overlay = (props: MangaInkProps) => MangaInk(props).props.children as Svg;

afterEach(() => {
  hooks.manual = false;
  hooks.size = { width: 0, height: 0 };
  hooks.memo = undefined;
  hooks.effect = undefined;
  vi.unstubAllGlobals();
});

it('measures the ink box, reuses geometry for equal inputs and redraws on resize', () => {
  hooks.manual = true;
  const observe = vi.fn(), disconnect = vi.fn();
  let resize: ResizeObserverCallback | undefined;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { resize = callback; }
    observe = observe;
    disconnect = disconnect;
  });
  expect(overlay({ kind: 'focus', seed: 21 }).props.children).toBeNull();
  const cleanup = hooks.effect?.();
  expect(observe).toHaveBeenCalledWith(hooks.ref.current);
  const size = (width: number, height: number) =>
    resize?.([{ contentRect: { width, height } }] as ResizeObserverEntry[], {} as ResizeObserver);
  size(390, 612);
  const first = overlay({ kind: 'focus', seed: 21, options: { n: 460 } });
  expect(first.props.viewBox).toBe('0 0 390 612');
  expect(first.props['aria-hidden']).toBe(true);
  expect(first.props.children.props.fill).toBe('var(--ink)');

  size(390, 612);
  const moved = overlay({ kind: 'focus', seed: 21, options: { n: 460 }, style: { opacity: 0.8 } });
  expect(moved.props.children).toBe(first.props.children);
  size(442, 612);
  const wider = overlay({ kind: 'focus', seed: 21, options: { n: 460 } });
  expect(wider.props.viewBox).toBe('0 0 442 612');
  expect(wider.props.children.props.d).not.toBe(first.props.children.props.d);
  const newOptions = overlay({ kind: 'focus', seed: 21, options: { n: 6 } });
  expect(newOptions.props.children.props.d.match(/M/g)).toHaveLength(6);
  if (typeof cleanup === 'function') cleanup();
  expect(disconnect).toHaveBeenCalledOnce();
});

it('keeps speech and thought content outside the aria-hidden effect', () => {
  for (const kind of ['round', 'cloud', 'burst'] as const) {
    const html = renderToStaticMarkup(React.createElement(InkBalloon, { kind, children: 'Nhớ mang nước nha~' }));
    expect(html).toMatch(/<svg\b[^>]*aria-hidden="true"[^>]*><\/svg><\/div><div[^>]*>Nhớ mang nước nha~/);
  }
});

it('keeps rendered tone and board SVGs below 150 KB on large and narrow boxes', () => {
  hooks.manual = true;
  for (const [width, height] of [[16_384, 16_384], [16_384, 20], [20, 16_384], [50, 16_384], [1_000, 16_384]]) {
    hooks.size = { width, height };
    for (const props of [
      { kind: 'tone', seed: 4, options: { pitch: 2, value: 1, gradient: 'bottom', from: 0 } },
      { kind: 'tone', seed: 4, options: { pitch: 2, value: 1, gradient: 'left' } },
      { kind: 'board', seed: 4 },
    ] as const) {
      const html = renderToStaticMarkup(overlay(props));
      expect(html).toContain('<path');
      expect(Buffer.byteLength(html), `${props.kind} ${width}×${height}`).toBeLessThan(150_000);
    }
  }
});

it('hides swing ink when reduced motion is requested', () => {
  const css = readFileSync('src/components/manga/manga.module.css', 'utf8');
  expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*\.swing\s*\{\s*display:\s*none;/);
});

it('gives a secret board a solid ink face and a paper inner frame and grommets', () => {
  hooks.manual = true;
  hooks.size = { width: 316, height: 236 };
  const html = renderToStaticMarkup(overlay({ kind: 'board', options: { dark: true } }));
  expect(html).toContain('<rect width="316" height="236" fill="var(--ink)"');
  expect(html).toMatch(/<rect x="7"[^>]*stroke="var\(--bg\)"/);
  expect(html).toMatch(/<circle cx="34" cy="22"[^>]*stroke="var\(--bg\)"/);
});
