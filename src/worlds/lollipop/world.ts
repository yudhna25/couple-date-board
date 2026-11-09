import type { WorldPack } from '../types';

export const lollipopWorld: WorldPack = {
  ...{ id: 'lollipop', label: 'Lollipop', description: 'Kẹo hồng, mint mát và những đường cong tròn xoe.', paletteLabel: 'Kẹo hồng & mint', fontPair: 'rounded' },
  fonts: { display: 'Nunito', body: 'Nunito' },
  colors: {
    '--bg': '#FFF2F7', '--card': '#FFFCFE', '--ink': '#4A2341', '--muted': '#77516B',
    '--sun': '#FBE6A2', '--hot': '#BA3265', '--violet': '#7752A1', '--earth': '#377869',
    '--water': '#46788A', '--border': '#966780', '--danger': '#B52E4A', '--danger-ink': '#B52E4A',
  },
  tokens: { '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--hot) 8%, transparent) 2px, transparent 2px)',
    '--world-pattern-size': '24px 24px', '--world-card-radius': '32px', '--world-sign-radius': '40px',
    '--world-border-width': '1.5px', '--world-display-tracking': '0.01em' , '--font-display': "'Nunito', 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif", '--font-sans': "'Nunito', 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
  mascots: 'pack',
  mascotSize: 512,
};
