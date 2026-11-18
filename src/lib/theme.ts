import type { FontPair, PalettePreset, ThemeConfig } from '@/types/domain';
import { getArtWorld, softShadows } from '@/lib/art-worlds';
import { isRegisteredWorld } from '@/worlds';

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

const lightShadows = softShadows;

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
      ...softShadows('#000000'),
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
    display: "var(--ff-patrick), 'Patrick Hand', cursive, sans-serif",
    sans: "var(--ff-manrope), 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  editorial: {
    label: 'Lãng mạn kiểu tạp chí',
    display: "var(--ff-fraunces), 'Fraunces', Georgia, serif",
    sans: "var(--ff-jakarta), 'Plus Jakarta Sans', -apple-system, sans-serif",
  },
  rounded: {
    label: 'Tròn dễ thương',
    display: "'Nunito', var(--ff-manrope), 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
    sans: "'Nunito', var(--ff-manrope), 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
  },
};

export const CUSTOM_COLOR_KEYS = ['--bg', '--card', '--sun', '--hot', '--violet'] as const;
export type CustomColorKey = typeof CUSTOM_COLOR_KEYS[number];

/** Deliberately excludes names, alpha, var(), URLs and any CSS syntax. */
export function normalizeCustomColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const hex = value.trim();
  if (/^#[\da-f]{6}$/i.test(hex)) return hex.toUpperCase();
  if (/^#[\da-f]{3}$/i.test(hex)) return `#${hex.slice(1).split('').map((v) => v + v).join('')}`.toUpperCase();
  return undefined;
}

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrastRatio(a: string, b: string): number {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function readableColor(candidates: string[], surfaces: string[], minimum = 4.5): string | undefined {
  return candidates.find((color) => surfaces.every((surface) => contrastRatio(color, surface) >= minimum));
}

/** warm_sun is the existing default key; with artStyle it means that world's default. */
export function getPalettePresets(artStyle?: unknown): typeof PALETTE_PRESETS {
  const world = getArtWorld(artStyle);
  const presets: typeof PALETTE_PRESETS = { ...PALETTE_PRESETS, warm_sun: { label: world.paletteLabel, vars: world.vars } };
  for (const [key, accent] of Object.entries(world.accentPresets) as [keyof typeof presets, { label: string; hot: string }][]) {
    presets[key] = { label: accent.label, vars: { ...presets[key].vars, '--hot': accent.hot } };
  }
  return presets;
}

function mixHex(from: string, to: string, amount: number): string {
  const channel = (offset: number) => Math.round(parseInt(from.slice(offset, offset + 2), 16) * (1 - amount)
    + parseInt(to.slice(offset, offset + 2), 16) * amount).toString(16).padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`.toUpperCase();
}

export function resolveThemeVariables(config: ThemeConfig): Record<string, string> {
  const world = getArtWorld(config.artStyle);
  const presets = getPalettePresets(config.artStyle);
  const key = config.palettePreset;
  const preset = key !== 'custom' && Object.hasOwn(presets, key) ? presets[key] : presets.warm_sun;
  const accentOnly = world.paletteScope === 'accent';
  const vars: Record<string, string> = accentOnly
    ? { ...world.vars, '--hot': preset.vars['--hot'] }
    : { ...world.vars, ...preset.vars };

  if (key === 'custom') {
    for (const name of accentOnly ? ['--hot'] as const : CUSTOM_COLOR_KEYS) {
      const color = normalizeCustomColor(config.customVars?.[name]);
      if (color) vars[name] = color;
    }
  }

  let surfaces = [vars['--bg'], vars['--card']];
  if (accentOnly) {
    // Stamps, seals and SFX print in the spot ink: deepen it toward the ink until it reads on paper.
    const spot = vars['--hot'];
    for (let step = 1; step <= 10 && surfaces.some((surface) => contrastRatio(vars['--hot'], surface) < 3); step += 1) {
      vars['--hot'] = mixHex(spot, vars['--ink'], step / 10);
    }
  } else {
    const textChoices = [vars['--ink'], '#221429', '#FFFFFF', '#000000'];
    let ink = readableColor(textChoices, surfaces);
    if (!ink) {
      // Opposite light/dark surfaces cannot share legible text. Keep the chosen page color
      // and bring the card onto it, rather than accepting an unreadable custom palette.
      vars['--card'] = vars['--bg'];
      surfaces = [vars['--bg']];
      ink = readableColor(textChoices, surfaces)!;
    }
    vars['--ink'] = ink;
    vars['--muted'] = readableColor([vars['--muted'], ink], surfaces)!;
    vars['--danger-ink'] = readableColor([vars['--danger-ink'], '#B01A15', '#FF8A84', ink], surfaces)!;
    if (key === 'custom') vars['--border'] = readableColor([vars['--border'], ink], surfaces, 3)!;
  }

  for (const fill of ['sun', 'hot', 'violet', 'danger']) {
    // --danger-ink is existing error text on cards; a filled danger button needs its own token.
    const token = fill === 'danger' ? '--danger-on' : `--${fill}-ink`;
    const candidates = accentOnly
      ? [vars['--ink'], vars['--bg'], '#FFFFFF', '#000000']
      : ['#221429', '#FFFFFF', '#000000'];
    vars[token] = readableColor(candidates, [vars[`--${fill}`]])!;
  }
  vars['--focus'] = readableColor([vars['--violet'], vars['--ink']], surfaces, 3)!;
  vars['--world-color-scheme'] = luminance(vars['--bg']) < 0.18 ? 'dark' : 'light';

  const fontKey = Object.hasOwn(FONT_PAIRS, config.fontPair) ? config.fontPair : world.fontPair;
  if (fontKey !== world.fontPair) {
    vars['--font-display'] = FONT_PAIRS[fontKey].display;
    vars['--font-sans'] = FONT_PAIRS[fontKey].sans;
  }
  return vars;
}

/** Stable field comparison also ignores the insertion order of custom color properties. */
export function themesEqual(a: ThemeConfig, b: ThemeConfig): boolean {
  const fields = (theme: ThemeConfig) => [theme.artStyle, theme.palettePreset, theme.mascotPack,
    theme.ribbonText, theme.fontPair, theme.applyScope, theme.lowScoreThreshold,
    ...CUSTOM_COLOR_KEYS.map((key) => normalizeCustomColor(theme.customVars?.[key]) ?? theme.customVars?.[key])];
  return JSON.stringify(fields(a)) === JSON.stringify(fields(b));
}

export type ThemePatchResult = { ok: true; theme: ThemeConfig } | { ok: false; error: string };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** A pure write boundary: no coercion, arbitrary CSS or fields outside ThemeConfig. */
export function validateThemePatch(input: unknown, current: ThemeConfig): ThemePatchResult {
  if (!isPlainRecord(input)) return { ok: false, error: 'Giao diện phải là một đối tượng hợp lệ.' };
  const allowed = ['artStyle', 'palettePreset', 'customVars', 'mascotPack', 'ribbonText', 'fontPair', 'applyScope', 'lowScoreThreshold'];
  if (Reflect.ownKeys(input).some((key) => typeof key !== 'string' || !allowed.includes(key))) {
    return { ok: false, error: 'Giao diện có trường không được hỗ trợ.' };
  }

  const next = { ...current };
  if (Object.hasOwn(input, 'artStyle') && !isRegisteredWorld(input.artStyle)) {
    return { ok: false, error: 'Lựa chọn artStyle không hợp lệ.' };
  }
  const enums = {
    palettePreset: ['warm_sun', 'romantic_rose', 'midnight_cocktail', 'ocean_breeze', 'custom'],
    mascotPack: ['elements', 'pets', 'tarot'],
    fontPair: ['playful', 'editorial', 'rounded'],
    applyScope: ['self', 'both'],
  } as const;
  for (const key of Object.keys(enums) as Array<keyof typeof enums>) {
    if (!Object.hasOwn(input, key)) continue;
    const value = input[key];
    if (typeof value !== 'string' || !(enums[key] as readonly string[]).includes(value)) {
      return { ok: false, error: `Lựa chọn ${key} không hợp lệ.` };
    }
  }

  if (Object.hasOwn(input, 'ribbonText') && (typeof input.ribbonText !== 'string' || input.ribbonText.length > 48)) {
    return { ok: false, error: 'Chữ trên ruy-băng phải là văn bản tối đa 48 ký tự.' };
  }
  if (Object.hasOwn(input, 'lowScoreThreshold')) {
    const value = input.lowScoreThreshold;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1 || value > 9.5) {
      return { ok: false, error: 'Ngưỡng điểm phải là số từ 1 đến 9.5.' };
    }
  }

  let customVars: ThemeConfig['customVars'];
  if (Object.hasOwn(input, 'customVars')) {
    if (!isPlainRecord(input.customVars)) return { ok: false, error: 'Màu tùy chỉnh không hợp lệ.' };
    customVars = {};
    for (const key of Reflect.ownKeys(input.customVars)) {
      if (typeof key !== 'string' || !(CUSTOM_COLOR_KEYS as readonly string[]).includes(key)) {
        return { ok: false, error: 'Chỉ được đổi màu nền, thẻ, bảng hiệu, ruy-băng và điểm nhấn.' };
      }
      const color = normalizeCustomColor(input.customVars[key]);
      if (!color) return { ok: false, error: 'Mỗi màu phải có dạng #RGB hoặc #RRGGBB, không có độ trong suốt.' };
      customVars[key as CustomColorKey] = color;
    }
  }

  // Every copied field above has been checked. Copy only owned fields, preserving omitted legacy data.
  for (const key of allowed as Array<keyof ThemeConfig>) {
    if (key !== 'customVars' && Object.hasOwn(input, key)) Object.assign(next, { [key]: input[key] });
  }
  if (customVars !== undefined) next.customVars = customVars;
  return { ok: true, theme: next };
}
