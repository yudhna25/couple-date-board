import { expect, it, vi } from 'vitest';
import { loadScene, SCENE_LOADERS } from '@/components/intro/scenes';
import { partnerNames, sceneFit, sceneOffset, sceneVars, slotToViewport } from '@/components/intro/scenes/stage';
import { WORLD_PACKS } from '@/worlds';
import { CUT, STEP, sceneAct, type IntroScene, type SceneTrack } from '@/components/intro/scenes/types';

const viewports = [
  { vw: 390, vh: 844, scale: 1, x: 0, y: 0 },
  { vw: 1440, vh: 900, scale: 900 / 844, x: 512.06, y: 0 },
  { vw: 844, vh: 390, scale: 390 / 844, x: 331.9, y: 0 },
  { vw: 320, vh: 568, scale: 568 / 844, x: 28.77, y: 0 },
];

it.each(viewports)('fits and centres the canvas in $vw × $vh', ({ vw, vh, scale, x, y }) => {
  const fit = sceneFit(vw, vh);
  expect(fit.scale).toBeCloseTo(scale, 1);
  expect(fit.x).toBeCloseTo(x, 1);
  expect(fit.y).toBeCloseTo(y, 1);
});

it.each(viewports)('keeps both board slots inside $vw × $vh', ({ vw, vh }) => {
  const fit = sceneFit(vw, vh);
  for (const y of [320, 219]) {
    const slot = slotToViewport({ x: 37, y, w: 316, h: 170 }, fit);
    expect(slot.x).toBeGreaterThanOrEqual(0);
    expect(slot.y).toBeGreaterThanOrEqual(0);
    expect(slot.x + slot.w).toBeLessThanOrEqual(vw);
    expect(slot.y + slot.h).toBeLessThanOrEqual(vh);
  }
});

it('translates and scales a slot from canvas units to viewport pixels', () => {
  expect(slotToViewport({ x: 37, y: 320, w: 316, h: 170 }, { scale: 0.5, x: 100, y: 25 }))
    .toEqual({ x: 118.5, y: 185, w: 158, h: 85 });
});

it('aligns the board centre and width with the slot', () => {
  expect(sceneOffset(
    { x: 30, y: 120, w: 315, h: 184 },
    { x: 37, y: 320, w: 316, h: 170 },
  )).toEqual({ dx: 7.5, dy: 193, scale: 316 / 315 });
});

it.each([
  ['minthuw ♥ jue', ['minthuw', 'jue']],
  ['  An ♥ Bình ', ['An', 'Bình']],
  ['abcdefghijkl ♥ x', ['abcdefghijkl', 'x']],
  ['<b>x</b> ♥ y', ['<b>x</b>', 'y']],
  ['abcdefghijk😀 ♥ x', ['abcdefghijk😀', 'x']],
] as const)('extracts two short names from %j', (pill, names) => {
  expect(partnerNames(pill)).toEqual(names);
});

it.each(['a ♥ b ♥ c', 'solo', '♥ jue', '', null, 'abcdefghijklm ♥ x'])(
  'returns null for an invalid name pill %j', (pill) => {
    expect(partnerNames(pill)).toBeNull();
  },
);

const keyframes = [{ opacity: 0, easing: 'ease-in' }, { opacity: 1 }];
const track: SceneTrack = { target: '.cue', at: 150, ms: 250, keyframes, easing: CUT };

it('applies hard cuts to each keyframe segment', () => {
  expect(sceneAct(track, 0)).toEqual({
    keyframes: [{ opacity: 0, easing: CUT }, { opacity: 1, easing: CUT }],
    options: { delay: 150, duration: 250, easing: 'linear', fill: 'forwards' },
  });
  expect(keyframes[0].easing).toBe('ease-in');
});

it('applies other easings to the effect and preserves its keyframes', () => {
  expect(sceneAct({ ...track, easing: STEP }, 0)).toEqual({
    keyframes,
    options: { delay: 150, duration: 250, easing: STEP, fill: 'forwards' },
  });
});

it('resolves function keyframes for the matched element index', () => {
  const frames = vi.fn((index: number) => [{ transform: `translateX(${index * 10}px)` }]);
  expect(sceneAct({ ...track, keyframes: frames, easing: 'linear' }, 2).keyframes)
    .toEqual([{ transform: 'translateX(20px)' }]);
  expect(frames).toHaveBeenCalledWith(2);
});

it.each(WORLD_PACKS.filter((pack) => pack.introScript === 'scene'))(
  'paints the $id scene in its own colours and fonts, keeping only the couple\'s accent',
  (pack) => {
    const vars = sceneVars(pack);
    const { '--hot': _accent, ...colours } = pack.colors;
    expect(vars).toMatchObject(colours);
    expect(vars).not.toHaveProperty('--hot');
    expect(vars['--font-display']).toBe(pack.tokens?.['--font-display']);
    expect(vars['--font-sans']).toBe(pack.tokens?.['--font-sans']);
    expect(vars['--font-display']).toBeTruthy();
    expect(vars['--font-sans']).toBeTruthy();
  },
);

it.each(['anime', 'toString'])('resolves to null without a loader for %j', async (world) => {
  await expect(loadScene(world)).resolves.toBeNull();
});

it('resolves to null when the scene loader rejects', async () => {
  const world = 'test-rejecting-scene';
  const loaders: Record<typeof world, () => Promise<IntroScene>> = Object.assign(SCENE_LOADERS, {
    [world]: () => Promise.reject(new Error('scene unavailable')),
  });
  const loader = vi.spyOn(loaders, world);
  try {
    await expect(loadScene(world)).resolves.toBeNull();
    expect(loader).toHaveBeenCalledOnce();
  } finally {
    loader.mockRestore();
    delete SCENE_LOADERS[world];
  }
});
