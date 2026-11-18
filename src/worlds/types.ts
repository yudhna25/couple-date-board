import type { FontPair, PalettePreset } from '@/types/domain';

export type AccentPresets = Partial<Record<Exclude<PalettePreset, 'custom'>, { label: string; hot: string }>>;
import type { ArtColorToken, WorldToken } from './art-worlds';

export type WorldTokenKey = WorldToken | '--font-jp' | '--font-num';
export const ARTWORLD_TOKEN_KEYS: readonly WorldToken[] = [
  '--bg', '--card', '--ink', '--muted', '--sun', '--hot', '--violet', '--earth', '--water', '--border', '--danger', '--danger-ink',
  '--shadow-sm', '--shadow-md', '--shadow-lg', '--world-pattern', '--world-pattern-size', '--world-card-radius',
  '--world-sign-radius', '--world-button-radius', '--world-border-width', '--world-border-style',
  '--font-body-scale', '--world-sheet-radius', '--world-field-radius', '--world-chip-radius', '--world-tab-radius', '--world-corner', '--world-press-shadow', '--world-press-offset', '--motion-ease', '--motion-ease-pop', '--motion-dur-fast', '--motion-dur-base', '--motion-dur-slow', '--motion-steps', '--motion-curve-1', '--shadow-detail-1', '--motion-curve-2', '--motion-curve-3', '--shadow-detail-2', '--world-radius-2px', '--world-radius-99px', '--world-radius-22px', '--shadow-detail-3', '--world-radius-26px', '--world-radius-16px', '--world-radius-28px-28px-0-0', '--shadow-detail-4', '--shadow-detail-5', '--world-radius-20px', '--world-radius-18px', '--world-radius-12px', '--world-radius-6px-22px-22px-22px', '--shadow-detail-6', '--motion-curve-4', '--motion-curve-5', '--motion-curve-6', '--motion-curve-7', '--motion-curve-8', '--motion-curve-9', '--motion-curve-10', '--motion-curve-11', '--shadow-detail-7', '--shadow-detail-8', '--shadow-detail-9', '--world-radius-6px-14px-14px-6px', '--shadow-detail-10', '--font-hand', '--world-radius-8px-22px-22px-8px', '--shadow-detail-11', '--world-radius-10px', '--world-radius-8px-16px-16px-8px', '--world-radius-8px', '--shadow-detail-12', '--shadow-detail-13', '--world-radius-14px-4px-4px-14px', '--shadow-detail-14', '--world-radius-4px-14px-14px-4px', '--shadow-detail-15', '--shadow-detail-16', '--shadow-detail-17', '--shadow-detail-18', '--shadow-detail-19',
  '--world-display-tracking', '--world-display-transform', '--font-display', '--font-sans',
];

export type IntroParticleKind = 'heart' | 'petal' | 'spark' | 'note' | 'candy' | 'coin';

export interface IntroSignature {
  board: 'pop' | 'slam' | 'glitch' | 'crt' | 'bubble' | 'drop';
  enter: 'hop' | 'dash' | 'blink' | 'roll' | 'bounce' | 'step';
  toss: 'spring' | 'impact' | 'pulse' | 'double' | 'jelly' | 'step';
  run: 'glide' | 'sprint' | 'hover' | 'skate' | 'skip' | 'sprite';
  particle: IntroParticleKind;
  overshoot: number;
  squash: number;
  steps: number;
}

export type Fit = { scale?: number; dx?: number; dy?: number };
export type IntroFit = { girl?: Fit; boy?: Fit; pair?: Fit };

export type SilkMaterial = {
  kind: 'satin' | 'toon' | 'neon' | 'matte-stripe' | 'candy' | 'pixel';
  /** CSS custom-property names, resolved from the active palette at runtime. */
  base: string;
  edge: string;
  stripe?: string;
  sheen: number;
  steps?: number;
};

export interface WorldPack {
  silk: SilkMaterial;
  intro?: Partial<IntroSignature>;
  introFit?: IntroFit;
  /** Opt into a world's own intro script instead of the shared acts. */
  introScript?: 'manga';
  id: string;
  label: string;
  description: string;
  paletteLabel: string;
  paletteScope?: 'all' | 'accent';
  /** With paletteScope 'accent', each preset only supplies a spot ink; name it for that ink. */
  accentPresets?: AccentPresets;
  fontPair: FontPair;
  fonts: { display: string; body: string };
  colors: Record<ArtColorToken, string>;
  tokens?: Partial<Record<WorldTokenKey, string>>;
  mascots: 'illustration' | 'pack';
  mascotSize?: number;
  /** Bump when a world's mascot files are redrawn: art is cached for a week under the same URL. */
  mascotVersion?: number;
  /** Offers the device-local "readable body" switch in the Theme tab. */
  readableToggle?: boolean;
}
