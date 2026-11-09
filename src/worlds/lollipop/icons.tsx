import React from 'react';
import type { IconName } from '../ui';

function svg(children: React.ReactNode) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

export const icons: Partial<Record<IconName, () => React.JSX.Element>> = {
  'tab-now': () => svg(<><rect x="3" y="5" width="18" height="15" rx="4"/><path d="M12 8v5l3 2M8 2l4 3 4-3"/></>),
  'tab-calendar': () => svg(<><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v6M16 2v6M7 14h3M14 14h3M7 18h3"/></>),
  'tab-scrapbook': () => svg(<><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 3v18M11 16l3-3 2 2 2-2"/></>),
  'tab-couple': () => svg(<path d="M12 20 4 13C-1 8 5 2 9 6l3 3 3-3c4-4 10 2 5 7z"/>),
  'tab-theme': () => svg(<><rect x="3" y="5" width="18" height="14" rx="4"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="12" r="2"/><path d="M8 17h8"/></>),
  plus: () => svg(<path d="M12 4v16M4 12h16"/>),
  close: () => svg(<path d="M5 5l14 14M19 5 5 19"/>),
  check: () => svg(<path d="m4 12 5 5L20 6"/>),
  bell: () => svg(<><path d="M5 18h14l-2-3V10a5 5 0 0 0-10 0v5zM10 21h4M12 3v2"/></>),
};
