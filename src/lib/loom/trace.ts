export type Pt = [number, number];
export type Chain = Pt[];

/** Luminance 0..1, row-major. */
export interface Raster {
  w: number;
  h: number;
  data: Float32Array;
}

function gaussian({ w, h, data }: Raster, sigma: number): Float32Array {
  if (sigma <= 0) return data;
  const radius = Math.ceil(3 * sigma);
  const kernel = new Float64Array(2 * radius + 1);
  let sum = 0;
  for (let d = -radius; d <= radius; d++) {
    const weight = Math.exp(-(d * d) / (2 * sigma * sigma));
    kernel[d + radius] = weight;
    sum += weight;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;

  const horizontal = new Float32Array(data.length);
  const out = new Float32Array(data.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let d = -radius; d <= radius; d++) {
        v += kernel[d + radius] * data[row + Math.min(w - 1, Math.max(0, x + d))];
      }
      horizontal[row + x] = v;
    }
  }
  const rows = new Int32Array(kernel.length);
  for (let y = 0; y < h; y++) {
    for (let d = -radius; d <= radius; d++) rows[d + radius] = Math.min(h - 1, Math.max(0, y + d)) * w;
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let k = 0; k < kernel.length; k++) v += kernel[k] * horizontal[rows[k] + x];
      out[y * w + x] = v;
    }
  }
  return out;
}

/** Line strength 0..1 from bright or dark ridges and weighted silhouette edges. */
export function inkMap(img: Raster, opts: { sigma: number; mode: 'bright' | 'dark' | 'both'; edges: number }): Raster {
  const { w, h } = img;
  const narrow = gaussian(img, opts.sigma);
  const wide = gaussian(img, 2 * opts.sigma);
  const data = new Float32Array(w * h);
  let peak = 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const above = Math.max(0, y - 1) * w;
    const below = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      const dog = narrow[i] - wide[i];
      let strength = Math.max(0, opts.mode === 'both' ? Math.abs(dog) : opts.mode === 'dark' ? -dog : dog);
      if (opts.edges > 0) {
        const l = Math.max(0, x - 1), r = Math.min(w - 1, x + 1);
        const gx = narrow[above + r] + 2 * narrow[row + r] + narrow[below + r]
          - narrow[above + l] - 2 * narrow[row + l] - narrow[below + l];
        const gy = narrow[below + l] + 2 * narrow[below + x] + narrow[below + r]
          - narrow[above + l] - 2 * narrow[above + x] - narrow[above + r];
        strength += opts.edges * Math.sqrt(gx * gx + gy * gy) / 4;
      }
      data[i] = strength;
      peak = Math.max(peak, data[i]);
    }
  }
  if (peak > 0) {
    for (let i = 0; i < data.length; i++) data[i] /= peak;
  }
  return { w, h, data };
}

// Neighbours run clockwise from north, with opposite directions four bits apart.
function neighbours(pixels: Uint8Array, i: number, stride: number): number {
  return pixels[i - stride] | (pixels[i - stride + 1] << 1) | (pixels[i + 1] << 2)
    | (pixels[i + stride + 1] << 3) | (pixels[i + stride] << 4)
    | (pixels[i + stride - 1] << 5) | (pixels[i - 1] << 6) | (pixels[i - stride - 1] << 7);
}

const thinningRules = [new Uint8Array(256), new Uint8Array(256)];
for (let mask = 0; mask < 256; mask++) {
  let count = 0, transitions = 0;
  for (let d = 0; d < 8; d++) {
    if (!(mask & (1 << d))) continue;
    count++;
    if (!(mask & (1 << ((d + 1) & 7)))) transitions++;
  }
  if (count < 2 || count > 6 || transitions !== 1) continue;
  // Zhang–Suen alternates the two sets of corners that may be removed.
  thinningRules[0][mask] = Number((mask & 0x15) !== 0x15 && (mask & 0x54) !== 0x54);
  thinningRules[1][mask] = Number((mask & 0x45) !== 0x45 && (mask & 0x51) !== 0x51);
}

