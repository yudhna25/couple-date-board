'use client';

import React, { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  computeFilterDimensions,
  mangaFilter,
  MAX_FILTER_LONG_SIDE,
  toTransferableBuffer,
} from '@/lib/manga-photo';
import { MangaInk } from './MangaInk';
import type {
  MangaFilterWorkerRequest,
  MangaFilterWorkerResponse,
} from './manga-photo.worker';

export const MANGA_PHOTO_CACHE_MAX_BYTES = 8 * 1024 * 1024;
export const MAX_CONCURRENT_PHOTO_JOBS = 2;
const DEFAULT_PHOTO_LABEL = 'Ảnh kỷ niệm';

type PaintState = 'pending' | 'painted' | 'failed';

type CachedPhoto =
  | { kind: 'url'; url: string; width: number; height: number; bytes: number }
  | { kind: 'bitmap'; bitmap: ImageBitmap; width: number; height: number; bytes: number }
  | { kind: 'pixels'; pixels: Uint8ClampedArray; width: number; height: number; bytes: number };

interface DirectPixels {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
}

interface PhotoConsumer {
  getDisplaySize: () => { width: number; height: number };
  onReady: (entry: CachedPhoto, direct?: DirectPixels) => void;
  onFail: () => void;
}

interface PhotoJob {
  src: string;
  consumers: Set<PhotoConsumer>;
  state: 'queued' | 'running' | 'done' | 'cancelled';
  abortController: AbortController;
  slotReleased: boolean;
}

const filteredCache = new Map<string, CachedPhoto>();
let totalCacheBytes = 0;

const jobsBySrc = new Map<string, PhotoJob>();
const pendingQueue: PhotoJob[] = [];
let activeJobs = 0;

const idleWorkers: Worker[] = [];
let nextWorkerJobId = 1;

function abortError(): Error {
  const err = new Error('Đã hủy tải ảnh');
  err.name = 'AbortError';
  return err;
}

function revokeCachedEntry(entry: CachedPhoto) {
  if (entry.kind === 'url' && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(entry.url);
  } else if (entry.kind === 'bitmap' && typeof entry.bitmap.close === 'function') {
    entry.bitmap.close();
  }
}

function getCachedPhoto(src: string): CachedPhoto | undefined {
  const entry = filteredCache.get(src);
  if (!entry) return undefined;
  filteredCache.delete(src);
  filteredCache.set(src, entry);
  return entry;
}

function storeCachedPhoto(src: string, entry: CachedPhoto) {
  const existing = filteredCache.get(src);
  if (existing) {
    filteredCache.delete(src);
    totalCacheBytes = Math.max(0, totalCacheBytes - existing.bytes);
    revokeCachedEntry(existing);
  }

  if (entry.bytes > MANGA_PHOTO_CACHE_MAX_BYTES) {
    revokeCachedEntry(entry);
    return;
  }

  while (totalCacheBytes + entry.bytes > MANGA_PHOTO_CACHE_MAX_BYTES && filteredCache.size > 0) {
    const oldestKey = filteredCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = filteredCache.get(oldestKey);
    filteredCache.delete(oldestKey);
    if (oldest) {
      totalCacheBytes = Math.max(0, totalCacheBytes - oldest.bytes);
      revokeCachedEntry(oldest);
    }
  }

  filteredCache.set(src, entry);
  totalCacheBytes += entry.bytes;
}

export function clearMangaPhotoCache() {
  for (const job of jobsBySrc.values()) {
    job.state = 'cancelled';
    job.consumers.clear();
    job.abortController.abort();
  }
  jobsBySrc.clear();
  pendingQueue.length = 0;
  activeJobs = 0;

  while (idleWorkers.length > 0) {
    idleWorkers.pop()?.terminate?.();
  }

  for (const entry of filteredCache.values()) {
    revokeCachedEntry(entry);
  }
  filteredCache.clear();
  totalCacheBytes = 0;
}

function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

function measureDisplaySize(canvas: HTMLCanvasElement): { width: number; height: number } {
  const rect = typeof canvas.getBoundingClientRect === 'function' ? canvas.getBoundingClientRect() : null;
  const width = rect?.width || canvas.clientWidth || 0;
  const height = rect?.height || canvas.clientHeight || 0;
  return { width, height };
}

