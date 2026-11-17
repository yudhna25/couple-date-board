import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { WORLD_PACKS } from '@/worlds';

// The intro shows `girl` and `boy` whole under the board: art cut at the top edge shows up as a flat-chopped head.
const opaqueOnTopRow = async (file: string) => {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let n = 0;
  for (let x = 0; x < info.width; x++) if (data[x * 4 + 3] > 40) n++;
  return n;
};

describe('world mascot art', () => {
  for (const pack of WORLD_PACKS.filter((p) => p.mascots === 'pack')) {
    for (const key of ['girl', 'boy']) {
      const file = `public/chars/worlds/${pack.id}/${key}.webp`;
      it.runIf(existsSync(file))(`${pack.id}/${key} keeps the whole head inside the image`, async () => {
        expect(await opaqueOnTopRow(file)).toBe(0);
      });
    }
  }
});

describe('anime mascots: Minthư & Jue in manga ink', () => {
  const KEYS = ['greet', 'hug', 'love', 'shy', 'sulk', 'selfie', 'cheers', 'adventure', 'girl', 'boy', 'girlFace', 'boyFace'];
  for (const key of KEYS) {
    it(`${key} is 640², transparent, and clear of all four edges`, async () => {
      const { checkArt } = await import('../scripts/verify-art.mjs');
      const r = await checkArt(`public/chars/worlds/anime/${key}.webp`);
      expect(r, key).toMatchObject({ ok: true, width: 640, height: 640 });
    });
  }

  it('is described as Minthư and Jue, never the licensed characters', async () => {
    const { resolveArtAsset } = await import('@/worlds/art-worlds');
    for (const key of KEYS) {
      const alt = resolveArtAsset('anime', key as never).alt;
      expect(alt, key).not.toMatch(/Nagumo|Osaragi/);
    }
    expect(resolveArtAsset('anime', 'hug').alt).toContain('Minthư và Jue');
  });
});

describe('mascot cache-busting', () => {
  it('versions the URLs of worlds whose art was redrawn, so week-long caches pick up the new art', async () => {
    const { resolveArtAsset } = await import('@/worlds/art-worlds');
    expect(resolveArtAsset('anime', 'hug').src).toBe('/chars/worlds/anime/hug.webp?v=2');
    expect(resolveArtAsset('lollipop', 'girl').src).toBe('/chars/worlds/lollipop/girl.webp?v=2');
    expect(resolveArtAsset('cyberpunk', 'boy').src).toBe('/chars/worlds/cyberpunk/boy.webp?v=2');
    expect(resolveArtAsset('pixel', 'girl').src).toBe('/chars/worlds/pixel/girl.webp');
  });
});
