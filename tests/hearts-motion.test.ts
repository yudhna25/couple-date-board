import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { burstHearts, flyHearts } from '@/lib/hearts';

// A minimal browser: hearts must not touch the DOM at all when the manga page asks for stillness.
function stubBrowser(artStyle: string, reduce: boolean) {
  const createElement = vi.fn(() => { throw new Error('created a particle'); });
  vi.stubGlobal('window', { matchMedia: () => ({ matches: reduce }) });
  vi.stubGlobal('document', {
    documentElement: { dataset: { artStyle } },
    getElementById: () => null,
    createElement,
    createElementNS: createElement,
    body: { appendChild: createElement },
  });
  return createElement;
}

const rect = { left: 0, top: 0, width: 10, height: 10 };
const el = { getBoundingClientRect: () => rect } as unknown as Element;

describe('hearts under reduced motion', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('creates no particles in the manga world when reduced motion is on', async () => {
    const created = stubBrowser('anime', true);
    burstHearts(20, 20);
    await flyHearts(el, el);
    expect(created).not.toHaveBeenCalled();
  });

  it('keeps the other worlds on their shortened bursts', () => {
    const created = stubBrowser('illustration', true);
    expect(() => burstHearts(20, 20)).toThrow('created a particle');
    expect(created).toHaveBeenCalled();
  });

  it('loads gothic motion and sound dynamically on the gothic path only, never statically', async () => {
    const src = readFileSync('src/lib/hearts.ts', 'utf8');
    expect(src).not.toMatch(/^\s*import\s+[\s\S]*?from\s+['"]@\/components\/gothic\//m);
    expect(src).toMatch(/import\(\s*['"]@\/components\/gothic\/motion['"]\s*\)/);
    expect(src).toMatch(/import\(\s*['"]@\/components\/gothic\/sound['"]\s*\)/);

    const motionLoaded = vi.fn();
    const soundLoaded = vi.fn();
    const petalBurst = vi.fn(async () => {});
    const vineBetween = vi.fn(async () => {});
    const buzz = vi.fn();
    const play = vi.fn();

    vi.resetModules();
    vi.doMock('@/components/gothic/motion', () => {
      motionLoaded();
      return { petalBurst, vineBetween, buzz };
    });
    vi.doMock('@/components/gothic/sound', () => {
      soundLoaded();
      return { gothicSound: { play } };
    });

    const hearts = await import('@/lib/hearts');
    expect(motionLoaded).not.toHaveBeenCalled();
    expect(soundLoaded).not.toHaveBeenCalled();

    stubBrowser('gothic', false);
    await hearts.burstHearts(40, 80, 7);
    expect(motionLoaded).toHaveBeenCalledOnce();
    expect(petalBurst).toHaveBeenCalledWith(40, 80, { n: 7, heart: true });
    expect(soundLoaded).not.toHaveBeenCalled();

    await hearts.flyHearts(el, el);
    expect(soundLoaded).toHaveBeenCalledOnce();
    expect(play).toHaveBeenCalledWith('hug');
    expect(buzz).toHaveBeenCalledWith([10, 30, 10, 30, 40]);
    expect(vineBetween).toHaveBeenCalledWith(el, el);

    vi.doUnmock('@/components/gothic/motion');
    vi.doUnmock('@/components/gothic/sound');
    vi.resetModules();
  });
});
