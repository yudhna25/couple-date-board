'use client';

import { createPortal } from 'react-dom';

/**
 * Renders overlays at the end of <body>. Fixed-position layers inside an animated tab page would
 * otherwise be trapped in that page's stacking context (under the tab bar, sized to the page).
 * Overlays only ever open after user interaction or data load, so rendering synchronously on the
 * client is safe and lets their mount effects (focus, key traps) see real DOM.
 */
export function Portal({ children }: { children: React.ReactNode }) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
