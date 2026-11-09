import type { FontPair } from '@/types/domain';
import type { ArtColorToken, WorldToken } from './art-worlds';

export type WorldTokenKey = WorldToken;
export const ARTWORLD_TOKEN_KEYS: readonly WorldTokenKey[] = [
  '--bg', '--card', '--ink', '--muted', '--sun', '--hot', '--violet', '--earth', '--water', '--border', '--danger', '--danger-ink',
  '--shadow-sm', '--shadow-md', '--shadow-lg', '--world-pattern', '--world-pattern-size', '--world-card-radius',
  '--world-sign-radius', '--world-button-radius', '--world-border-width', '--world-border-style',
  '--world-display-tracking', '--world-display-transform', '--font-display', '--font-sans',
];

export interface PreloaderSkin {
  counter: 'roll' | 'glitch' | 'flip' | 'jelly' | 'step' | 'ink';
  curtain: 'tear' | 'slash' | 'scan' | 'crt' | 'drip' | 'blocks';
  ribbonClass: string;
}

export interface WorldPack {
  id: string;
  label: string;
  description: string;
  paletteLabel: string;
  fontPair: FontPair;
  fonts: { display: string; body: string };
  colors: Record<ArtColorToken, string>;
  tokens?: Partial<Record<WorldTokenKey, string>>;
  mascots: 'illustration' | 'pack';
  mascotSize?: number;
  preloader?: Partial<PreloaderSkin>;
}
