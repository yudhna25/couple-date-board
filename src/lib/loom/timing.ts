import { chainLength, type Chain } from './trace';

/** Segment kinds along a strand: warp, lifted hop, drawn line. */
export type SegKind = 0 | 1 | 2;

export interface TimedPath {
  pts: Float32Array;
  kinds: Uint8Array;
  tt: Float32Array;
}

/** Time along a path at the given fraction of its total cost. */
function easedTime(fraction: number): number {
  if (fraction === 0 || fraction === 1) return fraction;
  let lo = 0, hi = 1;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    const distance = 0.78 * mid + 0.11 * (1 - Math.cos(Math.PI * mid));
    if (distance < fraction) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function timeRoute(pts: Float32Array, kinds: Uint8Array, t0: number, t1: number, opts: { hop: number; curve: number }): Float32Array {
  const n = pts.length / 2;
  const tt = new Float32Array(n);
  const costs = new Float64Array(n);
  let prevX = 0, prevY = 0;
  for (let i = 1; i < n; i++) {
    const dx = pts[2 * i] - pts[2 * i - 2], dy = pts[2 * i + 1] - pts[2 * i - 1];
    const len = Math.hypot(dx, dy);
    const kind = kinds[i - 1];
    const angle = kind === 2 && len && (prevX || prevY)
      ? Math.atan2(Math.abs(prevX * dy - prevY * dx), prevX * dx + prevY * dy)
      : 0;
    costs[i] = costs[i - 1] + (kind === 1 ? opts.hop * len : len + opts.curve * angle);
    if (kind !== 2 || len) {
      prevX = kind === 2 ? dx : 0;
      prevY = kind === 2 ? dy : 0;
    }
  }

  const total = costs[n - 1];
  for (let i = 0; i < n; i++) {
    const fraction = total ? costs[i] / total : i / Math.max(1, n - 1);
    tt[i] = t0 + (t1 - t0) * easedTime(fraction);
  }
  return tt;
}

export function scheduleChildren(
  clusters: { at: number; chains: Chain[] }[],
  mainTimeAt: (u: number) => number,
  end: number,
  opts: { speed: number; maxSpeed: number; stagger: number; concurrent: number },
): TimedPath[] {
  const jobs = clusters.flatMap(({ at, chains }, group) => {
    const release = mainTimeAt(at);
    return chains.filter((chain) => chain.length > 0).map((chain, i) => ({
      group, chain, release: release + i * opts.stagger, length: chainLength(chain),
    }));
  }).sort((a, b) => a.release - b.release);
  if (!jobs.length) return [];

  const slots = new Float64Array(Math.min(jobs.length, opts.concurrent));
  const starts = new Float64Array(jobs.length);
  const groupStarts = new Float64Array(clusters.length);
  const place = (speed: number) => {
    slots.fill(-Infinity);
    groupStarts.fill(-Infinity);
    let finish = -Infinity;
    for (let i = 0; i < jobs.length; i++) {
      const { group, release, length } = jobs[i];
      let slot = 0;
      for (let j = 1; j < slots.length; j++) if (slots[j] < slots[slot]) slot = j;
      const start = Math.max(release, slots[slot], groupStarts[group] + opts.stagger);
      starts[i] = groupStarts[group] = start;
      slots[slot] = start + length / speed;
      finish = Math.max(finish, slots[slot]);
    }
    return Math.max(finish, Math.fround(finish));
  };

  let speed = opts.speed;
  if (place(speed) > end) {
    let lo = speed, hi = opts.maxSpeed;
    // Keep every chain when the deadline is infeasible even at the speed cap.
    if (place(hi) <= end) {
      for (let i = 0; i < 20; i++) {
        const mid = (lo + hi) / 2;
        if (place(mid) > end) lo = mid;
        else hi = mid;
      }
    }
    speed = hi;
    place(speed);
  }

  return jobs.map(({ chain }, job) => {
    const pts = new Float32Array(2 * chain.length);
    const kinds = new Uint8Array(chain.length - 1).fill(2);
    const tt = new Float32Array(chain.length);
    let distance = 0;
    for (let i = 0; i < chain.length; i++) {
      const [x, y] = chain[i];
      pts[2 * i] = x;
      pts[2 * i + 1] = y;
      if (i) distance += Math.hypot(x - chain[i - 1][0], y - chain[i - 1][1]);
      tt[i] = starts[job] + distance / speed;
    }
    return { pts, kinds, tt };
  });
}
