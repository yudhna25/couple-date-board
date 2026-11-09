import { Atmosphere } from './atmosphere';
import type { WorldUi } from '../ui';
import { illustrationIcons } from './icons';
import { IllustrationBow } from './bow';
import { frames } from './frame';

const ui: WorldUi = { atmosphere: Atmosphere, icons: illustrationIcons, frames, bow: IllustrationBow };
export default ui;
