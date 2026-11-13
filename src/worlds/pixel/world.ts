import { ARTWORLD_TOKEN_KEYS, type WorldPack } from '../types';

const squareRadii = Object.fromEntries(ARTWORLD_TOKEN_KEYS.filter((key) => key.includes('radius')).map((key) => [key, '0']));

export const pixelWorld: WorldPack = {
  silk: { kind: 'pixel', base: '--hot', edge: '--border', sheen: 0, steps: 4 },
  intro: { board: 'drop', enter: 'step', toss: 'step', run: 'sprite', particle: 'coin', overshoot: 0, squash: 0, steps: 4 },
  introFit: { girl: { scale: 0.98, dx: 6, dy: 0 }, boy: { scale: 1.01, dx: -6, dy: 0 } },
  ...{ id: 'pixel', label: 'Pixel', description: 'Sprite rõ khối, ô lưới nhỏ và một chuyến phiêu lưu hai người.', paletteLabel: 'Đồng cỏ 8-bit', fontPair: 'playful' },
  fonts: { display: 'Tiny5', body: 'VT323' },
  colors: {
    '--bg': '#EDF4DF', '--card': '#FBFFE9', '--ink': '#243A2A', '--muted': '#516348',
    '--sun': '#F4D86C', '--hot': '#B63D4D', '--violet': '#5E4A9B', '--earth': '#397249',
    '--water': '#336C94', '--border': '#46613C', '--danger': '#AE2D37', '--danger-ink': '#AE2D37',
  },
  tokens: { ...squareRadii, '--world-corner': 'step', '--world-press-offset': '2px', '--world-press-shadow': '3px 3px 0 var(--border)', '--motion-ease': 'steps(4)', '--motion-ease-pop': 'steps(4)', '--motion-dur-fast': '120ms', '--motion-dur-base': '200ms', '--motion-dur-slow': '400ms', '--motion-steps': '4', '--motion-curve-1': 'var(--motion-ease-pop)', '--motion-curve-2': 'var(--motion-ease)', '--motion-curve-3': 'var(--motion-ease)', '--motion-curve-4': 'var(--motion-ease-pop)', '--motion-curve-5': 'var(--motion-ease)', '--motion-curve-6': 'var(--motion-ease)', '--motion-curve-7': 'var(--motion-ease)', '--motion-curve-8': 'var(--motion-ease-pop)', '--motion-curve-9': 'var(--motion-ease-pop)', '--motion-curve-10': 'var(--motion-ease)', '--motion-curve-11': 'var(--motion-ease-pop)', '--font-body-scale': '1.15', '--world-pattern': 'none',
    '--world-pattern-size': '16px 16px', '--world-card-radius': '0', '--world-sign-radius': '0',
    '--world-button-radius': '0', '--world-display-tracking': '-0.03em' , '--font-display': "'Tiny5', var(--ff-vt323), monospace", '--font-sans': "var(--ff-vt323), 'VT323', monospace" },
  readableToggle: true,
  mascots: 'pack',
  mascotSize: 512,
};
