export type Pt = [number, number];
export type Shape = (t: number) => Pt;

function coords([x, y]: Pt): string {
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
}

/** Double back along each thorn so a single dash draws the entire vine in order. */
export function thornPath(
  shape: Shape,
  { steps, every, len, start = 3 }: { steps: number; every: number; len: number; start?: number },
): string {
  let prev = shape(0);
  let side = 1;
  let d = `M${coords(prev)}`;
  for (let i = 1; i <= steps; i++) {
    const p = shape(i / steps);
    const point = coords(p);
    d += `L${point}`;
    if (i >= start && i % every === 0 && i < steps - 1) {
      const dx = p[0] - prev[0];
      const dy = p[1] - prev[1];
      const length = Math.hypot(dx, dy) || 1;
      const tx = dx / length;
      const ty = dy / length;
      const tip: Pt = [p[0] - ty * side * len - tx * len * 0.6, p[1] + tx * side * len - ty * len * 0.6];
      d += `L${coords(tip)}L${point}`;
      side = -side;
    }
    prev = p;
  }
  return d;
}

export const wave = (a: Pt, b: Pt, amp: number, cycles: number, phase = 0): Shape => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy) || 1;
  return (t) => {
    const s = amp * Math.sin(t * Math.PI * 2 * cycles + phase);
    return [a[0] + dx * t - (dy / length) * s, a[1] + dy * t + (dx / length) * s];
  };
};

export const arch = (cx: number, by: number, w: number, h: number): Shape => (t) => [
  cx - (w / 2) * Math.cos(Math.PI * t),
  by - h * Math.pow(Math.sin(Math.PI * t), 0.62),
];

export const circ = (cx: number, cy: number, r: number): Shape => (t) => {
  const angle = -Math.PI / 2 + t * Math.PI * 2;
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
};

export const coil = (cx: number, cy: number, r: number, turns: number, rise: number): Shape => (t) => {
  const angle = -Math.PI / 2 + t * turns * Math.PI * 2;
  const radius = r - rise * t;
  return [cx + radius * Math.cos(angle), cy + radius * 0.86 * Math.sin(angle)];
};

export const quad = (a: Pt, c: Pt, b: Pt): Shape => (t) => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
  (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
];

export const rectLoop = (w: number, h: number, inset: number): Shape => {
  const width = w - 2 * inset;
  const height = h - 2 * inset;
  const perimeter = 2 * (width + height);
  return (t) => {
    let s = t * perimeter;
    if (s < width) return [inset + s, inset];
    s -= width;
    if (s < height) return [inset + width, inset + s];
    s -= height;
    if (s < width) return [inset + width - s, inset + height];
    s -= width;
    return [inset, inset + height - s];
  };
};
