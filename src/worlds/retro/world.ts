import type { WorldPack } from '../types';

export const retroWorld: WorldPack = {
  ...{ id: 'retro', label: 'Retro 80s', description: 'Màu in ấm, cam đất và teal của những ngày băng cát-sét.', paletteLabel: 'Cam & đĩa nhạc', fontPair: 'editorial' },
  fonts: { display: 'Fraunces', body: 'Plus Jakarta Sans' },
  colors: {
    '--bg': '#FFF0D9', '--card': '#FFFAED', '--ink': '#3E2926', '--muted': '#73584D',
    '--sun': '#EDBE6A', '--hot': '#B94224', '--violet': '#236B68', '--earth': '#537248',
    '--water': '#236B68', '--border': '#734C3C', '--danger': '#AF332B', '--danger-ink': '#AF332B',
  },
  tokens: { '--world-pattern': 'repeating-linear-gradient(0deg, transparent 0 5px, color-mix(in srgb, var(--ink) 4%, transparent) 5px 6px)',
    '--world-pattern-size': '6px 6px', '--world-card-radius': '18px', '--world-sign-radius': '36px 36px 14px 14px',
    '--world-button-radius': '14px', '--world-display-tracking': '-0.025em' , '--font-display': "'Fraunces', Georgia, serif", '--font-sans': "'Plus Jakarta Sans', -apple-system, sans-serif" },
  mascots: 'pack',
  mascotSize: 512,
};
