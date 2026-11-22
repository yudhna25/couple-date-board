import React from 'react';
import { circ, thornPath } from '@/components/gothic/thorns';
import type { IconName } from '../ui';

function svg(children: React.ReactNode): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

const heart = () => svg(<path d="M12 19.5s-7.5-4.6-7.5-10A4 4 0 0 1 12 7.2a4 4 0 0 1 7.5 2.3c0 5.4-7.5 10-7.5 10z" />);
const clock = () => svg(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
const roseRing = thornPath(circ(12, 12, 8), { steps: 36, every: 6, len: 2, start: 2 });

export const gothicIcons = {
  'tab-now': clock,
  'tab-calendar': () => svg(<path d="M4.5 6.5h2m4 0h3m4 0h2v13h-15v-13m0 4h15M8.5 4v4m7-4v4" />),
  'tab-scrapbook': () => svg(<path d="M5 4.5h11.5l2.5 2.5v12.5H5zM9 4.5v15" />),
  'tab-couple': heart,
  // A small rose (Jue's pick, 22/11): cupped bloom, inner spiral, curved stem, one leaf.
  'tab-theme': () => svg(
    <>
      <path d="M7.3 6.2C8.5 3.3 15.5 3.3 16.7 6.2" />
      <path d="M6.0 6.8C5.2 10.1 7.1 13.8 12.0 14.1" />
      <path d="M18.0 6.8C18.8 10.1 16.9 13.8 12.0 14.1" />
      <path d="M12.0 8.5C12.9 8.6 12.9 9.9 11.9 10.0C10.7 10.1 10.0 9.1 10.1 8.1C10.2 6.7 11.4 5.9 12.7 6.1C14.3 6.3 15.1 7.7 14.8 9.3C14.4 11.0 12.8 11.9 11.0 11.6C9.6 11.3 8.8 10.1 8.8 8.7" />
      <path d="M12.0 14.1C11.7 16.4 11.1 18.4 11.5 20.6" />
      <path d="M11.7 17.5C14.0 17.8 16.2 17.0 17.4 15.0C15.2 14.7 13.0 15.6 11.7 17.5" />
    </>,
  ),
  plus: () => svg(<><path d={roseRing} /><path d="M12 7.5c2.3 2.2 3.8 3.6 3.8 5.4a3.8 3.8 0 0 1-7.6 0c0-1.8 1.5-3.2 3.8-5.4zM12 8.5q-1 4 1.5 6" /></>),
  // A UI dismiss mark must read as "close": a thin X of two curved thorn branches (an affordance, not an ornament).
  close: () => svg(<path d="M6.5 6.5Q11 11.5 17.5 17.5M17.5 6.5Q12.5 11 6.5 17.5M9 9.6l-1.9.5M15 9.6l.5-1.9" />),
  check: () => svg(<path d="M5 12.5q2.5 1.3 5 5Q13.2 11 19 6" />),
  bell: () => svg(<path d="M12 4V2.8m0 1.2a5 5 0 0 0-5 5c0 4-1 5.5-2.5 7h15C18 14.5 17 13 17 9a5 5 0 0 0-5-5zm-2 15a2 2 0 0 0 4 0" />),
  'arrow-up': () => svg(<path d="M6 11.5 12 5l6 6.5M12 5v14" />),
  'arrow-down': () => svg(<path d="M6 12.5l6 6.5 6-6.5M12 19V5" />),
  'chevron-right': () => svg(<path d="M9 5.5 15.5 12 9 18.5" />),
  trash: () => svg(<path d="M4.5 7h15m-4.5 0-.8-2.5H9.8L9 7M6.5 9l.8 10.5h9.4l.8-10.5m-7 2v6m3 0v-6" />),
  edit: () => svg(<path d="m5 19 1-4.5L16 4.5a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L9.5 18 5 19zm9-12.5 3.5 3.5M6 14.5 9.5 18" />),
  eye: () => svg(<><path d="M3 12q9-12 18 0-9 12-18 0z" /><circle cx="12" cy="12" r="2.5" /></>),
  undo: () => svg(<path d="M8.5 5 4 9.5 8.5 14M4 9.5h10a5 5 0 0 1 0 10h-2" />),
  heart,
  star: () => svg(<path d="m12 3.5 2.65 5.45 6 .85-4.35 4.25 1 6-5.3-2.85-5.3 2.85 1-6-4.35-4.25 6-.85z" />),
  clock,
  pin: () => svg(<><path d="M18 10c0 4-6 10-6 10S6 14 6 10a6 6 0 0 1 12 0z" /><circle cx="12" cy="10" r="2" /></>),
  camera: () => svg(<><path d="M4 7.5h4l1.5-2h5L16 7.5h4v11H4z" /><circle cx="12" cy="13" r="3" /></>),
  dice: () => svg(<><rect x="5" y="5" width="14" height="14" rx="2" /><circle cx="8.5" cy="8.5" r=".6" /><circle cx="12" cy="12" r=".6" /><circle cx="15.5" cy="15.5" r=".6" /></>),
  lock: () => svg(<path d="M5.5 10h13v9.5h-13zM8 10V7.5a4 4 0 0 1 8 0V10m-4 3v3.5" />),
  sparkle: () => svg(<path d="M10 6q1.2 5.8 6 7-4.8 1.2-6 7-1.2-5.8-6-7 4.8-1.2 6-7zm8-3q.5 2.5 3 3-2.5.5-3 3-.5-2.5-3-3 2.5-.5 3-3z" />),
  replay: () => svg(<path d="M4.5 4v6h6m-6 0A7.8 7.8 0 1 1 7 18.6" />),
} satisfies Record<IconName, () => React.JSX.Element>;
