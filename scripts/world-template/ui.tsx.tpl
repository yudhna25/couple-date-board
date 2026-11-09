import type { WorldUi } from '../ui';
import { __CAMEL__Icons } from './icons';
import { __CAMEL__Bow } from './bow';

// Phần giao diện (client-only) của world "__LABEL__".
// icons: icon riêng (thiếu thì dùng của Illustration). bow: nơ của màn chào.
// SỬA: thêm frames (khung cho 'sign' / 'sheet-head') khi cần, xem WorldUi trong ../ui.tsx.
const ui: WorldUi = { icons: __CAMEL__Icons, bow: __CAMEL__Bow };
export default ui;
