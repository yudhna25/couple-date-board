import type { WorldPack } from '../types';

export const lollipopWorld: WorldPack = {
  ...{ id: 'lollipop', label: 'Lollipop', description: 'Kẹo hồng, mint mát và những đường cong tròn xoe.', paletteLabel: 'Kẹo hồng & mint', fontPair: 'rounded' },
  fonts: { display: 'Nunito', body: 'Nunito' },
  colors: {
    '--bg': '#FFF2F7', '--card': '#FFFCFE', '--ink': '#4A2341', '--muted': '#77516B',
    '--sun': '#FBE6A2', '--hot': '#BA3265', '--violet': '#7752A1', '--earth': '#377869',
    '--water': '#46788A', '--border': '#966780', '--danger': '#B52E4A', '--danger-ink': '#B52E4A',
  },
  tokens: { '--motion-ease': 'cubic-bezier(.2,.8,.2,1)', '--motion-ease-pop': 'cubic-bezier(.5,1.8,.5,.8)', '--motion-dur-fast': '160ms', '--motion-dur-base': '260ms', '--motion-dur-slow': '480ms', '--motion-steps': '0', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--hot) 8%, transparent) 2px, transparent 2px)',
    '--world-pattern-size': '24px 24px', '--world-card-radius': '32px', '--world-sign-radius': '40px',
    '--world-border-width': '1.5px', '--world-display-tracking': '0.01em' , '--font-display': "'Nunito', 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif", '--font-sans': "'Nunito', 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
  mascots: 'pack',
  mascotSize: 512,
};
