import { fillRibbonSplineBuffer } from './ribbon-math';
import type { RibbonPoint } from './silk-ribbon';

/** Document-pixel rectangle (x right, y down). */
export type Rect = { x: number; y: number; w: number; h: number };
/** Where the page ribbon leaves the hero band, with its unit tangent. */
export type Join = { x: number; y: number; tx: number; ty: number };

/** The ribbon tip sits this far down the viewport: scroll as far, wrap as far. */
export const TIP_VIEWPORT_FRACTION = 0.75;

const ZONE = 1.8;     // corner zone side, in bands
const DEPTH = 0.4;    // fold depth, in bands

/** The two squares where the band shows in front of a card: its top-left and
 * bottom-right corners. Everywhere else inside the card the band runs behind. */
export function cornerZones(card: Rect, band: number): [Rect, Rect] {
  const s = ZONE * band;
  return [
    { x: card.x, y: card.y, w: s, h: s },
    { x: card.x + card.w - s, y: card.y + card.h - s, w: s, h: s },
  ];
}

/**
 * One band from the hero join down the schedule. Each card: over the top-left
 * corner, behind the card on the diagonal, back over the bottom-right corner.
 * When two cards sit closer than the corner reach (1.8 bands), the outer exit
 * and entry would make the band climb back up, so one crossing point mid-gap
 * replaces them: the band tucks behind through the gap instead.
 */
export function pageRibbonPath(input: { join: Join; cards: Rect[]; band: number; pageW: number }): RibbonPoint[] {
  const { join, cards, band } = input;
  const pts: RibbonPoint[] = [[join.x, join.y, 0]];
  let fold = 1;
  const push = (x: number, y: number) => { pts.push([x, y, fold * DEPTH * band]); fold = -fold; };

  if (cards.length === 0) {
    push(join.x + join.tx * band * 2, join.y + Math.abs(join.ty) * band * 2 + band);
    push(join.x + join.tx * band * 2, join.y + band * 6);
    return pts;
  }

  const first = cards[0];
  const entryY = first.y - 0.9 * band;
  // Leave along the hero's tangent before turning toward the first card.
  push(join.x + join.tx * band * 2, (join.y + entryY) / 2);
  push(first.x - 0.6 * band, entryY);

  cards.forEach((c, i) => {
    push(c.x + 0.9 * band, c.y + 0.6 * band);
    push(c.x + c.w - 0.9 * band, c.y + c.h - 0.6 * band);
    const next = cards[i + 1];
    if (!next) {
      push(c.x + c.w + 0.6 * band, c.y + c.h + 0.9 * band);
      push(c.x + c.w + 1.4 * band, c.y + c.h + 2.2 * band);
      return;
    }
    const gap = next.y - (c.y + c.h);
    if (gap < ZONE * band) {
      push((c.x + c.w / 2 + next.x + next.w / 2) / 2, c.y + c.h + gap / 2);
    } else {
      push(c.x + c.w + 0.6 * band, c.y + c.h + 0.9 * band);
      push(next.x - 0.6 * band, next.y - 0.9 * band);
    }
  });
  return pts;
}

const SEGMENTS = 160;
const centers = new Float32Array((SEGMENTS + 1) * 3);

/** Arc-length fraction (0..1) where the band's centreline first reaches tipY. */
export function revealAtY(points: RibbonPoint[], tipY: number): number {
  if (points.length < 2 || !Number.isFinite(tipY)) return 0;
  fillRibbonSplineBuffer(points, centers, SEGMENTS);
  if (tipY <= centers[1]) return 0;
  let total = 0;
  for (let i = 1; i <= SEGMENTS; i++) total += Math.hypot(centers[i * 3] - centers[i * 3 - 3], centers[i * 3 + 1] - centers[i * 3 - 2], centers[i * 3 + 2] - centers[i * 3 - 1]);
  if (total <= 1e-7) return 1;
  let run = 0;
  for (let i = 1; i <= SEGMENTS; i++) {
    const y0 = centers[i * 3 - 2], y1 = centers[i * 3 + 1];
    const len = Math.hypot(centers[i * 3] - centers[i * 3 - 3], y1 - y0, centers[i * 3 + 2] - centers[i * 3 - 1]);
    if (y1 >= tipY) {
      const t = y1 > y0 ? Math.max(0, Math.min(1, (tipY - y0) / (y1 - y0))) : 1;
      return Math.min(1, (run + len * t) / total);
    }
    run += len;
  }
  return 1;
}

/** The hero path is in viewport px; its point 0 is the join and the tangent
 * points away from the hero band (from point 1 toward point 0). */
export function joinFromHeroPath(path: RibbonPoint[], scrollX: number, scrollY: number): Join | null {
  if (path.length < 2) return null;
  const [x0, y0] = path[0], [x1, y1] = path[1];
  const dx = x0 - x1, dy = y0 - y1, d = Math.hypot(dx, dy);
  if (!(d > 1e-7)) return null;
  return { x: x0 + scrollX, y: y0 + scrollY, tx: dx / d, ty: dy / d };
}
