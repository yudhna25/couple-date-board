import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { attachDetails, centerlines, chainLength, coverage as measureCoverage, inkMap, orderWalk, smoothChain } from '../src/lib/loom/trace.ts';

const timingUrl = new URL('../src/lib/loom/timing.ts', import.meta.url);
// The application uses bundler resolution. Plain Node needs the extension for this import.
const hook = registerHooks({ resolve(specifier, context, next) {
  return next(context.parentURL === timingUrl.href && specifier === './trace' ? './trace.ts' : specifier, context);
} });
const { scheduleChildren, timeRoute } = await import(timingUrl.href);
hook.deregister();

const world = new URL('../public/worlds/gothic/', import.meta.url);
const ledger = new URL('../.superpowers/sdd/2026-11-21-gothic-world/', import.meta.url);
const painting = await readFile(new URL('home.webp', world));
const subjects = JSON.parse(await readFile(new URL('gothic-loom-subjects.json', import.meta.url), 'utf8'));
const { data, info: { width: w, height: h } } = await sharp(painting)
  .greyscale().raw().toBuffer({ resolveWithObject: true });
assert.deepEqual([w, h], [1024, 1536]);
assert.deepEqual(subjects.size, [w, h]);
const image = { w, h, data: Float32Array.from(data, (v) => (v / 255) ** 0.72) };

const strandTiming = {
  trang: [2.15, 4.75], nang: [2.22, 5.5], chang: [2.29, 5.55], trai: [2.43, 5.6], phai: [2.50, 5.75],
};
const colors = { trang: '#3ddeff', chang: '#ffab47', nang: '#d991ff', trai: '#ffdd70', phai: '#34e8a7' };
const strandOrder = Object.keys(strandTiming);
const childOptions = { speed: 140, maxSpeed: 400, stagger: 0.04, concurrent: 12 };
const drawDelay = 0.25;
// The mobile and desktop stage and image heights come from the Gothic skin.
const displayScales = { '390×844': Math.max(590, 844 - 126) * 1.07 / h, '1440×900': 800 * 1.12 / h };
const displayScale = displayScales['1440×900'];
const lineThreshold = 0.15;
const reach = 28;
const minimumMain = 24;
const maximumLift = 40;
const moonId = subjects.strands.findIndex(({ name }) => name === 'trang');
const maskOverrides = subjects.overrides.map(({ name, polygons }) => ({
  id: subjects.strands.findIndex((strand) => strand.name === name), polygons,
}));
const thornStem = [
  [326, 386], [331, 388.5], [338, 391], [345, 391], [353, 389.5], [363, 387],
  [373, 383.5], [385, 378.5], [396, 374], [401, 375.5], [409, 377], [418, 380],
  [425, 383.5], [430, 390], [434, 396], [439.5, 403.5], [444, 411.5],
  [450, 418.5], [456, 423], [463.5, 427], [468, 426], [471, 423],
];
const thornOutline = [
  [322, 377], [342, 385], [355, 378], [371, 375], [376, 358], [399, 357], [420, 348],
  [428, 324], [393, 294], [418, 276], [406, 255], [431, 248], [454, 254], [477, 261],
  [501, 275], [506, 310], [479, 328], [502, 339], [512, 356], [499, 374], [484, 390],
  [460, 401], [482, 421], [472, 438], [433, 439], [421, 423], [423, 396], [404, 391],
  [387, 390], [377, 396], [384, 417], [405, 437], [426, 453], [408, 461], [380, 445],
  [355, 432], [335, 432], [329, 418], [354, 414], [356, 398], [322, 397],
];
const isGate = (name) => name === 'trai' || name === 'phai';
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function sample(data, x, y) {
  const left = Math.floor(x), top = Math.floor(y);
  const i = top * w + left, u = x - left, v = y - top;
  return (data[i] * (1 - u) + data[i + 1] * u) * (1 - v)
    + (data[i + w] * (1 - u) + data[i + w + 1] * u) * v;
}

function ridgePixels(signal, threshold, radius, brightRidges) {
  const pixels = new Float32Array(w * h);
  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 3; x++) {
      const i = y * w + x, v = signal[i];
      if (v < threshold) continue;
      const xx = signal[i - 1] + signal[i + 1] - 2 * v;
      const yy = signal[i - w] + signal[i + w] - 2 * v;
      const xy = (signal[i + w + 1] + signal[i - w - 1] - signal[i + w - 1] - signal[i - w + 1]) / 4;
      const curvature = Math.hypot(xx - yy, 2 * xy);
      // Low-contrast round peaks in the sky are grain rather than drawn strokes.
      if (v < 0.24 && xx + yy < -2.4 * curvature) continue;
      const angle = Math.atan2(-2 * xy, yy - xx) / 2;
      const dx = Math.cos(angle) * radius, dy = Math.sin(angle) * radius;
      if (v < sample(signal, x + dx, y + dy) || v <= sample(signal, x - dx, y - dy)) continue;
      if (brightRidges) {
        const near = (d) => brightRidges[Math.round(y + dy * d) * w + Math.round(x + dx * d)];
        if (Math.max(near(-1.8), near(-1), near(1), near(1.8)) >= v * 0.7) continue;
      }
      pixels[i] = v;
    }
  }
  return pixels;
}

