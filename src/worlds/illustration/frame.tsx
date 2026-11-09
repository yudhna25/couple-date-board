import React from 'react';
import type { FramePart } from '../ui';

export const frames: Partial<Record<FramePart, () => React.JSX.Element>> = {
  sign: () => (
    <>
      {['tl', 'tr', 'bl', 'br'].map(corner => (
        <svg key={corner} className={`illustration-sign-flourish ${corner}`} viewBox="0 0 14 14" aria-hidden="true">
          <path d="M1 13V5q0-4 4-4h8M4 10q2-6 6-6" vectorEffect="non-scaling-stroke" />
        </svg>
      ))}
    </>
  ),
};
