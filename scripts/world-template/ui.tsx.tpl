import type { WorldUi } from '../ui';
import { __CAMEL__Icons } from './icons';

// Phần giao diện (client-only) của world "__LABEL__".
// icons: icon riêng (thiếu thì dùng của Illustration).
// SỬA: thêm frames (khung cho 'sign' / 'sheet-head') khi cần, xem WorldUi trong ../ui.tsx.
const ui: WorldUi = { icons: __CAMEL__Icons };
export default ui;
