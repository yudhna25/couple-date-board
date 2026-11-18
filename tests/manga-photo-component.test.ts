import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
  manual: false,
  cursor: 0,
  slots: [] as unknown[],
  effects: [] as (() => void | (() => void))[],
}));

const photoLib = vi.hoisted(() => ({
  filterSpy: vi.fn((pixels: Uint8ClampedArray) => new Uint8ClampedArray(pixels)),
}));

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return {
    ...actual,
    useRef: (initial: unknown) => {
      if (!hooks.manual) return actual.useRef(initial);
      const index = hooks.cursor++;
      return hooks.slots[index] ?? (hooks.slots[index] = { current: initial });
    },
    useState: (initial: unknown) => {
      if (!hooks.manual) return actual.useState(initial);
      const index = hooks.cursor++;
      const slot = (hooks.slots[index] ?? (hooks.slots[index] = {
        value: typeof initial === 'function' ? (initial as () => unknown)() : initial,
      })) as { value: unknown };
      return [
        slot.value,
        (next: unknown) => {
          slot.value = typeof next === 'function' ? (next as (prev: unknown) => unknown)(slot.value) : next;
        },
      ];
    },
    useEffect: (effect: () => void | (() => void), deps: readonly unknown[]) => {
      if (!hooks.manual) return actual.useEffect(effect, deps);
      const index = hooks.cursor++;
      const prior = hooks.slots[index] as { deps: readonly unknown[]; cleanup?: void | (() => void) } | undefined;
      if (!prior || deps.some((dep, i) => !Object.is(dep, prior.deps[i]))) {
        hooks.effects.push(() => {
          if (typeof prior?.cleanup === 'function') prior.cleanup();
          hooks.slots[index] = { deps, cleanup: effect() };
        });
      }
    },
  };
});

vi.mock('@/lib/manga-photo', async (original) => {
  const actual = await original<typeof import('@/lib/manga-photo')>();
  return {
    ...actual,
    mangaFilter: (pixels: Uint8ClampedArray, w: number, h: number) => {
      photoLib.filterSpy(pixels);
      return actual.mangaFilter(pixels, w, h);
    },
  };
});

import { MangaPhoto, clearMangaPhotoCache } from '@/components/manga/MangaPhoto';

function fakeCanvas(width = 32, height = 32) {
  const pixels = new Uint8ClampedArray(width * height * 4).fill(128);
  const putImageData = vi.fn();
  const drawImage = vi.fn();
  const getImageData = vi.fn(() => ({ width, height, data: pixels }));
  const createImageData = vi.fn((w: number, h: number) => ({
    width: w,
    height: h,
    data: new Uint8ClampedArray(w * h * 4),
  }));
  const ctx = { drawImage, getImageData, putImageData, createImageData };
  return {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    ctx,
  };
}

function renderCommitted(src: string, canvasEl: ReturnType<typeof fakeCanvas>) {
  hooks.cursor = 0;
  const el = MangaPhoto({ src });
  // Attach mock DOM canvas to the first ref slot.
  const firstRef = hooks.slots[0] as { current: unknown };
  firstRef.current = canvasEl;
  hooks.effects.splice(0).forEach((fn) => fn());
  return el;
}

