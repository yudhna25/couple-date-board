import type { WorldPack } from '../types';

export const animeWorld: WorldPack = {
  ...{ id: 'anime', label: 'Anime / Manga', description: 'Nagumo × Osaragi, giấy ngà và nét mực truyện tranh.', paletteLabel: 'Mực & đỏ rượu', fontPair: 'editorial' },
  fonts: { display: 'Fraunces', body: 'Manrope' },
  colors: {
    '--bg': '#F5F1E8', '--card': '#FFFCF5', '--ink': '#262226', '--muted': '#6F5C62',
    '--sun': '#E7D8C8', '--hot': '#A63748', '--violet': '#764352', '--earth': '#6C5860',
    '--water': '#655963', '--border': '#5C4A4F', '--danger': '#B22D3D', '--danger-ink': '#A22D3B',
  },
  tokens: { '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--ink) 7%, transparent) 0.65px, transparent 1px)',
    '--world-pattern-size': '5px 5px', '--world-card-radius': '14px 18px 12px 16px',
    '--world-sign-radius': '18px 14px 16px 12px', '--world-border-width': '1.5px', '--world-display-tracking': '0' , '--font-display': "'Fraunces', Georgia, serif", '--font-sans': "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
  mascots: 'pack',
  mascotSize: 640,
};
