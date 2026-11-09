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

/** null on the server and until the client has checked its capabilities. */
export function useSilkSupport(): boolean | null {
  const [supported, setSupported] = useState<boolean | null>(null);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let webgl = false;
    // Reduced motion must not allocate a GL context at all.
    const check = () => {
      if (!motion.matches && !webgl) {
        try {
          const canvas = document.createElement('canvas');
          // three r170 requires WebGL2; do not download it for WebGL1-only devices.
          const gl = canvas.getContext('webgl2');
          webgl = !!gl;
          gl?.getExtension('WEBGL_lose_context')?.loseContext();
        } catch { webgl = false; }
      }
      setSupported(shouldUseSilk({ webgl, reducedMotion: motion.matches }));
    };
    check();
    motion.addEventListener('change', check);
    return () => motion.removeEventListener('change', check);
  }, []);
  return supported;
}
