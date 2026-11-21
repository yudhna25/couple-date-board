import {
  Baloo_2, Be_Vietnam_Pro, Bungee, Chakra_Petch, Fraunces, Grenze, Grenze_Gotisch, Imperial_Script,
  Manrope, Noto_Serif, Patrick_Hand, Plus_Jakarta_Sans, Spectral, Spectral_SC, Tektur, VT323, Yomogi,
} from 'next/font/google';
import localFont from 'next/font/local';

// next/font reads these options statically, so each call spells them out.
// Tiny5's Vietnamese faces and the intro's legacy Dela stack live in src/styles/fonts.css.
// Only the Illustration defaults are preloaded; other worlds fetch their files on demand.
const patrick = Patrick_Hand({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-patrick' });
const manrope = Manrope({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-manrope' });
const tektur = Tektur({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-tektur', preload: false });
const chakra = Chakra_Petch({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: ['400', '500', '600', '700'], variable: '--ff-chakra', preload: false });
const bungee = Bungee({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-bungee', preload: false });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-jakarta', preload: false });
const baloo = Baloo_2({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-baloo', preload: false });
const vt323 = VT323({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-vt323', preload: false });
const yomogi = Yomogi({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-yomogi', preload: false });
const fraunces = Fraunces({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-fraunces', preload: false });
const notoSerif = Noto_Serif({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: ['800', '900'], variable: '--ff-noto-serif', preload: false });
const beVietnamPro = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: ['500', '600', '700', '800'], variable: '--ff-be-vietnam-pro', preload: false });
const grenzeGotisch = Grenze_Gotisch({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '800', variable: '--ff-grenze-gotisch', preload: false });
const grenze = Grenze({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '700', variable: '--ff-grenze', preload: false });
const imperialScript = Imperial_Script({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-imperial-script', preload: false });
const spectral = Spectral({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', style: ['normal', 'italic'], variable: '--ff-spectral', preload: false });
const spectralSc = Spectral_SC({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '600', variable: '--ff-spectral-sc', preload: false });
// The manga page uses Dela for Latin numerals and the logo, so it needs only this slice.
const mangaNum = localFont({ src: '../../public/fonts/dela-gothic-one/dela-gothic-one-latin.woff2', display: 'swap', weight: '400', variable: '--ff-manga-num', preload: false });

export const fontVariableClasses = [
  patrick, manrope, tektur, chakra, bungee, jakarta, baloo, vt323, fraunces, yomogi,
  notoSerif, beVietnamPro, mangaNum,
  grenzeGotisch, grenze, imperialScript, spectral, spectralSc,
].map((font) => font.variable).join(' ');
