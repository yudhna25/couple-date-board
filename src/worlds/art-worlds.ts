import type { ArtStyle, FontPair } from '@/types/domain';
import { DEFAULT_TOKENS } from './defaults';
import { WORLD_PACKS, getWorldPack, type WorldPack } from './index';
import type { AccentPresets, WorldTokenKey } from './types';

/** Keep the original paths and dimensions: saved stickers also use these keys. */
export const ILLUSTRATION_ART = {
  greet: { src: '/chars/greet.webp', w: 760, h: 760, alt: 'Cặp đôi nắm tay vẫy chào một ngày mới' },
  hug: { src: '/chars/hug.webp', w: 760, h: 618, alt: 'Minthư và Jue ôm nhau bay lơ lửng' },
  love: { src: '/chars/love.webp', w: 760, h: 822, alt: 'Minthư và Jue cùng tạo hình trái tim' },
  shy: { src: '/chars/shy.webp', w: 760, h: 940, alt: 'Minthư và Jue ngại ngùng đỏ mặt' },
  sulk: { src: '/chars/sulk.webp', w: 760, h: 726, alt: 'Minthư và Jue giận dỗi quay lưng nhưng vẫn móc ngón út' },
  selfie: { src: '/chars/selfie.webp', w: 760, h: 782, alt: 'Minthư và Jue chụp ảnh selfie' },
  cheers: { src: '/chars/cheers.webp', w: 760, h: 644, alt: 'Minthư và Jue cụng ly trà sữa và cocktail' },
  adventure: { src: '/chars/adventure.webp', w: 760, h: 492, alt: 'Minthư và Jue nắm tay chạy đi khám phá' },
  girl: { src: '/chars/girl.webp', w: 560, h: 844, alt: 'Cô gái vẫy tay chào' },
  boy: { src: '/chars/boy.webp', w: 560, h: 818, alt: 'Chàng trai vẫy tay chào' },
  girlFace: { src: '/chars/girl-face.webp', w: 320, h: 320, alt: 'Chân dung cô gái' },
  boyFace: { src: '/chars/boy-face.webp', w: 320, h: 320, alt: 'Chân dung chàng trai' },
} as const;

export type ArtKey = keyof typeof ILLUSTRATION_ART;
export interface ArtAsset { readonly src: string; readonly w: number; readonly h: number; readonly alt: string }
export type ArtColorToken = '--bg' | '--card' | '--ink' | '--muted' | '--sun' | '--hot' | '--violet'
  | '--earth' | '--water' | '--border' | '--danger' | '--danger-ink';
export type ShadowToken = '--shadow-sm' | '--shadow-md' | '--shadow-lg';
export type MaterialToken = '--world-pattern' | '--world-pattern-size' | '--world-card-radius'
  | '--world-sign-radius' | '--world-button-radius' | '--world-border-width' | '--world-border-style'
  | '--world-display-tracking' | '--world-display-transform'
  | '--font-body-scale' | '--world-sheet-radius' | '--world-field-radius' | '--world-chip-radius' | '--world-tab-radius' | '--world-corner' | '--world-press-shadow' | '--world-press-offset' | '--motion-ease' | '--motion-ease-pop' | '--motion-dur-fast' | '--motion-dur-base' | '--motion-dur-slow' | '--motion-steps' | '--motion-curve-1' | '--shadow-detail-1' | '--motion-curve-2' | '--motion-curve-3' | '--shadow-detail-2' | '--world-radius-2px' | '--world-radius-99px' | '--world-radius-22px' | '--shadow-detail-3' | '--world-radius-26px' | '--world-radius-16px' | '--world-radius-28px-28px-0-0' | '--shadow-detail-4' | '--shadow-detail-5' | '--world-radius-20px' | '--world-radius-18px' | '--world-radius-12px' | '--world-radius-6px-22px-22px-22px' | '--shadow-detail-6' | '--motion-curve-4' | '--motion-curve-5' | '--motion-curve-6' | '--motion-curve-7' | '--motion-curve-8' | '--motion-curve-9' | '--motion-curve-10' | '--motion-curve-11' | '--shadow-detail-7' | '--shadow-detail-8' | '--shadow-detail-9' | '--world-radius-6px-14px-14px-6px' | '--shadow-detail-10' | '--font-hand' | '--world-radius-8px-22px-22px-8px' | '--shadow-detail-11' | '--world-radius-10px' | '--world-radius-8px-16px-16px-8px' | '--world-radius-8px' | '--shadow-detail-12' | '--shadow-detail-13' | '--world-radius-14px-4px-4px-14px' | '--shadow-detail-14' | '--world-radius-4px-14px-14px-4px' | '--shadow-detail-15' | '--shadow-detail-16' | '--shadow-detail-17' | '--shadow-detail-18' | '--shadow-detail-19' ;
