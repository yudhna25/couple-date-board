import { Atmosphere } from './atmosphere';
import { Bow } from './bow';
import type { WorldUi } from '../ui';
import { icons } from './icons';

const ui: WorldUi = { atmosphere: Atmosphere, icons, bow: Bow };
export default ui;
