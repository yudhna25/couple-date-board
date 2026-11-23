'use client';

import { useEffect, useState } from 'react';

export interface SilkEnvironment {
  webgl: boolean;
  reducedMotion: boolean;
  averageFrameMs?: number;
}

export function shouldUseSilk(env: SilkEnvironment): boolean {
  return env.webgl && !env.reducedMotion && (env.averageFrameMs === undefined || env.averageFrameMs <= 24);
}

const webgl2Cache = new WeakMap<Document, boolean>();

function probeWebgl2(): boolean {
  const cached = webgl2Cache.get(document);
  if (cached !== undefined) return cached;
  let webgl = false;
  try {
    const canvas = document.createElement('canvas');
    // three r170 requires WebGL2; do not download it for WebGL1-only devices.
    const gl = canvas.getContext('webgl2');
    webgl = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { webgl = false; }
  webgl2Cache.set(document, webgl);
  return webgl;
}

/** null on the server and until the client has checked its capabilities. */
export function useSilkSupport(allowStill = false): boolean | null {
  const [supported, setSupported] = useState<boolean | null>(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return null;
    const cached = webgl2Cache.get(document);
    if (cached === undefined) return null;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches && !allowStill;
    return shouldUseSilk({ webgl: cached, reducedMotion });
  });
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Only materials with a static render need WebGL in reduced motion.
    const check = () => {
      const reducedMotion = motion.matches && !allowStill;
      const webgl = reducedMotion ? false : probeWebgl2();
      setSupported(shouldUseSilk({ webgl, reducedMotion }));
    };
    check();
    motion.addEventListener('change', check);
    return () => motion.removeEventListener('change', check);
  }, [allowStill]);
  return supported;
}
