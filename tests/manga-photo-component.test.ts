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

import * as MangaPhotoModule from '@/components/manga/MangaPhoto';

const { MangaPhoto, clearMangaPhotoCache } = MangaPhotoModule;

interface FakeCanvasOptions {
  width?: number;
  height?: number;
  displayWidth?: number;
  displayHeight?: number;
  nullContext?: boolean;
  blobBytes?: number;
  parentElement?: FakeParentElement | null;
}

interface FakeParentElement {
  attrs: Map<string, string>;
  getAttribute: (name: string) => string | null;
  setAttribute: (name: string, value: string) => void;
  removeAttribute: (name: string) => void;
}

function fakeParent(initial: Record<string, string> = {}): FakeParentElement {
  const attrs = new Map(Object.entries(initial));
  return {
    attrs,
    getAttribute: (name) => attrs.get(name) ?? null,
    setAttribute: (name, value) => { attrs.set(name, value); },
    removeAttribute: (name) => { attrs.delete(name); },
  };
}

function fakeCanvas(opts: FakeCanvasOptions = {}) {
  const width = opts.width ?? 32;
  const height = opts.height ?? 32;
  const pixels = new Uint8ClampedArray(width * height * 4).fill(128);
  const putImageData = vi.fn();
  const drawImage = vi.fn();
  const clearRect = vi.fn();
  const getImageData = vi.fn((_x: number, _y: number, w: number, h: number) => ({
    width: w,
    height: h,
    data: new Uint8ClampedArray(w * h * 4).fill(128),
  }));
  const createImageData = vi.fn((w: number, h: number) => ({
    width: w,
    height: h,
    data: new Uint8ClampedArray(w * h * 4),
  }));
  const ctx = { drawImage, getImageData, putImageData, createImageData, clearRect };
  const toBlob = opts.blobBytes !== undefined
    ? vi.fn((cb: (blob: Blob | null) => void) => {
        cb({ size: opts.blobBytes } as Blob);
      })
    : undefined;

  return {
    width: 0,
    height: 0,
    clientWidth: opts.displayWidth ?? 0,
    clientHeight: opts.displayHeight ?? 0,
    parentElement: opts.parentElement ?? null,
    getBoundingClientRect: () => ({
      width: opts.displayWidth ?? 0,
      height: opts.displayHeight ?? 0,
    }),
    getContext: vi.fn(() => (opts.nullContext ? null : ctx)),
    toBlob,
    ctx,
    pixels,
  };
}

function renderCommitted(
  props: React.ComponentProps<typeof MangaPhoto>,
  canvasEl: ReturnType<typeof fakeCanvas>
) {
  hooks.cursor = 0;
  const el = MangaPhoto(props);
  const firstRef = hooks.slots[0] as { current: unknown };
  firstRef.current = canvasEl;
  hooks.effects.splice(0).forEach((fn) => fn());
  return el;
}

function mountImmediate(
  props: React.ComponentProps<typeof MangaPhoto>,
  canvasEl: ReturnType<typeof fakeCanvas>
) {
  renderCommitted(props, canvasEl);
  return renderCommitted(props, canvasEl);
}

