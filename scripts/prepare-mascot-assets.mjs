import sharp from 'sharp';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';

// Deterministic crop / compression only. Artwork comes from the image-generation tool.
const [style, source] = process.argv.slice(2);
const keys = ['greet','love','shy','sulk','hug','selfie','cheers','adventure','boy','girl','boyFace','girlFace'];
if (!['cyberpunk','retro','lollipop','pixel'].includes(style) || !source) throw new Error('Usage: node scripts/prepare-mascot-assets.mjs STYLE SHEET_PATH. Anime must use individually reviewed images via prepare-mascot-image.mjs.');
const dest = path.resolve('public/chars/worlds', style);
await mkdir(dest, { recursive: true });
const bytes = await readFile(source);
const info = await sharp(bytes).metadata();
if (!info.hasAlpha) throw new Error('A transparent source is required');
const width = info.width, height = info.height;
const report = [];
for (let i = 0; i < keys.length; i++) {
  const col = i % 3, row = Math.floor(i / 3);
  // Four-pixel internal gutters exclude tiny ink fragments from an adjacent generated cell.
  const left = Math.round(col * width / 3) + (col ? 4 : 0), top = Math.round(row * height / 4) + (row ? 4 : 0);
  const w = Math.round((col + 1) * width / 3) - (col < 2 ? 4 : 0) - left;
  const h = Math.round((row + 1) * height / 4) - (row < 3 ? 4 : 0) - top;
  const cropped = await sharp(bytes).extract({ left, top, width: w, height: h }).png().toBuffer();
  const trimmed = await sharp(cropped).trim({ background: '#00000000', threshold: 5 }).png().toBuffer();
  const target = path.join(dest, keys[i] + '.webp');
  const result = await sharp(trimmed).resize({ width: 512, height: 512, fit: 'contain', background: '#00000000', kernel: style === 'pixel' ? 'nearest' : 'lanczos3' })
    .webp({ quality: 86, alphaQuality: 100, effort: 4, lossless: style === 'pixel' }).toFile(target);
  report.push({ art: keys[i], width: result.width, height: result.height, bytes: result.size });
}
await writeFile(path.join(dest, 'assets.json'), JSON.stringify({ style, source: path.basename(source), assets: report }, null, 2) + '\n');
console.log(JSON.stringify({ style, size: [width,height], assets: report }));