export type WorldToken = ArtColorToken | ShadowToken | MaterialToken | '--font-display' | '--font-sans';

export interface ArtWorld {
  readonly id: ArtStyle;
  readonly label: string;
  readonly description: string;
  readonly paletteLabel: string;
  readonly accentPresets: AccentPresets;
  readonly paletteScope: NonNullable<WorldPack['paletteScope']>;
  readonly fontPair: FontPair;
  readonly fonts: { readonly display: string; readonly body: string };
  readonly readableToggle: boolean;
  readonly vars: Readonly<Record<WorldToken, string> & Partial<Record<WorldTokenKey, string>>>;
  readonly art: Readonly<Record<ArtKey, ArtAsset>>;
}

export function softShadows(ink: string): Record<ShadowToken, string> {
  return {
    '--shadow-sm': `0 1px 3px color-mix(in srgb, ${ink} 12%, transparent)`,
    '--shadow-md': `0 2px 8px color-mix(in srgb, ${ink} 14%, transparent)`,
    '--shadow-lg': `0 4px 14px color-mix(in srgb, ${ink} 16%, transparent)`,
  };
}

export const DEFAULT_ART_STYLE: ArtStyle = 'illustration';
export const ART_STYLES: readonly ArtStyle[] = WORLD_PACKS.map((pack) => pack.id);

function defineWorld(pack: (typeof WORLD_PACKS)[number]): ArtWorld {
  const shadows = softShadows(pack.id === 'cyberpunk' ? '#000000' : pack.colors['--ink']);
  // Gothic supplies transparent shadows so shared lists can still draw their selection rings.
  if (pack.id === 'gothic') {
    for (const key of Object.keys(shadows) as ShadowToken[]) {
      const own = pack.tokens?.[key];
      if (own !== undefined) shadows[key] = own;
    }
  }
  const art = pack.mascots === 'illustration' ? ILLUSTRATION_ART : Object.fromEntries(
    (Object.keys(ILLUSTRATION_ART) as ArtKey[]).map((key) => [key, {
      src: `/chars/worlds/${pack.id}/${key}.webp${pack.mascotVersion ? `?v=${pack.mascotVersion}` : ''}`, w: pack.mascotSize ?? 512, h: pack.mascotSize ?? 512,
      alt: `${pack.mascotAlts?.[key] ?? (pack.id === 'anime'
        // The Anime mascots are drawn as the couple themselves.
        ? ILLUSTRATION_ART[key].alt.replace(/Cặp đôi/g, 'Minthư và Jue').replace(/Cô gái|cô gái/g, 'Minthư').replace(/Chàng trai|chàng trai/g, 'Jue')
        : ILLUSTRATION_ART[key].alt.replace(/Minthư và Jue/g, 'Cặp đôi'))} · ${pack.label}`,
    }]),
  ) as Record<ArtKey, ArtAsset>;
  return {
    id: pack.id, label: pack.label, description: pack.description, paletteLabel: pack.paletteLabel,
    paletteScope: pack.paletteScope ?? 'all', accentPresets: pack.accentPresets ?? {},
    fontPair: pack.fontPair, fonts: pack.fonts, readableToggle: pack.readableToggle === true, art,
    vars: { ...DEFAULT_TOKENS, ...pack.tokens, ...pack.colors, ...shadows,
      '--font-display': pack.tokens?.['--font-display'] ?? DEFAULT_TOKENS['--font-display'],
      '--font-sans': pack.tokens?.['--font-sans'] ?? DEFAULT_TOKENS['--font-sans'] },
  };
}

export const ART_WORLDS: Readonly<Record<ArtStyle, ArtWorld>> = Object.fromEntries(
  WORLD_PACKS.map((pack) => [pack.id, defineWorld(pack)]),
);
export function resolveArtStyle(value: unknown): ArtStyle { return getWorldPack(value).id; }
export function getArtWorld(value?: unknown): ArtWorld { return ART_WORLDS[resolveArtStyle(value)]; }
export function resolveArtAsset(style: unknown, art: ArtKey): ArtAsset {
  const world = getArtWorld(style);
  return Object.hasOwn(world.art, art) ? world.art[art] : world.art.greet;
}