function inside(x, y, polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[j], [bx, by] = polygon[i];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) hit = !hit;
  }
  return hit;
}

function onThornBranch(x, y) {
  return inside(x, y, thornOutline) || thornOutline.some((point, i) =>
    segmentDistanceSquared(x, y, point, thornOutline[(i + 1) % thornOutline.length]) <= 16);
}

function segmentFraction(px, py, ax, ay, dx, dy) {
  return Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
}

function segmentDistanceSquared(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = segmentFraction(x, y, a[0], a[1], dx, dy);
  return (x - a[0] - t * dx) ** 2 + (y - a[1] - t * dy) ** 2;
}

function subjectAt(x, y) {
  for (const { id, polygons } of maskOverrides) {
    if (polygons.some((polygon) => inside(x, y, polygon))) return id;
  }
  const id = subjects.strands.findIndex(({ polygons }) => polygons.some((polygon) => inside(x, y, polygon)));
  if (id >= 0) return id;
  // Keep strokes just outside the painted masks, for example on the dim floor fade.
  let nearest = Infinity, selected = 0;
  subjects.strands.forEach(({ polygons }, index) => {
    for (const polygon of polygons) {
      for (let i = 0; i < polygon.length; i++) {
        const d = segmentDistanceSquared(x, y, polygon[i], polygon[(i + 1) % polygon.length]);
        if (d < nearest) {
          nearest = d;
          selected = index;
        }
      }
    }
  });
  return selected;
}

function roundedChain(chain) {
  const points = [];
  for (let i = 0; i < chain.length; i++) {
    const count = i ? Math.ceil(distance(chain[i - 1], chain[i]) / 5) : 1;
    for (let j = 1; j <= count; j++) {
      const p = i ? lerp(chain[i - 1], chain[i], j / count) : chain[i];
      const rounded = p.map((v) => Math.round(v * 2) / 2);
      if (!points.length || distance(rounded, points.at(-1)) > 0) points.push(rounded);
    }
  }
  return points;
}

function splitBySubject(chains) {
  const bySubject = subjects.strands.map(() => []);
  for (const chain of chains) {
    let subject = -1, part;
    for (let i = 1; i < chain.length; i++) {
      const middle = lerp(chain[i - 1], chain[i], 0.5);
      const next = subjectAt(...middle);
      if (next !== subject) {
        subject = next;
        part = [chain[i - 1]];
        bySubject[subject].push(part);
      }
      part.push(chain[i]);
    }
  }
  return bySubject;
}

function facing(a, b, target) {
  const dot = (a[0] - b[0]) * (target[0] - a[0]) + (a[1] - b[1]) * (target[1] - a[1]);
  return dot / (distance(a, b) * distance(a, target));
}

function joinStrokes(chains, gate = false) {
  const endpoints = new Map();
  const ends = chains.flatMap((chain, index) => {
    if (distance(chain[0], chain.at(-1)) === 0) return [];
    return [0, 1].map((side) => {
      const p = side ? chain.at(-1) : chain[0];
      const inward = side ? chain.at(-2) : chain[1];
      return { p, inward, index, side };
    });
  });
  const cell = gate ? 8 : 3;
  const key = (x, y) => y * w + x;
  const candidates = [];
  for (const end of ends) {
    const x = Math.floor(end.p[0] / cell), y = Math.floor(end.p[1] / cell);
    for (let j = y - 1; j <= y + 1; j++) {
      for (let i = x - 1; i <= x + 1; i++) {
        for (const other of endpoints.get(key(i, j)) ?? []) {
          if (end.index === other.index) continue;
          const gap = distance(end.p, other.p);
          if (gap > (gate ? 8 : 2)) continue;
          const alignment = gap ? Math.min(facing(end.p, end.inward, other.p), facing(other.p, other.inward, end.p))
            : facing(end.p, end.inward, other.inward);
          // Follow the tangent across a stone joint. Long joins need near-straight continuations.
          if (alignment >= (gap <= 2 ? 0.71 : 0.84 + gap * 0.012)) {
            candidates.push({ end, other, cost: gap + 2 * (1 - alignment) });
          }
        }
      }
    }
    const bucket = endpoints.get(key(x, y));
    if (bucket) bucket.push(end);
    else endpoints.set(key(x, y), [end]);
  }
  const links = new Map();
  for (const { end, other } of candidates.sort((a, b) => a.cost - b.cost)) {
    const a = 2 * end.index + end.side, b = 2 * other.index + other.side;
    if (links.has(a) || links.has(b)) continue;
    links.set(a, b);
    links.set(b, a);
  }

  const joined = [];
  const used = new Set();
  function walk(start) {
    const points = [];
    let end = start;
    while (end !== undefined && !used.has(end >> 1)) {
      const id = end >> 1;
      const chain = end % 2 ? chains[id].slice().reverse() : chains[id];
      points.push(...(points.length && distance(points.at(-1), chain[0]) === 0 ? chain.slice(1) : chain));
      used.add(id);
      end = links.get(end ^ 1);
    }
    if (end === start && distance(points[0], points.at(-1)) > 0) points.push(points[0]);
    joined.push(points);
  }
  for (let end = 0; end < 2 * chains.length; end++) {
    if (!links.has(end) && !used.has(end >> 1)) walk(end);
  }
  for (let id = 0; id < chains.length; id++) {
    if (!used.has(id)) walk(2 * id);
  }
  return joined;
}

