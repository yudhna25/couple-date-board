'use client';

import React, { useLayoutEffect, useState } from 'react';

export interface AtmosphereProps { reducedMotion?: boolean }

/** One motion gate for the small, fixed CSS scenes; no animation clock in JS. */
export function AtmosphereScene({ world, reducedMotion = false, children }: AtmosphereProps & { world: string; children: React.ReactNode }) {
  const [motion, setMotion] = useState<'running' | 'paused' | 'static'>('paused');
  useLayoutEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMotion(reducedMotion || query.matches ? 'static' : document.hidden ? 'paused' : 'running');
    update();
    query.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      query.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [reducedMotion]);
  return <div className={`intro-atmosphere intro-atmosphere-${world}`} data-motion={reducedMotion ? 'static' : motion} aria-hidden="true">
    {children}
  </div>;
}
