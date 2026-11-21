import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadScene } from '@/components/intro/scenes';
import { scene as cyberpunk } from '@/components/intro/scenes/cyberpunk';
import { scene as illustration } from '@/components/intro/scenes/illustration';
import { scene as lollipop } from '@/components/intro/scenes/lollipop';
import { scene as pixel } from '@/components/intro/scenes/pixel';
import { scene as retro } from '@/components/intro/scenes/retro';
import { SCENE_H, SCENE_W } from '@/components/intro/scenes/stage';
import { CUT, sceneAct, type IntroScene } from '@/components/intro/scenes/types';
import { resolveArtAsset } from '@/lib/art-worlds';
import type { ArtStyle } from '@/types/domain';
import { WORLD_PACKS } from '@/worlds';

const SCENES = [
  ['illustration', illustration],
  ['pixel', pixel],
  ['cyberpunk', cyberpunk],
  ['retro', retro],
  ['lollipop', lollipop],
] as const;
const BOARD_START = { pixel: 3600, cyberpunk: 3600, retro: 3740, lollipop: 3600, illustration: 3910, gothic: 3600 };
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

it.each(WORLD_PACKS.filter((pack) => pack.introScript === 'scene').map((pack) => pack.id))(
  'loads the %s scene through the registry, and it keeps the scene contract',
  async (id) => {
    const scene = await loadScene(id);
    expect(scene, `${id} has no scene loader`).not.toBeNull();
    expectSceneInvariants(id as keyof typeof BOARD_START, scene!);
  },
);

