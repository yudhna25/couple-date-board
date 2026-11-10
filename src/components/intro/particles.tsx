import React from 'react';
import type { IntroParticleKind } from '@/worlds';

export const PARTICLE_COUNT = 6;

export interface IntroParticleProps {
  kind: IntroParticleKind;
  index?: number;
  className?: string;
}

export function IntroParticle({ kind, index = 0, className }: IntroParticleProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      aria-hidden="true"
      className={className}
      data-particle={kind}
      data-index={index}
    >
      <path
        d="M12 20.4C12 20.4 4.2 14.9 4.2 9.3C4.2 6.6 6.3 4.6 8.8 4.6C10.4 4.6 11.4 5.5 12 6.6C12.6 5.5 13.6 4.6 15.2 4.6C17.7 4.6 19.8 6.6 19.8 9.3C19.8 14.9 12 20.4 12 20.4Z"
        fill="var(--hot)"
        stroke="var(--border)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
