import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { checkArt } from './verify-art.mjs';

const [source = 'docs/superpowers/art/gothic-mascots-v3'] = process.argv.slice(2);
const destination = 'public/chars/worlds/gothic';
const keys = [
  'greet', 'hug', 'love', 'shy', 'sulk', 'selfie', 'cheers', 'adventure',
  'girl', 'boy', 'girlFace', 'boyFace',
];
const size = 640;
const featherWidth = size * 0.07;
const assets = [];

await mkdir(destination, { recursive: true });
for (const art of keys) {
  const name = `${art}.webp`;
  const data = await sharp(join(source, name)).resize(size, size).ensureAlpha().raw().toBuffer();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.min(x, y, size - 1 - x, size - 1 - y);
      const t = Math.min(1, distance / featherWidth);
      const alpha = (y * size + x) * 4 + 3;
      data[alpha] = Math.round(data[alpha] * t * t * (3 - 2 * t));
    }
  }

  const file = join(destination, name);
  const { size: bytes } = await sharp(data, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 88, alphaQuality: 100 })
    .toFile(file);
  const report = await checkArt(file);
  console.log(JSON.stringify({ art, ...report }));
  if (!report.ok || report.width !== size || report.height !== size) {
    throw new Error(`Gothic mascot failed verification: ${file}`);
  }
  assets.push({ art, width: report.width, height: report.height, bytes });
}

await writeFile(join(destination, 'assets.json'), JSON.stringify({ style: 'gothic', source, assets }, null, 2) + '\n');
