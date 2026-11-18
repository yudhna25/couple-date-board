import type { PanelImage, SlotRect } from './manga-storyboard';

export const DIAGONAL_CUT = 10;
export type CutEdge = 'left' | 'right';

/** Project a director slot into the visible part of an object-fit: cover frame. */
export function sceneLetteringRect(
  slot: SlotRect | null,
  frame: { width: number; height: number },
  image?: PanelImage | null,
  cutEdge?: CutEdge,
) {
  const { width, height } = frame;
  if (!slot || width <= 0 || height <= 0) return null;

  const [x, y, w, h] = slot;
  const scale = image ? Math.max(width / image.w, height / image.h) : 1;
  const artWidth = image ? image.w * scale : width;
  const artHeight = image ? image.h * scale : height;
  const offsetX = image ? (width - artWidth) * image.focus[0] : 0;
  const offsetY = image ? (height - artHeight) * image.focus[1] : 0;
  // Keep the whole lettering box inside the slanted rule at every height.
  const left = Math.max(cutEdge === 'left' ? DIAGONAL_CUT : 0, offsetX + x * artWidth);
  const right = Math.min(width - (cutEdge === 'right' ? DIAGONAL_CUT : 0), offsetX + (x + w) * artWidth);
  const top = Math.max(0, offsetY + y * artHeight);
  const bottom = Math.min(height, offsetY + (y + h) * artHeight);

  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}
