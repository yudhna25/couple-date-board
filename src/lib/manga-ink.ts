const TAU = Math.PI * 2;
const MAX_SIZE = 16_384;
const MAX_LINES = 512;
const MAX_DOTS = 6500;

type Point = readonly [x: number, y: number];
type Seeded = { seed?: number };

function rng(seed = 0) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function bounded(value: number | undefined, fallback: number, min: number, max: number): number {
  return value === undefined || !Number.isFinite(value) ? fallback : Math.min(max, Math.max(min, value));
}

function drawable(w: number, h: number): boolean {
  return w > 0 && h > 0 && w <= MAX_SIZE && h <= MAX_SIZE;
}

const xy = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

export type FocusOptions = Seeded & {
  /** Centre and ellipse radii, as fractions of the box. */
  cx?: number; cy?: number; rx?: number; ry?: number;
  n?: number; wmin?: number; wmax?: number; jit?: number;
};

/** 集中線 tapered wedges with an elliptical clearing for the subject. */
export function focusLines(w: number, h: number, options: FocusOptions = {}): string {
  if (!drawable(w, h)) return '';
  const r = rng(options.seed);
  const cx = w * bounded(options.cx, 0.5, 0, 1), cy = h * bounded(options.cy, 0.3, 0, 1);
  const rx = Math.max(0.25, w * bounded(options.rx, 0.43, 0, 1));
  const ry = Math.max(0.25, h * bounded(options.ry, 0.22, 0, 1));
  const n = Math.floor(bounded(options.n, 340, 0, MAX_LINES));
  const wmin = bounded(options.wmin, 0.5, 0, 32);
  const wmax = Math.max(wmin, bounded(options.wmax, 5, 0, 32));
  const jitter = bounded(options.jit, 0.5, 0, 4);
  const reach = Math.hypot(w, h);
  let d = '';
  for (let i = 0; i < n; i++) {
    const angle = r() * TAU, c = Math.cos(angle), s = Math.sin(angle);
    // Keep all three vertices beyond the ellipse tangent, even after coordinate rounding.
    const guard = 0.15 * Math.hypot(c / rx, s / ry);
    const tip = 1 + guard + r() ** 1.6 * jitter;
    const halfWidth = wmin + r() ** 2.2 * (wmax - wmin);
    const base = Math.max(reach, (tip + Math.abs(s * c * halfWidth * (1 / ry - 1 / rx))) / (c * c / rx + s * s / ry));
    const x = cx + c * base, y = cy + s * base;
    d += `M${xy(cx + c * rx * tip, cy + s * ry * tip)}L${xy(x - s * halfWidth, y + c * halfWidth)}L${xy(x + s * halfWidth, y - c * halfWidth)}Z`;
  }
  return d;
}

export type FlowOptions = Seeded & { n?: number };

/** 流線 horizontal pen strokes with tapered ends. */
export function flowLines(w: number, h: number, options: FlowOptions = {}): string {
  if (!drawable(w, h)) return '';
  const r = rng(options.seed), n = Math.floor(bounded(options.n, 64, 0, MAX_LINES));
  let d = '';
  for (let i = 0; i < n; i++) {
    const y = r() * h, length = w * (0.25 + r() * 0.55), start = r() * w * 0.75;
    const end = start + length, mid = (start + end) / 2, halfWidth = 0.35 + r() ** 2 * 1.8;
    d += `M${xy(start, y)}Q${xy(mid, y - halfWidth)} ${xy(end, y)}Q${xy(mid, y + halfWidth)} ${xy(start, y)}Z`;
  }
  return d;
}

export type UniOptions = Seeded & {
  /** Centre and radius in CSS pixels. */
  cx?: number; cy?: number; radius?: number; n?: number;
};

