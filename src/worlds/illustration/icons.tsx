import React from 'react';
import type { IconName } from '../ui';

/** Illustration icon set: 24px grid, 2.2 stroke, round caps. Icon adds width, height and className. */
function svg(children: React.ReactNode): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const illustrationIcons: Record<IconName, () => React.JSX.Element> = {
  'tab-now': () =>
    svg(
      <>
        <path d="M8 3v5M16 3v5" />
        <rect x="3" y="8" width="18" height="11" rx="3.5" />
        <path d="M8 13.5h8" />
      </>,
    ),
  'tab-calendar': () =>
    svg(
      <>
        <rect x="3.5" y="5" width="17" height="15" rx="3" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
        <path d="M8 14h3" />
      </>,
    ),
  'tab-scrapbook': () =>
    svg(
      <>
        <rect x="4" y="3.5" width="16" height="17" rx="2.5" transform="rotate(-4 12 12)" />
        <path d="M6.5 15.5l3.5-4 3 3 2-2 2.5 3" />
        <circle cx="15" cy="8.5" r="1.4" />
      </>,
    ),
  'tab-couple': () =>
    svg(
      <>
        <path d="M9 19s-6-3.6-6-8.2A3.3 3.3 0 0 1 9 9a3.3 3.3 0 0 1 6 1.8" />
        <path d="M16 20.5s-5-3-5-6.8A2.8 2.8 0 0 1 16 12a2.8 2.8 0 0 1 5 1.7c0 3.8-5 6.8-5 6.8z" />
      </>,
    ),
  'tab-theme': () =>
    svg(
      <>
        <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.6-2.1-.5-1.3.3-2.4 1.7-2.4H18a2.5 2.5 0 0 0 2.5-2.5A8.5 8.5 0 0 0 12 3.5z" />
        <circle cx="7.8" cy="11" r="1.1" />
        <circle cx="10.5" cy="7.4" r="1.1" />
        <circle cx="15" cy="7.8" r="1.1" />
      </>,
    ),
  plus: () => svg(<path d="M12 5v14M5 12h14" strokeWidth={3} />),
  close: () => svg(<path d="M6 6l12 12M18 6L6 18" strokeWidth={3} />),
  check: () => svg(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  bell: () =>
    svg(
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" />
        <path d="M10 21h4M12 2V1" />
      </>,
    ),
  'arrow-up': () => svg(<path d="M6 14l6-6 6 6" strokeWidth={2.6} />),
  'arrow-down': () => svg(<path d="M6 10l6 6 6-6" strokeWidth={2.6} />),
  'chevron-right': () => svg(<path d="M9 6l6 6-6 6" strokeWidth={2.6} />),
  trash: () =>
    svg(
      <>
        <path d="M4 7h16M10 3.5h4M6 7l1 13h10l1-13" />
        <path d="M10 11v5M14 11v5" />
      </>,
    ),
  edit: () =>
    svg(
      <>
        <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />
        <path d="M14.5 6.5l3 3" />
      </>,
    ),
  eye: () =>
    svg(
      <>
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
        <circle cx="12" cy="12" r="2.8" />
      </>,
    ),
  undo: () =>
    svg(
      <>
        <path d="M9 7L4 12l5 5" />
        <path d="M4 12h10a5 5 0 0 1 0 10h-3" transform="translate(0 -5)" />
      </>,
    ),
  heart: () => (
    <svg viewBox="0 0 24 24">
      <path
        d="M12 20.5S3.5 15.6 3.5 9.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.6c0 6-8.5 10.9-8.5 10.9z"
        fill="currentColor"
      />
    </svg>
  ),
  star: () => svg(<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z" />),
  clock: () =>
    svg(
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>,
    ),
  pin: () => (
    <svg viewBox="0 0 24 24">
      <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" fill="currentColor" />
      <circle cx="12" cy="10" r="2.4" fill="var(--hot)" />
    </svg>
  ),
  camera: () =>
    svg(
      <>
        <path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z" />
        <circle cx="12" cy="13" r="3.4" />
      </>,
    ),
  dice: () =>
    svg(
      <>
        <rect x="4" y="4" width="16" height="16" rx="3.5" />
        <circle cx="9" cy="9" r="1" />
        <circle cx="15" cy="15" r="1" />
        <circle cx="12" cy="12" r="1" />
      </>,
    ),
  lock: () => (
    <svg viewBox="0 0 24 24">
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth={2.4} />
    </svg>
  ),
  sparkle: () =>
    svg(
      <>
        <path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z" />
        <path d="M19 15.5v4M17 17.5h4" />
      </>,
    ),
  replay: () =>
    svg(
      <>
        <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" />
        <path d="M4 4v4.5h4.5" />
      </>,
    ),
};