const continuations = Uint32Array.from({ length: 256 }, (_, mask) => {
  let links = 0;
  while (mask & (mask - 1)) {
    let a = 0, b = 0, best = 0;
    for (let d = 0; d < 8 && best < 4; d++) {
      if (!(mask & (1 << d))) continue;
      for (let e = d + 1; e < 8; e++) {
        if (!(mask & (1 << e))) continue;
        const separation = Math.min(e - d, 8 - (e - d));
        if (separation > best) {
          a = d;
          b = e;
          best = separation;
        }
      }
    }
    links |= ((b + 1) << (4 * a)) | ((a + 1) << (4 * b));
    mask ^= (1 << a) | (1 << b);
  }
  return links;
});

/** Hysteresis, one-pixel thinning, and a smoothed walk along each stroke. */
export function centerlines(map: Raster, opts: { hi: number; lo: number; minLen: number }): Chain[] {
  const { w, h, data } = map;
  const stride = w + 2;
  const pixels = new Uint8Array(stride * (h + 2));
  const offsets = [-stride, 1 - stride, 1, stride + 1, stride, stride - 1, -1, -stride - 1];
  const pending = new Int32Array(w * h);
  const weak = new Uint8Array(pixels.length);
  let count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y + 1) * stride + x + 1;
      const strength = data[y * w + x];
      if (strength >= opts.hi) {
        pixels[i] = 1;
        pending[count++] = i;
      } else if (strength >= opts.lo) {
        weak[i] = 1;
      }
    }
  }
  if (!count) return [];
  for (let j = 0; j < count; j++) {
    for (const offset of offsets) {
      const i = pending[j] + offset;
      if (!weak[i]) continue;
      weak[i] = 0;
      pixels[i] = 1;
      pending[count++] = i;
    }
  }

  let changed: boolean;
  do {
    changed = false;
    for (const rule of thinningRules) {
      // Mark removals before modifying the skeleton seen by the rest of this subpass.
      for (let j = 0; j < count; j++) {
        const i = pending[j];
        if (rule[neighbours(pixels, i, stride)]) pending[j] = -i;
      }
      let survivors = 0;
      for (let j = 0; j < count; j++) {
        const i = pending[j];
        if (i < 0) {
          pixels[-i] = 0;
          changed = true;
        } else {
          pending[survivors++] = i;
        }
      }
      count = survivors;
    }
  } while (changed);

  const edges = new Uint8Array(pixels.length);
  const graph = weak; // Hysteresis is complete and this buffer can hold the original graph.
  for (let j = 0; j < count; j++) {
    const i = pending[j];
    let mask = neighbours(pixels, i, stride);
    // A diagonal is redundant if the same two pixels meet through an orthogonal neighbour.
    const orthogonal = mask & 0x55;
    mask &= ~(((orthogonal << 1) | (orthogonal >> 1) | (orthogonal << 7)) & 0xaa);
    edges[i] = graph[i] = mask;
  }

  const chains: Chain[] = [];
  let coords = new Float64Array(128);
  const trace = (start: number, direction: number) => {
    coords[0] = start % stride - 1;
    coords[1] = Math.floor(start / stride) - 1;
    let i = start, d = direction, length = 0, used = 2;
    while (d >= 0 && (edges[i] & (1 << d))) {
      edges[i] ^= 1 << d;
      i += offsets[d];
      const back = (d + 4) & 7;
      edges[i] ^= 1 << back;
      if (used === coords.length) {
        const larger = new Float64Array(used * 2);
        larger.set(coords);
        coords = larger;
      }
      coords[used++] = i % stride - 1;
      coords[used++] = Math.floor(i / stride) - 1;
      length += d & 1 ? Math.SQRT2 : 1;
      d = ((continuations[graph[i]] >>> (4 * back)) & 15) - 1;
    }
    if (length >= opts.minLen) chains.push(smoothPoints(coords, used, 2, 0.35));
  };
  for (let j = 0; j < count; j++) {
    const i = pending[j];
    for (let d = 0; d < 8; d++) {
      if ((edges[i] & (1 << d)) && !((continuations[graph[i]] >>> (4 * d)) & 15)) trace(i, d);
    }
  }
  for (let j = 0; j < count; j++) {
    const i = pending[j];
    while (edges[i]) trace(i, 31 - Math.clz32(edges[i] & -edges[i]));
  }
  return chains;
}

