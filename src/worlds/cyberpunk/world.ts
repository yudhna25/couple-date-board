import type { WorldPack } from '../types';

export const cyberpunkWorld: WorldPack = {
  ...{ id: 'cyberpunk', label: 'Cyberpunk', description: 'Mực đêm, nét cyan và tín hiệu hồng từ tương lai.', paletteLabel: 'Đêm tín hiệu', fontPair: 'rounded' },
  fonts: { display: 'Tektur', body: 'Chakra Petch' },
  colors: {
    '--bg': '#111827', '--card': '#1B263B', '--ink': '#F0F7FF', '--muted': '#B2C4D8',
    '--sun': '#6DE8EE', '--hot': '#FA6D9F', '--violet': '#C0ABFF', '--earth': '#71DFB4',
    '--water': '#6DE8EE', '--border': '#718BAA', '--danger': '#C53252', '--danger-ink': '#FF9DAE',
  },
  tokens: { '--motion-ease': 'cubic-bezier(.22,1,.36,1)', '--motion-ease-pop': 'cubic-bezier(.22,1,.36,1)', '--motion-dur-fast': '100ms', '--motion-dur-base': '180ms', '--motion-dur-slow': '360ms', '--motion-steps': '0', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--world-pattern': 'linear-gradient(90deg, color-mix(in srgb, var(--water) 6%, transparent) 1px, transparent 1px)',
    '--world-pattern-size': '24px 24px', '--world-card-radius': '12px', '--world-sign-radius': '16px',
    '--world-button-radius': '10px', '--world-border-width': '1px', '--world-display-tracking': '0.06em',
    '--world-display-transform': 'uppercase' , '--font-display': "var(--ff-tektur), 'Tektur', sans-serif", '--font-sans': "var(--ff-chakra), 'Chakra Petch', -apple-system, sans-serif" },
  mascots: 'pack',
  mascotSize: 512,
};