function walkFrom(chains, entry, directed, lead) {
  const walked = lead
    ? [lead, ...orderWalk(chains.filter((chain) => chain !== lead), lead.at(-1), 120)]
    : orderWalk(chains, entry, 120);
  if (directed) {
    const reversed = walked.findIndex((chain) => chain[0] === directed.at(-1));
    if (reversed >= 0) walked[reversed] = directed;
  }
  const firstMutable = lead ? 1 : 0;
  const hopCost = (a, b, entryHop = false) => {
    if (!b) return 0;
    const gap = distance(a, b);
    return gap * (1 + gap / maximumLift) + (!entryHop && gap > maximumLift ? 800 : 0);
  };
  for (let pass = 0; pass < 6; pass++) {
    let from = lead?.at(-1) ?? entry, improved = false;
    const pinned = walked.indexOf(directed);
    for (let i = firstMutable; i < walked.length; i++) {
      const first = walked[i][0];
      let finish = -1, saving = 0.1;
      for (let j = i; j < walked.length; j++) {
        if (i <= pinned && j >= pinned) break;
        const last = walked[j].at(-1), next = walked[j + 1]?.[0];
        const gain = hopCost(from, first, i === 0) - hopCost(from, last, i === 0)
          + hopCost(last, next) - hopCost(first, next);
        if (gain > saving) {
          finish = j;
          saving = gain;
        }
      }
      if (finish >= 0) {
        const section = walked.slice(i, finish + 1).reverse().map((chain) => chain.slice().reverse());
        walked.splice(i, section.length, ...section);
        improved = true;
      }
      from = walked[i].at(-1);
    }
    // A lone contour can belong closer to another part of the walk in either direction.
    for (let i = firstMutable; i < walked.length; i++) {
      const [chain] = walked.splice(i, 1);
      const before = walked[i - 1]?.at(-1) ?? entry, after = walked[i]?.[0];
      const head = chain[0], tail = chain.at(-1);
      let best = i, reverse = false, gain = 0.1;
      const removed = hopCost(before, head, i === 0) + hopCost(tail, after) - hopCost(before, after, i === 0);
      for (let j = firstMutable; j <= walked.length; j++) {
        const a = walked[j - 1]?.at(-1) ?? entry, b = walked[j]?.[0];
        const forward = hopCost(a, head, j === 0) + hopCost(tail, b);
        const backward = chain === directed ? Infinity : hopCost(a, tail, j === 0) + hopCost(head, b);
        const saved = removed + hopCost(a, b, j === 0) - Math.min(forward, backward);
        if (saved <= gain) continue;
        best = j;
        reverse = backward < forward;
        gain = saved;
      }
      walked.splice(best, 0, reverse ? chain.slice().reverse() : chain);
      improved ||= gain > 0.1;
    }
    if (!improved) break;
  }
  return walked;
}

function mainProgress(main, entry, name, scale = displayScale) {
  const points = [...entry], kinds = [], distances = [0];
  let length = 0;
  for (const chain of main) {
    for (let i = 0; i < chain.length; i++) {
      if (i) length += distance(chain[i - 1], chain[i]);
      points.push(...chain[i]);
      kinds.push(i ? 2 : 1);
      distances.push(length);
    }
  }
  const [start, end] = strandTiming[name];
  const times = timeRoute(Float32Array.from(points, (v) => v * scale), Uint8Array.from(kinds),
    start + drawDelay, end, { hop: 0.45, curve: 0.6 });

  function sampleAt(u) {
    const target = u * length;
    let lo = 1, hi = distances.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (distances[m] > target + 1e-8) hi = m;
      else lo = m + 1;
    }
    const step = distances[lo] - distances[lo - 1];
    const t = step ? Math.max(0, (target - distances[lo - 1]) / step) : 1;
    return { index: lo, t };
  }
  return {
    timeAt(u) {
      const { index, t } = sampleAt(u);
      return times[index - 1] + (times[index] - times[index - 1]) * t;
    },
    pointAt(u) {
      const { index, t } = sampleAt(u);
      return lerp(points.slice(2 * index - 2, 2 * index), points.slice(2 * index, 2 * index + 2), t);
    },
  };
}

function orientFrom(chain, from) {
  if (distance(chain[0], chain.at(-1)) > 0) {
    return distance(from, chain[0]) <= distance(from, chain.at(-1)) ? chain : chain.slice().reverse();
  }
  let best = 0;
  for (let i = 1; i < chain.length - 1; i++) {
    if (distance(from, chain[i]) < distance(from, chain[best])) best = i;
  }
  return best ? [...chain.slice(best, -1), ...chain.slice(0, best + 1)] : chain;
}

