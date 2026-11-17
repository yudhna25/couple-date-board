import { ARTWORLD_TOKEN_KEYS, type WorldPack } from '../types';

const angularRadii = Object.fromEntries(ARTWORLD_TOKEN_KEYS.filter((key) => key.includes('radius')).map((key) => [key, '0']));

export const cyberpunkWorld: WorldPack = {
  silk: { kind: 'neon', base: '--water', edge: '--hot', sheen: 0.7 },
  intro: { board: 'glitch', enter: 'blink', toss: 'pulse', run: 'hover', particle: 'spark', overshoot: 0.03, squash: 0.04, steps: 0 },
  introFit: { girl: { scale: 0.96, dx: 8, dy: 2 }, boy: { scale: 1.02, dx: -8, dy: 0 } },
  ...{ id: 'cyberpunk', label: 'Cyberpunk', description: 'Mực đêm, nét cyan và tín hiệu hồng từ tương lai.', paletteLabel: 'Đêm tín hiệu', fontPair: 'rounded' },
  fonts: { display: 'Tektur', body: 'Chakra Petch' },
  colors: {
    '--bg': '#111827', '--card': '#1B263B', '--ink': '#F0F7FF', '--muted': '#B2C4D8',
    '--sun': '#6DE8EE', '--hot': '#FA6D9F', '--violet': '#C0ABFF', '--earth': '#71DFB4',
    '--water': '#6DE8EE', '--border': '#718BAA', '--danger': '#C53252', '--danger-ink': '#FF9DAE',
  },
  tokens: { ...angularRadii, '--world-corner': 'cut', '--world-press-offset': '1px', '--world-press-shadow': '0 1px 0 var(--water)', '--shadow-sm': '0 1px 0 var(--water)', '--shadow-md': '0 2px 0 var(--water)', '--shadow-lg': '0 3px 0 var(--water)', '--motion-ease': 'cubic-bezier(.22,1,.36,1)', '--motion-ease-pop': 'cubic-bezier(.22,1,.36,1)', '--motion-dur-fast': '100ms', '--motion-dur-base': '180ms', '--motion-dur-slow': '360ms', '--motion-steps': '0', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--world-pattern': 'none',
    '--world-pattern-size': '24px 24px', '--world-sign-radius': '0',
    '--world-button-radius': '0', '--world-border-width': '1px', '--world-display-tracking': '0.06em',
    '--world-display-transform': 'uppercase' , '--font-display': "var(--ff-tektur), 'Tektur', sans-serif", '--font-sans': "var(--ff-chakra), 'Chakra Petch', -apple-system, sans-serif" },
  mascots: 'pack',
  mascotVersion: 2,
  mascotSize: 512,
};
