import React from 'react';
import type { IconName } from '../ui';

function svg(children: React.ReactNode) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="square" strokeLinejoin="miter">{children}</svg>;
}

export const icons: Partial<Record<IconName, () => React.JSX.Element>> = {
  'tab-now': () => svg(<><path d="M4 4h12l4 4v12H4z"/><path d="M12 7v5l3 2"/></>),
  'tab-calendar': () => svg(<><path d="M4 5h16v15H4zM4 9h16M8 3v4M16 3v4"/><path d="M8 13h2M14 13h2M8 17h2"/></>),
  'tab-scrapbook': () => svg(<><path d="M5 3h12l3 3v15H5zM8 3v18"/><path d="M11 16l3-3 2 2 2-2"/></>),
  'tab-couple': () => svg(<path d="M12 20 3 12V7l3-3h3l3 3 3-3h3l3 3v5z"/>),
  'tab-theme': () => svg(<><path d="M4 7 7 4h10l3 3v10l-3 3H7l-3-3z"/><path d="M8 8h2v2H8zM14 8h2v2h-2zM8 14h2v2H8zM14 14h2v2h-2z"/></>),
  plus: () => svg(<path d="M12 5v14M5 12h14"/>),
  close: () => svg(<path d="M6 6l12 12M18 6 6 18"/>),
  check: () => svg(<path d="m4 12 5 5L20 6"/>),
  bell: () => svg(<><path d="M6 17V9l3-4h6l3 4v8l2 2H4zM10 21h4M12 3v2"/></>),
};
