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
});
