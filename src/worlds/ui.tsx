import type React from 'react';
import type { AtmosphereProps } from './atmosphere';
import illustrationUi from './illustration/ui';
import animeUi from './anime/ui';
import cyberpunkUi from './cyberpunk/ui';
import retroUi from './retro/ui';
import lollipopUi from './lollipop/ui';
import pixelUi from './pixel/ui';
// @world-imports

export const ICON_NAMES = [
  'tab-now', 'tab-calendar', 'tab-scrapbook', 'tab-couple', 'tab-theme',
  'plus', 'close', 'check', 'bell', 'arrow-up', 'arrow-down', 'chevron-right',
  'trash', 'edit', 'eye', 'undo', 'heart', 'star', 'clock', 'pin', 'camera',
  'dice', 'lock', 'sparkle', 'replay',
] as const;
export type IconName = (typeof ICON_NAMES)[number];
export type FramePart = 'sign' | 'sheet-head';

export interface WorldUi {
  atmosphere?: (props: AtmosphereProps) => React.JSX.Element;
  icons?: Partial<Record<IconName, () => React.JSX.Element>>;
  frames?: Partial<Record<FramePart, () => React.JSX.Element>>;
  bow?: () => React.JSX.Element;
}

/** Client-only UI slots per world id; world.ts stays server-safe data. */
export const WORLD_UI: Record<string, WorldUi> = {
  illustration: illustrationUi,
  anime: animeUi,
  cyberpunk: cyberpunkUi,
  retro: retroUi,
  lollipop: lollipopUi,
  pixel: pixelUi,
  // @world-list
};

/** Icon names a world does not draw itself (they fall back to Illustration). */
export function missingIcons(id: string): IconName[] {
  const icons = WORLD_UI[id]?.icons ?? {};
  return ICON_NAMES.filter((name) => !icons[name]);
}