function syncParentPhotoLabel(
  canvas: HTMLCanvasElement | null,
  ownedLabelRef: { current: string | null },
  paintState: PaintState
) {
  const parent = canvas?.parentElement;
  if (!parent || typeof parent.getAttribute !== 'function') return;

  if (ownedLabelRef.current === null) {
    const parentRole = parent.getAttribute('role');
    const parentLabel = parent.getAttribute('aria-label');
    if (parentRole === 'img' && parentLabel) {
      ownedLabelRef.current = parentLabel;
    }
  }

  if (ownedLabelRef.current === null) return;

  if (paintState === 'painted') {
    parent.setAttribute('role', 'img');
    parent.setAttribute('aria-label', ownedLabelRef.current);
  } else {
    parent.removeAttribute('role');
    parent.removeAttribute('aria-label');
  }
}

async function decodeLocalImage(src: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  if (signal?.aborted) throw abortError();
  const img = new Image();
  img.decoding = 'async';

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
      signal?.removeEventListener('abort', onAbort);
    };
    const finishResolve = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const finishReject = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };
    const onAbort = () => {
      img.src = '';
      finishReject(abortError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    img.onload = finishResolve;
    img.onerror = () => finishReject(new Error('Không tải được ảnh'));
    img.src = src;
    if (img.complete && img.naturalWidth > 0) finishResolve();
  });

  if (signal?.aborted) throw abortError();

  if (typeof img.decode === 'function') {
    try {
      await img.decode();
    } catch {
      if (img.naturalWidth <= 0) throw new Error('Không giải mã được ảnh');
    }
  }
  if (signal?.aborted) throw abortError();
  return img;
}

async function runFilterInWorker(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  signal: AbortSignal
): Promise<Uint8ClampedArray> {
  if (signal.aborted) throw abortError();

  // Synchronous path is retained strictly for environments without Web Workers (Vitest Node tests).
  if (typeof Worker === 'undefined') {
    return mangaFilter(pixels, width, height);
  }

  const worker =
    idleWorkers.pop() ?? new Worker(new URL('./manga-photo.worker.ts', import.meta.url));
  const id = nextWorkerJobId++;
  const transferBuffer = toTransferableBuffer(pixels);

  return new Promise<Uint8ClampedArray>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      worker.onmessage = null;
      worker.onerror = null;
      signal.removeEventListener('abort', onAbort);
    };
    const releaseOrTerminate = (healthy: boolean) => {
      if (healthy && idleWorkers.length < MAX_CONCURRENT_PHOTO_JOBS) {
        idleWorkers.push(worker);
      } else {
        worker.terminate?.();
      }
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      worker.terminate?.();
      reject(abortError());
    };

    signal.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (event: MessageEvent<MangaFilterWorkerResponse>) => {
      const data = event.data;
      if (!data || data.id !== id || settled) return;
      settled = true;
      cleanup();
      if (data.error || !data.buffer) {
        releaseOrTerminate(false);
        reject(new Error(data.error || 'Bộ lọc ảnh thất bại'));
        return;
      }
      releaseOrTerminate(true);
      resolve(new Uint8ClampedArray(data.buffer));
    };

    worker.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      releaseOrTerminate(false);
      reject(new Error('Worker xử lý ảnh gặp lỗi'));
    };

    const request: MangaFilterWorkerRequest = { id, width, height, buffer: transferBuffer };
    try {
      worker.postMessage(request, [transferBuffer]);
    } catch (err) {
      if (settled) return;
      settled = true;
      cleanup();
      releaseOrTerminate(false);
      reject(err instanceof Error ? err : new Error('Không gửi được ảnh tới worker'));
    }
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  if (typeof canvas.toBlob !== 'function') return Promise.resolve(null);
  return new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

async function packFilteredPhoto(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  scratch: HTMLCanvasElement,
  scratchCtx: CanvasRenderingContext2D,
  signal: AbortSignal
): Promise<CachedPhoto> {
  const imageData = scratchCtx.createImageData(width, height);
  imageData.data.set(pixels);
  scratchCtx.putImageData(imageData, 0, 0);

  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const blob = await canvasToBlob(scratch);
    if (blob) {
      const url = URL.createObjectURL(blob);
      if (signal.aborted) {
        URL.revokeObjectURL?.(url);
        throw abortError();
      }
      return { kind: 'url', url, width, height, bytes: blob.size };
    }
  }

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(imageData);
    if (signal.aborted) {
      bitmap.close?.();
      throw abortError();
    }
    return { kind: 'bitmap', bitmap, width, height, bytes: width * height * 4 };
  }

  return { kind: 'pixels', pixels, width, height, bytes: pixels.byteLength };
}

function releaseJobSlot(job: PhotoJob) {
  if (job.slotReleased) return;
  job.slotReleased = true;
  activeJobs = Math.max(0, activeJobs - 1);
  pumpQueue();
}

