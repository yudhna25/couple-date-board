// Hand-inked 9-slice frames for the Anime world (border-image sources).
// Seeded, so `node scripts/ink-borders.mjs` always rewrites the same files.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const INK_FRAMES = {
  card: { w: 96, h: 96, slice: 14, seed: 11, wobble: 1.6, weight: 2.6 },
  button: { w: 64, h: 48, slice: 10, seed: 23, wobble: 1.2, weight: 2.2 },
  field: { w: 64, h: 40, slice: 8, seed: 5, wobble: 0.9, weight: 1.8 },
  bubble: { w: 96, h: 96, slice: 16, seed: 31, wobble: 1.6, weight: 2.4, tail: true },
  tab: { w: 64, h: 48, slice: 10, seed: 17, wobble: 1.2, weight: 2.2 },
};

const INK = '#1E1A1C';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Number(n.toFixed(1));

/** One pass of four separate strokes, each overshooting its corners a little, like a pen. */
function pass({ w, h, slice, wobble, weight }, rand, shift, bubble) {
  const m = weight + wobble; // keep the stroke inside the viewBox
  const bottom = bubble ? h - slice * 0.75 : h - m;
  const clampX = (x) => Math.min(w - 0.5, Math.max(0.5, x));
  const clampY = (y) => Math.min(h - 0.5, Math.max(0.5, y));
  const corners = [[m, m], [w - m, m], [w - m, bottom], [m, bottom]];
  let d = '';
  for (let e = 0; e < 4; e++) {
    const [x0, y0] = corners[e];
    const [x1, y1] = corners[(e + 1) % 4];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len; // along the edge
    const nx = -uy, ny = ux;                          // across it
    const over = () => 2 + rand() * 2;
    const pts = [];
    let t = -over();
    while (t < len + 2) {
      const j = (rand() - 0.5) * wobble + shift;
      pts.push([clampX(x0 + ux * t + nx * j), clampY(y0 + uy * t + ny * j)]);
      t += 6 + rand() * 4;
    }
    const end = len + over();
    pts.push([clampX(x0 + ux * end + nx * shift), clampY(y0 + uy * end + ny * shift)]);
    d += `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')} `;
  }
  if (bubble) {
    // Speech tail inside the bottom-left corner slice, so 9-slice never repeats it.
    const x = m + 3;
    d += `M${f(x)} ${f(bottom)} L${f(x - 1 + shift)} ${f(h - 1)} L${f(x + slice * 0.55)} ${f(bottom)} `;
  }
  return d.trim();
}

export function inkFrame(params) {
  const rand = rng(params.seed);
  const bubble = params.tail === true;
  const main = pass(params, rand, 0, bubble);
  const second = pass(params, rng(params.seed + 1000), 0.6, bubble);
  const stroke = (d, width) =>
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${params.w} ${params.h}" width="${params.w}" height="${params.h}" data-params='${JSON.stringify(params)}'>`
    + stroke(main, params.weight) + stroke(second, f(params.weight * 0.7)) + '</svg>\n';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  mkdirSync('public/worlds/anime/ink', { recursive: true });
  for (const [name, params] of Object.entries(INK_FRAMES)) {
    writeFileSync(`public/worlds/anime/ink/${name}.svg`, inkFrame(params));
    console.log(`public/worlds/anime/ink/${name}.svg`);
  }
}
