'use client';

import React from 'react';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { WORLD_UI, type FramePart } from '@/worlds/ui';

/** The active world's decorative frame for a part, or nothing. Never intercepts pointer events. */
export function WorldFrame({ part }: { part: FramePart }) {
  const draw = WORLD_UI[useArtStyle()]?.frames?.[part];
  if (!draw) return null;
  return (
    <span className={`world-frame world-frame-${part}`} aria-hidden="true" style={{ position: 'absolute', ...(part === 'sign' ? { top: 4, left: 4 } : { left: 'var(--sheet-frame-left, auto)', right: 'var(--sheet-frame-right, 0px)', bottom: 'var(--sheet-frame-bottom, -12px)' }), pointerEvents: 'none' }}>
      {draw()}
    </span>
  );
}
