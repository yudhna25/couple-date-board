import type { WorldPack } from '../types';

export const illustrationWorld: WorldPack = {
  silk: { kind: 'satin', base: '--hot', edge: '--border', sheen: 0.45 },
  intro: { board: 'pop', enter: 'hop', toss: 'spring', run: 'glide', particle: 'heart', overshoot: 0.06, squash: 0.14, steps: 0 },
  introScript: 'scene',
  ...{ id: 'illustration', label: 'Illustration', description: 'Giấy kem, nét mực tinh nghịch và cặp đôi quen thuộc.', paletteLabel: 'Nắng & giấy', fontPair: 'playful' },
  fonts: { display: 'Patrick Hand', body: 'Manrope' },
  colors: {
    '--bg': '#F6F1E4', '--card': '#FFFCF3', '--ink': '#221429', '--muted': '#6E5D78',
    '--sun': '#FFD366', '--hot': '#FC322A', '--violet': '#7F5BFD', '--earth': '#2E9E42',
    '--water': '#1D92FD', '--border': '#221429', '--danger': '#C8211B', '--danger-ink': '#B01A15',
  },
  tokens: { '--motion-ease': 'cubic-bezier(.2,.8,.2,1)', '--motion-ease-pop': 'cubic-bezier(.34,1.56,.64,1)', '--motion-dur-fast': '140ms', '--motion-dur-base': '220ms', '--motion-dur-slow': '420ms', '--motion-steps': '0', '--font-display': "var(--ff-patrick), 'Patrick Hand', cursive, sans-serif", '--font-sans': "var(--ff-manrope), 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif", '--world-card-radius': '24px 26px 23px 25px' },
  mascots: 'illustration',
};
