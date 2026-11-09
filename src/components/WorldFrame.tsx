'use client';

import React from 'react';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { WORLD_UI, type FramePart } from '@/worlds/ui';

/** The active world's decorative frame for a part, or nothing. Never intercepts pointer events. */
export function WorldFrame({ part }: { part: FramePart }) {
  const draw = WORLD_UI[useArtStyle()]?.frames?.[part];
  if (!draw) return null;
  return (
    <span className={`world-frame world-frame-${part}`} aria-hidden="true" style={{ pointerEvents: 'none' }}>
      {draw()}
    </span>
  );
}
