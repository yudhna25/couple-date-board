import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
await mkdir('public/icons', { recursive: true });
const heart = '<path d="M256 370S125 294 125 208c0-71 92-90 131-30 39-60 131-41 131 30 0 86-131 162-131 162Z" fill="#fff9ee"/>';
for (const size of [192,512,180]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="104" fill="#c83843"/>${heart}</svg>`;
  await sharp(Buffer.from(svg)).resize(size,size).png().toFile(`public/icons/icon-${size}.png`);
}
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${heart}</svg>`)).resize(96,96).png().toFile('public/icons/badge-96.png');
