import React from 'react';
import type { FramePart } from '../ui';

// Small edge accents stay outside the text flow.
export const frames: Partial<Record<FramePart, () => React.JSX.Element>> = {
  sign: () => <span className="pixel-frame-accent" />,
  'sheet-head': () => <span className="pixel-frame-accent" />,
};
