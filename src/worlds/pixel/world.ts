import type { WorldPack } from '../types';

export const pixelWorld: WorldPack = {
  ...{ id: 'pixel', label: 'Pixel', description: 'Sprite rõ khối, ô lưới nhỏ và một chuyến phiêu lưu hai người.', paletteLabel: 'Đồng cỏ 8-bit', fontPair: 'playful' },
  fonts: { display: 'Tiny5', body: 'VT323' },
  colors: {
    '--bg': '#EDF4DF', '--card': '#FBFFE9', '--ink': '#243A2A', '--muted': '#516348',
    '--sun': '#F4D86C', '--hot': '#B63D4D', '--violet': '#5E4A9B', '--earth': '#397249',
    '--water': '#336C94', '--border': '#46613C', '--danger': '#AE2D37', '--danger-ink': '#AE2D37',
  },
  tokens: { '--motion-ease': 'steps(4)', '--motion-ease-pop': 'steps(4)', '--motion-dur-fast': '120ms', '--motion-dur-base': '200ms', '--motion-dur-slow': '400ms', '--motion-steps': '4', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--font-body-scale': '1.15', '--world-pattern': 'linear-gradient(color-mix(in srgb, var(--earth) 7%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--earth) 7%, transparent) 1px, transparent 1px)',
    '--world-pattern-size': '16px 16px', '--world-card-radius': '4px', '--world-sign-radius': '4px',
    '--world-button-radius': '4px', '--world-display-tracking': '-0.03em' , '--font-display': "var(--ff-tiny5), 'Tiny5', var(--ff-vt323), 'VT323', monospace", '--font-sans': "var(--ff-vt323), 'VT323', monospace" },
  readableToggle: true,
  mascots: 'pack',
  mascotSize: 512,
};