describe('MangaPhoto', () => {
  beforeEach(() => {
    hooks.manual = false;
    hooks.cursor = 0;
    hooks.slots = [];
    hooks.effects = [];
    photoLib.filterSpy.mockClear();
    clearMangaPhotoCache();
  });

  afterEach(() => {
    hooks.manual = false;
    vi.unstubAllGlobals();
  });

  it('renders a decorative canvas hidden from assistive tech so the panel carries the Vietnamese label', () => {
    const html = renderToStaticMarkup(
      React.createElement(MangaPhoto, { src: '/api/media/log/1', focus: [0.3, 0.7] })
    );
    expect(html).toContain('<canvas');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('object-position:30% 70%');
  });

  it('deduplicates concurrent decodes, cancels on unmount, and ignores image load failures', async () => {
    hooks.manual = true;
    vi.stubGlobal('fetch', vi.fn());
    const offscreen = fakeCanvas(16, 16);
    vi.stubGlobal('document', { createElement: vi.fn(() => offscreen) });

    const deferred: Array<{ resolve: () => void; reject: () => void }> = [];
    vi.stubGlobal('Image', class {
      naturalWidth = 16;
      naturalHeight = 16;
      complete = false;
      decoding = 'auto';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        deferred.push({
          resolve: () => { this.complete = true; this.onload?.(); },
          reject: () => { this.naturalWidth = 0; this.onerror?.(); },
        });
      }
      decode() { return Promise.resolve(); }
    });

    // Mount two concurrent components with the same src (no IntersectionObserver -> immediate load).
    const c1 = fakeCanvas(16, 16);
    const c2 = fakeCanvas(16, 16);
    renderCommitted('/api/media/log/shared', c1);
    renderCommitted('/api/media/log/shared', c1);
    const savedSlots1 = hooks.slots;
    hooks.slots = [];
    hooks.effects = [];
    renderCommitted('/api/media/log/shared', c2);
    renderCommitted('/api/media/log/shared', c2);

    expect(deferred).toHaveLength(1);
    deferred[0].resolve();
    await new Promise((r) => setTimeout(r, 10));

    expect(photoLib.filterSpy).toHaveBeenCalledOnce();
    expect(c1.ctx.putImageData).toHaveBeenCalledOnce();
    expect(c2.ctx.putImageData).toHaveBeenCalledOnce();

    // Unmount before decode finishes -> never paints stale canvas.
    hooks.slots = [];
    hooks.effects = [];
    const unmountedCanvas = fakeCanvas(16, 16);
    renderCommitted('/api/media/log/cancelled', unmountedCanvas);
    renderCommitted('/api/media/log/cancelled', unmountedCanvas);
    // Run cleanups on the mounted slots.
    for (const s of hooks.slots as Array<{ cleanup?: () => void }>) s?.cleanup?.();
    deferred[1].resolve();
    await new Promise((r) => setTimeout(r, 10));
    expect(unmountedCanvas.ctx.putImageData).not.toHaveBeenCalled();
    expect(photoLib.filterSpy).toHaveBeenCalledTimes(2);

    // Load error fails silently without calling mangaFilter.
    hooks.slots = [];
    hooks.effects = [];
    const errCanvas = fakeCanvas(16, 16);
    renderCommitted('/api/media/log/broken', errCanvas);
    renderCommitted('/api/media/log/broken', errCanvas);
    deferred[2].reject();
    await new Promise((r) => setTimeout(r, 10));
    expect(errCanvas.ctx.putImageData).not.toHaveBeenCalled();
    expect(photoLib.filterSpy).toHaveBeenCalledTimes(2);
    void savedSlots1;
  });

  it('decodes lazily via IntersectionObserver, filters once onto a canvas, caches, and never uploads', async () => {
    hooks.manual = true;
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const observe = vi.fn();
    const disconnect = vi.fn();
    let ioCallback: IntersectionObserverCallback | undefined;
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: IntersectionObserverCallback) { ioCallback = cb; }
      observe = observe;
      disconnect = disconnect;
    });

    const imageInstances: Array<{ src: string; decoding: string }> = [];
    vi.stubGlobal('Image', class {
      naturalWidth = 32;
      naturalHeight = 32;
      complete = true;
      decoding = 'auto';
      onload: (() => void) | null = null;
      private _src = '';
      constructor() { imageInstances.push(this); }
      get src() { return this._src; }
      set src(v: string) {
        this._src = v;
        queueMicrotask(() => this.onload?.());
      }
      decode() { return Promise.resolve(); }
    });

    const offscreen = fakeCanvas(32, 32);
    vi.stubGlobal('document', {
      createElement: vi.fn(() => offscreen),
    });

    const visibleCanvas = fakeCanvas(32, 32);
    renderCommitted('/api/media/log/pic-1', visibleCanvas);

    // Before entering viewport: no decode, no filter.
    expect(observe).toHaveBeenCalledOnce();
    expect(imageInstances).toHaveLength(0);
    expect(photoLib.filterSpy).not.toHaveBeenCalled();

    // Trigger intersection -> re-render so decode effect fires.
    ioCallback?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    renderCommitted('/api/media/log/pic-1', visibleCanvas);
    await new Promise((r) => setTimeout(r, 10));

    expect(disconnect).toHaveBeenCalled();
    expect(imageInstances).toHaveLength(1);
    expect(imageInstances[0].decoding).toBe('async');
    expect(photoLib.filterSpy).toHaveBeenCalledOnce();
    expect(visibleCanvas.ctx.putImageData).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Second mount with the same src uses the cache without decoding or filtering again.
    hooks.slots = [];
    hooks.effects = [];
    const secondCanvas = fakeCanvas(32, 32);
    renderCommitted('/api/media/log/pic-1', secondCanvas);
    await new Promise((r) => setTimeout(r, 0));

    expect(imageInstances).toHaveLength(1);
    expect(photoLib.filterSpy).toHaveBeenCalledOnce();
    expect(secondCanvas.ctx.putImageData).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
