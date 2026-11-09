import {
  Baloo_2, Bungee, Chakra_Petch, Dela_Gothic_One, Fraunces, Manrope, Patrick_Hand,
  Plus_Jakarta_Sans, Tektur, Tiny5, VT323,
} from 'next/font/google';

// next/font reads these options statically, so each call spells them out.
// Only the Illustration defaults are preloaded; other worlds fetch their files on demand.
const patrick = Patrick_Hand({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-patrick' });
const manrope = Manrope({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-manrope' });
const dela = Dela_Gothic_One({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-dela', preload: false });
const tektur = Tektur({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-tektur', preload: false });
const chakra = Chakra_Petch({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: ['400', '500', '600', '700'], variable: '--ff-chakra', preload: false });
const bungee = Bungee({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-bungee', preload: false });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-jakarta', preload: false });
const baloo = Baloo_2({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-baloo', preload: false });
// Tiny5 ships no Vietnamese subset on Google Fonts; the Pixel stack falls back to VT323 per glyph.
const tiny5 = Tiny5({ subsets: ['latin', 'latin-ext'], display: 'swap', weight: '400', variable: '--ff-tiny5', preload: false });
const vt323 = VT323({ subsets: ['latin', 'vietnamese'], display: 'swap', weight: '400', variable: '--ff-vt323', preload: false });
const fraunces = Fraunces({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--ff-fraunces', preload: false });

export const fontVariableClasses = [
  patrick, manrope, dela, tektur, chakra, bungee, jakarta, baloo, tiny5, vt323, fraunces,
].map((font) => font.variable).join(' ');
