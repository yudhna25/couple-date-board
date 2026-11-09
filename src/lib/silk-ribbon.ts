import { fillRibbonSplineBuffer } from './ribbon-math';
import { contrastRatio } from './theme';
import type { SilkMaterial } from '@/worlds/types';

export type RibbonPoint = [number, number, number];
export type StripOptions = { width: number; twist: number; segments: number };

/** Pure CPU strip builder. Coordinates and width share the caller's units. */
export function buildStrip(points: RibbonPoint[], opts: StripOptions) {
  if (points.length < 2 || points.some((p) => p.some((v) => !Number.isFinite(v))) ||
      !Number.isFinite(opts.width) || opts.width <= 0 || !Number.isFinite(opts.twist) ||
      !Number.isFinite(opts.segments) || opts.segments < 1) {
    throw new Error('Invalid silk strip');
  }
  const segments = Math.min(160, Math.floor(opts.segments));
  const centers = new Float32Array((segments + 1) * 3);
  fillRibbonSplineBuffer(points, centers, segments);
  const positions = new Float32Array((segments + 1) * 6);
  const normals = new Float32Array(positions.length);
  const uvs = new Float32Array((segments + 1) * 4);
  const indices = new Uint16Array(segments * 6);
  const distances = new Float32Array(segments + 1);
  for (let i = 1; i <= segments; i++) {
    distances[i] = distances[i - 1] + Math.hypot(...[0, 1, 2].map((k) => centers[i * 3 + k] - centers[(i - 1) * 3 + k]));
  }
  let side: RibbonPoint = [0, 1, 0];
  for (let i = 0; i <= segments; i++) {
    const prev = Math.max(0, i - 1) * 3;
    const next = Math.min(segments, i + 1) * 3;
    const tangent = [0, 1, 2].map((k) => centers[next + k] - centers[prev + k]);
    let length = Math.hypot(...tangent);
    if (length < 1e-7) { tangent[0] = 1; tangent[1] = 0; tangent[2] = 0; length = 1; }
    const t = tangent.map((v) => v / length);
    // Transport the untwisted frame; avoid a global up-vector flip on vertical paths.
    let dot = side.reduce((sum, v, k) => sum + v * t[k], 0);
    let projected = side.map((v, k) => v - dot * t[k]);
    if (Math.hypot(...projected) < 1e-7) {
      side = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
      dot = side.reduce((sum, v, k) => sum + v * t[k], 0);
      projected = side.map((v, k) => v - dot * t[k]);
    }
    const magnitude = Math.hypot(...projected);
    side = projected.map((v) => v / magnitude) as RibbonPoint;
    const n = [t[1] * side[2] - t[2] * side[1], t[2] * side[0] - t[0] * side[2], t[0] * side[1] - t[1] * side[0]];
    const u = distances[segments] > 1e-7 ? distances[i] / distances[segments] : i / segments;
    const angle = u * opts.twist;
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let k = 0; k < 3; k++) {
      const offset = (side[k] * c + n[k] * s) * opts.width / 2;
      positions[i * 6 + k] = centers[i * 3 + k] - offset;
      positions[i * 6 + 3 + k] = centers[i * 3 + k] + offset;
      normals[i * 6 + k] = normals[i * 6 + 3 + k] = n[k] * c - side[k] * s;
    }
    uvs.set([u, 0, u, 1], i * 4);
    if (i < segments) {
      const a = i * 2;
      indices.set([a, a + 2, a + 1, a + 1, a + 2, a + 3], i * 6);
    }
  }
  return { positions, normals, uvs, indices };
}

/** measure() measures at 64px; a bounded, repeating tile includes a fabric-colour
 * ink halo so highlights and stripes cannot reduce printed text contrast. */
export function layoutRibbonText(text: string, measure: (text: string) => number, colors: Record<string, string>, material: SilkMaterial) {
  const candidates = [...new Set([colors['--ink'], colors['--card'], colors['--bg'], colors['--border'], ...Object.values(colors)].filter((c) => /^#[\da-f]{6}$/i.test(c)))];
  const surfaces = [colors[material.base], ...candidates];
  let ink: string | undefined, surface: string | undefined;
  for (const background of surfaces) {
    ink = candidates.find((c) => contrastRatio(c, background) >= 4.5);
    if (ink) { surface = background; break; }
  }
  if (!ink || !surface) throw new Error('Silk palette has no readable ink pair');
  const padding = 48;
  const measured = Math.max(1, measure(text));
  const fontSize = Math.min(64, 64 * (2048 - padding * 2) / measured);
  const textWidth = measured * fontSize / 64;
  const width = Math.min(2048, 2 ** Math.ceil(Math.log2(textWidth + padding * 2)));
  return { width, height: 128, fontSize, padding, textWidth, ink, surface };
}
