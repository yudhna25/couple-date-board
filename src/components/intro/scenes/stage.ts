import type { Box, IntroStage } from '@/lib/intro-stage';
import type { WorldPack } from '@/worlds/types';

/**
 * A scene paints its own world, whatever palette and font pair the couple picked for the app: the presets are
 * shared light/dark palettes and would break a night scene. Only the accent (--hot) stays theirs, as in Anime.
 */
export function sceneVars(pack: WorldPack): Record<string, string> {
  const { '--hot': _accent, ...colours } = pack.colors;
  const fonts = Object.fromEntries(
    (['--font-display', '--font-sans'] as const).flatMap((key) => (pack.tokens?.[key] ? [[key, pack.tokens[key]!]] : [])),
  );
  return { ...colours, ...fonts };
}

export const SCENE_W = 390;
export const SCENE_H = 844;

export function sceneFit(vw: number, vh: number): { scale: number; x: number; y: number } {
  const scale = Math.min(vw / SCENE_W, vh / SCENE_H);
  return { scale, x: (vw - SCENE_W * scale) / 2, y: (vh - SCENE_H * scale) / 2 };
}

export function slotToViewport(slot: Box, { scale, x, y }: ReturnType<typeof sceneFit>): Box {
  return { x: x + slot.x * scale, y: y + slot.y * scale, w: slot.w * scale, h: slot.h * scale };
}

export function sceneOffset(board: Box, slotVp: Box): IntroStage['centerOffset'] {
  return {
    dx: slotVp.x + slotVp.w / 2 - (board.x + board.w / 2),
    dy: slotVp.y + slotVp.h / 2 - (board.y + board.h / 2),
    scale: slotVp.w / board.w,
  };
}

export function partnerNames(pill: string | null): [string, string] | null {
  if (pill === null) return null;
  const parts = pill.split('♥');
  if (parts.length !== 2) return null;
  const [first, second] = parts.map((part) => part.trim());
  if (!first || !second || [...first].length > 12 || [...second].length > 12) return null;
  return [first, second];
}
