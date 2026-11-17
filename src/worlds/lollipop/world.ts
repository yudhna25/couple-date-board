import { ARTWORLD_TOKEN_KEYS, type WorldPack } from '../types';

const roundRadii = Object.fromEntries(ARTWORLD_TOKEN_KEYS.filter((key) => key.includes('radius')).map((key) => [key, '24px']));

export const lollipopWorld: WorldPack = {
  silk: { kind: 'candy', base: '--hot', edge: '--border', stripe: '--sun', sheen: 0.95 },
  intro: { board: 'bubble', enter: 'bounce', toss: 'jelly', run: 'skip', particle: 'candy', overshoot: 0.16, squash: 0.24, steps: 0 },
  introFit: { girl: { scale: 0.95, dx: 6, dy: 6 }, boy: { scale: 0.9, dx: -6, dy: 16 } },
  ...{ id: 'lollipop', label: 'Lollipop', description: 'Kẹo hồng, mint mát và những đường cong tròn xoe.', paletteLabel: 'Kẹo hồng & mint', fontPair: 'rounded' },
  fonts: { display: 'Baloo 2', body: 'Nunito' },
  colors: {
    '--bg': '#FFF2F7', '--card': '#FFFCFE', '--ink': '#4A2341', '--muted': '#77516B',
    '--sun': '#FBE6A2', '--hot': '#BA3265', '--violet': '#7752A1', '--earth': '#377869',
    '--water': '#46788A', '--border': '#966780', '--danger': '#B52E4A', '--danger-ink': '#B52E4A',
  },
  tokens: { ...roundRadii, '--world-corner': 'round', '--world-press-offset': '2px', '--world-press-shadow': '0 4px 0 color-mix(in srgb, var(--hot) 35%, var(--border))', '--shadow-sm': '0 2px 0 var(--border)', '--shadow-md': '0 4px 0 var(--border)', '--shadow-lg': '0 6px 0 var(--border)', '--motion-ease': 'cubic-bezier(.2,.8,.2,1)', '--motion-ease-pop': 'cubic-bezier(.5,1.8,.5,.8)', '--motion-dur-fast': '160ms', '--motion-dur-base': '260ms', '--motion-dur-slow': '480ms', '--motion-steps': '0', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--hot) 8%, transparent) 2px, transparent 2px)',
    '--world-pattern-size': '24px 24px', '--world-card-radius': '32px', '--world-sign-radius': '40px',
    '--world-border-width': '1.5px', '--world-display-tracking': '0.01em' , '--font-display': "var(--ff-baloo), 'Baloo 2', 'Nunito', sans-serif", '--font-sans': "'Nunito', 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
  mascots: 'pack',
  mascotVersion: 2,
  mascotSize: 512,
};
