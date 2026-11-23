'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import type { RibbonTipCallback, SilkFallbackReason, SilkFrame, SilkRibbonHandle, SilkRendererOptions, SilkWeave } from './silk-renderer';
import { useSilkSupport } from './useSilkSupport';

export type { SilkFallbackReason, SilkRibbonHandle, SilkWeave } from './silk-renderer';

const MAX_CONTEXT_LOSS_RETRIES = 3;
const CONTEXT_LOSS_BUDGET_RESET_MS = 60_000;

export interface SilkRibbonProps {
  points: RibbonPoint[];
  ribbonText: string;
  /** Width in CSS pixels; points use the canvas's CSS pixel coordinate space. */
  width?: number;
  /** Total twist in radians. */
  twist?: number;
  /** Bounded silk flex peak (radians, < π/2): folds without showing the back. */
  wave?: number;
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
  onFallback?: (reason?: SilkFallbackReason) => void;
  className?: string;
  style?: CSSProperties;
}

/** Callers retain their SVG until onReady, and restore it on onNotReady or
 * onFallback. This component owns no hero/intro choreography. */
export const SilkRibbon = forwardRef<SilkRibbonHandle, SilkRibbonProps>(function SilkRibbon({
  points, ribbonText, width = 48, twist = Math.PI, twistSpeed = 0, wave = 0, segments = 160, artStyle, lite, paused = false, pauseWhileScrolling = false,
  onReady, onNotReady, onFallback, className, style,
}, ref) {
  const supported = useSilkSupport(artStyle === 'gothic');
  const [failed, setFailed] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [retryPending, setRetryPending] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<ReturnType<typeof import('./silk-renderer').createSilkRenderer> | null>(null);
  const retries = useRef(0);
  const retrySerial = useRef(0);
  const fallbackReason = useRef<SilkFallbackReason | undefined>(undefined);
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
  const weaveRef = useRef<SilkWeave | null>(null);
  useImperativeHandle(ref, () => ({
    setPath(next) { latest.current.points = next; controller.current?.setPath(next); },
    setReveal(reveal, onTip) { revealRef.current = { reveal, onTip }; controller.current?.setReveal(reveal, onTip); },
    setFrame(frame) { frameRef.current = frame; controller.current?.setFrame?.(frame); },
    setWeave(weave) { weaveRef.current = weave; controller.current?.setWeave?.(weave); },
    setPathAndFrame(next, frame, flush = false) {
      latest.current.points = next; frameRef.current = frame;
      controller.current?.setPathAndFrame(next, frame, flush);
    },
    getFrame() { return controller.current?.getFrame?.() ?? frameRef.current; },
  }), []);
  const revealRef = useRef<{ reveal: number; onTip?: RibbonTipCallback }>({ reveal: 1 });
  useEffect(() => {
    if ((supported === false || failed) && !notified.current) {
      notified.current = true;
      latest.current.onFallback?.(supported === false ? 'error' : fallbackReason.current);
    }
    // A later supported renderer is a fresh attempt. Its failures must restore
    // the caller's SVG even if reduced motion already caused an earlier fallback.
    if (supported === true && !failed) notified.current = false;
  }, [supported, failed]);
  useEffect(() => {
    if (!failed || !retryPending || artStyle !== 'gothic') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let listening = false;
    const retry = () => {
      if (listening && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisible);
        listening = false;
      }
      retries.current += 1;
      retrySerial.current += 1;
      setRetryPending(false);
      setRetryNonce(retrySerial.current);
      setFailed(false);
    };
    const onVisible = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      retry();
    };
    const waitForVisible = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        retry();
        return;
      }
      listening = true;
      document.addEventListener('visibilitychange', onVisible);
    };
    if (typeof document !== 'undefined' && document.hidden) {
      listening = true;
      document.addEventListener('visibilitychange', onVisible);
    } else {
      timer = setTimeout(waitForVisible, 1000);
    }
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      if (listening && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisible);
      }
    };
  }, [failed, retryPending, artStyle]);
  useEffect(() => {
    if (!supported || failed || !canvas.current) return;
    let cancelled = false;
    let readyResetTimer: ReturnType<typeof setTimeout> | undefined;
    const clearReadyReset = () => {
      if (readyResetTimer !== undefined) {
        clearTimeout(readyResetTimer);
        readyResetTimer = undefined;
      }
    };
    const target = canvas.current;
    latest.current.onNotReady?.();
    // No three.js import in the SSR graph or unsupported states.
    void import('./silk-renderer').then(({ createSilkRenderer }) => {
      if (cancelled) return;
      const options: SilkRendererOptions = { points: latest.current.points, ribbonText, width, twist, twistSpeed, wave, frame: frameRef.current, segments, artStyle, lite, paused: latest.current.paused, pauseWhileScrolling,
        onReady: () => {
          if (cancelled) return;
          clearReadyReset();
          if (artStyle === 'gothic' && retries.current > 0) {
            readyResetTimer = setTimeout(() => {
              readyResetTimer = undefined;
              if (!cancelled) retries.current = 0;
            }, CONTEXT_LOSS_BUDGET_RESET_MS);
          }
          latest.current.onReady?.();
        },
        onFallback: (reason) => {
          if (cancelled) return;
          clearReadyReset();
          fallbackReason.current = reason;
          latest.current.onNotReady?.();
          setFailed(true);
          if (artStyle === 'gothic' && reason === 'context-lost' && retries.current < MAX_CONTEXT_LOSS_RETRIES) {
            setRetryPending(true);
          } else {
            setRetryPending(false);
          }
        },
      };
      controller.current = createSilkRenderer(target, options);
      controller.current.setReveal(revealRef.current.reveal, revealRef.current.onTip);
      if (weaveRef.current) controller.current.setWeave?.(weaveRef.current);
    }).catch(() => {
      if (!cancelled) {
        clearReadyReset();
        fallbackReason.current = 'error';
        setRetryPending(false);
        setFailed(true);
      }
    });
    return () => {
      cancelled = true;
      clearReadyReset();
      const previous = controller.current;
      controller.current = null;
      latest.current.onNotReady?.();
      previous?.dispose();
    };
  }, [supported, failed, ribbonText, width, twist, twistSpeed, wave, segments, artStyle, lite, pauseWhileScrolling]);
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
  // In gothic, an anchor lets the velvet renderer park and reattach its live WebGL
  // canvas across Home tab remounts, avoiding context/shader churn on tab switches.
  const canvasKey = JSON.stringify([ribbonText, width, twist, twistSpeed, wave, segments, artStyle, lite, pauseWhileScrolling, retryNonce]);
  if (artStyle === 'gothic') {
    return <span key={canvasKey} ref={canvas as unknown as React.RefObject<HTMLSpanElement>} className={className} style={{ display: 'none', ...style }} aria-hidden="true" />;
  }
  return <canvas key={canvasKey} ref={canvas} className={className} style={{ width: '100%', height: '100%', pointerEvents: 'none', ...style }} aria-hidden="true" />;
});
