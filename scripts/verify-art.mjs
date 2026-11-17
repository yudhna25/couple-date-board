// Verifies AI-drawn mascot art before it ships, then installs it as a square webp.
//   node scripts/verify-art.mjs <in.png> --size 640 --out public/chars/worlds/anime/<key>.webp [--compare <compare.png>]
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

async function main(argv) {
  const [input, ...rest] = argv;
  const opt = (name) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest[i + 1] : undefined; };
  const size = Number(opt('size') ?? 640);
  const out = opt('out');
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
