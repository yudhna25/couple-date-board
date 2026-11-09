import React from 'react';
import type { FramePart } from '../ui';

export const frames: Partial<Record<FramePart, () => React.JSX.Element>> = {
  sign: () => <span className="anime-frame-accent" />,
  'sheet-head': () => <span className="anime-speech-bubble" />,
};