function cleanupMounted(slots: unknown[]) {
  for (const s of slots as Array<{ cleanup?: () => void }>) {
    if (typeof s?.cleanup === 'function') s.cleanup();
  }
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
    clearMangaPhotoCache();
    vi.unstubAllGlobals();
  });

  it('renders a hidden canvas plus quiet tone before paint so failed or pending photos never leave a blank canvas or early label', () => {
    const html = renderToStaticMarkup(
      React.createElement(MangaPhoto, { src: '/api/media/log/1', focus: [0.3, 0.7] })
    );
    expect(html).toContain('<canvas');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('object-position:30% 70%');
    expect(html).toContain('opacity:0');
    expect(html).toContain('manga-scene-tone');
    expect(html).not.toContain('role="img"');
    expect(html).not.toContain('aria-label="Ảnh kỷ niệm"');

    const withIllustration = renderToStaticMarkup(
      React.createElement(MangaPhoto, {
        src: '/api/media/log/1',
        fallback: React.createElement('img', { src: '/worlds/anime/panels/park/sc-chill-back.webp', alt: '' }),
      })
    );
    expect(withIllustration).toContain('/worlds/anime/panels/park/sc-chill-back.webp');
    expect(withIllustration).not.toContain('manga-scene-tone');
  });

  it('runs mangaFilter in a Web Worker transferring pixel buffers and caps input to display size * devicePixelRatio (<= 1024)', async () => {
    hooks.manual = true;
    vi.stubGlobal('devicePixelRatio', 2);
    const scratch = fakeCanvas({ width: 450, height: 300 });
    vi.stubGlobal('document', { createElement: vi.fn(() => scratch) });

    vi.stubGlobal('Image', class {
      naturalWidth = 3000;
      naturalHeight = 2000;
      complete = true;
      decoding = 'auto';
      onload: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
      decode() { return Promise.resolve(); }
    });

    const workers: Array<{
      url: unknown;
      postCalls: Array<{ message: { id: number; width: number; height: number; buffer: ArrayBuffer }; transfer?: Transferable[] }>;
      terminate: ReturnType<typeof vi.fn>;
    }> = [];

    class FakeWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postCalls: Array<{ message: { id: number; width: number; height: number; buffer: ArrayBuffer }; transfer?: Transferable[] }> = [];
      constructor(url: unknown) {
        workers.push({ url, postCalls: this.postCalls, terminate: this.terminate });
      }
      postMessage(message: { id: number; width: number; height: number; buffer: ArrayBuffer }, transfer?: Transferable[]) {
        this.postCalls.push({ message, transfer });
        const out = new Uint8ClampedArray(message.width * message.height * 4).fill(18);
        queueMicrotask(() => {
          this.onmessage?.({
            data: { id: message.id, width: message.width, height: message.height, buffer: out.buffer },
          } as MessageEvent);
        });
      }
    }
    vi.stubGlobal('Worker', FakeWorker);

    const smallPanel = fakeCanvas({ displayWidth: 200, displayHeight: 150 });
    mountImmediate({ src: '/api/media/log/small' }, smallPanel);
    await new Promise((r) => setTimeout(r, 15));

    expect(photoLib.filterSpy).not.toHaveBeenCalled();
    expect(workers.length).toBeGreaterThanOrEqual(1);
    expect(String(workers[0].url)).toContain('manga-photo.worker');
    expect(workers[0].postCalls).toHaveLength(1);
    expect(workers[0].postCalls[0].message.width).toBe(450);
    expect(workers[0].postCalls[0].message.height).toBe(300);
    expect(workers[0].postCalls[0].transfer).toEqual([workers[0].postCalls[0].message.buffer]);
    expect(smallPanel.ctx.putImageData).toHaveBeenCalledOnce();

    // Large panel (900x700 * dpr 2 = 1800x1400) must clamp long side to <= 1024.
    hooks.slots = [];
    hooks.effects = [];
    const hugePanel = fakeCanvas({ displayWidth: 900, displayHeight: 700 });
    mountImmediate({ src: '/api/media/log/huge' }, hugePanel);
    await new Promise((r) => setTimeout(r, 15));

    const lastCall = workers.flatMap((w) => w.postCalls).at(-1)!;
    expect(Math.max(lastCall.message.width, lastCall.message.height)).toBe(1024);
    expect(lastCall.message.width).toBe(1024);
    expect(lastCall.message.height).toBe(683);
  });

  it('caps cache by bytes using compact blobs/object URLs and revokes evicted entries', async () => {
    hooks.manual = true;
    const capBytes = (MangaPhotoModule as { MANGA_PHOTO_CACHE_MAX_BYTES?: number }).MANGA_PHOTO_CACHE_MAX_BYTES;
    expect(capBytes).toBeDefined();
    expect(capBytes!).toBeLessThanOrEqual(16 * 1024 * 1024);

    let urlSeq = 0;
    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => {
        const u = `blob:manga-${++urlSeq}`;
        createdUrls.push(u);
        return u;
      }),
      revokeObjectURL: vi.fn((u: string) => {
        revokedUrls.push(u);
      }),
    });

    const scratch = fakeCanvas({ width: 16, height: 16, blobBytes: Math.ceil(capBytes! * 0.4) });
    vi.stubGlobal('document', { createElement: vi.fn(() => scratch) });
    vi.stubGlobal('Image', class {
      naturalWidth = 16;
      naturalHeight = 16;
      complete = true;
      decoding = 'auto';
      onload: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
      decode() { return Promise.resolve(); }
    });

    for (const id of ['p1', 'p2', 'p3', 'p4']) {
      hooks.slots = [];
      hooks.effects = [];
      const canvas = fakeCanvas({ width: 16, height: 16 });
      mountImmediate({ src: `/api/media/log/${id}` }, canvas);
      await new Promise((r) => setTimeout(r, 10));
    }

    expect(createdUrls).toHaveLength(4);
    expect(revokedUrls).toEqual(['blob:manga-1', 'blob:manga-2']);

    // p4 is still cached; mounting it again draws from cached blob URL without filtering again.
    const callsBeforeHit = photoLib.filterSpy.mock.calls.length;
    hooks.slots = [];
    hooks.effects = [];
    const hitCanvas = fakeCanvas({ width: 16, height: 16 });
    mountImmediate({ src: '/api/media/log/p4' }, hitCanvas);
    await new Promise((r) => setTimeout(r, 10));
    expect(photoLib.filterSpy).toHaveBeenCalledTimes(callsBeforeHit);
    expect(hitCanvas.ctx.drawImage).toHaveBeenCalled();
  });

  it('limits concurrent photo jobs to 2 and cancels pending or worker work only when the last consumer unmounts', async () => {
    hooks.manual = true;
    const scratch = fakeCanvas({ width: 16, height: 16 });
    vi.stubGlobal('document', { createElement: vi.fn(() => scratch) });

    const deferredImages: Array<{ src: string; resolve: () => void; reject: () => void }> = [];
    vi.stubGlobal('Image', class {
      naturalWidth = 16;
      naturalHeight = 16;
      complete = false;
      decoding = 'auto';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(v: string) {
        if (!v) return;
        deferredImages.push({
          src: v,
          resolve: () => { this.complete = true; this.onload?.(); },
          reject: () => { this.naturalWidth = 0; this.onerror?.(); },
        });
      }
      decode() { return Promise.resolve(); }
    });

    const workerJobs: Array<{ finish: () => void; terminate: ReturnType<typeof vi.fn> }> = [];
    vi.stubGlobal('Worker', class {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage(message: { id: number; width: number; height: number; buffer: ArrayBuffer }) {
        const out = new Uint8ClampedArray(message.width * message.height * 4).fill(18);
        workerJobs.push({
          terminate: this.terminate,
          finish: () => {
            this.onmessage?.({
              data: { id: message.id, width: message.width, height: message.height, buffer: out.buffer },
            } as MessageEvent);
          },
        });
      }
    });

    // Mount 4 distinct photos -> max 2 active at a time.
    const slotGroups: unknown[][] = [];
    const canvases = ['a', 'b', 'c', 'd'].map((id) => {
      hooks.slots = [];
      hooks.effects = [];
      const c = fakeCanvas({ width: 16, height: 16 });
      mountImmediate({ src: `/api/media/log/${id}` }, c);
      slotGroups.push(hooks.slots);
      return c;
    });

    expect(deferredImages.map((d) => d.src)).toEqual(['/api/media/log/a', '/api/media/log/b']);

    // Unmount queued photo 'c' before it ever starts -> removed from queue cleanly.
    cleanupMounted(slotGroups[2]);

    // Unmount active photo 'a' while its worker is running -> terminates worker and immediately starts 'd'.
    deferredImages[0].resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(workerJobs).toHaveLength(1);
    cleanupMounted(slotGroups[0]);
    expect(workerJobs[0].terminate).toHaveBeenCalled();

    await new Promise((r) => setTimeout(r, 5));
    expect(deferredImages.map((d) => d.src)).toEqual([
      '/api/media/log/a',
      '/api/media/log/b',
      '/api/media/log/d',
    ]);

    // Finish 'b' and 'd' -> paints 'b' and 'd', never 'a' or 'c'.
    deferredImages[1].resolve();
    deferredImages[2].resolve();
    await new Promise((r) => setTimeout(r, 0));
    for (const job of workerJobs.slice(1)) job.finish();
    await new Promise((r) => setTimeout(r, 10));

    expect(canvases[0].ctx.putImageData).not.toHaveBeenCalled();
    expect(canvases[2].ctx.putImageData).not.toHaveBeenCalled();
    expect(canvases[1].ctx.putImageData).toHaveBeenCalledOnce();
    expect(canvases[3].ctx.putImageData).toHaveBeenCalledOnce();

    // Two consumers sharing one src: unmounting only one keeps the job alive for the second.
    hooks.slots = [];
    hooks.effects = [];
    const shared1 = fakeCanvas({ width: 16, height: 16 });
    mountImmediate({ src: '/api/media/log/shared' }, shared1);
    const shared1Slots = hooks.slots;

    hooks.slots = [];
    hooks.effects = [];
    const shared2 = fakeCanvas({ width: 16, height: 16 });
    mountImmediate({ src: '/api/media/log/shared' }, shared2);

    cleanupMounted(shared1Slots);
    const lastDeferred = deferredImages.at(-1)!;
    expect(lastDeferred.src).toBe('/api/media/log/shared');
    lastDeferred.resolve();
    await new Promise((r) => setTimeout(r, 0));
    workerJobs.at(-1)!.finish();
    await new Promise((r) => setTimeout(r, 10));

    expect(shared1.ctx.putImageData).not.toHaveBeenCalled();
    expect(shared2.ctx.putImageData).toHaveBeenCalledOnce();
  });

  it('keeps fallback or quiet tone and suppresses the photo label on load, decode, or worker failures, labeling only after successful paint', async () => {
    hooks.manual = true;
    const scratch = fakeCanvas({ width: 16, height: 16 });
    vi.stubGlobal('document', { createElement: vi.fn(() => scratch) });

    // 1) Load failure -> parent label cleared and stays absent, fallback/tone kept visible.
    vi.stubGlobal('Image', class {
      naturalWidth = 0;
      naturalHeight = 0;
      complete = false;
      decoding = 'auto';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onerror?.());
      }
      decode() { return Promise.reject(new Error('decode failed')); }
    });

    const failedParent = fakeParent({ role: 'img', 'aria-label': 'Ảnh kỷ niệm' });
    const failedCanvas = fakeCanvas({ width: 16, height: 16, parentElement: failedParent });
    const beforeFailMarkup = renderToStaticMarkup(
      mountImmediate({ src: '/api/media/log/fail-load' }, failedCanvas)
    );
    expect(beforeFailMarkup).toContain('manga-scene-tone');
    expect(beforeFailMarkup).toContain('opacity:0');
    expect(failedParent.getAttribute('role')).toBeNull();
    expect(failedParent.getAttribute('aria-label')).toBeNull();

    await new Promise((r) => setTimeout(r, 10));
    hooks.cursor = 0;
    const afterFailMarkup = renderToStaticMarkup(
      MangaPhoto({ src: '/api/media/log/fail-load' })
    );
    expect(afterFailMarkup).toContain('manga-scene-tone');
    expect(afterFailMarkup).toContain('opacity:0');
    expect(afterFailMarkup).not.toContain('role="img"');
    expect(afterFailMarkup).not.toContain('aria-label="Ảnh kỷ niệm"');
    expect(failedParent.getAttribute('role')).toBeNull();
    expect(failedParent.getAttribute('aria-label')).toBeNull();

    // 2) Worker error -> keeps quiet tone and no photo label.
    hooks.slots = [];
    hooks.effects = [];
    vi.stubGlobal('Image', class {
      naturalWidth = 16;
      naturalHeight = 16;
      complete = true;
      decoding = 'auto';
      onload: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
      decode() { return Promise.resolve(); }
    });
    vi.stubGlobal('Worker', class {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage(message: { id: number }) {
        queueMicrotask(() => {
          this.onmessage?.({ data: { id: message.id, width: 0, height: 0, error: 'boom' } } as MessageEvent);
        });
      }
    });

    const workerErrParent = fakeParent({ role: 'img', 'aria-label': 'Ảnh kỷ niệm' });
    const workerErrCanvas = fakeCanvas({ width: 16, height: 16, parentElement: workerErrParent });
    mountImmediate({ src: '/api/media/log/fail-worker' }, workerErrCanvas);
    await new Promise((r) => setTimeout(r, 15));
    expect(workerErrCanvas.ctx.putImageData).not.toHaveBeenCalled();
    expect(workerErrParent.getAttribute('aria-label')).toBeNull();

    // 3) Successful paint -> standalone component announces photo label only AFTER paint and hides quiet tone.
    hooks.slots = [];
    hooks.effects = [];
    vi.stubGlobal('Worker', class {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage(message: { id: number; width: number; height: number }) {
        const out = new Uint8ClampedArray(message.width * message.height * 4).fill(18);
        queueMicrotask(() => {
          this.onmessage?.({
            data: { id: message.id, width: message.width, height: message.height, buffer: out.buffer },
          } as MessageEvent);
        });
      }
    });

    const okCanvas = fakeCanvas({ width: 16, height: 16 });
    const initialOkMarkup = renderToStaticMarkup(
      mountImmediate({ src: '/api/media/log/ok-paint' }, okCanvas)
    );
    expect(initialOkMarkup).not.toContain('role="img"');
    expect(initialOkMarkup).toContain('manga-scene-tone');

    await new Promise((r) => setTimeout(r, 15));
    expect(okCanvas.ctx.putImageData).toHaveBeenCalledOnce();
    hooks.cursor = 0;
    const paintedMarkup = renderToStaticMarkup(
      MangaPhoto({ src: '/api/media/log/ok-paint' })
    );
    expect(paintedMarkup).toContain('role="img"');
    expect(paintedMarkup).toContain('aria-label="Ảnh kỷ niệm"');
    expect(paintedMarkup).toContain('opacity:1');
    expect(paintedMarkup).not.toContain('manga-scene-tone');

    // 4) Paint context unavailable (canvas 2D context null) -> keeps fallback illustration visible and never announces photo label.
    hooks.slots = [];
    hooks.effects = [];
    const nullCtxParent = fakeParent({ role: 'img', 'aria-label': 'Ảnh kỷ niệm' });
    const nullCtxCanvas = fakeCanvas({ width: 16, height: 16, nullContext: true, parentElement: nullCtxParent });
    const fallbackImg = React.createElement('img', { src: '/worlds/anime/panels/cafe/close-1.webp', alt: '' });
    mountImmediate({ src: '/api/media/log/fail-ctx', fallback: fallbackImg }, nullCtxCanvas);
    await new Promise((r) => setTimeout(r, 15));
    hooks.cursor = 0;
    const nullCtxMarkup = renderToStaticMarkup(
      MangaPhoto({ src: '/api/media/log/fail-ctx', fallback: fallbackImg })
    );
    expect(nullCtxMarkup).toContain('/worlds/anime/panels/cafe/close-1.webp');
    expect(nullCtxMarkup).toContain('opacity:0');
    expect(nullCtxMarkup).not.toContain('role="img"');
    expect(nullCtxParent.getAttribute('aria-label')).toBeNull();
  });

  it('decodes lazily via IntersectionObserver, filters once, caches, and never uploads', async () => {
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

    const offscreen = fakeCanvas({ width: 32, height: 32 });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => offscreen),
    });

    const visibleCanvas = fakeCanvas({ width: 32, height: 32 });
    renderCommitted({ src: '/api/media/log/pic-1' }, visibleCanvas);

    // Before entering viewport: no decode, no filter.
    expect(observe).toHaveBeenCalledOnce();
    expect(imageInstances).toHaveLength(0);
    expect(photoLib.filterSpy).not.toHaveBeenCalled();

    // Trigger intersection -> re-render so decode effect fires.
    ioCallback?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    renderCommitted({ src: '/api/media/log/pic-1' }, visibleCanvas);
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
    const secondCanvas = fakeCanvas({ width: 32, height: 32 });
    renderCommitted({ src: '/api/media/log/pic-1' }, secondCanvas);
    await new Promise((r) => setTimeout(r, 0));

    expect(imageInstances).toHaveLength(1);
    expect(photoLib.filterSpy).toHaveBeenCalledOnce();
    expect(secondCanvas.ctx.putImageData).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
