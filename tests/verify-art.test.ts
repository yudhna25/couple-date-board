import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { checkArt } from '../scripts/verify-art.mjs';

const dir = mkdtempSync(join(tmpdir(), 'verify-art-'));
const canvas = (w: number, h: number, bg = { r: 0, g: 0, b: 0, alpha: 0 }) => sharp({ create: { width: w, height: h, channels: 4, background: bg } });
const dot = (size: number) => sharp({ create: { width: size, height: size, channels: 4, background: { r: 30, g: 26, b: 28, alpha: 1 } } }).png().toBuffer();

describe('checkArt', () => {
  it('passes a transparent square whose drawing keeps clear of every edge', async () => {
    const f = join(dir, 'ok.png');
    await canvas(200, 200).composite([{ input: await dot(120), left: 40, top: 40 }]).png().toFile(f);
    expect(await checkArt(f)).toMatchObject({ ok: true, width: 200, height: 200, corners: [0, 0, 0, 0], edges: { top: 0, right: 0, bottom: 0, left: 0 } });
  });

  it('fails a drawing cut at an edge, naming the edge', async () => {
    const f = join(dir, 'cut.png');
    await canvas(200, 200).composite([{ input: await dot(120), left: 40, top: 80 }]).png().toFile(f);
    const r = await checkArt(f);
    expect(r.ok).toBe(false);
    expect(r.edges?.bottom).toBeGreaterThan(0);
    expect(r.edges?.top).toBe(0);
  });

  it('fails an opaque background and a non-square image', async () => {
    const white = join(dir, 'white.png');
    await canvas(200, 200, { r: 255, g: 255, b: 255, alpha: 1 }).png().toFile(white);
    expect((await checkArt(white)).ok).toBe(false);
    const wide = join(dir, 'wide.png');
    await canvas(300, 200).composite([{ input: await dot(100), left: 100, top: 50 }]).png().toFile(wide);
    expect((await checkArt(wide)).ok).toBe(false);
  });
});
