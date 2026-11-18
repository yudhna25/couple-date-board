import { ARTWORLD_TOKEN_KEYS, type WorldPack } from '../types';

const panelRadii = Object.fromEntries(ARTWORLD_TOKEN_KEYS.filter((key) => key.includes('radius')).map((key) => [key, '2px']));

export const animeWorld: WorldPack = {
  silk: { kind: 'toon', base: '--hot', edge: '--ink', sheen: 0, steps: 2 },
  intro: { board: 'slam', enter: 'dash', toss: 'impact', run: 'sprint', particle: 'petal', overshoot: 0.02, squash: 0.06, steps: 0 },
  introScript: 'manga',
  introFit: { girl: { scale: 0.98, dx: 10, dy: 0 }, boy: { scale: 1.02, dx: -10, dy: 0 } },
  ...{ id: 'anime', label: 'Anime / Manga', description: 'Minthư × Jue, giấy ngà và nét mực manga.', paletteLabel: 'Mực & đỏ rượu', fontPair: 'editorial' },
  paletteScope: 'accent',
  // The approved spot inks (Màu điểm); each reads at least 3:1 on the paper.
  accentPresets: {
    warm_sun: { label: 'Đỏ rượu', hot: '#B3243A' },
    romantic_rose: { label: 'Hồng', hot: '#D9547A' },
    midnight_cocktail: { label: 'Matcha', hot: '#2E7D5B' },
    ocean_breeze: { label: 'Lam biển', hot: '#2F5DA8' },
  },
  fonts: { display: 'Noto Serif', body: 'Be Vietnam Pro' },
  colors: {
    '--bg': '#FCFBF8', '--card': '#FCFBF8', '--ink': '#121012', '--muted': '#54474C',
    '--sun': '#E7D8C8', '--hot': '#B3243A', '--violet': '#764352', '--earth': '#6C5860',
    '--water': '#655963', '--border': '#121012', '--danger': '#B22D3D', '--danger-ink': '#A22D3B',
  },
  tokens: { ...panelRadii, '--world-corner': 'cut', '--world-press-offset': '2px', '--world-press-shadow': '3px 3px 0 var(--border)', '--shadow-sm': '2px 2px 0 var(--border)', '--shadow-md': '3px 3px 0 var(--border)', '--shadow-lg': '4px 4px 0 var(--border)', '--motion-ease': 'cubic-bezier(.16,1,.3,1)', '--motion-ease-pop': 'cubic-bezier(.7,0,.2,1)', '--motion-dur-fast': '90ms', '--motion-dur-base': '160ms', '--motion-dur-slow': '320ms', '--motion-steps': '0', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--ink) 7%, transparent) 0.65px, transparent 1px)',
    '--world-pattern-size': '5px 5px', '--world-card-radius': '2px',
    '--world-sign-radius': '2px', '--world-border-width': '3px', '--world-display-tracking': '0',
    '--font-display': "var(--ff-noto-serif), 'Noto Serif', 'Noto Serif JP', Georgia, serif",
    '--font-sans': "var(--ff-be-vietnam-pro), 'Be Vietnam Pro', sans-serif",
    '--font-jp': "'Noto Serif JP', serif",
    '--font-num': "var(--ff-manga-num), 'Dela Gothic One', sans-serif",
  },
  mascots: 'pack',
  mascotSize: 640,
  mascotVersion: 2,
};