it('tints the Lollipop candy dots with the couple\'s accent', () => {
  const css = readFileSync('src/components/intro/scenes/lollipop.css', 'utf8');
  expect(css).toMatch(/radial-gradient\(circle, color-mix\(in srgb, var\(--hot\)/);
  expect(css).not.toMatch(/#ba3265/i);
});

describe('Pixel scene', () => {
  it('mounts the meadow, instructions and sprite boxes above the board slot', () => {
    expect(pixel.poses).toEqual(['boy', 'girl', 'hug']);
    expect(pixel.slot).toEqual({ x: 37, y: 219, w: 316, h: 170 });
    const template = sceneTemplate('pixel', pixel);
    for (const copy of ['PRESS START', 'STAGE CLEAR', 'HEARTS']) expect(template).toContain(copy);
    expect(template).toContain('px-boy cue" style="--x:73px;--y:464px;--w:218px;--h:218px"');
    expect(template).toContain('px-girl cue" style="--x:118px;--y:465px;--w:218px;--h:218px"');
    expect(template).toContain('px-hug cue" style="--x:79px;--y:449px;--w:232px;--h:232px"');
  });

  it('keeps Pixel motion stepped, including the hard-cut keyframes', () => {
    for (const track of [...pixel.tracks, ...pixel.board(1)]) {
      expect(track.easing, track.target).toMatch(/^steps\(/);
      for (const frame of sceneAct(track, 0).keyframes as Keyframe[]) {
        if (track.easing === CUT || frame.easing !== undefined) {
          expect(frame.easing, track.target).toMatch(/^steps\(/);
        }
      }
    }
  });

  it('scales the four-step board drop', () => {
    expect(sceneAct(pixel.board(1)[0], 0).keyframes).toMatchObject([{ transform: 'translateY(-308px)' }, {}]);
    expect(sceneAct(pixel.board(2)[0], 0).keyframes).toMatchObject([{ transform: 'translateY(-616px)' }, {}]);
  });

  it('renders the artwork with crisp pixels', () => {
    const css = readFileSync(new URL('../src/components/intro/scenes/pixel.css', import.meta.url), 'utf8');
    expect(css).toMatch(/image-rendering:\s*pixelated/);
  });

  it('awards a heart at 1910 ms', () => {
    const score = { textContent: '' };
    const canvas = { querySelector: (selector: string) => selector === '.px-score' ? score : null };
    pixel.tick!(canvas as unknown as HTMLElement, 1909);
    expect(score.textContent).toBe('00');
    pixel.tick!(canvas as unknown as HTMLElement, 1910);
    expect(score.textContent).toBe('01');
  });
});

describe('Cyberpunk scene', () => {
  it('mounts the boot copy and name slots on the corresponding cards', () => {
    expect(cyberpunk.poses).toEqual(['boyFace', 'girlFace', 'love']);
    const template = sceneTemplate('cyberpunk', cyberpunk);
    for (const copy of ['&gt; boot dateboard.sys', 'scanning partners…', 'BIOMETRIC SIGNAL', 'MATCH 100% · SIGNAL LOCKED']) {
      expect(template).toContain(copy);
    }
    const [, boyCard, girlCard] = template.split('<div class="cy-id-slot"');
    expect(boyCard).toContain(resolveArtAsset('cyberpunk', 'boyFace').src);
    expect(boyCard).toContain('data-name="boy"');
    expect(girlCard).toContain(resolveArtAsset('cyberpunk', 'girlFace').src);
    expect(girlCard).toContain('data-name="girl"');
  });

  it.each([
    { names: ['minthuw', 'jue'], expected: ['minthuw', 'jue'] },
    { names: ['<b>x</b>', 'y'], expected: ['<b>x</b>', 'y'] },
    { names: null, expected: ['', ''] },
  ] as const)('writes $expected into the card text', ({ names, expected }) => {
    const girl = { textContent: 'old girl' };
    const boy = { textContent: 'old boy' };
    const nodes: Record<string, { textContent: string }> = { '[data-name="girl"]': girl, '[data-name="boy"]': boy };
    const canvas = { innerHTML: '', querySelector: (selector: string) => nodes[selector] ?? null };
    cyberpunk.mount(canvas as unknown as HTMLElement, {
      src: (pose) => resolveArtAsset('cyberpunk', pose).src,
      names: names ? [names[0], names[1]] : null,
    });
    expect([girl.textContent, boy.textContent]).toEqual(expected);
    expect(canvas.innerHTML).not.toMatch(/minthuw|jue|<b>x<\/b>/);
  });

  it.each([[1999, '00%'], [2000, '00%'], [2280, '50%'], [2560, '100%'], [4200, '100%']])(
    'shows %s ms as MATCH %s', (ms, value) => {
      const output = { textContent: '' };
      const canvas = { querySelector: (selector: string) => selector === '.cy-match output' ? output : null };
      cyberpunk.tick!(canvas as unknown as HTMLElement, ms);
      expect(output.textContent).toBe(value);
    },
  );

  it('flickers the board twice before signal lock', () => {
    const [track] = cyberpunk.board(1);
    expect(track.at).toBe(3600);
    expect(track.easing).toBe(CUT);
    expect(sceneAct(track, 0).keyframes).toMatchObject([
      { offset: 0, opacity: .85, transform: 'translateX(-6px)' },
      { offset: .14, opacity: .13, transform: 'translateX(2px)' },
      { offset: .28, opacity: 1, transform: 'none' },
      { offset: .39, opacity: .14, transform: 'translateX(4px)' },
      { offset: .58, opacity: 1, transform: 'none' },
      { offset: 1, opacity: 1, transform: 'none' },
    ]);
  });
});

describe('Retro 80s scene', () => {
  it('mounts the CRT playback copy and selfie mixtape', () => {
    expect(retro.poses).toEqual(['selfie']);
    const template = sceneTemplate('retro', retro);
    for (const copy of ['PLAY ▶', '◀◀ REW', 'FF ▶▶', 'SIDE A', 'MIX']) expect(template).toContain(copy);
  });

  it('scales the single board track that opens out of the CRT', () => {
    const board = retro.board(1);
    expect(board).toHaveLength(1);
    expect(board[0].at).toBe(3740);
    expect((sceneAct(board[0], 0).keyframes as Keyframe[])[0].transform).toBe('translateY(-113px) scale(.70,.02)');
    expect((sceneAct(retro.board(2)[0], 0).keyframes as Keyframe[])[0].transform).toBe('translateY(-226px) scale(.70,.02)');
  });

  it('keeps the TV housing and mixtape couple visible through the board arrival', () => {
    const tracks = retro.tracks.filter(({ target }) => /\.re-(?:tv|mixtape|spinning)\b/.test(target));
    expect(tracks.map(({ target }) => target)).toEqual(expect.arrayContaining(['.re-tv', '.re-spinning']));
    for (const track of tracks) {
      const frames = sceneAct(track, 0).keyframes as Keyframe[];
      for (const [i, frame] of frames.entries()) {
        const ms = track.at + track.ms * (frame.offset ?? i / (frames.length - 1));
        if (ms >= 3600) expect(frame.opacity, track.target).not.toBe(0);
      }
    }
  });
});

describe('Lollipop scene', () => {
  it('mounts the love pose and the machine heart and coin slot without a label', () => {
    expect(lollipop.poses).toEqual(['love']);
    const template = sceneTemplate('lollipop', lollipop);
    expect(template).toContain('class="at lo-machine cue"');
    expect(template).toContain('class="lo-heart"');
    expect(template).toContain('class="at lo-knob"');
    expect(template).toContain('class="lo-coin-slot"');
    expect(template).not.toContain('Máy kẹo');
  });

  it('squashes the candy lid on landing and scales every translation', () => {
    const [track] = lollipop.board(1);
    expect(track.at).toBe(3600);
    expect(track.easing).toBe('cubic-bezier(.36,.64,.52,1)');
    expect(sceneAct(track, 0).keyframes).toContainEqual(expect.objectContaining({ transform: 'translateY(10px) scale(1.14,.73)' }));
    const frames = sceneAct(lollipop.board(2)[0], 0).keyframes as Keyframe[];
    expect(frames.map(({ transform }) => transform)).toEqual([
      'translateY(-1008px) scale(.82,1.24)',
      'translateY(20px) scale(1.14,.73)',
      'translateY(-20px) scale(.96,1.07)',
      'translateY(6px) scale(1.025,.962)',
      'none',
    ]);
  });
});
