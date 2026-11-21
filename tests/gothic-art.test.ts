import { existsSync, readdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { resolveArtAsset, type ArtKey } from '@/lib/art-worlds';
import { GOTHIC_SCENES } from '@/worlds/gothic/world';
import { checkArt } from '../scripts/verify-art.mjs';

const KEYS = [
  'greet', 'hug', 'love', 'shy', 'sulk', 'selfie', 'cheers', 'adventure',
  'girl', 'boy', 'girlFace', 'boyFace',
] as const satisfies readonly ArtKey[];

it.each(KEYS)('%s is 640², transparent at every edge, and neutral', async (key) => {
  const file = `public/chars/worlds/gothic/${key}.webp`;
  expect(await checkArt(file)).toMatchObject({ ok: true, width: 640, height: 640 });
  const { data, info: { width, height } } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let maxEdgeAlpha = 0;
  let maxChannelSpread = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const alpha = data[offset + 3];
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        maxEdgeAlpha = Math.max(maxEdgeAlpha, alpha);
      }
      if (alpha > 0) {
        const red = data[offset];
        const green = data[offset + 1];
        const blue = data[offset + 2];
        maxChannelSpread = Math.max(maxChannelSpread, Math.max(red, green, blue) - Math.min(red, green, blue));
      }
    }
  }
  expect(maxEdgeAlpha).toBe(0);
  expect(maxChannelSpread).toBeLessThanOrEqual(2);
});

it('describes all twelve Gothic poses by name', () => {
  expect(resolveArtAsset('gothic', 'shy').alt).toMatch(/mặt nạ/);
  expect(resolveArtAsset('gothic', 'sulk').alt).toMatch(/chiếc ô/);
  for (const key of KEYS) {
    const alt = resolveArtAsset('gothic', key).alt;
    if (key !== 'boy' && key !== 'boyFace') expect(alt, key).toContain('Minthư');
    if (key !== 'girl' && key !== 'girlFace') expect(alt, key).toContain('Jue');
    expect(alt, key).toMatch(/ · Gothic$/);
  }
  expect(resolveArtAsset('pixel', 'hug').alt).toBe('Cặp đôi ôm nhau bay lơ lửng · Pixel');
});

it('ships every scene painting and credits every sound', () => {
  const { home, journey, vibe } = GOTHIC_SCENES;
  for (const url of [home, journey, ...Object.values(vibe)]) {
    expect(existsSync(`public${url}`), url).toBe(true);
  }
  const sounds = 'public/sounds/gothic';
  const approvedSounds = 'docs/superpowers/mocks/2026-11-20-gothic-v2/sounds';
  const mp3s = readdirSync(sounds).filter((file) => file.endsWith('.mp3'));
  const credits = readFileSync(`${sounds}/CREDITS.md`, 'utf8');
  expect(mp3s.sort()).toEqual(readdirSync(approvedSounds).filter((file) => file.endsWith('.mp3')).sort());
  for (const mp3 of mp3s) expect(credits, mp3).toContain(`\`${mp3}\``);
});
