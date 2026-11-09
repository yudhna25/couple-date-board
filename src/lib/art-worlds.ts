import type { ArtStyle, FontPair } from '@/types/domain';

export const DEFAULT_ART_STYLE: ArtStyle = 'illustration';
export const ART_STYLES = ['illustration', 'anime', 'cyberpunk', 'retro', 'lollipop', 'pixel'] as const;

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

const bodyFont = "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif";
const paper: Record<MaterialToken, string> = {
  '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--ink) 7%, transparent) 1px, transparent 1px)',
  '--world-pattern-size': '18px 18px',
  '--world-card-radius': '24px', '--world-sign-radius': '28px', '--world-button-radius': '999px',
  '--world-border-width': '2px', '--world-border-style': 'solid',
  '--world-display-tracking': '0.02em', '--world-display-transform': 'none',
};

function defineWorld(
  info: Omit<ArtWorld, 'vars' | 'art'>,
  colors: Record<ArtColorToken, string>,
  material: Partial<Record<MaterialToken, string>>,
  display: string,
  sans = bodyFont,
): ArtWorld {
  const art = info.id === 'illustration' ? ILLUSTRATION_ART : Object.fromEntries(
    (Object.keys(ILLUSTRATION_ART) as ArtKey[]).map((key) => [key, {
      // A square scene canvas contains the whole transparent cutout without stretching it.
      src: `/chars/worlds/${info.id}/${key}.webp`, w: info.id === 'anime' ? 640 : 512, h: info.id === 'anime' ? 640 : 512,
      alt: `${info.id === 'anime'
        ? ILLUSTRATION_ART[key].alt.replace(/Minthư và Jue/g, 'Nagumo và Osaragi').replace(/Cặp đôi/g, 'Nagumo và Osaragi').replace(/Cô gái|cô gái/g, 'Osaragi').replace(/Chàng trai|chàng trai/g, 'Nagumo')
        : ILLUSTRATION_ART[key].alt.replace(/Minthư và Jue/g, 'Cặp đôi')} · ${info.label}`,
    }]),
  ) as Record<ArtKey, ArtAsset>;
  return {
    ...info, art,
    vars: { ...colors, ...softShadows(info.id === 'cyberpunk' ? '#000000' : colors['--ink']), ...paper, ...material,
      '--font-display': display, '--font-sans': sans },
  };
}