/** ウニフラ spikes radiating from a paper core. */
export function uniFlash(w: number, h: number, options: UniOptions = {}) {
  if (!drawable(w, h)) return { core: null, rays: '' };
  const r = rng(options.seed), n = Math.floor(bounded(options.n, 280, 0, MAX_LINES));
  const cx = bounded(options.cx, w / 2, 0, w), cy = bounded(options.cy, h / 2, 0, h);
  const radius = bounded(options.radius, Math.min(w, h) * 0.24, 0, Math.max(w, h));
  if (radius === 0) return { core: null, rays: '' };
  let rays = '';
  for (let i = 0; i < n; i++) {
    const angle = r() * TAU, c = Math.cos(angle), s = Math.sin(angle);
    const start = radius * (0.9 + r() * 0.22), length = radius * (0.3 + r() ** 1.8 * 1.15);
    const halfWidth = 0.7 + r() * 1.7;
    const x = cx + c * start, y = cy + s * start;
    rays += `M${xy(x - s * halfWidth, y + c * halfWidth)}L${xy(x + c * length, y + s * length)}L${xy(x + s * halfWidth, y - c * halfWidth)}Z`;
  }
  return { core: { cx, cy, r: radius * 0.96 }, rays };
}

export type ToneOptions = Seeded & {
  pitch?: number; value?: number; gradient?: 'flat' | 'bottom' | 'left' | 'seeded-edge';
  /** Starting fraction for a bottom gradient. */
  from?: number;
};

type DotPath = { d: string; radius: number };

/** A 45° screen. Group equally sized dots into paths with round, zero-length strokes. */
export function dotTone(w: number, h: number, options: ToneOptions = {}): DotPath[] {
  if (!drawable(w, h)) return [];
  const value = bounded(options.value, 0.6, 0, 1);
  const from = options.gradient === 'bottom' ? bounded(options.from, 0.55, 0, 1) : 0;
  if (value === 0 || from === 1) return [];

  const height = h * (1 - from);
  // Grow the pitch on large screens to stay within the SVG path budget.
  const pitch = Math.max(bounded(options.pitch, 4.2, 2, 32), Math.sqrt(w * height / 5800), w / 1000, height / 1000);
  const step = pitch * Math.SQRT1_2;
  const maxRadius = pitch * 0.56;
  const radiusStep = Math.max(0.01, maxRadius / 192);
  const r = rng(options.seed), phaseX = r() * step * 2, phaseY = r() * step;
  const edge = (options.seed ?? 0) & 3; // Top, right, bottom, left.
  const paths = new Map<number, string>();
  let dots = 0;
  for (let row = -1; row * step + phaseY <= height + pitch && dots < MAX_DOTS; row++) {
    const y = h * from + row * step + phaseY;
    const offset = row % 2 === 0 ? 0 : step;
    for (let x = phaseX + offset - 4 * step; x <= w + pitch && dots < MAX_DOTS; x += 2 * step) {
      let gradient = options.gradient === 'bottom' ? (y - h * from) / height : options.gradient === 'left' ? 1 - x / w : 1;
      if (options.gradient === 'seeded-edge') {
        const axis = edge % 2 === 0 ? y / h : x / w;
        const inward = edge === 0 || edge === 3 ? axis : 1 - axis;
        gradient = 1 - inward / 0.75;
      }
      const density = value * Math.min(1, gradient);
      if (density <= 0) continue;
      const steps = Math.max(1, Math.round(maxRadius * Math.sqrt(density) / radiusStep));
      const radius = Number((steps * radiusStep).toFixed(2));
      paths.set(radius, (paths.get(radius) ?? '') + `M${xy(x, y)}h0`);
      dots++;
    }
  }
  return Array.from(paths, ([radius, d]) => ({ d, radius }));
}

export type BurstOptions = Seeded & { n?: number; inner?: number; pad?: number };

/** ギザギザ serrated stamps and shouting balloons. */
export function burstPath(w: number, h: number, options: BurstOptions = {}): string {
  if (!drawable(w, h)) return '';
  const r = rng(options.seed), n = 2 * Math.floor(bounded(options.n, 16, 3, 64));
  const cx = w / 2, cy = h / 2;
  const inset = Math.min(bounded(options.pad, 2, 0, 32), cx * 0.8, cy * 0.8);
  const inner = bounded(options.inner, 0.78, 0.1, 0.9);
  let d = '';
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * TAU + (r() - 0.5) * Math.min(0.12, TAU / n);
    const scale = i % 2 ? inner + r() * 0.05 : 1 - r() * 0.08;
    d += `${i === 0 ? 'M' : 'L'}${xy(cx + Math.cos(angle) * (cx - inset) * scale, cy + Math.sin(angle) * (cy - inset) * scale)}`;
  }
  return d + 'Z';
}

