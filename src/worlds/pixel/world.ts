import type { WorldPack } from '../types';

export const pixelWorld: WorldPack = {
  ...{ id: 'pixel', label: 'Pixel', description: 'Sprite rõ khối, ô lưới nhỏ và một chuyến phiêu lưu hai người.', paletteLabel: 'Đồng cỏ 8-bit', fontPair: 'playful' },
  fonts: { display: 'VT323', body: 'Manrope' },
  colors: {
    '--bg': '#EDF4DF', '--card': '#FBFFE9', '--ink': '#243A2A', '--muted': '#516348',
    '--sun': '#F4D86C', '--hot': '#B63D4D', '--violet': '#5E4A9B', '--earth': '#397249',
    '--water': '#336C94', '--border': '#46613C', '--danger': '#AE2D37', '--danger-ink': '#AE2D37',
  },
  tokens: { '--world-pattern': 'linear-gradient(color-mix(in srgb, var(--earth) 7%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--earth) 7%, transparent) 1px, transparent 1px)',
    '--world-pattern-size': '16px 16px', '--world-card-radius': '4px', '--world-sign-radius': '4px',
    '--world-button-radius': '4px', '--world-display-tracking': '-0.03em' , '--font-display': "'Courier New', monospace", '--font-sans': "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
  mascots: 'pack',
  mascotSize: 512,
};
