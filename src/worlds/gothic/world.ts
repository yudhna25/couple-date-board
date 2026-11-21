import type { StageVibe } from '@/types/domain';
import { ARTWORLD_TOKEN_KEYS, type WorldPack } from '../types';

const squareRadii = Object.fromEntries(ARTWORLD_TOKEN_KEYS.filter((key) => key.includes('radius')).map((key) => [key, '0']));
// An empty but valid shadow: shared rules list var(--shadow-sm) after a ring, where 'none' would void the declaration.
const noShadows = Object.fromEntries(ARTWORLD_TOKEN_KEYS.filter((key) => key.startsWith('--shadow-')).map((key) => [key, '0 0 #0000']));

export const GOTHIC_SCENES = {
  home: '/worlds/gothic/home.webp',
  journey: '/worlds/gothic/journey.webp',
  vibe: {
    food: '/worlds/gothic/vibe-food.webp',
    move: '/worlds/gothic/vibe-move.webp',
    main: '/worlds/gothic/vibe-main.webp',
    chill: '/worlds/gothic/vibe-chill.webp',
    surprise: '/worlds/gothic/vibe-surprise.webp',
  } satisfies Record<StageVibe, string>,
};

export const gothicWorld: WorldPack = {
  id: 'gothic',
  label: 'Gothic',
  description: 'Minthư × Jue, mực đen trắng, hoa hồng và gai.',
  paletteLabel: 'Mực & hoa hồng',
  paletteScope: 'accent',
  accentPresets: {
    warm_sun: { label: 'Đỏ máu', hot: '#CC4E63' },
    romantic_rose: { label: 'Hồng tro', hot: '#E08FA8' },
    midnight_cocktail: { label: 'Tím đêm', hot: '#A58BE0' },
    ocean_breeze: { label: 'Vàng đồng', hot: '#C9A15A' },
  },
  fontPair: 'editorial',
  fonts: { display: 'Grenze Gotisch', body: 'Spectral' },
  colors: {
    '--bg': '#000000', '--card': '#0F0F0F', '--ink': '#F2F2F2', '--muted': '#BDBDBD',
    '--sun': '#0F0F0F', '--hot': '#CC4E63', '--violet': '#F2F2F2', '--earth': '#9C9C9C',
    '--water': '#BDBDBD', '--border': '#F2F2F2', '--danger': '#CC4E63', '--danger-ink': '#FF8A84',
  },
  tokens: {
    ...squareRadii,
    ...noShadows,
    '--world-pattern': 'none',
    '--world-press-shadow': 'none',
    '--motion-ease': 'cubic-bezier(0.16, 1, 0.3, 1)',
    '--motion-ease-pop': 'cubic-bezier(0.7, 0, 0.84, 0)',
    '--motion-dur-slow': '350ms',
    '--motion-curve-1': 'var(--motion-ease)',
    '--motion-curve-2': 'var(--motion-ease)',
    '--motion-curve-3': 'var(--motion-ease)',
    '--motion-curve-4': 'var(--motion-ease)',
    '--motion-curve-5': 'var(--motion-ease)',
    '--motion-curve-6': 'var(--motion-ease)',
    '--motion-curve-7': 'var(--motion-ease-pop)',
    '--motion-curve-8': 'var(--motion-ease)',
    '--motion-curve-9': 'var(--motion-ease)',
    '--motion-curve-10': 'var(--motion-ease)',
    '--motion-curve-11': 'var(--motion-ease)',
    '--font-display': "var(--ff-grenze-gotisch), 'Grenze Gotisch', serif",
    '--font-sans': "var(--ff-spectral), 'Spectral', serif",
    '--font-hand': "var(--ff-imperial-script), 'Imperial Script', cursive",
  },
  introScript: 'scene',
  intro: { board: 'drop', enter: 'step', toss: 'step', run: 'glide', particle: 'petal', overshoot: 0, squash: 0, steps: 0 },
  mascots: 'pack',
  mascotSize: 640,
  mascotAlts: {
    greet: 'Jue cúi mình hôn mu bàn tay đeo găng của Minthư dưới vòm đá trăng soi',
    hug: 'Jue ôm Minthư từ phía sau, bọc cô trong áo choàng dài',
    love: 'Minthư níu sợi dây chuyền của Jue, giữa hai người là một đóa hồng trắng dưới trăng tròn',
    shy: 'Minthư giơ mặt nạ dạ hội, Jue đứng sát sau lưng cô',
    sulk: 'Jue nghiêng chiếc ô đen che Minthư bên lan can đá dưới mưa',
    selfie: 'Minthư và Jue đứng trước gương cao chạm trổ, bóng hai người hiện trong màn sương',
    cheers: 'Minthư và Jue cụng hai ly pha lê đựng rượu dưới ánh nến',
    adventure: 'Minthư và Jue nắm tay đi về phía lâu đài trên đồi, áo váy bay trong gió',
    girl: 'Minthư cầm một đóa hồng trắng, tà váy dài phủ các bậc đá dưới vòm đổ nát',
    boy: 'Jue tựa cột đá dưới trăng, áo choàng bay trong gió và một đóa hồng cài trên ve áo',
    girlFace: 'Bóng Minthư với tóc dài, nơ và cổ áo ren trong màn sương dưới trăng',
    boyFace: 'Bóng Jue với cổ áo đứng, gọng kính và khuyên tai ánh lên dưới trăng',
  },
  silk: { kind: 'velvet', base: '--bg', edge: '--ink', sheen: 0.6 },
};