function segmentFraction(x: number, y: number, dx: number, dy: number): number {
  const lengthSquared = dx * dx + dy * dy;
  return lengthSquared ? Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared)) : 0;
}

function squaredDistance(x: number, y: number, dx: number, dy: number): number {
  const t = segmentFraction(x, y, dx, dy);
  return (x - t * dx) ** 2 + (y - t * dy) ** 2;
}

export interface SmoothChainOptions {
  iterations?: number;
  tolerance?: number;
  /** RDP simplification epsilon applied before Chaikin smoothing (e.g. 0.6 painting px). */
  epsilon?: number;
  /** Preserve real corners (turn > cornerAngleDeg with both adjacent legs >= cornerMinLeg). */
  keepCorners?: boolean;
  /** Turn-angle threshold in degrees for real corners (default 100). */
  cornerAngleDeg?: number;
  /** Minimum adjacent leg length for real corners (default 4). */
  cornerMinLeg?: number;
  /** Remove closed sub-loops whose perimeter is strictly under this threshold (e.g. 16 painting px). */
  maxLoopPerimeter?: number;
  /** Drop spurs / chains whose cleaned arc length is strictly under this threshold (e.g. 5 painting px). */
  minChainLength?: number;
}

function segSegHit(a: Pt, b: Pt, c: Pt, d: Pt): { pt: Pt; s: number; t: number } | null {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const vx = d[0] - c[0];
  const vy = d[1] - c[1];
  const wx = a[0] - c[0];
  const wy = a[1] - c[1];
  const denom = ux * vy - uy * vx;
  if (Math.abs(denom) > 1e-8) {
    const s = (vx * wy - vy * wx) / denom;
    const t = (ux * wy - uy * wx) / denom;
    if (s >= -1e-4 && s <= 1 + 1e-4 && t >= -1e-4 && t <= 1 + 1e-4) {
      const sc = Math.max(0, Math.min(1, s));
      return {
        pt: [a[0] + sc * ux, a[1] + sc * uy],
        s: sc,
        t: Math.max(0, Math.min(1, t)),
      };
    }
  }
  return null;
}

/** Remove closed sub-loops (self-intersections or near-closures <= 1.5 px) with perimeter < maxPerim. */
function stripClosedMicroLoops(chain: Chain, maxPerim: number, closeTol = 1.5): Chain {
  if (!(maxPerim > 0) || chain.length < 3) return chain;
  let pts = chain.slice();
  let guard = 0;
  while (pts.length >= 3 && guard++ < 64) {
    let cut = false;
    // 1. Segment-segment self-intersection with loop perimeter < maxPerim
    for (let i = 0; i < pts.length - 1 && !cut; i++) {
      const segI = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      let midLen = 0;
      for (let j = i + 2; j < pts.length - 1; j++) {
        midLen += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
        if (midLen >= maxPerim) break;
        const segJ = Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]);
        const hit = segSegHit(pts[i], pts[i + 1], pts[j], pts[j + 1]);
        if (hit) {
          const perim = (1 - hit.s) * segI + midLen + hit.t * segJ;
          if (perim < maxPerim) {
            const next: Chain = pts.slice(0, i + 1);
            if (Math.hypot(next[next.length - 1][0] - hit.pt[0], next[next.length - 1][1] - hit.pt[1]) > 1e-3) {
              next.push(hit.pt);
            }
            for (let k = j + 1; k < pts.length; k++) {
              if (Math.hypot(next[next.length - 1][0] - pts[k][0], next[next.length - 1][1] - pts[k][1]) > 1e-3) {
                next.push(pts[k]);
              }
            }
            pts = next;
            cut = true;
            break;
          }
        }
      }
    }
    if (cut) continue;

    // 2. Vertex-to-vertex near-closure (<= closeTol) with arc perimeter < maxPerim
    for (let i = 0; i < pts.length && !cut; i++) {
      let acc = 0;
      for (let j = i + 1; j < pts.length; j++) {
        acc += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
        if (acc >= maxPerim) break;
        if (j >= i + 2 && Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) <= closeTol) {
          const next: Chain = pts.slice(0, i + 1);
          for (let k = j + 1; k < pts.length; k++) {
            if (Math.hypot(next[next.length - 1][0] - pts[k][0], next[next.length - 1][1] - pts[k][1]) > 1e-3) {
              next.push(pts[k]);
            }
          }
          pts = next;
          cut = true;
          break;
        }
      }
    }
    if (!cut) break;
  }
  return pts;
}