function pumpQueue() {
  while (activeJobs < MAX_CONCURRENT_PHOTO_JOBS && pendingQueue.length > 0) {
    const job = pendingQueue.shift()!;
    if (job.state !== 'queued' || job.consumers.size === 0) continue;
    job.state = 'running';
    activeJobs++;
    void runPhotoJob(job);
  }
}

async function runPhotoJob(job: PhotoJob) {
  const signal = job.abortController.signal;
  try {
    let displayW = 0;
    let displayH = 0;
    for (const consumer of job.consumers) {
      const size = consumer.getDisplaySize();
      if (size.width > displayW) displayW = size.width;
      if (size.height > displayH) displayH = size.height;
    }

    const img = await decodeLocalImage(job.src, signal);
    if (signal.aborted) return;

    const dpr = typeof globalThis !== 'undefined' && 'devicePixelRatio' in globalThis
      ? Number(globalThis.devicePixelRatio) || 1
      : 1;
    const { width, height } = computeFilterDimensions(
      img.naturalWidth,
      img.naturalHeight,
      displayW,
      displayH,
      dpr,
      MAX_FILTER_LONG_SIDE
    );
    if (!width || !height) throw new Error('Kích thước ảnh không hợp lệ');

    const scratch = document.createElement('canvas');
    scratch.width = width;
    scratch.height = height;
    const scratchCtx = scratch.getContext('2d');
    if (!scratchCtx) throw new Error('Không khởi tạo được canvas');

    scratchCtx.drawImage(img, 0, 0, width, height);
    const source = scratchCtx.getImageData(0, 0, width, height);
    const filtered = await runFilterInWorker(source.data, width, height, signal);
    if (signal.aborted) return;

    const entry = await packFilteredPhoto(filtered, width, height, scratch, scratchCtx, signal);
    if (signal.aborted || job.state !== 'running' || job.consumers.size === 0) {
      revokeCachedEntry(entry);
      return;
    }

    job.state = 'done';
    jobsBySrc.delete(job.src);
    storeCachedPhoto(job.src, entry);

    const direct: DirectPixels = { pixels: filtered, width, height };
    for (const consumer of [...job.consumers]) {
      consumer.onReady(entry, direct);
    }
  } catch {
    if (signal.aborted || job.state !== 'running') return;
    job.state = 'done';
    jobsBySrc.delete(job.src);
    for (const consumer of [...job.consumers]) {
      consumer.onFail();
    }
  } finally {
    releaseJobSlot(job);
  }
}

function subscribePhotoJob(src: string, consumer: PhotoConsumer): () => void {
  let job = jobsBySrc.get(src);
  if (!job) {
    job = {
      src,
      consumers: new Set(),
      state: 'queued',
      abortController: new AbortController(),
      slotReleased: false,
    };
    jobsBySrc.set(src, job);
    job.consumers.add(consumer);
    pendingQueue.push(job);
    pumpQueue();
  } else {
    job.consumers.add(consumer);
  }

  return () => {
    if (!job || !job.consumers.delete(consumer)) return;
    if (job.consumers.size > 0 || job.state === 'done' || job.state === 'cancelled') return;

    const wasQueued = job.state === 'queued';
    const wasRunning = job.state === 'running';
    job.state = 'cancelled';
    jobsBySrc.delete(src);

    if (wasQueued) {
      const idx = pendingQueue.indexOf(job);
      if (idx >= 0) pendingQueue.splice(idx, 1);
      job.slotReleased = true;
    }
    job.abortController.abort();
    if (wasRunning) {
      releaseJobSlot(job);
    }
  };
}

function paintDirectPixels(canvas: HTMLCanvasElement, direct: DirectPixels): boolean {
  try {
    canvas.width = direct.width;
    canvas.height = direct.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const imageData = ctx.createImageData(direct.width, direct.height);
    imageData.data.set(direct.pixels);
    ctx.putImageData(imageData, 0, 0);
    return true;
  } catch {
    return false;
  }
}

function drawSourceToCanvas(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  width: number,
  height: number
): boolean {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.drawImage(source, 0, 0, width, height);
  return true;
}

async function paintCachedEntry(
  canvas: HTMLCanvasElement,
  entry: CachedPhoto,
  signal: AbortSignal
): Promise<boolean> {
  try {
    if (entry.kind === 'pixels') {
      return paintDirectPixels(canvas, { pixels: entry.pixels, width: entry.width, height: entry.height });
    }
    if (entry.kind === 'bitmap') {
      return drawSourceToCanvas(canvas, entry.bitmap, entry.width, entry.height);
    }
    const img = await decodeLocalImage(entry.url, signal);
    if (signal.aborted) return false;
    return drawSourceToCanvas(canvas, img, entry.width, entry.height);
  } catch {
    return false;
  }
}