function childPaths(clusters, mainTimeAt, end, scale = displayScale) {
  const scaled = clusters.map(({ at, chains }) => ({
    at, chains: chains.map((chain) => chain.map((p) => p.map((v) => v * scale))),
  }));
  return scheduleChildren(scaled, mainTimeAt, end, childOptions);
}

function groupAttachments(attachments) {
  const sorted = attachments.sort((a, b) => a.at - b.at);
  const groups = [];
  for (const { at, chains } of sorted) {
    const last = groups.at(-1);
    if (last?.at === at) last.chains.push(...chains);
    else groups.push({ at, chains: chains.slice() });
  }
  return groups;
}

function lateDetails(attached, timeAt, end) {
  const finishes = childPaths(attached, timeAt, end).map(({ tt }) => tt.at(-1));
  const jobs = attached.flatMap(({ at, chains }) => chains.map((chain, i) => ({ chain, at, release: timeAt(at) + i * childOptions.stagger })))
    .sort((a, b) => a.release - b.release);
  return { finishes, jobs, late: jobs.filter((_, i) => finishes[i] > Math.fround(end)) };
}

function attachEarlier(walk, attached, { timeAt, pointAt }, end) {
  const total = walk.reduce((sum, chain) => sum + chainLength(chain), 0);
  const updates = new Map(attached.flatMap(({ at, chains }) => chains.map((chain) => [chain, at])));
  const count = Math.ceil(total / 4);
  const samples = Array.from({ length: count }, (_, i) => {
    const at = i / count, [x, y] = pointAt(at);
    return { at, time: timeAt(at), x, y };
  });
  // Give late strokes the nearest earlier launch that can fit in the twelve slots.
  for (const advance of [0.035, 0.055, 0.085, 0.12, 0.17, 0.24, 0.32, 0.40, 0.18, 0.24, 0.30, 0.40]) {
    const current = groupAttachments(Array.from(updates, ([chain, at]) => ({ at, chains: [chain] })));
    const { late } = lateDetails(current, timeAt, end);
    if (!late.length) return current;
    const groupSizes = new Map(current.map(({ at, chains }) => [at, chains.length]));
    for (const { chain, at } of late) {
      const latest = Math.min(timeAt(at) - advance, end - chainLength(chain) * displayScale / childOptions.maxSpeed - advance);
      let best, cost = Infinity;
      for (const sample of samples) {
        if (sample.time > latest) break;
        const load = groupSizes.get(sample.at) ?? 0;
        const penalty = 12 * (latest - sample.time) + 16 * load;
        if (penalty >= cost) continue;
        let gap = Infinity;
        for (let i = 1; i < chain.length; i++) {
          gap = Math.min(gap, segmentDistanceSquared(sample.x, sample.y, chain[i - 1], chain[i]));
        }
        const candidate = Math.sqrt(gap) + penalty;
        if (candidate < cost) {
          best = sample.at;
          cost = candidate;
        }
      }
      if (best === undefined) continue;
      updates.set(chain, best);
      groupSizes.set(at, groupSizes.get(at) - 1);
      groupSizes.set(best, (groupSizes.get(best) ?? 0) + 1);
    }
  }
  return groupAttachments(Array.from(updates, ([chain, at]) => ({ at, chains: [chain] })));
}

function trimLongLifts(walk, protectedEnds) {
  // An isolated short run is still drawn, but gains no flow by staying on the main.
  const trimmed = [];
  for (let pass = 0; pass < 6; pass++) {
    const gaps = walk.slice(1).map((chain, i) => distance(walk[i].at(-1), chain[0]));
    let best, cost = Infinity;
    for (let i = 1; i < walk.length; i++) {
      if (gaps[i - 1] <= maximumLift) continue;
      for (let from = Math.max(0, i - 9); from <= i; from++) {
        let length = 0;
        for (let to = from; to < Math.min(walk.length, i + 9); to++) {
          if (protectedEnds.has(walk[to][0]) || protectedEnds.has(walk[to].at(-1))) break;
          length += chainLength(walk[to]);
          if (to < i - 1 || length >= cost) continue;
          const next = walk[to + 1]?.[0];
          if (!from && !next) continue;
          if (from && next && distance(walk[from - 1].at(-1), next) > maximumLift) continue;
          best = [from, to - from + 1];
          cost = length;
        }
      }
    }
    if (!best) break;
    trimmed.push(...walk.splice(...best));
  }
  return trimmed;
}