function rdpSimplify(chain: Chain, epsilon: number): Chain {
  if (chain.length <= 2 || !(epsilon > 0)) return chain.slice();
  const n = chain.length;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const eps2 = epsilon * epsilon;
  const intervals = [0, n - 1];
  while (intervals.length) {
    const end = intervals.pop()!;
    const start = intervals.pop()!;
    const [ax, ay] = chain[start];
    const [bx, by] = chain[end];
    const dx = bx - ax;
    const dy = by - ay;
    let split = start;
    let farthest = eps2;
    for (let i = start + 1; i < end; i++) {
      const d2 = squaredDistance(chain[i][0] - ax, chain[i][1] - ay, dx, dy);
      if (d2 > farthest) {
        farthest = d2;
        split = i;
      }
    }
    if (split !== start) {
      keep[split] = 1;
      intervals.push(start, split, split, end);
    }
  }
  const out: Chain = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(chain[i]);
  return out;
}

function turnAngleDeg(a: Pt, b: Pt, c: Pt): number {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const vx = c[0] - b[0];
  const vy = c[1] - b[1];
  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  if (lu < 1e-6 || lv < 1e-6) return 0;
  return (Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy) * 180) / Math.PI;
}

function chaikinSubdivide(pts: Chain, iterations: number, closed: boolean): Chain {
  let cur = pts;
  for (let pass = 0; pass < iterations; pass++) {
    if (cur.length < 3) break;
    const next: Chain = [];
    if (!closed) next.push(cur[0]);
    for (let i = 0; i + 1 < cur.length; i++) {
      const [ax, ay] = cur[i];
      const [bx, by] = cur[i + 1];
      next.push([0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by]);
      next.push([0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by]);
    }
    next.push(closed ? next[0] : cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

function dropCollinear(pts: Chain, minTurnDeg = 2): Chain {
  if (pts.length <= 2) return pts;
  const out: Chain = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    const cur = pts[i];
    const next = pts[i + 1];
    if (turnAngleDeg(prev, cur, next) >= minTurnDeg) {
      out.push(cur);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function collapseLatticeStairs(chain: Chain): Chain {
  if (chain.length < 4) return chain;
  const out: Chain = [];
  const n = chain.length;
  for (let i = 0; i < n; i++) {
    const [x, y] = chain[i];
    if (i % 2 === 1 && i < n - 1) {
      const [ax, ay] = chain[i - 1];
      const [bx, by] = chain[i + 1];
      const ux = x - ax;
      const uy = y - ay;
      const vx = bx - x;
      const vy = by - y;
      const unitCorner = Math.abs(ux) + Math.abs(uy) === 1 && Math.abs(vx) + Math.abs(vy) === 1 && ux * vx + uy * vy === 0;
      const repeats =
        (i >= 2 && chain[i - 2][0] === ax - vx && chain[i - 2][1] === ay - vy) ||
        (i + 2 < n && chain[i + 2][0] === bx + ux && chain[i + 2][1] === by + uy);
      if (unitCorner && repeats) continue;
    }
    out.push(chain[i]);
  }
  return out;
}

export function smoothChain(c: Chain, opts?: SmoothChainOptions): Chain {
  const maxLoop = opts?.maxLoopPerimeter ?? 0;
  const minLen = opts?.minChainLength ?? 0;
  let base = maxLoop > 0 ? stripClosedMicroLoops(c, maxLoop) : c.slice();
  if (base.length < 2) return [];
  if (minLen > 0 && chainLength(base) < minLen) return [];
  if (base.length < 3) return base;
  if (opts?.keepCorners || opts?.epsilon !== undefined) {
    const eps = opts.epsilon ?? 0.6;
    const iters = opts.iterations ?? 2;
    const cornerDeg = opts.cornerAngleDeg ?? 100;
    const minLeg = opts.cornerMinLeg ?? 4;
    const closed = Math.hypot(base[0][0] - base[base.length - 1][0], base[0][1] - base[base.length - 1][1]) < 1e-2;
    const collapsed = dropCollinear(collapseLatticeStairs(base), 2);
    const simp = rdpSimplify(collapsed, eps);
    if (simp.length < 2) return [];
    if (minLen > 0 && chainLength(simp) < minLen) return [];
    if (simp.length < 3) return simp;

    const corners: number[] = [];
    for (let i = 1; i < simp.length - 1; i++) {
      const lu = Math.hypot(simp[i][0] - simp[i - 1][0], simp[i][1] - simp[i - 1][1]);
      const lv = Math.hypot(simp[i + 1][0] - simp[i][0], simp[i + 1][1] - simp[i][1]);
      if (lu >= minLeg && lv >= minLeg && turnAngleDeg(simp[i - 1], simp[i], simp[i + 1]) > cornerDeg) {
        corners.push(i);
      }
    }

    if (closed && corners.length === 0) {
      const seamPrev = simp[simp.length - 2];
      const seamPt = simp[0];
      const seamNext = simp[1];
      const lu = Math.hypot(seamPt[0] - seamPrev[0], seamPt[1] - seamPrev[1]);
      const lv = Math.hypot(seamNext[0] - seamPt[0], seamNext[1] - seamPt[1]);
      const seamIsCorner = lu >= minLeg && lv >= minLeg && turnAngleDeg(seamPrev, seamPt, seamNext) > cornerDeg;
      if (!seamIsCorner) {
        const sub = chaikinSubdivide(simp, iters, true);
        const clean = dropCollinear(sub, 2);
        if (clean.length >= 2) clean[clean.length - 1] = clean[0];
        if (minLen > 0 && chainLength(clean) < minLen) return [];
        return clean;
      }
    }

    const splits = [0, ...corners, simp.length - 1];
    const out: Chain = [];
    for (let s = 0; s + 1 < splits.length; s++) {
      const piece = simp.slice(splits[s], splits[s + 1] + 1);
      const sub = dropCollinear(chaikinSubdivide(piece, iters, false), 4);
      if (out.length === 0) out.push(...sub);
      else out.push(...sub.slice(1));
    }
    if (closed && out.length >= 2) out[out.length - 1] = out[0];
    if (minLen > 0 && chainLength(out) < minLen) return [];
    return out;
  }

  const coords = new Float64Array(base.length * 2);
  for (let i = 0; i < base.length; i++) {
    coords[2 * i] = base[i][0];
    coords[2 * i + 1] = base[i][1];
  }
  const res = smoothPoints(coords, coords.length, opts?.iterations ?? 2, opts?.tolerance ?? 0.35);
  if (minLen > 0 && chainLength(res) < minLen) return [];
  return res;
}

function smoothPoints(points: Float64Array, used: number, iterations: number, tolerance: number): Chain {
  if (used === 4) return [[points[0], points[1]], [points[2], points[3]]];
  const closed = points[0] === points[used - 2] && points[1] === points[used - 1];
  if (iterations > 0) {
    // Rejoin lattice diagonals before corner cutting so RDP cannot preserve their alternating steps.
    const compact = new Float64Array(used);
    let size = 0;
    for (let i = 0; i < used; i += 2) {
      const x = points[i], y = points[i + 1];
      if (i % 4 === 2 && i < used - 2) {
        const ax = points[i - 2], ay = points[i - 1], bx = points[i + 2], by = points[i + 3];
        const ux = x - ax, uy = y - ay, vx = bx - x, vy = by - y;
        const unitCorner = Math.abs(ux) + Math.abs(uy) === 1 && Math.abs(vx) + Math.abs(vy) === 1 && ux * vx + uy * vy === 0;
        const repeats = (points[i - 4] === ax - vx && points[i - 3] === ay - vy)
          || (i + 4 < used && points[i + 4] === bx + ux && points[i + 5] === by + uy);
        if (unitCorner && repeats) continue;
      }
      compact[size++] = x;
      compact[size++] = y;
    }
    points = compact;
    used = size;
  }
  for (let pass = 0; pass < iterations; pass++) {
    const next = new Float64Array(2 * used - (closed ? 2 : 0));
    let j = 0;
    if (!closed) {
      next[j++] = points[0];
      next[j++] = points[1];
    }
    for (let i = 2; i < used; i += 2) {
      const ax = points[i - 2], ay = points[i - 1], bx = points[i], by = points[i + 1];
      next[j++] = 0.75 * ax + 0.25 * bx;
      next[j++] = 0.75 * ay + 0.25 * by;
      next[j++] = 0.25 * ax + 0.75 * bx;
      next[j++] = 0.25 * ay + 0.75 * by;
    }
    next[j++] = closed ? next[0] : points[used - 2];
    next[j] = closed ? next[1] : points[used - 1];
    points = next;
    used = next.length;
  }

  const toleranceSquared = tolerance * tolerance;
  const keep = new Uint8Array(used / 2);
  const last = used - 2;
  keep[0] = keep[last / 2] = 1;
  const intervals = [0, last];
  while (intervals.length) {
    const end = intervals.pop()!, start = intervals.pop()!;
    const ax = points[start], ay = points[start + 1], bx = points[end], by = points[end + 1];
    let split = start, farthest = toleranceSquared;
    for (let i = start + 2; i < end; i += 2) {
      const distance = squaredDistance(points[i] - ax, points[i + 1] - ay, bx - ax, by - ay);
      if (distance > farthest) {
        farthest = distance;
        split = i;
      }
    }
    if (split !== start) {
      keep[split / 2] = 1;
      intervals.push(start, split, split, end);
    }
  }
  const chain: Chain = [];
  for (let i = 0; i < keep.length; i++) if (keep[i]) chain.push([points[2 * i], points[2 * i + 1]]);
  return chain;
}

export function chainLength(c: Chain): number {
  let length = 0;
  for (let i = 1; i < c.length; i++) length += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]);
  return length;
}

/** Share of line pixels within radius of the polylines. */
export function coverage(map: Raster, chains: Chain[], opts: { threshold: number; radius: number }): number {
  const { w, h, data } = map;
  const { threshold, radius } = opts;
  const covered = new Uint8Array(w * h);
  const radiusSquared = radius * radius;
  for (const chain of chains) {
    const segments = chain.length === 1 ? 1 : chain.length - 1;
    for (let i = 0; i < segments; i++) {
      const [ax, ay] = chain[i], [bx, by] = chain[i + 1] ?? chain[i];
      const dx = bx - ax, dy = by - ay;
      // Bound the work for long diagonals to a strip along the segment.
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
      for (let step = 0; step < steps; step++) {
        const x0 = ax + dx * step / steps, x1 = ax + dx * (step + 1) / steps;
        const y0 = ay + dy * step / steps, y1 = ay + dy * (step + 1) / steps;
        const left = Math.max(0, Math.ceil(Math.min(x0, x1) - radius));
        const right = Math.min(w - 1, Math.floor(Math.max(x0, x1) + radius));
        const top = Math.max(0, Math.ceil(Math.min(y0, y1) - radius));
        const bottom = Math.min(h - 1, Math.floor(Math.max(y0, y1) + radius));
        for (let y = top; y <= bottom; y++) {
          for (let x = left; x <= right; x++) {
            const j = y * w + x;
            if (!covered[j] && data[j] >= threshold && squaredDistance(x - ax, y - ay, dx, dy) <= radiusSquared) covered[j] = 1;
          }
        }
      }
    }
  }
  let total = 0, hits = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] >= threshold) total++;
    hits += covered[i];
  }
  return total ? hits / total : 1;
}

