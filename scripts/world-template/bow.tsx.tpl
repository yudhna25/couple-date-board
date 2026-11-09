import React from 'react';

// Chiếc nơ của màn chào (preloader) cho world "__LABEL__".
// SỬA: thay bằng hình nơ của riêng bạn. Dùng currentColor / var(--hot) để theo màu world.
// Component không nhận props; kích thước do nơi dùng quyết định.
export function __CAMEL__Bow(): React.JSX.Element {
  return (
    <svg viewBox="0 0 64 40" fill="var(--hot)" stroke="var(--border)" strokeWidth={2.5} strokeLinejoin="round" aria-hidden="true">
      <path d="M32 20L6 6v28z" />
      <path d="M32 20l26-14v28z" />
      <circle cx="32" cy="20" r="5" />
    </svg>
  );
}