function route(name, entry, chains, contours) {
  const gate = isGate(name);
  const canBeMain = (chain) => chainLength(chain) >= minimumMain
    && (name !== 'trang' || chain.every(([x, y]) => !onThornBranch(x, y)
      && (y <= 320 || Math.abs(Math.hypot(x - 500, y - 399) - 77) <= 9)));
  const guideMains = (contours ?? []).map(roundedChain);
  const main = chains.filter((chain) => chainLength(chain) >= (gate ? minimumMain : 40) && canBeMain(chain));
  let details = chains.filter((chain) => !main.includes(chain));
  main.push(...guideMains);
  const directed = name === 'trang' ? roundedChain(thornStem) : undefined;
  if (directed) main.push(directed);
  const [start, end] = strandTiming[name];
  const budget = (end - start - drawDelay) * childOptions.concurrent;
  const ceiling = 0.94 * budget * childOptions.maxSpeed / displayScale;
  let childLength = details.reduce((sum, chain) => sum + chainLength(chain), 0);
  if (childLength > ceiling) {
    for (const chain of details.filter(canBeMain).sort((a, b) => chainLength(b) - chainLength(a))) {
      if (childLength <= ceiling) break;
      main.push(chain);
      childLength -= chainLength(chain);
    }
    details = details.filter((chain) => !main.includes(chain));
  }
  for (;;) {
    const walk = walkFrom(main, entry, directed, gate ? guideMains[0] : undefined);
    const protectedEnds = new Set([...guideMains, ...walk.filter((chain) => chainLength(chain) > 80)]
      .flatMap((chain) => [chain[0], chain.at(-1)]));
    const trimmed = new Set(trimLongLifts(walk, protectedEnds));
    const childrenToRoute = [...details, ...trimmed];
    let attached = attachDetails(walk, childrenToRoute, reach);
    const attachedChains = new Set(attached.flatMap(({ chains: group }) => group));
    const orphans = childrenToRoute.filter((chain) => !attachedChains.has(chain));
    const orphaned = gate ? [] : orphans.filter((chain) => canBeMain(chain) && !trimmed.has(chain));
    const shortOrphans = orphans.filter((chain) => !orphaned.includes(chain));
    if (shortOrphans.length) attached = groupAttachments([...attached, ...attachDetails(walk, shortOrphans, Infinity)]);
    const progress = mainProgress(walk, entry, name);
    const { timeAt, pointAt } = progress;
    if (!orphaned.length) attached = attachEarlier(walk, attached, progress, end - 0.003);
    attached = attached.map(({ at, chains }) => ({ at: Math.round(at * 1e5) / 1e5, chains }));
    const { finishes, jobs, late } = lateDetails(attached, timeAt, end);
    if (!orphaned.length && !late.length) {
      const gaps = walk.slice(1).map((chain, i) => distance(walk[i].at(-1), chain[0])).filter((gap) => gap > 0);
      assert(walk.every((chain) => chainLength(chain) >= minimumMain), `${name} has a short main`);
      console.log(`${name}: ${walk.length} mains, ${gaps.filter((gap) => gap > maximumLift).length}/${gaps.length} lifts >40 px, longest ${Math.max(...gaps).toFixed(2)} px`);
      const length = attached.flatMap(({ chains }) => chains).reduce((px, c) => px + chainLength(c), 0);
      const children = attached.map(({ at, chains }) => ({ at, chains: chains.map((chain) => orientFrom(chain, pointAt(at))) }));
      const launches = children.flatMap(({ at, chains }) => {
        const [x, y] = pointAt(at);
        return chains.map((chain) => Math.sqrt(Math.min(...chain.slice(1).map((point, i) => segmentDistanceSquared(x, y, chain[i], point)))));
      });
      console.log(`  farthest child attachment ${Math.max(...launches).toFixed(1)} painting px (${launches.filter((gap) => gap > reach + 0.01).length} beyond ${reach})`);
      for (const [viewport, scale] of Object.entries(displayScales)) {
        const paths = childPaths(children, mainProgress(walk, entry, name, scale).timeAt, end, scale);
        const last = Math.max(...paths.map(({ tt }) => tt.at(-1)));
        assert(paths.length === childrenToRoute.length && last <= Math.fround(end), `${name} children at ${viewport}: ${last}/${end} s`);
        console.log(`  ${viewport}: ${paths.length} children, ${(length * scale).toFixed(0)} screen px, budget ${(budget * childOptions.speed).toFixed(0)}/${(budget * childOptions.maxSpeed).toFixed(0)}, last ${last.toFixed(6)}/${end.toFixed(2)} s`);
      }
      return { name, entry, main: walk, children };
    }

    assert(!gate, `${name}: ${late.length} late children, last ${Math.max(...finishes)} s`);
    // Seed distant detail pockets with their longest local stroke before tuning releases.
    const promote = new Set();
    if (orphaned.length) {
      for (const chain of orphaned.sort((a, b) => chainLength(b) - chainLength(a))) {
        if (![...promote].some((other) => distance(other[0], chain[0]) < reach / 2)) promote.add(chain);
      }
    } else {
      // Lift whole flowing strokes into the main walk to free the same work as many small jobs.
      let overflow = late.reduce((sum, { chain }) => sum + chainLength(chain), 0);
      const cutoff = jobs.at(-1).release - (end - start - drawDelay) / 2;
      const eligible = jobs.filter(({ chain, release }) =>
        canBeMain(chain) && !trimmed.has(chain) && release >= Math.min(late[0].release, cutoff));
      for (const { chain, release } of eligible) {
        if (release + chainLength(chain) * displayScale / childOptions.maxSpeed > end) {
          promote.add(chain);
          overflow -= chainLength(chain);
        }
      }
      eligible.sort((a, b) => chainLength(b.chain) - chainLength(a.chain));
      for (const { chain } of eligible) {
        if (overflow <= 0) break;
        if (promote.has(chain)) continue;
        promote.add(chain);
        overflow -= chainLength(chain);
      }
    }
    assert(promote.size, `No progress routing ${name}: ${late.length} late, last ${Math.max(...finishes)} s`);
    main.push(...promote);
    details = details.filter((chain) => !promote.has(chain));
  }
}

