import { Atmosphere } from './atmosphere';
import { Bow } from './bow';
import type { WorldUi } from '../ui';
import { icons } from './icons';
import { frames } from './frame';

const ui: WorldUi = { atmosphere: Atmosphere, icons, frames, bow: Bow };
export default ui;
