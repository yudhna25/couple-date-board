import { describe, expect, it } from 'vitest';
import { getPreloaderSkin } from '@/worlds';
import { COUNTERS } from '@/components/preloader/variants';

describe('world intro skins', () => {
  it.each([
    ['anime', 'ink', 'ribbon-ink'],
    ['cyberpunk', 'glitch', 'ribbon-neon'],
    ['retro', 'flip', 'ribbon-tape'],
    ['lollipop', 'jelly', 'ribbon-candy'],
    ['pixel', 'step', 'ribbon-pixel'],
  ] as const)('%s selects its own skin', (id, counter, ribbonClass) => {
    expect(getPreloaderSkin(id)).toEqual({ counter, ribbonClass });
    expect(COUNTERS[counter]).toBeTypeOf('function');
    if (counter !== 'ink') expect(COUNTERS[counter]).not.toBe(COUNTERS.ink);
  });
  it('provides a real roll counter', () => {
    expect(COUNTERS.roll).not.toBe(COUNTERS.ink);
  });
});

it('keeps every counter finite and finishes the flip on its final value', async () => {
  const { worldMotion } = await import('@/worlds/motion');
  const { default: gsap } = await import('gsap');
  gsap.globalTimeline.pause();
  const cells: FakeElement[] = [];
  const children: FakeElement[] = [];
  class FakeElement {
    scaleX = 1; scaleY = 1; x = 0; yPercent = 0; xPercent = 0; rotationX = 0; opacity = 1; clipPath = '';
    style: Record<string, string> = {};
    getBoundingClientRect() { return { left: 0 }; }
    dataset: Record<string, string> = {};
    className = '';
    textContent: string | null = '';
    classList = { add: (_name: string) => {} };
    parentElement = { append: (el: FakeElement) => { cells.push(el); } };
    append(...items: unknown[]) { children.push(...items.filter((x): x is FakeElement => x instanceof FakeElement)); }
    remove() { const i = cells.indexOf(this); if (i >= 0) cells.splice(i, 1); }
    replaceChildren() {}
    setAttribute(_name: string, _value: string) {}
    cloneNode() { return new FakeElement(); }
    querySelector(_selector: string) { return new FakeElement(); }
    querySelectorAll(_selector: string) { return [new FakeElement(), new FakeElement()]; }
  }
  const previous = globalThis.document;
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => new FakeElement(), createTextNode: (text: string) => text,
  } });
  try {
    const element = new FakeElement() as unknown as HTMLElement;
    for (const builder of Object.values(COUNTERS)) {
      const timeline = builder(element, 123, worldMotion('pixel'));
      expect(timeline.duration()).toBeGreaterThan(0);
      expect(timeline.duration()).toBeLessThanOrEqual(1.6);
      timeline.kill();
    }
    const flip = COUNTERS.flip(element, 1234, worldMotion('retro'));
    const [top, bottom] = children.slice(-2);
    flip.progress(1);
    expect(top.rotationX).toBe(0);
    expect(bottom.rotationX).toBe(0);
    expect(top.textContent).toBe('1.234');
    expect(bottom.textContent).toBe('1.234');
    flip.kill();
  } finally {
    Object.defineProperty(globalThis, 'document', { configurable: true, value: previous });
    gsap.globalTimeline.clear(); gsap.globalTimeline.resume();
  }
});

it('registers a distinct bow for every world', async () => {
  const { WORLD_UI } = await import('@/worlds/ui');
  for (const id of ['anime', 'cyberpunk', 'retro', 'lollipop', 'pixel']) {
    expect(WORLD_UI[id].bow, id).toBeTypeOf('function');
    expect(WORLD_UI[id].bow, id).not.toBe(WORLD_UI.illustration.bow);
  }
});

it('exposes a single accessible counter value', async () => {
  const { readFileSync } = await import('node:fs');
  const component = readFileSync('src/components/preloader/Preloader.tsx', 'utf8');
  expect(component).toMatch(/className="intro-count" aria-hidden/);
  expect(component).toMatch(/daysCount\.toLocaleString\('vi-VN'\)/);

});
