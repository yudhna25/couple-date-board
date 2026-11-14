import React from 'react';
import type { IntroParticleKind } from '@/worlds';

export const PARTICLE_COUNT = 6;

export interface IntroParticleProps {
  kind: IntroParticleKind;
  index?: number;
  className?: string;
}

// Every other particle is the kind's companion: bubbles among the candy, stars among the coins.
const COMPANION: Partial<Record<IntroParticleKind, 'bubble' | 'star'>> = { candy: 'bubble', coin: 'star' };

export function IntroParticle({ kind, index = 0, className }: IntroParticleProps) {
  const shape = index % 2 === 1 ? COMPANION[kind] : undefined;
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
      data-shape={shape}
      shapeRendering={kind === 'coin' ? 'crispEdges' : undefined}
    >
      {shape === 'bubble' ? (
        <>
          <circle cx="12" cy="12" r="8" fill="var(--water)" fillOpacity="0.35" stroke="var(--border)" strokeWidth="1.5" />
          <path d="M8.2 9.6C8.8 8.2 10 7.3 11.4 7" stroke="var(--card)" strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : shape === 'star' ? (
        <path d="M10 3H14V7H18V11H21V13H18V17H14V21H10V17H6V13H3V11H6V7H10Z" fill="var(--card)" stroke="var(--border)" strokeWidth="1.6" />
      ) : (
        renderParticleShape(kind)
      )}
    </svg>
  );
}

function renderParticleShape(kind: IntroParticleKind) {
  switch (kind) {
    case 'petal':
      return (
        <>
          <path
            d="M12 3.5C15.5 6.2 18.2 10.1 17.6 14.3C17.1 17.8 14.7 19.9 12 20.4C9.3 19.9 6.9 17.8 6.4 14.3C5.8 10.1 8.5 6.2 12 3.5Z"
            fill="var(--hot)"
            stroke="var(--border)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 6.8V14.5"
            stroke="var(--card)"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </>
      );
    case 'spark':
      return (
        <>
          <path
            d="M12 2.4L14.3 9.7L21.6 12L14.3 14.3L12 21.6L9.7 14.3L2.4 12L9.7 9.7Z"
            fill="var(--water)"
            stroke="var(--hot)"
            strokeWidth="1.5"
            strokeLinejoin="miter"
          />
          <path
            d="M5.5 5.5L8 8M18.5 5.5L16 8M5.5 18.5L8 16M18.5 18.5L16 16"
            stroke="var(--sun)"
            strokeWidth="1.4"
            strokeLinecap="square"
          />
        </>
      );
    case 'note':
      return (
        <>
          <path
            d="M9 17.2V6.4L19 4.5V15.2"
            stroke="var(--border)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 9.5L19 7.6"
            stroke="var(--border)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <ellipse cx="6.8" cy="17.5" rx="3" ry="2.2" fill="var(--sun)" stroke="var(--border)" strokeWidth="1.5" />
          <ellipse cx="16.8" cy="15.5" rx="3" ry="2.2" fill="var(--hot)" stroke="var(--border)" strokeWidth="1.5" />
        </>
      );
    case 'candy':
      return (
        <>
          <path
            d="M4.2 8.2L7.4 10.6V13.4L4.2 15.8L5.4 12Z"
            fill="var(--sun)"
            stroke="var(--border)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M19.8 8.2L16.6 10.6V13.4L19.8 15.8L18.6 12Z"
            fill="var(--sun)"
            stroke="var(--border)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect
            x="6.8"
            y="8.4"
            width="10.4"
            height="7.2"
            rx="3.6"
            fill="var(--hot)"
            stroke="var(--border)"
            strokeWidth="1.5"
          />
          <path
            d="M10.4 8.7L13.6 15.3"
            stroke="var(--sun)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      );
    case 'coin':
      return (
        <>
          <path
            d="M8 3H16V5H18V7H20V17H18V19H16V21H8V19H6V17H4V7H6V5H8Z"
            fill="var(--sun)"
            stroke="var(--border)"
            strokeWidth="1.6"
          />
          <rect x="10.5" y="7.5" width="3" height="9" fill="var(--card)" />
        </>
      );
    case 'heart':
    default:
      return (
        <path
          d="M12 20.4C12 20.4 4.2 14.9 4.2 9.3C4.2 6.6 6.3 4.6 8.8 4.6C10.4 4.6 11.4 5.5 12 6.6C12.6 5.5 13.6 4.6 15.2 4.6C17.7 4.6 19.8 6.6 19.8 9.3C19.8 14.9 12 20.4 12 20.4Z"
          fill="var(--hot)"
          stroke="var(--border)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
  }
}
