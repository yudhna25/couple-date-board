'use client';

import React, { useEffect, useRef, useState, type CSSProperties } from 'react';
import { mangaFilter } from '@/lib/manga-photo';

const MAX_CACHE_ENTRIES = 32;
const MAX_FILTER_SIDE = 960;

interface FilteredPhoto {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
}

const filteredCache = new Map<string, FilteredPhoto>();
const inflightCache = new Map<string, Promise<FilteredPhoto | null>>();

export function clearMangaPhotoCache() {
  filteredCache.clear();
  inflightCache.clear();
}

function storeCachedPhoto(src: string, photo: FilteredPhoto) {
  if (filteredCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = filteredCache.keys().next().value;
    if (oldest !== undefined) filteredCache.delete(oldest);
  }
  filteredCache.set(src, photo);
}

async function decodeLocalImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = 'async';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Không tải được ảnh'));
    img.src = src;
    if (img.complete && img.naturalWidth > 0) resolve();
  });
  if (typeof img.decode === 'function') {
    try {
      await img.decode();
    } catch {
      if (img.naturalWidth <= 0) throw new Error('Không giải mã được ảnh');
    }
  }
  return img;
}

function filterToBuffer(src: string): Promise<FilteredPhoto | null> {
  const cached = filteredCache.get(src);
  if (cached) return Promise.resolve(cached);
  const inflight = inflightCache.get(src);
  if (inflight) return inflight;

  const task = (async (): Promise<FilteredPhoto | null> => {
    try {
      const img = await decodeLocalImage(src);
      const naturalW = img.naturalWidth;
      const naturalH = img.naturalHeight;
      if (!naturalW || !naturalH) return null;

      const scale = Math.min(1, MAX_FILTER_SIDE / Math.max(naturalW, naturalH));
      const width = Math.max(1, Math.round(naturalW * scale));
      const height = Math.max(1, Math.round(naturalH * scale));

      const scratch = document.createElement('canvas');
      scratch.width = width;
      scratch.height = height;
      const ctx = scratch.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(img, 0, 0, width, height);
      const source = ctx.getImageData(0, 0, width, height);
      const pixels = mangaFilter(source.data, width, height);
      const result: FilteredPhoto = { width, height, pixels };
      storeCachedPhoto(src, result);
      return result;
    } catch {
      return null;
    } finally {
      inflightCache.delete(src);
    }
  })();

  inflightCache.set(src, task);
  return task;
}

function paintCanvas(canvas: HTMLCanvasElement, photo: FilteredPhoto) {
  canvas.width = photo.width;
  canvas.height = photo.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imageData = ctx.createImageData(photo.width, photo.height);
  imageData.data.set(photo.pixels);
  ctx.putImageData(imageData, 0, 0);
}

export interface MangaPhotoProps {
  src: string;
  className?: string;
  style?: CSSProperties;
  /** Optional [x, y] focal point in 0..1 for object-position. */
  focus?: readonly [number, number];
}

/**
 * Renders a couple photo locally as manga ink + halftone dots onto a canvas.
 * Decodes lazily when visible, filters once per src, caches in memory, and never uploads.
 */
export function MangaPhoto({ src, className, style, focus }: MangaPhotoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [inView, setInView] = useState(false);
  const isCached = Boolean(src && filteredCache.has(src));
  const readyToLoad = inView || isCached;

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
    if (!src) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    if (!readyToLoad) return;
    const cached = filteredCache.get(src);
    if (cached) {
      paintCanvas(canvas, cached);
      return;
    }
    let cancelled = false;
    filterToBuffer(src).then((photo) => {
      if (cancelled || !photo) return;
      paintCanvas(canvas, photo);
    });
    return () => {
      cancelled = true;
    };
  }, [src, readyToLoad]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        ...(focus ? { objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%` } : {}),
        ...style,
      }}
    />
  );
}
