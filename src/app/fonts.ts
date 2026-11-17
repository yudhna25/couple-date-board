import {
  Baloo_2, Bungee, Chakra_Petch, Fraunces, Manrope, Patrick_Hand,
  Plus_Jakarta_Sans, Tektur, VT323, Yomogi,
} from 'next/font/google';

// next/font reads these options statically, so each call spells them out.
// Tiny5 and Dela Gothic One are self-hosted in src/styles/fonts.css:
// Tiny5's next/font metadata lacks Vietnamese, and Dela_Gothic_One emits 118 CJK @font-face slices.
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

export const fontVariableClasses = [
  patrick, manrope, tektur, chakra, bungee, jakarta, baloo, vt323, fraunces, yomogi,
].map((font) => font.variable).join(' ');
