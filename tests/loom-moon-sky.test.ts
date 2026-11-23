import { describe, expect, it } from 'vitest';
import { readMoonSky, skyAt } from '@/components/intro/loom/moon-sky';

type Px = (x: number, y: number) => number;

// A fake 2D canvas: drawImage(img, dx, dy) picks the image, getImageData reads its pixels (grey levels 0..1).
function fakeDoc(images: Map<unknown, Px>) {
  return {
    createElement: () => {
      let src: Px = () => 0, dx = 0, dy = 0;
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage: (img: unknown, x: number, y: number) => { src = images.get(img) ?? (() => 0); dx = x; dy = y; },
          getImageData: (sx: number, sy: number, w: number, h: number) => {
            const data = new Uint8ClampedArray(w * h * 4);
            for (let y = 0; y < h; y++) {
              for (let x = 0; x < w; x++) {
                const v = Math.round(255 * src(sx + x - dx, sy + y - dy));
                const i = (y * w + x) * 4;
                data[i] = data[i + 1] = data[i + 2] = v;
                data[i + 3] = 255;
              }
            }
            return { data, width: w, height: h };
          },
        }),
      };
    },
  } as unknown as Document;
}

const MOON = { x: 500, y: 398, r: 76 };
const paint = { naturalWidth: 1024, naturalHeight: 1536 } as HTMLImageElement;
const ink = { naturalWidth: 1024, naturalHeight: 1536 } as HTMLImageElement;
const HEAD = { x: 515, y: 560, r: 26 };
const inHead = (x: number, y: number) => Math.hypot(x - HEAD.x, y - HEAD.y) < HEAD.r;

// Bright sky below the moon, dark above; a dark curly head drawn in ink below the moon;
// a bright stone band drawn in ink above it.
const painting: Px = (x, y) => {
  if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r) return 0.85;
  if (inHead(x, y)) return 0.05;
  if (y > 200 && y < 230) return 0.7;
  return y > MOON.y ? 0.4 : 0.08;
};
const inkMap: Px = (x, y) => {
  const d = Math.hypot(x - HEAD.x, y - HEAD.y);
  if (Math.abs(d - HEAD.r) < 1.5) return 0.6;
  if (d < HEAD.r && (x + y) % 8 === 0) return 0.5;
  if (y > 200 && y < 230 && (x % 9 === 0 || y % 9 === 0)) return 0.5;
  return 0;
};

describe('moon sky', () => {
  const sky = readMoonSky(fakeDoc(new Map<unknown, Px>([[paint, painting], [ink, inkMap]])), paint, ink, MOON)!;

  it('reads a sky map around the moon', () => {
    expect(sky).not.toBeNull();
    expect(sky.lum.length).toBe(sky.n * sky.n);
  });

  it('carries the bright sky across a dark head, so the head does not show before its strand', () => {
    expect(skyAt(sky, HEAD.x, HEAD.y)).toBeGreaterThan(0.33);
    expect(Math.abs(skyAt(sky, HEAD.x, HEAD.y) - skyAt(sky, HEAD.x + 70, HEAD.y))).toBeLessThan(0.05);
  });

  it('keeps the dark sky dark across a bright stone band', () => {
    expect(skyAt(sky, 400, 215)).toBeLessThan(0.16);
  });

  it('leaves the moon itself out of the sky', () => {
    expect(skyAt(sky, MOON.x, MOON.y + MOON.r * 1.15)).toBeLessThan(0.5);
  });

  it('gives up when the painting cannot be read', () => {
    const doc = { createElement: () => ({ getContext: () => null }) } as unknown as Document;
    expect(readMoonSky(doc, paint, ink, MOON)).toBeNull();
  });
});
