import { describe, expect, it } from 'vitest';
import { BRANCH_REACH, nearBranch, readMoonBranch } from '@/components/intro/loom/moon-branch';

// A fake 2D canvas over a 1024×1536 ink map: `ink(x, y)` gives the ink level (0..1) at a painting pixel.
function fakeDoc(ink: (x: number, y: number) => number) {
  let dx = 0, dy = 0;
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      drawImage: (_img: unknown, x: number, y: number) => { dx = x; dy = y; },
      getImageData: (sx: number, sy: number, w: number, h: number) => {
        const data = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const v = Math.round(255 * ink(sx + x - dx, sy + y - dy));
            const i = (y * w + x) * 4;
            data[i] = data[i + 1] = data[i + 2] = v;
            data[i + 3] = 255;
          }
        }
        return { data, width: w, height: h };
      },
    }),
  };
  return { createElement: () => canvas } as unknown as Document;
}

const MOON = { x: 500, y: 398, r: 76 };
const inkImg = { naturalWidth: 1024, naturalHeight: 1536 } as HTMLImageElement;

describe('moon branch', () => {
  it('marks the painting pixels near a drawn line across the moon, out to the reach', () => {
    const doc = fakeDoc((x, y) => (y === 380 && x >= 460 && x <= 520 ? 0.6 : 0));
    const branch = readMoonBranch(doc, inkImg, MOON)!;
    expect(branch).not.toBeNull();
    expect(nearBranch(branch, 490, 380)).toBe(true);
    expect(nearBranch(branch, 490, 380 + BRANCH_REACH)).toBe(true);
    expect(nearBranch(branch, 490, 380 + BRANCH_REACH + 2)).toBe(false);
    expect(nearBranch(branch, 500, 440)).toBe(false);
  });

  it("ignores the moon's faint crater lines", () => {
    const doc = fakeDoc((x, y) => (y === 380 && x >= 460 && x <= 520 ? 0.1 : 0));
    const branch = readMoonBranch(doc, inkImg, MOON)!;
    expect(nearBranch(branch, 490, 380)).toBe(false);
  });

  it('gives up when the ink map cannot be read', () => {
    const doc = { createElement: () => ({ getContext: () => null }) } as unknown as Document;
    expect(readMoonBranch(doc, inkImg, MOON)).toBeNull();
  });
});
