export const INTRO_RIBBON_PARTS = ['entry', 'back', 'wrap', 'tail'] as const;
export type IntroRibbonPart = typeof INTRO_RIBBON_PARTS[number];

type Point = readonly [number, number];
interface Cubic { start: Point; a: Point; b: Point; end: Point }
const point = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;
const path = ({ start, a, b, end }: Cubic) => `M ${point(start)} C ${point(a)}, ${point(b)}, ${point(end)}`;

/** One continuous length of fabric. The occluded section never changes thickness or material. */
export function introRibbonGeometry(viewportWidth: number, board: { left: number; top: number; width: number; height: number }) {
  const { left: l, top: t, width: w, height: h } = board;
  const r = l + w, b = t + h;
  const turn = Math.min(48, viewportWidth * .075);
  const foldY = b - 54;
  const bend = Math.max(18, Math.min(40, h * .44 - 54));
  const start: Point = [l - turn, foldY];
  const end: Point = [r + turn, foldY];
  const curves: Record<IntroRibbonPart, Cubic> = {
    entry: { start: [-90, b - 52], a: [l - 160, b - 82], b: [start[0], foldY + bend], end: start },
    back: { start, a: [start[0], foldY - bend], b: [end[0], foldY - bend], end },
    wrap: { start: end, a: [end[0], foldY + bend], b: [start[0], foldY + bend], end: start },
    tail: { start, a: [start[0], foldY - bend], b: [r, b + 150], end: [viewportWidth + 90, b + 28] },
  };
  return Object.fromEntries(INTRO_RIBBON_PARTS.map(key => {
    const c = curves[key];
    // The front wrap travels right to left; its printed words must still read left to right.
    const text = key === 'wrap' ? path({ start: c.end, a: c.b, b: c.a, end: c.start }) : path(c);
    return [key, { route: path(c), text }];
  })) as Record<IntroRibbonPart, { route: string; text: string }>;
}
