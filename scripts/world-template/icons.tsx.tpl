import React from 'react';
import type { IconName } from '../ui';

// Bộ icon của world "__LABEL__". Chỉ cần vẽ icon nào muốn khác Illustration:
// icon còn thiếu sẽ tự dùng icon của Illustration. Danh sách tên: ICON_NAMES trong ../ui.tsx.
// Icon nên là dạng đặc (fill) HOẶC chịu được strokeWidth do nơi gọi truyền vào
// (Icon có chỗ gọi với strokeWidth 2.2 / 2.6 / 3.2). Component Icon thêm width, height, className.

/** Khung svg dùng chung: lưới 24px. SỬA nếu icon của bạn là dạng fill thay vì nét. */
function svg(children: React.ReactNode, strokeWidth = 2.2): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const __CAMEL__Icons: Partial<Record<IconName, () => React.JSX.Element>> = {
  // SỬA: ví dụ một icon; xoá hoặc thay bằng icon của bạn.
  heart: () => svg(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />),
};
