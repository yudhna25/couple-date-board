import { roseInner } from '@/components/gothic/Rose';
import { arch, thornPath, wave } from '@/components/gothic/thorns';
import { GOTHIC_SCENES } from '@/worlds/gothic/world';
import { at, atTime, mascot, OUT, SOFT, svg } from './html';
import { SCENE_H, SCENE_W } from './stage';
import type { IntroScene, SceneTrack } from './types';
import './gothic.css';

const vine = thornPath(wave([-10, 410], [400, 410], 7, 2), { steps: 80, every: 6, len: 6 });
const arches = [arch(195, 690, 290, 470), arch(48, 640, 120, 300), arch(342, 640, 120, 300)];
const roseAt = [[0, .12], [0, .3], [0, .5], [0, .7], [0, .88], [1, .4], [1, .75], [2, .25], [2, .6]];
const petalCount = 18;
const petalArt = '<path fill="#ececec" d="M0-7.5C5-4.5 4.4 4 0 7.5-4.4 4-5-4.5 0-7.5Z"/><path d="M0-5.5C.6-1 .4 2 0 5" stroke="#000" stroke-opacity=".35" stroke-width=".6" fill="none"/>';

function buildScene(warmSrc: string): string {
  const archPaths = arches.map((shape, i) => {
    const d = thornPath(shape, { steps: 70, every: 6, len: 5.5 });
    return `<path class="gothic-intro-arch gothic-intro-arch-${i}" pathLength="1" d="${d}"/>`;
  }).join('');
  const roses = roseAt.map(([index, t], i) => {
    const [x, y] = arches[index](t);
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1.35)"><g class="rose gothic-intro-rose gothic-intro-rose-${i}" data-state="open">${roseInner(false)}</g></g>`;
  }).join('');
  const petals = Array.from({ length: petalCount }, (_, i) => {
    const width = 7 + i * 4 % 7;
    return at('gothic-intro-petal cue', 195 - width / 2, 391 - width * 2 / 3, width, width * 4 / 3, svg('-6 -8 12 16', petalArt));
  }).join('');

  return svg(`0 0 ${SCENE_W} ${SCENE_H}`, `<path class="gothic-intro-vine" pathLength="1" d="${vine}"/>${archPaths}${roses}`)
    + at('gothic-intro-waltz cue', 47, 267, 296, 310, mascot(GOTHIC_SCENES.home))
    + petals
    + '<div class="display gothic-intro-title cue">Lời thề dưới hoa hồng</div>'
    + `<div hidden>${mascot(warmSrc)}</div>`;
}

function track(target: string, at: number, ms: number, keyframes: SceneTrack['keyframes'], easing = SOFT): SceneTrack {
  return { target, at, ms, keyframes, easing };
}

const draw = [{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }];

function bloomTracks(): SceneTrack[] {
  return roseAt.flatMap((_, i) => {
    const target = `.gothic-intro-rose-${i}`;
    const start = 1600 + i * 70;
    return [
      track(`${target} .r-bud`, start, 140, [
        atTime(0, 1, 'none'), atTime(1, 0, 'scale(1.25,.3)'),
      ]),
      track(`${target} .ring-i`, start + 50, 270, [
        atTime(0, 0, 'rotate(-70deg) scale(.15)'), atTime(1, 1, 'none'),
      ]),
      track(`${target} .ring-m`, start + 95, 300, [
        atTime(0, 0, 'rotate(-50deg) scale(.2)'), atTime(1, 1, 'none'),
      ]),
      track(`${target} .ring-o`, start + 140, 300, [
        atTime(0, 0, 'rotate(-35deg) scale(.25)'), atTime(1, 1, 'none'),
      ]),
      track(`${target} .r-core`, start + 130, 250, [
        atTime(0, 0, 'scale(0)'), atTime(1, 1, 'none'),
      ]),
    ];
  });
}

function petalApex(i: number): { x: number; y: number; spin: number } {
  const angle = -Math.PI * (.95 - .9 * i / (petalCount - 1));
  const distance = 65 + i * 37 % 128;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, spin: i * 97 % 360 };
}

export const scene: IntroScene = {
  poses: ['love'],
  slot: { x: 70, y: 127, w: 250, h: 158 },
  mount(canvas, ctx) {
    canvas.innerHTML = buildScene(ctx.src('love'));
  },
  tracks: [
    // Task 5: gothicSound.play('intro')
    track('.gothic-intro-vine', 0, 800, draw),
    track('.gothic-intro-vine', 900, 500, [{ opacity: 1 }, { opacity: 0 }]),
    ...arches.map((_, i) => track(`.gothic-intro-arch-${i}`, 800 + i * 80, 800, draw)),
    ...bloomTracks(),
    track('.gothic-intro-waltz', 2600, 1000, [
      atTime(0, 0, 'scale(1.05)'), atTime(1, 1, 'none'),
    ], OUT),
    track('.gothic-intro-petal', 2700, 900, (i) => {
      const { x, y, spin } = petalApex(i);
      return [
        atTime(0, 1, `rotate(${i * 53 % 360}deg)`),
        atTime(1, .85, `translate(${x}px,${y}px) rotate(${spin}deg) rotateY(210deg)`),
      ];
    }, OUT),
    track('.gothic-intro-title', 2900, 800, [{ opacity: 0 }, { opacity: 1 }]),
    track('.gothic-intro-petal', 3600, 600, (i) => {
      const { x, y, spin } = petalApex(i);
      return [
        atTime(0, .85, `translate(${x}px,${y}px) rotate(${spin}deg) rotateY(210deg)`),
        atTime(1, 0, `translate(${x + (i % 5 - 2) * 8}px,${y + 80}px) rotate(${spin + 76}deg) rotateY(320deg)`),
      ];
    }),
  ],
  board(k) {
    return [track('.board', 3600, 600, [
      atTime(0, 1, `translateY(${-316 * k}px)`), atTime(1, 1, 'none'),
    ], OUT)];
  },
};
