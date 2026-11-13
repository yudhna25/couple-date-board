'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import type { MaskRect, RibbonTipCallback, SilkFrame, SilkRibbonHandle, SilkRendererOptions } from './silk-renderer';
import { useSilkSupport } from './useSilkSupport';

export type { SilkRibbonHandle } from './silk-renderer';

export interface SilkRibbonProps {
  points: RibbonPoint[];
  ribbonText: string;
  /** Width in CSS pixels; points use the canvas's CSS pixel coordinate space. */
  width?: number;
  /** Total twist in radians. */
  twist?: number;
  /** Bounded silk flex peak (radians, < π/2): folds without showing the back. */
  wave?: number;
  /** Flat flex at the start, where another band joins. */
  tieStart?: boolean;
  /** Raise the sample cap for a page-length band. */
  maxSegments?: number;
  /** Travelling roll in radians per active second; zero keeps a static twist. */
  twistSpeed?: number;
  segments?: number;
  artStyle?: string;
  lite?: boolean;
  paused?: boolean;
  /** Suspend drawing during scrolling, then resume with the latest path. */
  pauseWhileScrolling?: boolean;
  /** First successful paint, including the printed texture. */
  onReady?: () => void;
  /** Restore the caller's fallback before renderer teardown or GPU failure. */
  onNotReady?: () => void;
  onFallback?: () => void;
  className?: string;
  style?: CSSProperties;
}

/** Callers retain their SVG until onReady, and restore it on onNotReady or
 * onFallback. This component owns no hero/intro choreography. */
export const SilkRibbon = forwardRef<SilkRibbonHandle, SilkRibbonProps>(function SilkRibbon({
  points, ribbonText, width = 48, twist = Math.PI, twistSpeed = 0, wave = 0, tieStart = false, maxSegments, segments = 160, artStyle, lite, paused = false, pauseWhileScrolling = false,
  onReady, onNotReady, onFallback, className, style,
}, ref) {
  const supported = useSilkSupport();
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<ReturnType<typeof import('./silk-renderer').createSilkRenderer> | null>(null);
  const latest = useRef({ points, paused, onReady, onNotReady, onFallback });
  latest.current.paused = paused;
  latest.current.onFallback = onFallback;
  latest.current.onReady = onReady;
  latest.current.onNotReady = onNotReady;
  // Snapshot the prop values separately: physics callers may mutate the array
  // passed to setPath, including the original seed, between React renders.
  const propPath = useRef<RibbonPoint[] | null>(null);
  if (propPath.current === null) propPath.current = points.map((p) => [p[0], p[1], p[2]]);
  const notified = useRef(false);
  const frameRef = useRef<SilkFrame | null>(null);
  useImperativeHandle(ref, () => ({
    setPath(next) { latest.current.points = next; controller.current?.setPath(next); },
    setReveal(reveal, onTip) { revealRef.current = { reveal, onTip }; controller.current?.setReveal(reveal, onTip); },
    setFrame(frame) { frameRef.current = frame; controller.current?.setFrame?.(frame); },
    setPathAndFrame(next, frame, flush = false) {
      latest.current.points = next; frameRef.current = frame;
      controller.current?.setPathAndFrame(next, frame, flush);
    },
    getFrame() { return controller.current?.getFrame?.() ?? frameRef.current; },
    setViewOffset(x, y) { viewRef.current = [x, y]; controller.current?.setViewOffset?.(x, y); },
    setMasks(cards, zones) { masksRef.current = [cards, zones]; controller.current?.setMasks?.(cards, zones); },
  }), []);
  // Replayed onto every new renderer, like reveal: a recreated canvas keeps its page view.
  const viewRef = useRef<[number, number] | null>(null);
  const masksRef = useRef<[MaskRect[], number[][]] | null>(null);
  const revealRef = useRef<{ reveal: number; onTip?: RibbonTipCallback }>({ reveal: 1 });
  useEffect(() => {
    if ((supported === false || failed) && !notified.current) {
      notified.current = true; latest.current.onFallback?.();
    }
    // A later supported renderer is a fresh attempt. Its failures must restore
    // the caller's SVG even if reduced motion already caused an earlier fallback.
    if (supported === true && !failed) notified.current = false;
  }, [supported, failed]);
  useEffect(() => {
    if (!supported || failed || !canvas.current) return;
    let cancelled = false;
    const target = canvas.current;
    latest.current.onNotReady?.();
    // No three.js import in the SSR graph or unsupported states.
    void import('./silk-renderer').then(({ createSilkRenderer }) => {
      if (cancelled) return;
      const options: SilkRendererOptions = { points: latest.current.points, ribbonText, width, twist, twistSpeed, wave, tieStart, maxSegments, frame: frameRef.current, segments, artStyle, lite, paused: latest.current.paused, pauseWhileScrolling,
        onReady: () => { if (!cancelled) latest.current.onReady?.(); },
        onFallback: () => {
          if (cancelled) return;
          latest.current.onNotReady?.();
          setFailed(true);
        },
      };
      controller.current = createSilkRenderer(target, options);
      controller.current.setReveal(revealRef.current.reveal, revealRef.current.onTip);
      if (viewRef.current) controller.current.setViewOffset?.(...viewRef.current);
      if (masksRef.current) controller.current.setMasks?.(...masksRef.current);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => {
      cancelled = true;
      const previous = controller.current;
      controller.current = null;
      latest.current.onNotReady?.();
      previous?.dispose();
    };
  }, [supported, failed, ribbonText, width, twist, twistSpeed, wave, tieStart, maxSegments, segments, artStyle, lite, pauseWhileScrolling]);
  useEffect(() => {
    const previous = propPath.current!;
    let changed = previous.length !== points.length;
    for (let i = 0; !changed && i < points.length; i++) {
      for (let k = 0; k < 3; k++) {
        if (!Object.is(previous[i][k], points[i][k])) { changed = true; break; }
      }
    }
    if (!changed) return;
    propPath.current = points.map((p) => [p[0], p[1], p[2]]);
    latest.current.points = points;
    controller.current?.setPath(points);
  }, [points]);
  useEffect(() => { controller.current?.setPaused(paused); }, [paused]);
  if (!supported || failed) return null;
  // dispose() explicitly releases its context. A recreated renderer must own a
  // fresh canvas rather than reuse the context being lost by its predecessor.
  const canvasKey = JSON.stringify([ribbonText, width, twist, twistSpeed, wave, tieStart, maxSegments, segments, artStyle, lite, pauseWhileScrolling]);
  return <canvas key={canvasKey} ref={canvas} className={className} style={{ width: '100%', height: '100%', pointerEvents: 'none', ...style }} aria-hidden="true" />;
});
