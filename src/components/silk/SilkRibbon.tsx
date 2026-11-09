'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import type { SilkRibbonHandle, SilkRendererOptions } from './silk-renderer';
import { useSilkSupport } from './useSilkSupport';

export type { SilkRibbonHandle } from './silk-renderer';

export interface SilkRibbonProps {
  points: RibbonPoint[];
  ribbonText: string;
  /** Width in CSS pixels; points use the canvas's CSS pixel coordinate space. */
  width?: number;
  /** Total twist in radians. */
  twist?: number;
  segments?: number;
  artStyle?: string;
  lite?: boolean;
  paused?: boolean;
  onFallback?: () => void;
  className?: string;
  style?: CSSProperties;
}

/** Render only when needed. Callers retain their SVG until support is known,
 * and restore it on onFallback. This component owns no hero/intro choreography. */
export const SilkRibbon = forwardRef<SilkRibbonHandle, SilkRibbonProps>(function SilkRibbon({
  points, ribbonText, width = 48, twist = Math.PI, segments = 160, artStyle, lite, paused = false,
  onFallback, className, style,
}, ref) {
  const supported = useSilkSupport();
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<ReturnType<typeof import('./silk-renderer').createSilkRenderer> | null>(null);
  const latest = useRef({ points, paused, onFallback });
  latest.current = { points, paused, onFallback };
  const notified = useRef(false);
  useImperativeHandle(ref, () => ({
    setPath(next) { latest.current.points = next; controller.current?.setPath(next); },
    setProgress(progress) { progressRef.current = progress; controller.current?.setProgress(progress); },
  }), []);
  const progressRef = useRef(1);
  useEffect(() => {
    if ((supported === false || failed) && !notified.current) {
      notified.current = true; latest.current.onFallback?.();
    }
  }, [supported, failed]);
  useEffect(() => {
    if (!supported || failed || !canvas.current) return;
    let cancelled = false;
    const target = canvas.current;
    // No three.js import in the SSR graph or unsupported states.
    void import('./silk-renderer').then(({ createSilkRenderer }) => {
      if (cancelled) return;
      const options: SilkRendererOptions = { points: latest.current.points, ribbonText, width, twist, segments, artStyle, lite, paused: latest.current.paused, onFallback: () => setFailed(true) };
      controller.current = createSilkRenderer(target, options);
      controller.current.setProgress(progressRef.current);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; controller.current?.dispose(); controller.current = null; };
  }, [supported, failed, ribbonText, width, twist, segments, artStyle, lite]);
  useEffect(() => { controller.current?.setPath(points); }, [points]);
  useEffect(() => { controller.current?.setPaused(paused); }, [paused]);
  if (!supported || failed) return null;
  return <canvas ref={canvas} className={className} style={{ width: '100%', height: '100%', pointerEvents: 'none', ...style }} aria-hidden="true" />;
});
