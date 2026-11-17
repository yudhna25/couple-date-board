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
