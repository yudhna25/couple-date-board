import { fillRibbonSplineBuffer } from './ribbon-math';
import { contrastRatio } from './theme';
import type { SilkMaterial } from '@/worlds/types';

export type RibbonPoint = [number, number, number];
/** tieStart: hold the wave flex at 0 at u = 0 so a joined band meets it flat.
 * twist: linear roll over the length (radians). wave: peak of a bounded,
 * travelling silk flex (radians, keep < π/2) — the band narrows and swells
 * but never turns its back, so the print stays readable. phase drives both. */
export type StripOptions = { width: number; twist: number; segments: number; phase?: number; wave?: number; tieStart?: boolean; maxSegments?: number };

export function isValidRibbonPath(points: RibbonPoint[]) {
  if (points.length < 2) return false;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2])) return false;
  }
  return true;
}

export interface StripBuffers {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  screenDirections: Float32Array;
  screenSideDirections: Float32Array;
  indices: Uint16Array;
  centers: Float32Array;
  distances: Float32Array;
  totalLength: number;
}

/** Write a strip and arc length without allocations when the segment count is
 * unchanged. The returned buffers also own the spline/frame scratch space. */
export function fillStrip(points: RibbonPoint[], opts: StripOptions, target?: StripBuffers): StripBuffers {
  if (!isValidRibbonPath(points) ||
      !Number.isFinite(opts.width) || opts.width <= 0 || !Number.isFinite(opts.twist) ||
      !Number.isFinite(opts.segments) || opts.segments < 1 || !Number.isFinite(opts.phase ?? 0)) {
    throw new Error('Invalid silk strip');
  }
  const segments = Math.min(opts.maxSegments ?? 160, Math.floor(opts.segments));
  if (!target || target.indices.length !== segments * 6) {
    target = {
      positions: new Float32Array((segments + 1) * 6),
      normals: new Float32Array((segments + 1) * 6),
      uvs: new Float32Array((segments + 1) * 4),
      screenDirections: new Float32Array((segments + 1) * 2),
      screenSideDirections: new Float32Array((segments + 1) * 2),
      indices: new Uint16Array(segments * 6),
      centers: new Float32Array((segments + 1) * 3),
      distances: new Float32Array(segments + 1),
      totalLength: 0,
    };
    for (let i = 0; i < segments; i++) {
      const a = i * 2, offset = i * 6;
      target.indices[offset] = a; target.indices[offset + 1] = a + 2; target.indices[offset + 2] = a + 1;
      target.indices[offset + 3] = a + 1; target.indices[offset + 4] = a + 2; target.indices[offset + 5] = a + 3;
    }
  }
  const { centers, positions, normals, uvs, screenDirections, screenSideDirections, distances } = target;
  fillRibbonSplineBuffer(points, centers, segments);
  for (let i = 1; i <= segments; i++) {
    const at = i * 3, prev = at - 3;
    distances[i] = distances[i - 1] + Math.hypot(centers[at] - centers[prev], centers[at + 1] - centers[prev + 1], centers[at + 2] - centers[prev + 2]);
  }
  target.totalLength = distances[segments];
  const wave = Number.isFinite(opts.wave) ? Math.max(0, opts.wave!) : 0;
  // About one full flex every 18 band-widths, at least most of one per ribbon.
  const waveCycles = Math.max(0.8, target.totalLength / (opts.width * 18));
  let sx = 0, sy = 1, sz = 0;
  for (let i = 0; i <= segments; i++) {
    const prev = Math.max(0, i - 1) * 3;
    const next = Math.min(segments, i + 1) * 3;
    let tx = centers[next] - centers[prev], ty = centers[next + 1] - centers[prev + 1], tz = centers[next + 2] - centers[prev + 2];
    // The orthographic camera preserves screen x (only model y is reflected).
    // Keep the projected cosine, rather than a hard sign, to fade print before
    // its reading direction switches at a near-vertical turnaround.
    const projectedLength = Math.hypot(tx, ty);
    screenDirections[i * 2] = screenDirections[i * 2 + 1] = projectedLength > 1e-7 ? tx / projectedLength : 0;
    let length = Math.hypot(tx, ty, tz);
    if (length < 1e-7) { tx = 1; ty = 0; tz = 0; length = 1; }
    tx /= length; ty /= length; tz /= length;
    // Transport the untwisted frame; avoid a global up-vector flip on vertical paths.
    let dot = sx * tx + sy * ty + sz * tz;
    let px = sx - dot * tx, py = sy - dot * ty, pz = sz - dot * tz;
    if (Math.hypot(px, py, pz) < 1e-7) {
      sx = 0; sy = Math.abs(ty) < 0.9 ? 1 : 0; sz = sy ? 0 : 1;
      dot = sx * tx + sy * ty + sz * tz;
      px = sx - dot * tx; py = sy - dot * ty; pz = sz - dot * tz;
    }
    const magnitude = Math.hypot(px, py, pz);
    sx = px / magnitude; sy = py / magnitude; sz = pz / magnitude;
    const nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx;
    const u = distances[segments] > 1e-7 ? distances[i] / distances[segments] : i / segments;
    const phase = opts.phase ?? 0;
    let angle = u * opts.twist;
    if (wave > 0) {
      const k = 2 * Math.PI * waveCycles * u;
      // tieStart: flat at u = 0 (the join), full flex by 6 % of the length.
      const tie = opts.tieStart ? Math.min(1, u / 0.06) : 1;
      angle += tie * wave * (0.79 * Math.sin(k - phase) + 0.21 * Math.sin(k * 2.35 + 2 * phase));
    } else {
      angle += phase;
    }
    const c = Math.cos(angle), s = Math.sin(angle);
    // +v follows the twisted side, not the transported untwisted frame. After
    // the model/camera reflections, its y is CSS y: negative points screen-up.
    // Retain its projected cosine so print fades before the vertical flip.
    const sideX = sx * c + nx * s, sideY = sy * c + ny * s;
    const projectedSideLength = Math.hypot(sideX, sideY);
    screenSideDirections[i * 2] = screenSideDirections[i * 2 + 1] = projectedSideLength > 1e-7 ? sideY / projectedSideLength : 0;
    for (let k = 0; k < 3; k++) {
      const side = k === 0 ? sx : k === 1 ? sy : sz;
      const normal = k === 0 ? nx : k === 1 ? ny : nz;
      const offset = (side * c + normal * s) * opts.width / 2;
      positions[i * 6 + k] = centers[i * 3 + k] - offset;
      positions[i * 6 + 3 + k] = centers[i * 3 + k] + offset;
      normals[i * 6 + k] = normals[i * 6 + 3 + k] = normal * c - side * s;
    }
    uvs[i * 4] = u; uvs[i * 4 + 1] = 0; uvs[i * 4 + 2] = u; uvs[i * 4 + 3] = 1;
  }
  return target;
}

