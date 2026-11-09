import { getWorldPack } from './index';
import { DEFAULT_TOKENS } from './defaults';

export interface WorldMotion {
  ease: string;
  popEase: string;
  fast: number;
  base: number;
  slow: number;
  steps: number;
}

const eases: Record<string, [string, string]> = {
  illustration: ['power2.out', 'back.out(1.6)'],
  anime: ['expo.out', 'power4.inOut'],
  cyberpunk: ['power3.out', 'power3.out'],
  retro: ['sine.inOut', 'back.out(1.2)'],
  lollipop: ['power2.out', 'elastic.out(1,0.45)'],
  pixel: ['steps(4)', 'steps(4)'],
};

export function worldMotion(style: unknown, reduced = false): WorldMotion {
  if (reduced) return { ease: 'none', popEase: 'none', fast: 0, base: 0.2, slow: 0.4, steps: 0 };
  const pack = getWorldPack(style);
  const tokens = { ...DEFAULT_TOKENS, ...pack.tokens };
  const steps = Number(tokens['--motion-steps']);
  const [ease, popEase] = steps > 0 ? [`steps(${steps})`, `steps(${steps})`] : eases[pack.id] ?? eases.illustration;
  return { ease, popEase, fast: parseFloat(tokens['--motion-dur-fast']!) / 1000,
    base: parseFloat(tokens['--motion-dur-base']!) / 1000, slow: parseFloat(tokens['--motion-dur-slow']!) / 1000, steps };
}