export type BalloonOptions = Seeded & { tail?: Point; curveHeight?: number };

function tailPoint(w: number, h: number, tail?: Point): Point {
  return [
    bounded(tail?.[0], w / 2, -MAX_SIZE, MAX_SIZE * 2),
    bounded(tail?.[1], h + 20, -MAX_SIZE, MAX_SIZE * 2),
  ];
}

/** Stretch in the middle so paragraph and checklist corners stay on paper. */
function balloonY(offset: number, h: number, curveHeight: number) {
  return curveHeight / 2 + offset + (offset > 0 ? h - curveHeight : 0);
}

/** Inked ellipse with a curved tail to a point in its local coordinates. */
export function roundBalloonPath(w: number, h: number, options: BalloonOptions = {}): string {
  if (!drawable(w, h)) return '';
  const r = rng(options.seed), cx = w / 2;
  const curveHeight = bounded(options.curveHeight, h, Math.min(h, 12), h);
  const rx = Math.max(cx - 2, cx / 2), ry = Math.max(curveHeight / 2 - 2, curveHeight / 4);
  const [tx, ty] = tailPoint(w, h, options.tail);
  const angle = Math.atan2((ty - h / 2) / Math.max(h / 2 - 2, h / 4), (tx - cx) / rx), gap = 0.2;
  const points: Point[] = [];
  for (let i = 0; i <= 72; i++) {
    const a = angle + gap + (i / 72) * (TAU - 2 * gap);
    const wobble = 1 + Math.sin(i * 0.9 + r()) * 0.008;
    points.push([cx + Math.cos(a) * rx * wobble, balloonY(Math.sin(a) * ry * wobble, h, curveHeight)]);
  }
  const [ax, ay] = points[72], [bx, by] = points[0];
  const mx = (ax + bx) / 2, my = (ay + by) / 2;
  const outline = points.map(([x, y]) => xy(x, y)).join('L');
  return `M${outline}Q${xy(mx + (tx - mx) * 0.35, my + (ty - my) * 0.35 + 6)} ${xy(tx, ty)}Q${xy(mx + (tx - mx) * 0.45 - 4, my + (ty - my) * 0.4)} ${xy(bx, by)}Z`;
}

export function cloudBalloon(w: number, h: number, options: BalloonOptions = {}) {
  if (!drawable(w, h)) return { d: '', bubbles: [] };
  const r = rng(options.seed), cx = w / 2;
  const curveHeight = bounded(options.curveHeight, h, Math.min(h, 12), h);
  const rx = Math.max(cx - 6, cx / 2), ry = Math.max(curveHeight / 2 - 6, curveHeight / 4);
  let d = `M${xy(cx + rx, curveHeight / 2)}`;
  for (let i = 1; i <= 11; i++) {
    const a = (i / 11) * TAU, mid = ((i - 0.5) / 11) * TAU;
    const bulge = 1.2 + r() * 0.12;
    d += `Q${xy(cx + Math.cos(mid) * rx * bulge, balloonY(Math.sin(mid) * ry * bulge, h, curveHeight))} ${xy(cx + Math.cos(a) * rx, balloonY(Math.sin(a) * ry, h, curveHeight))}`;
  }
  const [tx, ty] = tailPoint(w, h, options.tail);
  const cy = ty < h / 2 ? curveHeight / 2 : h - curveHeight / 2;
  const bubbles = [[0.66, 4.6], [0.95, 2.8]].map(([t, radius]) => ({
    cx: cx + (tx - cx) * t, cy: cy + (ty - cy) * t, r: radius,
  }));
  return { d: d + 'Z', bubbles };
}

export type SparkleOptions = Seeded & { points?: readonly (readonly [x: number, y: number, radius: number])[] };