function tracePainting() {
  const map = inkMap(image, { sigma: 0.85, mode: 'bright', edges: 0.6 });
  const ridge = inkMap(image, { sigma: 0.85, mode: 'bright', edges: 0 });
  const coarse = inkMap(image, { sigma: 1.65, mode: 'bright', edges: 0.6 });
  const moonBranch = inkMap(image, { sigma: 0.85, mode: 'dark', edges: 0 });
  const lo = 0.078;
  // Suppress an edge response beside a bright centre before combining evidence.
  const bright = ridgePixels(ridge.data, lo, 1.35);
  const dark = ridgePixels(moonBranch.data, 0.13, 1.35);
  for (let i = 0; i < dark.length; i++) {
    // Collapse the two silhouette edges of the thin dark vine crossing the bright moon.
    if (Math.hypot(i % w - 500, Math.floor(i / w) - 399) > 73 || data[i] > 135) dark[i] = 0;
  }
  const centers = Float32Array.from(bright, (v, i) => Math.max(v, dark[i]));
  const edges = ridgePixels(map.data, lo, 1.35, centers);
  const ink = { w, h, data: Float32Array.from(centers, (v, i) => {
    const response = Math.max(v, edges[i]);
    const x = i % w, y = Math.floor(i / w);
    const sky = x > 330 && x < 686 && y > 285 && y < 575 && Math.hypot(x - 500, y - 399) > 77;
    return sky && coarse.data[i] < 0.13 && response < 0.26 ? 0 : response;
  }) };
  const support = ink.data.slice();
  const moonMask = subjects.strands.find(({ name }) => name === 'trang').polygons[0];
  for (let y = 241; y < 590; y++) {
    for (let x = 291; x < 709; x++) {
      const i = y * w + x;
      if (support[i] || map.data[i] < 0.1 || !inside(x, y, moonMask)) continue;
      // Bridge a pixel of silhouette evidence between two detected ridge pixels.
      for (const step of [1, w, w - 1, w + 1]) {
        if (ink.data[i - step] >= lineThreshold && ink.data[i + step] >= lineThreshold) {
          support[i] = lo;
          break;
        }
      }
    }
  }
  const chains = centerlines({ ...ink, data: support }, { hi: lineThreshold * 0.77, lo, minLen: 3 });
  const covered = traceHits([{ main: chains.map(roundedChain), children: [] }]);
  const missed = Float32Array.from(ink.data, (v, i) => !covered[i] && v >= lineThreshold ? v : 0);
  const residual = { w, h, data: Float32Array.from(ink.data, (v, i) => {
    if (!covered[i]) return v;
    return missed[i - 1] || missed[i + 1] || missed[i - w] || missed[i + w] ? v : 0;
  }) };
  for (const chain of centerlines(residual, { hi: lineThreshold, lo, minLen: 3 })) {
    if (chain.filter(([x, y]) => !covered[Math.round(y) * w + Math.round(x)]).length * 2 > chain.length) chains.push(chain);
  }
  return { ink, chains };
}

const { ink, chains } = tracePainting();
const split = splitBySubject(chains.map(roundedChain));
const pools = split.map((parts, id) => joinStrokes(parts, isGate(subjects.strands[id].name))
  .map((chain) => roundedChain(smoothChain(chain, { iterations: 0, tolerance: 0.32 }))));
const mainSeeds = pools.map((pool) => pool.filter((chain) => chainLength(chain) >= 40));

// Recover short sections of the moon's thin silhouette that the painting-wide trace skips.
const moonHits = traceHits([{ main: [...pools[moonId], roundedChain(thornStem)], children: [] }]);
const moonResidual = Float32Array.from(ink.data, (value, i) => {
  const x = i % w, y = Math.floor(i / w);
  if (value < 0.078 || x < 320 || x > 710 || y < 240 || y > 590 || subjectAt(x, y) !== moonId) return 0;
  if (moonHits[i] && [i - 1, i + 1, i - w, i + w].every((j) => moonHits[j] || ink.data[j] < lineThreshold)) return 0;
  return value;
});
for (const chain of centerlines({ w, h, data: moonResidual }, { hi: lineThreshold, lo: 0.078, minLen: 1 })) {
  if (chain.some(([x, y]) => !moonHits[Math.round(y) * w + Math.round(x)])) pools[moonId].push(roundedChain(chain));
}
const repairedMoon = traceHits([{ main: [...pools[moonId], roundedChain(thornStem)], children: [] }]);
const branchCrop = subjectCrop({ polygons: [thornOutline] }, 5);
for (let y = branchCrop.top; y < branchCrop.top + branchCrop.height; y++) {
  for (let x = branchCrop.left; x < branchCrop.left + branchCrop.width; x++) {
    const i = y * w + x;
    if (repairedMoon[i] || ink.data[i] < lineThreshold || !onThornBranch(x, y) || subjectAt(x, y) !== moonId) continue;
    // Trace isolated tips that thinning cannot turn into a multi-pixel chain.
    let tip = [x + 0.5, y], strength = 0;
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        if ((!dx && !dy) || subjectAt(x + dx, y + dy) !== moonId) continue;
        const candidate = ink.data[i + dy * w + dx];
        if (candidate > strength) {
          strength = candidate;
          tip = [x + dx, y + dy];
        }
      }
    }
    pools[moonId].push([[x, y], tip]);
  }
}

