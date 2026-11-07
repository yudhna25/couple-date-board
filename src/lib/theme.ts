import { FontPair, PalettePreset, ThemeConfig } from '@/types/domain';

export const PALETTE_PRESETS: Record<
  Exclude<PalettePreset, 'custom'>,
  {
    label: string;
    vars: Record<'--bg' | '--card' | '--ink' | '--sun' | '--hot' | '--violet', string>;
  }
> = {
  warm_sun: {
    label: 'Warm Sun & Paper (Designathon 2026)',
    vars: {
      '--bg': '#F6F1E4',
      '--card': '#FFFCF3',
      '--ink': '#221429',
      '--sun': '#FFD366',
      '--hot': '#FC322A',
      '--violet': '#7F5BFD',
    },
  },
  romantic_rose: {
    label: 'Romantic Rose & Matcha',
    vars: {
      '--bg': '#FFF5F6',
      '--card': '#FFFFFF',
      '--ink': '#2B1620',
      '--sun': '#F7B2BD',
      '--hot': '#C92A42',
      '--violet': '#3A7D44',
    },
  },
  midnight_cocktail: {
    label: 'Midnight Cocktail (Dark Velvet)',
    vars: {
      '--bg': '#1A1220',
      '--card': '#271C30',
      '--ink': '#F8F3EB',
      '--sun': '#E5B245',
      '--hot': '#FF3E7F',
      '--violet': '#9D7BFF',
    },
  },
  ocean_breeze: {
    label: 'Ocean Breeze / Pastel',
    vars: {
      '--bg': '#F0F8FF',
      '--card': '#FFFFFF',
      '--ink': '#102A43',
      '--sun': '#FFD166',
      '--hot': '#FF6B6B',
      '--violet': '#118AB2',
    },
  },
};

export const FONT_PAIRS: Record<
  FontPair,
  { label: string; display: string; sans: string }
> = {
  playful: {
    label: 'Playful Hand-drawn (Patrick Hand + Manrope)',
    display: "'Patrick Hand', 'Fredoka', cursive, sans-serif",
    sans: "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  editorial: {
    label: 'Editorial Romantic (Fraunces + Plus Jakarta Sans)',
    display: "'Fraunces', Georgia, serif",
    sans: "'Plus Jakarta Sans', -apple-system, sans-serif",
  },
  rounded: {
    label: 'Cute Rounded (Fredoka + Quicksand)',
    display: "'Fredoka', cursive, sans-serif",
    sans: "'Quicksand', sans-serif",
  },
};

export function resolveThemeVariables(
  config: ThemeConfig
): Record<string, string> {
  const basePreset =
    config.palettePreset === 'custom'
      ? PALETTE_PRESETS.warm_sun.vars
      : PALETTE_PRESETS[config.palettePreset]?.vars || PALETTE_PRESETS.warm_sun.vars;

  const mergedColors: Record<string, string> = {
    ...basePreset,
  };

  if (config.palettePreset === 'custom' && config.customVars) {
    for (const [k, v] of Object.entries(config.customVars)) {
      if (v) {
        mergedColors[k] = v;
      }
    }
  }

  const fonts = FONT_PAIRS[config.fontPair] || FONT_PAIRS.playful;

  return {
    ...mergedColors,
    '--font-display': fonts.display,
    '--font-sans': fonts.sans,
  };
}