function clearCanvas(canvas: HTMLCanvasElement) {
  if (canvas.width <= 0 || canvas.height <= 0) return;
  const ctx = canvas.getContext('2d');
  ctx?.clearRect?.(0, 0, canvas.width, canvas.height);
}

export interface MangaPhotoProps {
  src: string;
  className?: string;
  style?: CSSProperties;
  /** Optional [x, y] focal point in 0..1 for object-position. */
  focus?: readonly [number, number];
  /** Accessible label announced only after a successful paint. Defaults to 'Ảnh kỷ niệm'. */
  label?: string;
  /** Optional fallback illustration kept visible until paint succeeds or when loading/filtering fails. */
  fallback?: ReactNode;
  /** Optional seed for the quiet screentone fallback when `fallback` is omitted. */
  seed?: number;
}

/**
 * Renders a couple photo locally as manga ink + halftone dots onto a canvas.
 * Decodes lazily when visible, filters off the main thread in a Web Worker,
 * caps memory by bytes, limits concurrent jobs to 2, and preserves fallback art on failure.
 */
export function MangaPhoto({
  src,
  className,
  style,
  focus,
  label = DEFAULT_PHOTO_LABEL,
  fallback,
  seed,
}: MangaPhotoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ownedParentLabelRef = useRef<string | null>(null);
  const [inView, setInView] = useState(false);
  const [paintState, setPaintState] = useState<PaintState>('pending');
  const isCached = Boolean(src && filteredCache.has(src));
  const readyToLoad = inView || isCached;

  useEffect(() => {
    syncParentPhotoLabel(canvasRef.current, ownedParentLabelRef, paintState);
  }, [paintState, src]);

  useEffect(() => {
    if (!src || inView || isCached) return;
    const element = canvasRef.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [src, inView, isCached]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const applyState = (next: PaintState) => {
      if (next !== 'painted') clearCanvas(canvas);
      setPaintState(next);
      syncParentPhotoLabel(canvas, ownedParentLabelRef, next);
    };

    if (!src) {
      applyState('failed');
      return;
    }
    if (!readyToLoad) {
      syncParentPhotoLabel(canvas, ownedParentLabelRef, 'pending');
      return;
    }

    let disposed = false;
    const paintController = new AbortController();

    const finishPaint = async (entry: CachedPhoto, direct?: DirectPixels): Promise<boolean> => {
      if (disposed) return false;
      const ok = direct
        ? paintDirectPixels(canvas, direct)
        : await paintCachedEntry(canvas, entry, paintController.signal);
      if (disposed) return false;
      applyState(ok ? 'painted' : 'failed');
      return ok;
    };

    const cached = getCachedPhoto(src);
    if (cached) {
      if (cached.kind === 'url') {
        setPaintState((prev) => (prev === 'pending' ? prev : 'pending'));
        syncParentPhotoLabel(canvas, ownedParentLabelRef, 'pending');
      }
      void finishPaint(cached).then((ok) => {
        if (!ok && !disposed && filteredCache.get(src) === cached) {
          filteredCache.delete(src);
          totalCacheBytes = Math.max(0, totalCacheBytes - cached.bytes);
          revokeCachedEntry(cached);
        }
      });
      return () => {
        disposed = true;
        paintController.abort();
      };
    }

    setPaintState((prev) => (prev === 'pending' ? prev : 'pending'));
    syncParentPhotoLabel(canvas, ownedParentLabelRef, 'pending');
    const unsubscribe = subscribePhotoJob(src, {
      getDisplaySize: () => measureDisplaySize(canvas),
      onReady: (entry, direct) => {
        void finishPaint(entry, direct);
      },
      onFail: () => {
        if (!disposed) applyState('failed');
      },
    });

    return () => {
      disposed = true;
      paintController.abort();
      unsubscribe();
    };
  }, [src, readyToLoad]);

  const isPainted = paintState === 'painted';
  const hasParentLabel = ownedParentLabelRef.current !== null;
  const canvasA11y =
    isPainted && label && !hasParentLabel
      ? { role: 'img' as const, 'aria-label': label }
      : { 'aria-hidden': true as const };

  return (
    <>
      <canvas
        ref={canvasRef}
        {...canvasA11y}
        className={className}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: isPainted ? 1 : 0,
          ...(focus ? { objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%` } : {}),
          ...style,
        }}
      />
      {!isPainted &&
        (fallback ? (
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>{fallback}</div>
        ) : (
          <MangaInk
            className="manga-scene-tone"
            kind="tone"
            seed={seed ?? hashSeed(src)}
            options={{ value: 0.09, gradient: 'seeded-edge' }}
          />
        ))}
    </>
  );
}
