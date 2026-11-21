import { afterEach, expect, it, vi } from 'vitest';
import gsap from 'gsap';
import {
  bloom, buzz, drawIn, drawOut, EASE_IN, EASE_OUT, inkIn,
  petalBurst, reducedMotion, revive, vineBetween, wither,
} from '@/components/gothic/motion';

vi.mock('gsap', () => ({
  default: {
    registerPlugin: vi.fn(),
    set(targets: ReturnType<typeof fakeSvg> | ReturnType<typeof fakeSvg>[], vars: Record<string, unknown>) {
      for (const target of Array.isArray(targets) ? targets : [targets]) {
        for (const [key, value] of Object.entries(vars)) {
          if (key === 'clearProps') {
            for (const prop of String(value).split(',')) delete target.style[prop];
          } else {
            target.style[key] = String(value);
          }
        }
      }
    },
    to: vi.fn(),
  },
}));
vi.mock('gsap/dist/CustomEase', () => ({ CustomEase: { create: () => (t: number) => t } }));

function fakeSvg(state = 'bud') {
  return {
    dataset: { state },
    style: {} as Record<string, string>,
    getTotalLength: () => 100,
    querySelectorAll: () => [],
    setAttribute: vi.fn(),
  };
}

function stubBrowser(media: boolean, rmClass = false) {
  vi.stubGlobal('window', { matchMedia: (query: string) => ({ matches: media && query === '(prefers-reduced-motion: reduce)' }) });
  const createElement = vi.fn(() => { throw new Error('created a particle'); });
  vi.stubGlobal('document', {
    documentElement: { classList: { contains: (cls: string) => rmClass && cls === 'rm' } },
    createElement,
    createElementNS: createElement,
  });
  return createElement;
}

afterEach(() => vi.unstubAllGlobals());

it('uses the spec curves', () => {
  expect(EASE_IN).toBe('cubic-bezier(0.16,1,0.3,1)');
  expect(EASE_OUT).toBe('cubic-bezier(0.7,0,0.84,0)');
});

it('uses reduced motion from the browser or the app and is safe on the server', () => {
  expect(reducedMotion()).toBe(false);
  stubBrowser(false, true);
  expect(reducedMotion()).toBe(true);
  stubBrowser(true);
  expect(reducedMotion()).toBe(true);
});

it('sets the rose, path and ink end states synchronously when motion is reduced', async () => {
  stubBrowser(true);
  const rose = fakeSvg();
  const path = fakeSvg();
  const ink = fakeSvg();

  const opened = bloom(rose as never, 'now');
  expect(rose.dataset.state).toBe('now');
  await opened;
  const wilted = wither(rose as never);
  expect(rose.style.opacity).toBe('0.15');
  await wilted;
  const revived = revive(rose as never);
  expect(rose.dataset.state).toBe('open');
  expect(rose.style.opacity).toBeUndefined();
  await revived;

  const drawn = drawIn(path as never, 1, 1);
  expect(path.style.strokeDashoffset).toBe('0');
  await drawn;
  const erased = drawOut(path as never);
  expect(path.style.opacity).toBe('0');
  await erased;
  const revealed = inkIn(ink as never);
  expect(ink.style.opacity).toBe('1');
  expect(ink.style.filter).toBe('none');
  await revealed;
});

it('creates no overlays and does not read geometry under reduced motion', async () => {
  const createElement = stubBrowser(true);
  const target = { getBoundingClientRect: vi.fn() };
  await expect(petalBurst(10, 10)).resolves.toBeUndefined();
  await expect(vineBetween(target as never, target as never)).resolves.toBeUndefined();
  expect(target.getBoundingClientRect).not.toHaveBeenCalled();
  expect(createElement).not.toHaveBeenCalled();
});

it('primes the full path and waits for the draw tween', async () => {
  stubBrowser(false);
  const path = fakeSvg();
  let finish!: () => void;
  vi.mocked(gsap.to).mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }) as never);
  const completed = vi.fn();
  const drawing = drawIn(path as never, 0.6, 0.2).then(completed);
  expect(path.style.strokeDasharray).toBe('100 100');
  expect(path.style.strokeDashoffset).toBe('100');
  expect(gsap.to).toHaveBeenCalledWith(path, expect.objectContaining({ strokeDashoffset: 0, duration: 0.6, delay: 0.2 }));
  await Promise.resolve();
  expect(completed).not.toHaveBeenCalled();
  finish();
  await drawing;
  expect(completed).toHaveBeenCalledOnce();
});

it('vibrates when supported and tolerates the browser rejecting it', () => {
  const vibrate = vi.fn(() => { throw new Error('unavailable'); });
  vi.stubGlobal('navigator', { vibrate });
  expect(() => buzz([10, 30, 10])).not.toThrow();
  expect(vibrate).toHaveBeenCalledWith([10, 30, 10]);
});
