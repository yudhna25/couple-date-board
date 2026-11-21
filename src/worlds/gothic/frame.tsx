import React from 'react';
import { Rose } from '@/components/gothic/Rose';
import type { FramePart } from '../ui';

export const frames = {
  sign: () => (
    <span className="gothic-sign-frame" aria-hidden="true">
      <svg className="sign-frame" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
        <rect x="1.5" y="1.5" width="97" height="97" />
        <rect className="thin" x="4" y="4" width="92" height="92" />
      </svg>
      {['tl', 'tr', 'bl', 'br'].map((corner) => (
        <svg key={corner} className={`corner ${corner}`} viewBox="0 0 22 22" focusable="false">
          <path d="M2 20V9C2 5 5 2 9 2h11" />
          <path d="M6 15c0-5 4-9 9-9" />
          <circle cx="8" cy="8" r="2.4" />
          <path d="M6.6 7.4c.8-.9 2.3-.6 2.6.5" />
          <path d="M13 3.6l1.2-2.2M3.6 13l-2.2 1.2" />
        </svg>
      ))}
    </span>
  ),
  'sheet-head': () => (
    <span className="gothic-sheet-rule" aria-hidden="true">
      <Rose state="open" stem={false} />
    </span>
  ),
} satisfies Record<FramePart, () => React.JSX.Element>;
