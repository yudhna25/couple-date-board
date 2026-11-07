import { FontPair, PalettePreset, ThemeConfig } from '@/types/domain';

/**
 * Every preset defines the full token set. A partial set lets the OS dark-mode fallback leak in
 * (e.g. pale --muted text on a light card), which is how contrast broke before.
 */
export type ThemeToken =
  | '--bg'
  | '--card'
  | '--ink'
  | '--muted'
  | '--sun'
  | '--hot'
  | '--violet'
  | '--border'
  | '--danger'
  | '--danger-ink'
  | '--shadow-sm'
  | '--shadow-md'
  | '--shadow-lg';

const lightShadows = (ink: string) => ({
  '--shadow-sm': `0 3px 0 ${ink}`,
  '--shadow-md': `0 6px 0 ${ink}, 0 12px 24px rgba(90, 50, 10, 0.10)`,
  '--shadow-lg': `0 10px 0 ${ink}, 0 20px 36px rgba(90, 50, 10, 0.16)`,
});

export const PALETTE_PRESETS: Record<
  Exclude<PalettePreset, 'custom'>,
  {
    label: string;
    vars: Record<ThemeToken, string>;
  }
> = {
  warm_sun: {
    label: 'Nắng & giấy',
    vars: {
      '--muted': '#6E5D78',
      '--border': '#221429',
      '--danger': '#C8211B',
      '--danger-ink': '#B01A15',
      ...lightShadows('#221429'),
      '--bg': '#F6F1E4',
      '--card': '#FFFCF3',
      '--ink': '#221429',
      '--sun': '#FFD366',
      '--hot': '#FC322A',
      '--violet': '#7F5BFD',
    },
  },
  romantic_rose: {
    label: 'Hồng & matcha',
    vars: {
      '--muted': '#6F5560',
      '--border': '#2B1620',
      '--danger': '#B4233A',
      '--danger-ink': '#A11F33',
      ...lightShadows('#2B1620'),
      '--bg': '#FFF5F6',
      '--card': '#FFFFFF',
      '--ink': '#2B1620',
      '--sun': '#F7B2BD',
      '--hot': '#C92A42',
      '--violet': '#3A7D44',
    },
  },
  midnight_cocktail: {
    label: 'Đêm cocktail',
    vars: {
      '--muted': '#C9B9D4',
      '--border': '#4A3759',
      '--danger': '#C8211B',
      '--danger-ink': '#FF8A84',
      '--shadow-sm': '0 3px 0 #0E0812',
      '--shadow-md': '0 6px 0 #0E0812, 0 12px 28px rgba(0, 0, 0, 0.45)',
      '--shadow-lg': '0 10px 0 #0E0812, 0 22px 42px rgba(0, 0, 0, 0.6)',
      '--bg': '#1A1220',
      '--card': '#271C30',
      '--ink': '#F8F3EB',
      '--sun': '#E5B245',
      '--hot': '#FF3E7F',
      '--violet': '#9D7BFF',
    },
  },
  ocean_breeze: {
    label: 'Biển nhạt',
    vars: {
      '--muted': '#4F6478',
      '--border': '#102A43',
      '--danger': '#C2261F',
      '--danger-ink': '#B3241D',
      ...lightShadows('#102A43'),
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
    label: 'Viết tay vui nhộn',
    display: "'Patrick Hand', 'Fredoka', cursive, sans-serif",
    sans: "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  editorial: {
    label: 'Lãng mạn kiểu tạp chí',
    display: "'Fraunces', Georgia, serif",
    sans: "'Plus Jakarta Sans', -apple-system, sans-serif",
  },
  rounded: {
    label: 'Tròn dễ thương',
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
