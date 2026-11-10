import React from 'react';
import type { FramePart } from '../ui';

/** A hand-sewn stitch just inside the sign's edge. It follows the rounded corners,
 * so nothing pokes outside the board's silhouette at any size. */
export const frames: Partial<Record<FramePart, () => React.JSX.Element>> = {
  sign: () => <span className="illustration-sign-stitch" />,
};
