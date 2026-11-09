import type { ArtStyle, FontPair } from '@/types/domain';
import { DEFAULT_TOKENS } from './defaults';
import { WORLD_PACKS, getWorldPack } from './index';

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
  | '--world-display-tracking' | '--world-display-transform';
export type WorldToken = ArtColorToken | ShadowToken | MaterialToken | '--font-display' | '--font-sans';

export interface ArtWorld {
  readonly id: ArtStyle;
  readonly label: string;
  readonly description: string;
  readonly paletteLabel: string;
  readonly fontPair: FontPair;
  readonly vars: Readonly<Record<WorldToken, string>>;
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
  const art = pack.mascots === 'illustration' ? ILLUSTRATION_ART : Object.fromEntries(
    (Object.keys(ILLUSTRATION_ART) as ArtKey[]).map((key) => [key, {
      src: `/chars/worlds/${pack.id}/${key}.webp`, w: pack.mascotSize ?? 512, h: pack.mascotSize ?? 512,
      alt: `${pack.id === 'anime'
        ? ILLUSTRATION_ART[key].alt.replace(/Minthư và Jue/g, 'Nagumo và Osaragi').replace(/Cặp đôi/g, 'Nagumo và Osaragi').replace(/Cô gái|cô gái/g, 'Osaragi').replace(/Chàng trai|chàng trai/g, 'Nagumo')
        : ILLUSTRATION_ART[key].alt.replace(/Minthư và Jue/g, 'Cặp đôi')} · ${pack.label}`,
    }]),
  ) as Record<ArtKey, ArtAsset>;
  return {
    id: pack.id, label: pack.label, description: pack.description, paletteLabel: pack.paletteLabel,
    fontPair: pack.fontPair, art,
    vars: { ...DEFAULT_TOKENS, ...pack.tokens, ...pack.colors,
      ...softShadows(pack.id === 'cyberpunk' ? '#000000' : pack.colors['--ink']),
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
