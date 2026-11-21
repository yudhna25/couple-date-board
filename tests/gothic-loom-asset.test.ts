import { readFileSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { LoomAsset } from '../src/lib/loom/asset';

const routes = 'public/worlds/gothic/home-loom.json';
const asset: LoomAsset = JSON.parse(readFileSync(routes, 'utf8'));

function allChains({ strands }: LoomAsset) {
  return strands.flatMap(({ main, children }) => [...main, ...children.flatMap(({ chains }) => chains)]);
}

function inBounds(chain: number[], width: number, height: number) {
  return chain.length >= 4 && chain.length % 2 === 0
    && chain.every((coordinate, i) => Number.isInteger(coordinate * 2)
      && coordinate >= 0 && coordinate < (i % 2 === 0 ? width : height));
}

function maxStep(chain: number[]) {
  let longest = 0;
  for (let i = 2; i < chain.length; i += 2) {
    longest = Math.max(longest, Math.hypot(chain[i] - chain[i - 2], chain[i + 1] - chain[i - 1]));
  }
  return longest;
}

it('covers at least 95% of the painting\'s lines', () => {
  expect(asset.coverage).toBeGreaterThanOrEqual(0.95);
});

it('has the five painting strands, each with detail clusters', () => {
  expect(asset.strands.map((s) => s.name).sort()).toEqual(['chang', 'nang', 'phai', 'trai', 'trang']);
  for (const s of asset.strands) {
    expect(s.children.length).toBeGreaterThan(10);
    expect(s.children.every(({ at }) => at >= 0 && at <= 1)).toBe(true);
  }
});

it('keeps every point on the painting and every chain smooth', () => {
  for (const c of allChains(asset)) {
    expect(inBounds(c, 1024, 1536)).toBe(true);
    expect(maxStep(c)).toBeLessThanOrEqual(6);
  }
});

it('stays small enough to ship', () => {
  expect(statSync(routes).size).toBeLessThan(600_000);
  expect(statSync('public/worlds/gothic/home-ink.webp').size).toBeLessThan(350_000);
});
