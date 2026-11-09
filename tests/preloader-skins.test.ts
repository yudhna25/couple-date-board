import { describe, expect, it } from 'vitest';
import { getPreloaderSkin } from '@/worlds';
import { COUNTERS, CURTAINS } from '@/components/preloader/variants';

describe('world intro skins', () => {
  it.each([
    ['anime', 'ink', 'slash', 'ribbon-ink'],
    ['cyberpunk', 'glitch', 'scan', 'ribbon-neon'],
    ['retro', 'flip', 'crt', 'ribbon-tape'],
    ['lollipop', 'jelly', 'drip', 'ribbon-candy'],
    ['pixel', 'step', 'blocks', 'ribbon-pixel'],
  ] as const)('%s selects its own skin', (id, counter, curtain, ribbonClass) => {
    expect(getPreloaderSkin(id)).toEqual({ counter, curtain, ribbonClass });
    expect(COUNTERS[counter]).toBeTypeOf('function');
    expect(CURTAINS[curtain]).toBeTypeOf('function');
    if (counter !== 'ink') expect(COUNTERS[counter]).not.toBe(COUNTERS.ink);
    expect(CURTAINS[curtain]).not.toBe(CURTAINS.tear);
  });
  it('provides a real roll counter', () => {
    expect(COUNTERS.roll).not.toBe(COUNTERS.ink);
  });
});

it('keeps every variant finite and the block curtain within 120 cells', async () => {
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
    for (const builder of Object.values(CURTAINS)) {
      const timeline = builder(element, worldMotion('pixel'));
      expect(timeline.duration()).toBeGreaterThan(0);
      expect(timeline.duration()).toBeLessThanOrEqual(.85);
      timeline.kill();
    }
    expect(cells.length).toBe(0);
    const flip = COUNTERS.flip(element, 1234, worldMotion('retro'));
    const [top, bottom] = children.slice(-2);
    flip.progress(1);
    expect(top.rotationX).toBe(0);
    expect(bottom.rotationX).toBe(0);
    expect(top.textContent).toBe('1.234');
    expect(bottom.textContent).toBe('1.234');
    flip.kill();
    const blocks = CURTAINS.blocks(element, worldMotion('pixel'));
    expect(cells.length).toBe(0);
    blocks.progress(.1);
    expect(cells.length).toBe(100);
    blocks.progress(1);
    expect(cells.length).toBe(0);
    const interrupted = CURTAINS.blocks(element, worldMotion('pixel'));
    interrupted.progress(.1);
    expect(cells.length).toBe(100);
    interrupted.kill();
    expect(cells.length).toBe(0);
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

it('exposes a single accessible counter value and clears drip before the root fade', async () => {
  const { readFileSync } = await import('node:fs');
  const component = readFileSync('src/components/preloader/Preloader.tsx', 'utf8');
  expect(component).toMatch(/className="intro-count" aria-hidden/);
  expect(component).toMatch(/daysCount\.toLocaleString\('vi-VN'\)/);
  const variants = readFileSync('src/components/preloader/variants.ts', 'utf8');
  expect(variants).toContain('polygon(0 100%,17% 100%,33% 100%,50% 100%,67% 100%,83% 100%,100% 100%,100% 100%,0 100%)');
});
