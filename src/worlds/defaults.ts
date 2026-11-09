import type { MaterialToken } from './art-worlds';

export const DEFAULT_TOKENS: Record<MaterialToken | '--font-display' | '--font-sans', string> = {
  '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--ink) 7%, transparent) 1px, transparent 1px)',
  '--world-pattern-size': '18px 18px',
  '--world-card-radius': '24px', '--world-sign-radius': '28px', '--world-button-radius': '999px',
  '--world-border-width': '2px', '--world-border-style': 'solid',
  '--world-display-tracking': '0.02em', '--world-display-transform': 'none',
  '--font-display': "'Patrick Hand', 'Fredoka', cursive, sans-serif",
  '--font-sans': "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
};
