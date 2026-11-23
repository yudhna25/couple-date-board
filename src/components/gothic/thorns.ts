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

const MAX_SVG_THORN_CACHE = 64;
const MAX_WAVE_THORN_CACHE = 128;
const svgThornCache = new Map<string, string>();
const waveThornCache = new Map<string, string>();

function setBounded(cache: Map<string, string>, key: string, value: string, max: number): string {
  if (cache.size >= max) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
  return value;
}

export function clearThornCaches(): void {
  svgThornCache.clear();
  waveThornCache.clear();
}

/**
 * Sample an SVG path once and build both velvet border thorn paths, cached by path string + width.
 * Replaces 6x getPointAtLength calls per step with a single centerline pass on miss and 0 calls on hit.
 */
export function sampleSvgThorns(
  geom: { getTotalLength(): number; getPointAtLength(distance: number): { x: number; y: number } },
  pathD: string,
  ribbonWidth: number,
): string {
  const key = `${pathD}|${ribbonWidth}`;
  const cached = svgThornCache.get(key);
  if (cached !== undefined) return cached;

  const length = geom.getTotalLength();
  if (length <= 0) return setBounded(svgThornCache, key, '', MAX_SVG_THORN_CACHE);

  const steps = Math.max(1, Math.ceil(length / (ribbonWidth * 0.13)));
  const count = steps + 1;
  const px = new Float64Array(count);
  const py = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const pt = geom.getPointAtLength((i / steps) * length);
    px[i] = pt.x;
    py[i] = pt.y;
  }

  const nx = new Float64Array(count);
  const ny = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const prev = i > 0 ? i - 1 : 0;
    const next = i < steps ? i + 1 : steps;
    const dx = px[next] - px[prev];
    const dy = py[next] - py[prev];
    const len = Math.hypot(dx, dy) || 1;
    nx[i] = -dy / len;
    ny[i] = dx / len;
  }

  const stepLen = length / steps;
  const thornLen = ribbonWidth * 0.057;
  const result = [-1, 1]
    .map((side) => {
      let idx = 0;
      return thornPath(
        () => {
          const i = idx++;
          const at = i * stepLen;
          const offset = side * ribbonWidth * (0.33 + 0.027 * Math.sin((at / ribbonWidth) * 8.25));
          return [px[i] + nx[i] * offset, py[i] + ny[i] * offset];
        },
        { steps, every: 2, len: thornLen },
      );
    })
    .join(' ');

  return setBounded(svgThornCache, key, result, MAX_SVG_THORN_CACHE);
}

/** Cached thornPath(wave(...)) keyed by rounded endpoints and wave/thorn options. */
export function cachedThornWave(
  a: Pt,
  b: Pt,
  amp: number,
  cycles: number,
  phase: number,
  opts: { steps: number; every: number; len: number; start?: number },
): string {
  const key = `${a[0].toFixed(1)},${a[1].toFixed(1)}|${b[0].toFixed(1)},${b[1].toFixed(1)}|${amp}|${cycles}|${phase}|${opts.steps}|${opts.every}|${opts.len}|${opts.start ?? 3}`;
  const cached = waveThornCache.get(key);
  if (cached !== undefined) return cached;
  return setBounded(waveThornCache, key, thornPath(wave(a, b, amp, cycles, phase), opts), MAX_WAVE_THORN_CACHE);
}