// A cloak fold near the mask seam can launch from a figure's route when its gate cannot reach it.
for (const side of ['trai', 'phai']) {
  const id = subjects.strands.findIndex(({ name }) => name === side);
  const figure = subjects.strands.findIndex(({ name }) => name === (side === 'trai' ? 'nang' : 'chang'));
  const seam = pools[id].filter((chain) => chainLength(chain) < 40 && chain[0][1] > 590
    && (side === 'trai' ? chain[0][0] > 265 : chain[0][0] < 750));
  const local = new Set(attachDetails(mainSeeds[id], seam, reach).flatMap(({ chains }) => chains));
  const moved = attachDetails(mainSeeds[figure], seam.filter((chain) => !local.has(chain)), reach).flatMap(({ chains }) => chains);
  pools[figure].push(...moved);
  pools[id] = pools[id].filter((chain) => !moved.includes(chain));
  console.log(`${side}: ${moved.length} detail chains launch from ${subjects.strands[figure].name} near the mask seam`);
}

const strands = subjects.strands.map(({ name, entry, contours }, i) => route(name, entry, pools[i], contours))
  .sort((a, b) => strandOrder.indexOf(a.name) - strandOrder.indexOf(b.name));

function traceHits(strands) {
  const hits = new Uint8Array(w * h);
  const radius = 1.5;
  for (const { main, children } of strands) {
    for (const chain of [...main, ...children.flatMap(({ chains }) => chains)]) {
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1], b = chain[i];
        for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1]) - radius)); y < h && y <= Math.max(a[1], b[1]) + radius; y++) {
          for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0]) - radius)); x < w && x <= Math.max(a[0], b[0]) + radius; x++) {
            if (segmentDistanceSquared(x, y, a, b) <= radius ** 2) hits[y * w + x] = 1;
          }
        }
      }
    }
  }
  return hits;
}

const hits = traceHits(strands);
const ownedHits = subjects.strands.map(({ name }) => traceHits([strands.find((strand) => strand.name === name)]));
const missed = new Uint8Array(w * h);
const counts = subjects.strands.map(() => ({ pixels: 0, hits: 0, owned: 0 }));
for (let i = 0; i < ink.data.length; i++) {
  if (ink.data[i] < lineThreshold) continue;
  const subject = subjectAt(i % w, Math.floor(i / w));
  counts[subject].pixels++;
  counts[subject].hits += hits[i];
  counts[subject].owned += ownedHits[subject][i];
  if (!ownedHits[subject][i]) {
    missed[i] = subject + 1;
    assert(subject !== moonId || !onThornBranch(i % w, Math.floor(i / w)), 'Untraced ink on the thorn branch');
  }
}
const total = counts.reduce((sum, count) => ({ pixels: sum.pixels + count.pixels, hits: sum.hits + count.hits }));
const coverage = total.hits / total.pixels;
const allChains = strands.flatMap(({ main, children }) => [...main, ...children.flatMap(({ chains }) => chains)]);
assert.equal(coverage, measureCoverage(ink, allChains, { threshold: lineThreshold, radius: 1.5 }));
for (const name of strandOrder) {
  const { pixels, owned } = counts[subjects.strands.findIndex((subject) => subject.name === name)];
  if (name === 'trang') assert(owned / pixels >= 0.96, 'Moon line coverage is below 96%');
  console.log(`${name} coverage: ${(100 * owned / pixels).toFixed(2)}% (${owned}/${pixels})`);
}
console.log(`Coverage: ${(100 * coverage).toFixed(2)}% (${total.hits}/${total.pixels})`);

const asset = { version: 1, size: [w, h], coverage, strands: strands.map(({ name, entry, main, children }) => ({
  name, entry, main: main.map((chain) => chain.flat()),
  children: children.map(({ at, chains }) => ({ at, chains: chains.map((chain) => chain.flat()) })),
})) };

function svgPaths(chains) {
  return chains.map((chain) => `M${chain.map((p) => p.join(',')).join('L')}`).join(' ');
}

