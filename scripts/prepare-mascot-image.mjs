import sharp from 'sharp';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

// Formatting only. Each full-body drawing is generated and reviewed separately, never cut from a grid.
const [style, key, source] = process.argv.slice(2);
const keys = ['greet', 'love', 'shy', 'sulk', 'hug', 'selfie', 'cheers', 'adventure', 'boy', 'girl', 'boyFace', 'girlFace'];
if (style !== 'anime' || !keys.includes(key) || !source) throw new Error('Usage: node scripts/prepare-mascot-image.mjs anime ART SOURCE');
const bytes = await readFile(source);
if (!(await sharp(bytes).metadata()).hasAlpha) throw new Error('Transparent source required');
const trimmed = await sharp(bytes).trim({ background: '#00000000', threshold: 5 }).png().toBuffer();
const dest = path.resolve('public/chars/worlds', style);
await mkdir(dest, { recursive: true });
const result = await sharp(trimmed)
  .resize(544, 544, { fit: 'contain', background: '#00000000' })
  .extend({ top: 48, bottom: 48, left: 48, right: 48, background: '#00000000' })
  .webp({ quality: 88, alphaQuality: 100, effort: 6 }).toBuffer();
const { data, info } = await sharp(result).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const bounds = { left: info.width, top: info.height, right: -1, bottom: -1 };
for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
  if (data[(y * info.width + x) * 4 + 3] < 10) continue;
  bounds.left = Math.min(bounds.left, x); bounds.right = Math.max(bounds.right, x);
  bounds.top = Math.min(bounds.top, y); bounds.bottom = Math.max(bounds.bottom, y);
}
if (bounds.left < 47 || bounds.top < 47 || bounds.right > 592 || bounds.bottom > 592) throw new Error('Unsafe silhouette bounds');
await writeFile(path.join(dest, key + '.webp'), result);
let manifest;
try { manifest = JSON.parse(await readFile(path.join(dest, 'assets.json'), 'utf8')); } catch { manifest = { style, assets: [] }; }
manifest.source = 'Individually reviewed images; see docs/art/mascot-corrections-2026-11-09.md';
manifest.assets = manifest.assets.filter(a => a.art !== key);
manifest.assets.push({ art: key, source: path.basename(source), width: 640, height: 640, bytes: result.length, bounds });
manifest.assets.sort((a, b) => keys.indexOf(a.art) - keys.indexOf(b.art));
await writeFile(path.join(dest, 'assets.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ art: key, bytes: result.length, bounds }));
