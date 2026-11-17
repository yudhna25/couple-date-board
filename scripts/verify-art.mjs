// Verifies AI-drawn mascot art before it ships, then installs it as a square webp.
//   node scripts/verify-art.mjs <in.png> --size 640 --out public/chars/worlds/anime/<key>.webp [--fit] [--compare <compare.png>]
// --fit crops away empty transparent space and re-pads to an even 4% margin before checking.
// Never trust the artist's own report: the file must exist, be square, have transparent corners
// and keep the drawing clear of every edge (a cut-off head is a failed image).
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const OPAQUE = 40;

export async function checkArt(file) {
  if (!existsSync(file)) return { ok: false, reason: `missing ${file}` };
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const a = (x, y) => data[(y * w + x) * 4 + 3];
  const corners = [a(0, 0), a(w - 1, 0), a(0, h - 1), a(w - 1, h - 1)];
  const edges = { top: 0, right: 0, bottom: 0, left: 0 };
  for (let x = 0; x < w; x++) { if (a(x, 0) > OPAQUE) edges.top++; if (a(x, h - 1) > OPAQUE) edges.bottom++; }
  for (let y = 0; y < h; y++) { if (a(0, y) > OPAQUE) edges.left++; if (a(w - 1, y) > OPAQUE) edges.right++; }
  const ok = w === h && corners.every((c) => c === 0) && Object.values(edges).every((n) => n === 0);
  return { ok, width: w, height: h, corners, edges };
}

/** Crop to the drawing (alpha > 8) and re-pad it, centred, to a square with `margin` clear on every side. */
export async function fitArt(input, out, size = 640, margin = 0.04) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) throw new Error(`empty drawing: ${input}`);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const inner = Math.round(size * (1 - 2 * margin));
  const scale = inner / Math.max(bw, bh);
  const dw = Math.max(1, Math.round(bw * scale)), dh = Math.max(1, Math.round(bh * scale));
  const drawing = await sharp(input).extract({ left: x0, top: y0, width: bw, height: bh }).resize(dw, dh).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: drawing, left: Math.round((size - dw) / 2), top: Math.round((size - dh) / 2) }])
    .png().toFile(out);
}

async function main(argv) {
  const [input, ...rest] = argv;
  const opt = (name) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest[i + 1] : undefined; };
  const size = Number(opt('size') ?? 640);
  const out = opt('out');
  if (rest.includes('--fit')) {
    const fitted = `${input}.fit.png`;
    await fitArt(input, fitted, size);
    return main([fitted, ...rest.filter((a) => a !== '--fit')]);
  }
  const report = await checkArt(input);
  console.log(JSON.stringify(report));
  if (!report.ok) process.exit(1);
  const compare = opt('compare');
  if (compare) {
    // On grey so transparency and stray marks are visible to the reviewer.
    await sharp(input).resize(size, size).flatten({ background: { r: 200, g: 200, b: 210 } }).png().toFile(compare);
  }
  if (out) {
    await sharp(input).resize(size, size).webp({ quality: 88, alphaQuality: 100 }).toFile(out);
    console.log(`installed ${out}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