async function reviewSheet(name, crop, scale, subject, mainsOnly = false) {
  const { left, top, width, height } = crop;
  const outWidth = width * scale, outHeight = height * scale;
  const paths = strands.filter((strand) => !subject || strand.name === subject.name).map(({ name, entry, main, children }) => {
    const color = colors[name];
    const hops = main.flatMap((chain, i) => {
      if (mainsOnly && i === 0) return [];
      const from = i ? main[i - 1].at(-1) : entry;
      return distance(from, chain[0]) > (mainsOnly ? 0 : 6) ? [[from, chain[0]]] : [];
    });
    const lifts = hops.map(([a, b]) => {
      const gap = distance(a, b);
      const bend = Math.min(18 / gap, 0.26) * (b[0] >= a[0] ? 1 : -1);
      const mid = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * bend,
        (a[1] + b[1]) / 2 - (b[0] - a[0]) * bend];
      return `M${a.join(',')}Q${mid.join(',')} ${b.join(',')}`;
    }).join(' ');
    const labels = main.map((chain, i) => {
      if (i > 0 && (i + 1) % 10 !== 0) return '';
      const [x, y] = chain[0];
      return `<circle cx="${x}" cy="${y}" r="2" fill="${color}" stroke="none"/>
        <text x="${x + 4}" y="${y - 3}" fill="${color}" stroke="#121212" stroke-width="2" paint-order="stroke"
          font-size="9" font-weight="bold" font-family="Arial, sans-serif">${i + 1}</text>`;
    }).join('');
    return `<g fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">
      <path stroke-width="${mainsOnly ? 0.95 : 0.7}" opacity="${mainsOnly ? 0.72 : 0.35}" stroke-dasharray="2 4" d="${mainsOnly ? lifts : svgPaths(hops)}"/>
      ${mainsOnly ? '' : `<path stroke-width="0.58" opacity="0.78" d="${svgPaths(children.flatMap(({ chains }) => chains))}"/>`}
      <path stroke-width="1.7" d="${svgPaths(main)}"/>
      ${mainsOnly ? labels : `<circle cx="${entry[0]}" cy="${entry[1]}" r="10" fill="#161616" stroke-width="1.5"/>
      <text x="${entry[0]}" y="${entry[1] + 4}" fill="${color}" stroke="none" font-size="12" font-family="Arial, sans-serif" text-anchor="middle">${strandOrder.indexOf(name) + 1}</text>`}
    </g>`;
  }).join('');
  const overlay = Buffer.from(`<svg width="${outWidth}" height="${outHeight}" viewBox="${left} ${top} ${width} ${height}">${paths}</svg>`);
  const layers = [{ input: overlay }];
  if (subject && !mainsOnly) {
    const id = subjects.strands.indexOf(subject) + 1;
    const red = Buffer.alloc(outWidth * outHeight * 4);
    for (let y = 0; y < outHeight; y++) {
      const row = (top + Math.floor(y / scale)) * w;
      for (let x = 0; x < outWidth; x++) {
        if (missed[row + left + Math.floor(x / scale)] !== id) continue;
        const i = (y * outWidth + x) * 4;
        red[i] = 255;
        red[i + 3] = 255;
      }
    }
    layers.push({ input: red, raw: { width: outWidth, height: outHeight, channels: 4 } });
  }
  await sharp(painting).extract(crop).resize(outWidth, outHeight).modulate({ brightness: 0.72 })
    .composite(layers).jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toFile(fileURLToPath(new URL(`${name}.jpg`, ledger)));
}

function subjectCrop({ polygons }, margin = 0) {
  const xs = polygons.flat().map(([x]) => x), ys = polygons.flat().map(([, y]) => y);
  const left = Math.max(0, Math.floor(Math.min(...xs)) - margin), top = Math.max(0, Math.floor(Math.min(...ys)) - margin);
  const right = Math.min(w, Math.ceil(Math.max(...xs)) + margin), bottom = Math.min(h, Math.ceil(Math.max(...ys)) + margin);
  return { left, top, width: right - left, height: bottom - top };
}

const json = JSON.stringify(asset);
const webp = await sharp(Buffer.from(ink.data.map((v) => v * 255)), { raw: { width: w, height: h, channels: 1 } })
  .toColourspace('b-w').webp({ quality: 82 }).toBuffer();
console.log(`JSON ${Buffer.byteLength(json)} B, WebP ${webp.length} B`);
assert(coverage >= 0.95, 'Painting line coverage is below 95%');
assert(Buffer.byteLength(json) < 600_000 && webp.length < 350_000, 'Loom assets exceed the shipping budget');
await Promise.all([
  reviewSheet('loom-routes', { left: 0, top: 0, width: w, height: h }, 1),
  ...subjects.strands.map((subject) => reviewSheet(`loom-routes-${subject.name}`, subjectCrop(subject), 2, subject)),
  ...subjects.strands.map((subject) => {
    const { main } = strands.find(({ name }) => name === subject.name);
    return reviewSheet(`loom-mains-${subject.name}`, subjectCrop({ polygons: main }, 18), 2, subject, true);
  }),
]);
await Promise.all([writeFile(new URL('home-loom.json', world), json), writeFile(new URL('home-ink.webp', world), webp)]);
