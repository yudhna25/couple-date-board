import React from 'react';
import type { FramePart } from '../ui';

export const frames: Partial<Record<FramePart, () => React.JSX.Element>> = {
  sign: () => (
    <svg className="illustration-sign-flourishes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M3 19V8q0-5 5-5h11m62 0h11q5 0 5 5v11M3 81v11q0 5 5 5h11m62 0h11q5 0 5-5V81" />
      <path d="M7 14q4-7 10-7m66 0q6 0 10 7M7 86q4 7 10 7m66 0q6 0 10-7" />
    </svg>
  ),
};