/** Pure CPU strip builder. Coordinates and width share the caller's units. */
export function buildStrip(points: RibbonPoint[], opts: StripOptions) {
  const { positions, normals, uvs, indices } = fillStrip(points, opts);
  return { positions, normals, uvs, indices };
}

const TIP_SEGMENTS = 160;
const tipCenters = new Float32Array((TIP_SEGMENTS + 1) * 3);
const tipDistances = new Float32Array(TIP_SEGMENTS + 1);

/** Writes [x, y, tx, ty] for the strip centreline at a revealed arc-length
 * fraction (the shader's uv.x cut). The tangent is the unit screen direction. */
export function ribbonTipAt(points: RibbonPoint[], reveal: number, out: Float32Array): void {
  if (!isValidRibbonPath(points)) { out[0] = out[1] = out[3] = 0; out[2] = 1; return; }
  const r = Number.isFinite(reveal) ? Math.max(0, Math.min(1, reveal)) : 1;
  fillRibbonSplineBuffer(points, tipCenters, TIP_SEGMENTS);
  for (let i = 1; i <= TIP_SEGMENTS; i++) {
    const at = i * 3, prev = at - 3;
    tipDistances[i] = tipDistances[i - 1] + Math.hypot(tipCenters[at] - tipCenters[prev], tipCenters[at + 1] - tipCenters[prev + 1], tipCenters[at + 2] - tipCenters[prev + 2]);
  }
  const total = tipDistances[TIP_SEGMENTS];
  let i = 0, t = r;
  if (total > 1e-7) {
    const target = r * total;
    while (i < TIP_SEGMENTS - 1 && tipDistances[i + 1] < target) i++;
    const span = tipDistances[i + 1] - tipDistances[i];
    t = span > 1e-7 ? Math.max(0, Math.min(1, (target - tipDistances[i]) / span)) : 0;
  } else {
    i = Math.min(TIP_SEGMENTS - 1, Math.floor(r * TIP_SEGMENTS)); t = r * TIP_SEGMENTS - i;
  }
  const a = i * 3, b = a + 3;
  out[0] = tipCenters[a] + (tipCenters[b] - tipCenters[a]) * t;
  out[1] = tipCenters[a + 1] + (tipCenters[b + 1] - tipCenters[a + 1]) * t;
  // Scan for a non-degenerate chord so a stalled spline end still has a heading.
  let tx = 0, ty = 0;
  for (let k = 0; k < TIP_SEGMENTS && Math.hypot(tx, ty) < 1e-7; k++) {
    const lo = Math.max(0, i - k) * 3, hi = Math.min(TIP_SEGMENTS, i + 1 + k) * 3;
    tx = tipCenters[hi] - tipCenters[lo]; ty = tipCenters[hi + 1] - tipCenters[lo + 1];
  }
  const length = Math.hypot(tx, ty);
  if (length < 1e-7) { out[2] = 1; out[3] = 0; } else { out[2] = tx / length; out[3] = ty / length; }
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
