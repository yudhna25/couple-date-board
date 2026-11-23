import { afterEach, expect, it, vi } from 'vitest';
import { useSilkSupport } from '@/components/silk/useSilkSupport';

// Exercise the hook's browser effect in Node; React's state/effect scheduling
// boundary is replaced, while capability detection and event handling run.
const hooks = vi.hoisted(() => ({ values: [] as boolean[], cleanup: undefined as (() => void) | undefined }));
vi.mock('react', () => ({
  useState: () => [null, (value: boolean) => hooks.values.push(value)],
  useEffect: (effect: () => (() => void)) => { hooks.cleanup = effect(); },
}));

function browser(reducedMotion: boolean, webgl2: boolean) {
  hooks.values = []; hooks.cleanup = undefined;
  const motion = Object.assign(new EventTarget(), { matches: reducedMotion });
  const loseContext = vi.fn();
  const getContext = vi.fn((kind: string) => kind === 'webgl2' && !webgl2 ? null : { getExtension: () => ({ loseContext }) });
  const createElement = vi.fn(() => ({ getContext }));
  vi.stubGlobal('window', { matchMedia: () => motion });
  vi.stubGlobal('document', { createElement });
  return { motion, loseContext, getContext, createElement };
}
afterEach(() => { hooks.cleanup?.(); vi.unstubAllGlobals(); });

it('rejects WebGL1-only devices before the three.js chunk can load', () => {
  const { getContext } = browser(false, false);
  useSilkSupport();
  expect(hooks.values).toEqual([false]);
  expect(getContext).toHaveBeenCalledTimes(1);
});
it('does not allocate a GL probe under reduced motion', () => {
  const { createElement } = browser(true, true);
  useSilkSupport();
  expect(hooks.values).toEqual([false]);
  expect(createElement).not.toHaveBeenCalled();
});
it('releases the probe context and reacts to motion changes until unmounted', () => {
  const { motion, loseContext } = browser(false, true);
  useSilkSupport();
  expect(hooks.values).toEqual([true]);
  expect(loseContext).toHaveBeenCalledOnce();
  motion.matches = true; motion.dispatchEvent(new Event('change'));
  expect(hooks.values).toEqual([true, false]);
  hooks.cleanup?.(); hooks.cleanup = undefined;
  motion.matches = false; motion.dispatchEvent(new Event('change'));
  expect(hooks.values).toEqual([true, false]);
});

it('caches WebGL2 capability per document so remounting across tab switches probes only once', () => {
  const { getContext, loseContext } = browser(false, true);
  useSilkSupport(true);
  hooks.cleanup?.(); hooks.cleanup = undefined;
  useSilkSupport(true);
  expect(getContext).toHaveBeenCalledTimes(1);
  expect(loseContext).toHaveBeenCalledTimes(1);
  expect(hooks.values).toEqual([true, true]);
});