/** Visit every chain once, starting from the closest end of the chosen chain. */
export function orderWalk(chains: Chain[], from: Pt, preferLong = 0): Chain[] {
  const left = chains.map((chain) => ({ chain, weight: preferLong > 0 ? 1 / (1 + chainLength(chain) / preferLong) : 1 }));
  const out: Chain[] = [];
  let current = from;
  while (left.length) {
    let best = 0, distance = Infinity, flip = false;
    for (let i = 0; i < left.length; i++) {
      const { chain, weight } = left[i];
      if (!chain.length) continue;
      const first = chain[0], last = chain[chain.length - 1];
      const head = Math.hypot(first[0] - current[0], first[1] - current[1]);
      const tail = Math.hypot(last[0] - current[0], last[1] - current[1]);
      const cost = Math.min(head, tail) * weight;
      if (cost < distance) {
        best = i;
        distance = cost;
        flip = tail < head;
      }
    }
    const [{ chain }] = left.splice(best, 1);
    const oriented = flip ? chain.slice().reverse() : chain;
    out.push(oriented);
    current = oriented[oriented.length - 1] ?? current;
  }
  return out;
}

/** Attach details by their closest approach to any drawn segment of the main route. */
export function attachDetails(main: Chain[], details: Chain[], reach: number): { at: number; chains: Chain[] }[] {
  const segments: { x: number; y: number; dx: number; dy: number; from: number; len: number }[] = [];
  let total = 0;
  for (const chain of main) {
    const count = chain.length === 1 ? 1 : chain.length - 1;
    for (let i = 0; i < count; i++) {
      const [x, y] = chain[i], [bx, by] = chain[i + 1] ?? chain[i];
      const dx = bx - x, dy = by - y;
      const len = Math.hypot(dx, dy);
      segments.push({ x, y, dx, dy, from: total, len });
      total += len;
    }
  }

  const clusters = new Map<number, Chain[]>();
  for (const chain of details) {
    let nearest = Infinity, position = 0;
    const count = chain.length === 1 ? 1 : chain.length - 1;
    for (let i = 0; i < count; i++) {
      const [ax, ay] = chain[i], [bx, by] = chain[i + 1] ?? chain[i];
      const ex = bx - ax, ey = by - ay;
      const margin = Math.min(reach, Math.sqrt(nearest));
      for (const { x, y, dx, dy, from, len } of segments) {
        if (Math.max(x, x + dx) + margin < Math.min(ax, bx) || Math.min(x, x + dx) - margin > Math.max(ax, bx)
          || Math.max(y, y + dy) + margin < Math.min(ay, by) || Math.min(y, y + dy) - margin > Math.max(ay, by)) continue;
        const rx = ax - x, ry = ay - y;
        const cross = dx * ey - dy * ex;
        const u = (rx * ey - ry * ex) / cross, v = (rx * dy - ry * dx) / cross;
        if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
          if (nearest > 0) position = from + len * u;
          nearest = 0;
          continue;
        }
        for (let end = 0; end <= 1; end++) {
          const mx = rx + end * ex, my = ry + end * ey;
          const fraction = segmentFraction(mx, my, dx, dy);
          const distance = (mx - fraction * dx) ** 2 + (my - fraction * dy) ** 2;
          if (distance < nearest) {
            nearest = distance;
            position = from + len * fraction;
          }
          const opposite = squaredDistance(end * dx - rx, end * dy - ry, ex, ey);
          if (opposite < nearest) {
            nearest = opposite;
            position = from + len * end;
          }
        }
      }
    }
    if (nearest <= reach * reach) {
      const at = total ? position / total : 0;
      const group = clusters.get(at);
      if (group) group.push(chain);
      else clusters.set(at, [chain]);
    }
  }
  return Array.from(clusters, ([at, chains]) => ({ at, chains })).sort((a, b) => a.at - b.at);
}