/** キラッ concave four-point stars. */
export function sparkles(w: number, h: number, options: SparkleOptions = {}): string {
  if (!drawable(w, h)) return '';
  const r = rng(options.seed);
  const points = options.points?.slice(0, 64) ?? Array.from({ length: 4 }, () =>
    [w * (0.08 + r() * 0.84), h * (0.08 + r() * 0.84), 6 + r() * 12] as const);
  return points.map(([px, py, size]) => {
    const x = bounded(px, w / 2, -w, 2 * w), y = bounded(py, h / 2, -h, 2 * h);
    const radius = bounded(size, 8, 0, Math.max(w, h)), center = xy(x, y), top = xy(x, y - radius);
    return `M${top}Q${center} ${xy(x + radius * 0.62, y)}Q${center} ${xy(x, y + radius)}Q${center} ${xy(x - radius * 0.62, y)}Q${center} ${top}Z`;
  }).join('');
}

export const BOARD_GROMMET_X = 34;

export function boardGrommets(w: number, h: number): [Point, Point] {
  const x = Math.min(BOARD_GROMMET_X, w / 4), y = Math.min(22, h / 2);
  return [[x, y], [w - x, y]];
}

export function boardFx(w: number, h: number, { seed }: Seeded = {}) {
  const shadow = { x: 14, y: 18, dots: dotTone(w, h, { pitch: 3.6, value: 0.6, seed }) };
  if (!drawable(w, h)) return { shadow, thickness: '', grommets: [], inset: 0 };
  const t = 7;
  return {
    shadow,
    thickness: `M${w} 0L${w + t} ${t}L${w + t} ${h + t}L${t} ${h + t}L0 ${h}Z`,
    inset: Math.min(7, w / 4, h / 4),
    grommets: boardGrommets(w, h),
  };
}

/** Board origin in the page, with a top-centre pivot and angle in degrees. */
export type BoardPosition = { x?: number; y?: number; angle?: number };

function boardTransform(w: number, position: BoardPosition) {
  const hx = bounded(position.x, 0, -MAX_SIZE, MAX_SIZE) + w / 2;
  const hy = bounded(position.y, 0, -MAX_SIZE, MAX_SIZE);
  const degrees = position.angle ?? 0;
  const angle = (Number.isFinite(degrees) ? degrees % 360 : 0) * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  const rotate = (x: number, y: number): Point => [hx + (x - w / 2) * c - y * s, hy + (x - w / 2) * s + y * c];
  return { hx, hy, rotate };
}

/** 揺れ線 three pen strokes arcing around each bottom corner's swing. */
export function swingArcs(w: number, h: number, position: BoardPosition = {}): string {
  if (!drawable(w, h)) return '';
  const { hx, hy, rotate } = boardTransform(w, position);
  return [rotate(0, h + 4), rotate(w + 6, h + 4)].map(([x, y], i) => {
    const angle = Math.atan2(y - hy, x - hx), radius = Math.hypot(x - hx, y - hy);
    const direction = i === 0 ? 1 : -1;
    return [-22, -6, 10].map((offset, k) => {
      const r = radius + offset;
      if (r < 1) return '';
      const start = angle + direction * (0.03 + k * 0.006), end = start + direction * (0.13 - k * 0.028);
      const at = (a: number) => xy(hx + r * Math.cos(a), hy + r * Math.sin(a));
      return `M${at(start)}A${xy(r, r)} 0 0 ${1 - i} ${at(end)}`;
    }).join('');
  }).join('');
}

type HangingBoard = BoardPosition & { w: number; h: number; main?: boolean };

/** Ropes and nails for the page overlay. Swing arcs are included for main boards. */
export function hangBoards(boards: readonly HangingBoard[], railY = 50) {
  const y = bounded(railY, 50, -MAX_SIZE, MAX_SIZE);
  const nails: Point[] = [];
  let strings = '', swing = '';
  for (const board of boards.slice(0, 64)) {
    if (!drawable(board.w, board.h)) continue;
    const { rotate } = boardTransform(board.w, board);
    boardGrommets(board.w, board.h).forEach(([gx, gy], i) => {
      const [x, eyeY] = rotate(gx, gy), nailX = x + (i ? -5 : 5);
      nails.push([nailX, y]);
      strings += `M${xy(nailX, y)}Q${xy((nailX + x) / 2 + (i ? 2 : -2), (y + eyeY) / 2)} ${xy(x, eyeY)}`;
    });
    if (board.main) swing += swingArcs(board.w, board.h, board);
  }
  return { nails, strings, swing };
}