export const ART_WORLDS: Readonly<Record<ArtStyle, ArtWorld>> = {
  illustration: defineWorld({ id: 'illustration', label: 'Illustration', description: 'Giấy kem, nét mực tinh nghịch và cặp đôi quen thuộc.', paletteLabel: 'Nắng & giấy', fontPair: 'playful' }, {
    '--bg': '#F6F1E4', '--card': '#FFFCF3', '--ink': '#221429', '--muted': '#6E5D78',
    '--sun': '#FFD366', '--hot': '#FC322A', '--violet': '#7F5BFD', '--earth': '#2E9E42',
    '--water': '#1D92FD', '--border': '#221429', '--danger': '#C8211B', '--danger-ink': '#B01A15',
  }, {}, "'Patrick Hand', 'Fredoka', cursive, sans-serif"),
  anime: defineWorld({ id: 'anime', label: 'Anime / Manga', description: 'Nagumo × Osaragi, giấy ngà và nét mực truyện tranh.', paletteLabel: 'Mực & đỏ rượu', fontPair: 'editorial' }, {
    '--bg': '#F5F1E8', '--card': '#FFFCF5', '--ink': '#262226', '--muted': '#6F5C62',
    '--sun': '#E7D8C8', '--hot': '#A63748', '--violet': '#764352', '--earth': '#6C5860',
    '--water': '#655963', '--border': '#5C4A4F', '--danger': '#B22D3D', '--danger-ink': '#A22D3B',
  }, { '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--ink) 7%, transparent) 0.65px, transparent 1px)',
    '--world-pattern-size': '5px 5px', '--world-card-radius': '14px 18px 12px 16px',
    '--world-sign-radius': '18px 14px 16px 12px', '--world-border-width': '1.5px', '--world-display-tracking': '0' },
  "'Fraunces', Georgia, serif"),
  cyberpunk: defineWorld({ id: 'cyberpunk', label: 'Cyberpunk', description: 'Mực đêm, nét cyan và tín hiệu hồng từ tương lai.', paletteLabel: 'Đêm tín hiệu', fontPair: 'rounded' }, {
    '--bg': '#111827', '--card': '#1B263B', '--ink': '#F0F7FF', '--muted': '#B2C4D8',
    '--sun': '#6DE8EE', '--hot': '#FA6D9F', '--violet': '#C0ABFF', '--earth': '#71DFB4',
    '--water': '#6DE8EE', '--border': '#718BAA', '--danger': '#C53252', '--danger-ink': '#FF9DAE',
  }, { '--world-pattern': 'linear-gradient(90deg, color-mix(in srgb, var(--water) 6%, transparent) 1px, transparent 1px)',
    '--world-pattern-size': '24px 24px', '--world-card-radius': '12px', '--world-sign-radius': '16px',
    '--world-button-radius': '10px', '--world-border-width': '1px', '--world-display-tracking': '0.06em',
    '--world-display-transform': 'uppercase' }, "'Manrope', sans-serif"),
  retro: defineWorld({ id: 'retro', label: 'Retro 80s', description: 'Màu in ấm, cam đất và teal của những ngày băng cát-sét.', paletteLabel: 'Cam & đĩa nhạc', fontPair: 'editorial' }, {
    '--bg': '#FFF0D9', '--card': '#FFFAED', '--ink': '#3E2926', '--muted': '#73584D',
    '--sun': '#EDBE6A', '--hot': '#B94224', '--violet': '#236B68', '--earth': '#537248',
    '--water': '#236B68', '--border': '#734C3C', '--danger': '#AF332B', '--danger-ink': '#AF332B',
  }, { '--world-pattern': 'repeating-linear-gradient(0deg, transparent 0 5px, color-mix(in srgb, var(--ink) 4%, transparent) 5px 6px)',
    '--world-pattern-size': '6px 6px', '--world-card-radius': '18px', '--world-sign-radius': '36px 36px 14px 14px',
    '--world-button-radius': '14px', '--world-display-tracking': '-0.025em' }, "'Fraunces', Georgia, serif",
  "'Plus Jakarta Sans', -apple-system, sans-serif"),
  lollipop: defineWorld({ id: 'lollipop', label: 'Lollipop', description: 'Kẹo hồng, mint mát và những đường cong tròn xoe.', paletteLabel: 'Kẹo hồng & mint', fontPair: 'rounded' }, {
    '--bg': '#FFF2F7', '--card': '#FFFCFE', '--ink': '#4A2341', '--muted': '#77516B',
    '--sun': '#FBE6A2', '--hot': '#BA3265', '--violet': '#7752A1', '--earth': '#377869',
    '--water': '#46788A', '--border': '#966780', '--danger': '#B52E4A', '--danger-ink': '#B52E4A',
  }, { '--world-pattern': 'radial-gradient(color-mix(in srgb, var(--hot) 8%, transparent) 2px, transparent 2px)',
    '--world-pattern-size': '24px 24px', '--world-card-radius': '32px', '--world-sign-radius': '40px',
    '--world-border-width': '1.5px', '--world-display-tracking': '0.01em' }, "'Nunito', 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
  "'Nunito', 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"),
  pixel: defineWorld({ id: 'pixel', label: 'Pixel', description: 'Sprite rõ khối, ô lưới nhỏ và một chuyến phiêu lưu hai người.', paletteLabel: 'Đồng cỏ 8-bit', fontPair: 'playful' }, {
    '--bg': '#EDF4DF', '--card': '#FBFFE9', '--ink': '#243A2A', '--muted': '#516348',
    '--sun': '#F4D86C', '--hot': '#B63D4D', '--violet': '#5E4A9B', '--earth': '#397249',
    '--water': '#336C94', '--border': '#46613C', '--danger': '#AE2D37', '--danger-ink': '#AE2D37',
  }, { '--world-pattern': 'linear-gradient(color-mix(in srgb, var(--earth) 7%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--earth) 7%, transparent) 1px, transparent 1px)',
    '--world-pattern-size': '16px 16px', '--world-card-radius': '4px', '--world-sign-radius': '4px',
    '--world-button-radius': '4px', '--world-display-tracking': '-0.03em' }, "'Courier New', monospace"),
};

/** Exact allowlist, including against inherited object keys and path fragments. */
export function resolveArtStyle(value: unknown): ArtStyle {
  return typeof value === 'string' && (ART_STYLES as readonly string[]).includes(value)
    ? value as ArtStyle : DEFAULT_ART_STYLE;
}

export function getArtWorld(value?: unknown): ArtWorld {
  return ART_WORLDS[resolveArtStyle(value)];
}

export function resolveArtAsset(style: unknown, art: ArtKey): ArtAsset {
  const world = getArtWorld(style);
  return Object.hasOwn(world.art, art) ? world.art[art] : world.art.greet;
}
