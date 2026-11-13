import { fillRibbonSplineBuffer } from './ribbon-math';
import type { RibbonPoint } from './silk-ribbon';

/** Document-pixel rectangle (x right, y down). */
export type Rect = { x: number; y: number; w: number; h: number };
/** Where the page ribbon leaves the hero band, with its unit tangent. */
export type Join = { x: number; y: number; tx: number; ty: number };

/** The ribbon tip sits this far down the viewport: scroll as far, wrap as far. */
export const TIP_VIEWPORT_FRACTION = 0.75;

const DEPTH = 0.4;    // fold depth, in bands
const PER_SPAN = 28;  // strip samples per control span: corner folds stay smooth
const MAX_SEGMENTS = 2000;
const FIRST_CARD = 2; // control index of card 0's first point (after join and lead-in)
const MIN_ANCHOR_STEP = 24; // px of scroll at least between two reveal anchors

/**
 * One band from the hero join down the schedule. Each card is wrapped like a
 * gift corner: in over the top edge, across the top-left corner in front, out
 * past the left edge (P1→P2); behind the card to the bottom-right; out of the
 * bottom edge, across that corner in front, out past the right edge (P3→P4);
 * then behind again down to the next card.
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
  // Leave along the hero's tangent before turning toward the first card.
  push(join.x + join.tx * band * 2, (join.y + first.y - 0.6 * band) / 2);
  for (const c of cards) {
    push(c.x + 0.75 * band, c.y - 0.6 * band);              // P1 above the top edge
    push(c.x - 0.6 * band, c.y + 0.75 * band);              // P2 past the left edge
    push(c.x + c.w - 0.75 * band, c.y + c.h + 0.6 * band);  // P3 below the bottom edge
    push(c.x + c.w + 0.6 * band, c.y + c.h - 0.75 * band);  // P4 past the right edge
  }
  const last = cards[cards.length - 1];
  push(last.x + last.w + 1.4 * band, last.y + last.h + 1.5 * band);
  return pts;
}

/** Strip samples for a page path: dense enough per span that folds stay round. */
export function pageRibbonSegments(points: RibbonPoint[]): number {
  return Math.min(MAX_SEGMENTS, Math.max(1, points.length - 1) * PER_SPAN);
}

/** For each card, the arc-length fractions [TL start, TL end, BR start, BR end]
 * where the band runs in front (P1→P2 and P3→P4). Elsewhere inside a card it is behind. */
export function pageRibbonFronts(points: RibbonPoint[], cardCount: number): Array<[number, number, number, number]> {
  const n = points.length;
  if (n < 2 || cardCount < 1) return [];
  const arc = controlArc(points);
  const u = (control: number) => arc[Math.min(n - 1, control)];
  return Array.from({ length: cardCount }, (_, k) => {
    const p1 = FIRST_CARD + 4 * k;
    return [u(p1), u(p1 + 1), u(p1 + 2), u(p1 + 3)];
  });
}

/** Arc-length fraction at each control point (dense Catmull-Rom fill). */
function controlArc(points: RibbonPoint[]): Float32Array {
  const n = points.length, per = 32, segs = (n - 1) * per;
  const buf = new Float32Array((segs + 1) * 3);
  fillRibbonSplineBuffer(points, buf, segs);
  const out = new Float32Array(n);
  let run = 0;
  for (let i = 1; i <= segs; i++) {
    run += Math.hypot(buf[i * 3] - buf[i * 3 - 3], buf[i * 3 + 1] - buf[i * 3 - 2], buf[i * 3 + 2] - buf[i * 3 - 1]);
    if (i % per === 0) out[i / per] = run;
  }
  for (let k = 0; k < n; k++) out[k] = run > 1e-7 ? out[k] / run : k / (n - 1);
  return out;
}

/**
 * Arc-length fraction (0..1) revealed when the tip is at tipY. Scroll maps to the
 * band through anchors that only go down the page: the join, each card's P2 (end
 * of its top-left strap) and P3 (start of its bottom-right strap), and the exit.
 * Arc grows linearly between anchors, so the band never pops a whole span at once
 * and never drifts from the cards however many there are.
 */
export function revealAtY(points: RibbonPoint[], tipY: number): number {
  const n = points.length;
  if (n < 2 || !Number.isFinite(tipY)) return 0;
  const cards = n >= 7 && (n - 3) % 4 === 0 ? (n - 3) / 4 : 0;
  const anchors = cards
    ? [0, ...Array.from({ length: cards }, (_, k) => [FIRST_CARD + 1 + 4 * k, FIRST_CARD + 2 + 4 * k]).flat(), n - 1]
    : Array.from({ length: n }, (_, i) => i);
  const arc = controlArc(points);
  let key = points[0][1];
  if (tipY <= key) return 0;
  for (let j = 1; j < anchors.length; j++) {
    const a = anchors[j - 1], b = anchors[j];
    const next = Math.max(points[b][1], key + MIN_ANCHOR_STEP);
    if (tipY <= next) return arc[a] + (arc[b] - arc[a]) * ((tipY - key) / (next - key));
    key = next;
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
