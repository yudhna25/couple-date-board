import type { WorldPack } from '../types';

export const animeWorld: WorldPack = {
  ...{ id: 'anime', label: 'Anime / Manga', description: 'Nagumo × Osaragi, giấy ngà và nét mực truyện tranh.', paletteLabel: 'Mực & đỏ rượu', fontPair: 'editorial' },
  fonts: { display: 'Dela Gothic One', body: 'Manrope' },
  colors: {
    '--bg': '#F5F1E8', '--card': '#FFFCF5', '--ink': '#262226', '--muted': '#6F5C62',
    '--sun': '#E7D8C8', '--hot': '#A63748', '--violet': '#764352', '--earth': '#6C5860',
    '--water': '#655963', '--border': '#5C4A4F', '--danger': '#B22D3D', '--danger-ink': '#A22D3B',
  },
  tokens: { '--motion-ease': 'cubic-bezier(.16,1,.3,1)', '--motion-ease-pop': 'cubic-bezier(.7,0,.2,1)', '--motion-dur-fast': '90ms', '--motion-dur-base': '160ms', '--motion-dur-slow': '320ms', '--motion-steps': '0', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--ink) 7%, transparent) 0.65px, transparent 1px)',
    '--world-pattern-size': '5px 5px', '--world-card-radius': '14px 18px 12px 16px',
    '--world-sign-radius': '18px 14px 16px 12px', '--world-border-width': '1.5px', '--world-display-tracking': '0' , '--font-display': "var(--ff-dela), 'Dela Gothic One', sans-serif", '--font-sans': "var(--ff-manrope), 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
  mascots: 'pack',
  mascotSize: 640,
};
