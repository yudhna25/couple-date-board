import type { WorldPack } from '../types';

export const retroWorld: WorldPack = {
  silk: { kind: 'matte-stripe', base: '--hot', edge: '--sun', stripe: '--water', sheen: 0 },
  intro: { board: 'crt', enter: 'roll', toss: 'double', run: 'skate', particle: 'note', overshoot: 0.08, squash: 0.1, steps: 0 },
  introFit: { girl: { scale: 0.98, dx: 6, dy: 0 }, boy: { scale: 1.02, dx: -6, dy: 0 } },
  ...{ id: 'retro', label: 'Retro 80s', description: 'Màu in ấm, cam đất và teal của những ngày băng cát-sét.', paletteLabel: 'Cam & đĩa nhạc', fontPair: 'editorial' },
  fonts: { display: 'Bungee', body: 'Plus Jakarta Sans' },
  colors: {
    '--bg': '#FFF0D9', '--card': '#FFFAED', '--ink': '#3E2926', '--muted': '#73584D',
    '--sun': '#EDBE6A', '--hot': '#B94224', '--violet': '#236B68', '--earth': '#537248',
    '--water': '#236B68', '--border': '#734C3C', '--danger': '#AF332B', '--danger-ink': '#AF332B',
  },
  tokens: { '--world-corner': 'round', '--world-press-offset': '3px', '--world-press-shadow': '0 3px 0 var(--border)', '--world-sheet-radius': '18px / 22px', '--world-field-radius': '10px', '--world-chip-radius': '10px', '--world-tab-radius': '18px / 22px', '--world-radius-22px': '18px / 22px', '--world-radius-18px': '18px / 22px', '--motion-ease': 'cubic-bezier(.45,0,.55,1)', '--motion-ease-pop': 'cubic-bezier(.34,1.3,.64,1)', '--motion-dur-fast': '180ms', '--motion-dur-base': '300ms', '--motion-dur-slow': '520ms', '--motion-steps': '0', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--world-pattern': 'none',
    '--world-pattern-size': '6px 6px', '--world-card-radius': '18px / 22px', '--world-sign-radius': '18px / 22px',
    '--world-button-radius': '10px', '--world-display-tracking': '-0.025em' , '--font-display': "var(--ff-bungee), 'Bungee', sans-serif", '--font-sans': "var(--ff-jakarta), 'Plus Jakarta Sans', -apple-system, sans-serif" },
  mascots: 'pack',
  mascotSize: 512,
};
