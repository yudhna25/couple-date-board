/**
 * Zero-allocation Catmull-Rom 3D spline writer & custom GLSL shaders for Designathon-style 3D Ribbons.
 */

function catmullRomScalar(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number
): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function fillRibbonSplineBuffer(
  controlPoints: Array<[number, number, number]>,
  targetBuffer: Float32Array,
  segments: number
): void {
  const n = controlPoints.length;
  if (n < 2) return;

  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) * (n - 1);
    const segIdx = Math.min(Math.floor(u), n - 2);
    const localT = u - segIdx;

    const p0 = controlPoints[Math.max(0, segIdx - 1)];
    const p1 = controlPoints[segIdx];
    const p2 = controlPoints[Math.min(n - 1, segIdx + 1)];
    const p3 = controlPoints[Math.min(n - 1, segIdx + 2)];

    const outOffset = i * 3;
    if (outOffset + 2 < targetBuffer.length) {
      targetBuffer[outOffset] = catmullRomScalar(p0[0], p1[0], p2[0], p3[0], localT);
      targetBuffer[outOffset + 1] = catmullRomScalar(p0[1], p1[1], p2[1], p3[1], localT);
      targetBuffer[outOffset + 2] = catmullRomScalar(p0[2], p1[2], p2[2], p3[2], localT);
    }
  }
}

export const RIBBON_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vShade;

  void main() {
    vUv = uv;
    float phi = uv.x * 6.2831853 * 1.5 - uTime * 2.2;
    float waveY = sin(phi) * 10.0;
    float waveZ = cos(phi) * 14.0;
    vShade = 0.72 + 0.28 * cos(phi);

    vec3 displaced = position + vec3(0.0, waveY, waveZ);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

export const RIBBON_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uCut;
  varying vec2 vUv;
  varying float vShade;

  void main() {
    if (vUv.x > 1.0 - uCut) {
      discard;
    }
    vec3 litColor = uColor * vShade;
    gl_FragColor = vec4(litColor, 0.94);
  }
`;

/**
 * Converts a Catmull-Rom spline through 2D points into an SVG cubic-bezier path.
 * Used by the SVG ribbon so the drawn curve is exactly the spline the physics drives.
 */
export function catmullRomToSvgPath(points: ReadonlyArray<readonly [number, number, ...number[]]>): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M${points[0][0]},${points[0][1]}`;
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(n - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/**
 * Control points for a ribbon that crosses a W×H box edge to edge, rising left→right.
 * Drawn in real pixels (never a stretched viewBox) so the text on it keeps its proportions.
 * The rise is capped by width, so narrow phones get a gentle slope instead of a steep slash.
 */
interface RibbonPointOptions {
  centerY?: number;
  /** Total climb from the left end to the right end; defaults to a width-capped slope. */
  rise?: number;
  /** Pins point 0 (the left end) on screen; the page ribbon joins the hero here. */
  startAt?: { x: number; y: number };
  lead?: { x: number; y: number };
  wave?: (k: number) => number;
}
const RIBBON_FRACTIONS = [-0.06, 0.22, 0.5, 0.78, 1.06];

export function ribbonPoints(W: number, H: number, opts?: RibbonPointOptions): Array<[number, number]>;
export function ribbonPoints<T extends [number, number] | [number, number, number]>(
  W: number, H: number, opts: RibbonPointOptions, target: T[]
): T[];
/** Supply five existing tuples to fill x/y without allocations; z is retained. */
export function ribbonPoints(
  W: number,
  H: number,
  opts: RibbonPointOptions = {},
  target: Array<[number, number] | [number, number, number]> = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]
): Array<[number, number] | [number, number, number]> {
  const yc = opts.centerY ?? H * 0.62;
  const rise = opts.rise ?? Math.min(H * 0.42, W * 0.22);
  const leadX = opts.lead?.x ?? 0, leadY = opts.lead?.y ?? 0;
  for (let i = 0; i < RIBBON_FRACTIONS.length; i++) {
    const f = RIBBON_FRACTIONS[i];
    const pull = i === 2 ? 0.55 : i === 1 || i === 3 ? 0.2 : 0;
    target[i][0] = f * W + leadX * pull;
    target[i][1] = yc + rise * (0.5 - f) + leadY * pull + (i === 0 || i === 4 ? 0 : opts.wave?.(i) ?? 0);
  }
  if (opts.startAt) { target[0][0] = opts.startAt.x; target[0][1] = opts.startAt.y; }
  return target;
}
