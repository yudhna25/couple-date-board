import { expect, it } from 'vitest';
import { loadScene } from '@/components/intro/scenes';
import { scene as illustration } from '@/components/intro/scenes/illustration';
import { SCENE_H, SCENE_W } from '@/components/intro/scenes/stage';
import type { IntroScene } from '@/components/intro/scenes/types';
import { resolveArtAsset } from '@/lib/art-worlds';
import type { ArtStyle } from '@/types/domain';

const SCENES = [['illustration', illustration]] as const;
const BOARD_START = { pixel: 3600, cyberpunk: 3600, retro: 3740, lollipop: 3600, illustration: 3910 };
const ANIMATED_KEYS = new Set(['offset', 'easing', 'composite', 'opacity', 'transform', 'clipPath', 'strokeDashoffset']);

function sceneTemplate(world: ArtStyle, scene: IntroScene): string {
  const canvas = { innerHTML: '', querySelector: () => ({ textContent: '' }) };
  scene.mount(canvas as unknown as HTMLElement, {
    src: (pose) => resolveArtAsset(world, pose).src,
    names: null,
  });
  return canvas.innerHTML;
}

function expectSceneInvariants(world: keyof typeof BOARD_START, scene: IntroScene): void {
  const { x, y, w, h } = scene.slot;
  expect(x).toBeGreaterThanOrEqual(0);
  expect(y).toBeGreaterThanOrEqual(0);
  expect(w).toBeGreaterThan(0);
  expect(h).toBeGreaterThan(0);
  expect(x + w).toBeLessThanOrEqual(SCENE_W);
  expect(y + h).toBeLessThanOrEqual(SCENE_H);

  const board = scene.board(1.25);
  expect(board.length).toBeGreaterThan(0);
  expect(Math.min(...board.map((track) => track.at))).toBe(BOARD_START[world]);
  for (const { target, at, ms, keyframes } of [...scene.tracks, ...board]) {
    expect(at, target).toBeGreaterThanOrEqual(0);
    expect(ms, target).toBeGreaterThan(0);
    expect(at + ms, target).toBeLessThanOrEqual(4200);
    const frames = typeof keyframes === 'function' ? keyframes(0) : keyframes;
    for (const frame of frames) {
      for (const key of Object.keys(frame)) expect(ANIMATED_KEYS, target).toContain(key);
    }
  }

  const template = sceneTemplate(world, scene);
  for (const pose of scene.poses) expect(template).toContain(resolveArtAsset(world, pose).src);
  const classTokens = new Set(Array.from(template.matchAll(/\bclass="([^"]*)"/g), ([, value]) => value.split(/\s+/)).flat());
  for (const { target } of scene.tracks) {
    for (const [, token] of target.matchAll(/\.([\w-]+)/g)) expect(classTokens, target).toContain(token);
  }
  expect(template).not.toMatch(/<script\b/i);
  expect(template).not.toMatch(/<[^>]*\s+on[\w:-]+\s*=/i);
  expect(template).not.toMatch(/Máy kẹo|Sách tranh/);
}

for (const [world, scene] of SCENES) {
  it(`${world} satisfies the scene contract`, () => expectSceneInvariants(world, scene));
}

it('mounts the Illustration book copy and the greet pose', () => {
  expect(illustration.poses).toEqual(['greet']);
  const template = sceneTemplate('illustration', illustration);
  expect(template).toContain('Chuyện<br>hai đứa');
  expect(template).toContain('Một ngày<br>của hai đứa');
});

it('starts the Illustration board at 3910 ms and scales its translations', () => {
  const [track] = illustration.board(1.25);
  expect(track.at).toBe(3910);
  const frames = typeof track.keyframes === 'function' ? track.keyframes(0) : track.keyframes;
  expect(frames.map((frame) => frame.transform)).toEqual([
    'translateY(37.5px) scale(.55,1.43) rotate(-5deg)',
    'translateY(11.25px) scale(.69,1.19) rotate(-3deg)',
    'translateY(-3.75px) scale(1.022,.99) rotate(1deg)',
    'none',
  ]);
});

it('loads the Illustration scene by world', async () => {
  await expect(loadScene('illustration')).resolves.toBe(illustration);
});
