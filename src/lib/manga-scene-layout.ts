import type { PanelImage, Slot, SlotRect } from './manga-storyboard';
import type { DateStage } from '@/types/domain';

export const DIAGONAL_CUT = 10;
export const PHONE_DIAGONAL_CUT = 28;
export const CAPTION_OPENER_POSITION = [0.5, 0] as const;
const CAPTION_FOCUS_CLEARANCE = 12;
export type CutEdge = 'left' | 'right' | 'top' | 'bottom';

export function mangaStageTimes(stage: Pick<DateStage, 'startAt' | 'endAt'>) {
  const startMs = Date.parse(stage.startAt);
  const endMs = Date.parse(stage.endAt);
  return Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs ? { startMs, endMs } : null;
}

export function mangaStageProgress(times: ReturnType<typeof mangaStageTimes>, nowMs: number) {
  if (!times || !Number.isFinite(nowMs)) return 0;
  const { startMs, endMs } = times;
  return Math.max(0, Math.min(1, (nowMs - startMs) / (endMs - startMs)));
}

/** Project a director slot into the visible part of an object-fit: cover frame. */
export function sceneLetteringRect(
  slot: SlotRect | null,
  frame: { width: number; height: number },
  image?: PanelImage | null,
  cutEdge?: CutEdge,
  kind?: Slot,
  captionOpener = false,
) {
  const { width, height } = frame;
  if (!slot || width <= 0 || height <= 0) return null;

  const [x, y, w, h] = slot;
  const scale = image ? Math.max(width / image.w, height / image.h) : 1;
  const artWidth = image ? image.w * scale : width;
  const artHeight = image ? image.h * scale : height;
  const position = captionOpener ? CAPTION_OPENER_POSITION : image?.focus;
  const offsetX = position ? (width - artWidth) * position[0] : 0;
  const offsetY = position ? (height - artHeight) * position[1] : 0;
  // Keep the whole lettering box inside the slanted rule at every height.
  const left = Math.max(cutEdge === 'left' ? DIAGONAL_CUT : 0, offsetX + x * artWidth);
  const right = Math.min(width - (cutEdge === 'right' ? DIAGONAL_CUT : 0), offsetX + (x + w) * artWidth);
  const top = Math.max(cutEdge === 'top' ? PHONE_DIAGONAL_CUT : 0, offsetY + y * artHeight);
  const bottom = Math.min(height - (cutEdge === 'bottom' ? PHONE_DIAGONAL_CUT : 0), offsetY + (y + h) * artHeight);

  if (right <= left || bottom <= top) return null;
  if (captionOpener && image && kind === 'caption') {
    const focusX = offsetX + image.focus[0] * artWidth;
    const focusY = offsetY + image.focus[1] * artHeight;
    const dx = Math.max(left - focusX, 0, focusX - right);
    const dy = Math.max(top - focusY, 0, focusY - bottom);
    if (Math.hypot(dx, dy) < CAPTION_FOCUS_CLEARANCE) return null;
  }
  const rect = { x: left, y: top, width: right - left, height: bottom - top };
  if (kind === 'kakimoji' && (rect.width < 64 || rect.height < 48)) return null;
  if (kind && kind !== 'kakimoji' && rect.width < 96) return null;
  return rect;
}
