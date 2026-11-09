import type { WorldPack } from '../types';

export const cyberpunkWorld: WorldPack = {
  ...{ id: 'cyberpunk', label: 'Cyberpunk', description: 'Mực đêm, nét cyan và tín hiệu hồng từ tương lai.', paletteLabel: 'Đêm tín hiệu', fontPair: 'rounded' },
  fonts: { display: 'Manrope', body: 'Manrope' },
  colors: {
    '--bg': '#111827', '--card': '#1B263B', '--ink': '#F0F7FF', '--muted': '#B2C4D8',
    '--sun': '#6DE8EE', '--hot': '#FA6D9F', '--violet': '#C0ABFF', '--earth': '#71DFB4',
    '--water': '#6DE8EE', '--border': '#718BAA', '--danger': '#C53252', '--danger-ink': '#FF9DAE',
  },
  tokens: { '--world-pattern': 'linear-gradient(90deg, color-mix(in srgb, var(--water) 6%, transparent) 1px, transparent 1px)',
    '--world-pattern-size': '24px 24px', '--world-card-radius': '12px', '--world-sign-radius': '16px',
    '--world-button-radius': '10px', '--world-border-width': '1px', '--world-display-tracking': '0.06em',
    '--world-display-transform': 'uppercase' , '--font-display': "'Manrope', sans-serif", '--font-sans': "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
  mascots: 'pack',
  mascotSize: 512,
};
