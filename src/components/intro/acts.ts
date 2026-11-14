import { flightSeconds } from './sequence';
import type { IntroSignature } from '@/worlds';
import type { IntroStage } from '@/lib/intro-stage';

export type Act = {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
};

/** Glitchy motion: every keyframe segment jumps in two steps. */
const jerky = (keyframes: Keyframe[]): Keyframe[] => keyframes.map((kf) => ({ ...kf, easing: 'steps(2, end)' }));

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function finalizeAct(act: Act, sig: IntroSignature, defaultEasing: string): Act {
  const easing = sig.steps > 0 ? `steps(${sig.steps})` : defaultEasing;
  const keyframes = act.keyframes.map((kf) => {
    if (sig.steps > 0 && kf.easing !== undefined) {
      return { ...kf, easing: `steps(${sig.steps})` };
    }
    return kf;
  });
  return {
    keyframes,
    options: {
      ...act.options,
      easing,
    },
  };
}

export function boardAct(sig: IntroSignature, _stage: IntroStage): Act[] {
  const over = round(1 + sig.overshoot);
  const under = round(1 - sig.overshoot * 0.25);

  let mainPop: Act;
  let accent: Act;
  let mainEasing = 'cubic-bezier(0.22, 1, 0.36, 1)';
  let accentEasing = 'cubic-bezier(0.16, 1, 0.3, 1)';

  switch (sig.board) {
    case 'slam':
      mainPop = {
        keyframes: [
          { offset: 0, opacity: 0, translate: '0px -28px', scale: '2.15', rotate: '-4deg' },
          { offset: 0.36, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
          { offset: 0.48, opacity: 1, translate: '-3px 2px', scale: '1.02 0.98', rotate: '-0.8deg' },
          { offset: 0.6, opacity: 1, translate: '2px -1px', scale: '0.99 1.01', rotate: '0.4deg' },
          { offset: 1, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
        ],
        options: { duration: 640, fill: 'both' },
      };
      accent = {
        keyframes: [
          { offset: 0, opacity: 0, scale: '0.92', rotate: '0deg' },
          { offset: 0.35, opacity: 1, scale: '1.16', rotate: '-0.5deg' },
          { offset: 0.7, opacity: 0.75, scale: '1.2', rotate: '0.5deg' },
          { offset: 1, opacity: 0, scale: '1.22', rotate: '0deg' },
        ],
        options: { duration: 180, fill: 'both' },
      };
      mainEasing = 'cubic-bezier(0.16, 1, 0.3, 1)';
      break;

    case 'glitch':
      mainPop = {
        keyframes: [
          { offset: 0, opacity: 0, translate: '-18px 0px', scale: '1.08 0.2', rotate: '0deg' },
          { offset: 0.18, opacity: 0.9, translate: '14px -2px', scale: '0.96 1.04', rotate: '1deg' },
          { offset: 0.36, opacity: 0.5, translate: '-12px 2px', scale: '1.04 0.97', rotate: '-1deg' },
          { offset: 0.56, opacity: 1, translate: '7px 0px', scale: '1.01 1', rotate: '0.4deg' },
          { offset: 0.76, opacity: 1, translate: '-3px 0px', scale: '1 1', rotate: '0deg' },
          { offset: 1, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
        ],
        options: { duration: 640, fill: 'both' },
      };
      accent = {
        keyframes: [
          { offset: 0, opacity: 0, translate: '10px 0px', scale: '1.02 0.96' },
          { offset: 0.3, opacity: 0.95, translate: '-10px 0px', scale: '0.98 1.04' },
          { offset: 0.65, opacity: 0.35, translate: '5px 0px', scale: '1.04 0.98' },
          { offset: 0.85, opacity: 0.9, translate: '0px 0px', scale: '1.02 1.02' },
          { offset: 1, opacity: 0, translate: '0px 0px', scale: '1.06 1.04' },
        ],
        options: { duration: 210, fill: 'both' },
      };
      // Step each segment, not the whole run (that would hide the board for its first half).
      mainPop.keyframes = jerky(mainPop.keyframes);
      accent.keyframes = jerky(accent.keyframes);
      mainEasing = accentEasing = 'linear';
      break;

    case 'crt':
      mainPop = {
        keyframes: [
          { offset: 0, opacity: 0, translate: '0px 0px', scale: '0.06 0.015', rotate: '0deg' },
          { offset: 0.26, opacity: 1, translate: '0px 0px', scale: '1.08 0.02', rotate: '0deg' },
          {
            offset: 0.64,
            opacity: 1,
            translate: '0px -2px',
            scale: `${round(0.98 - sig.overshoot * 0.2)} ${round(1 + sig.overshoot)}`,
            rotate: '-0.8deg',
          },
          {
            offset: 0.84,
            opacity: 1,
            translate: '0px 1px',
            scale: `1.01 ${round(1 - sig.overshoot * 0.3)}`,
            rotate: '0.4deg',
          },
          { offset: 1, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
        ],
        options: { duration: 640, fill: 'both' },
      };
      accent = {
        keyframes: [
          { offset: 0, opacity: 0, scale: '0.25 0.02' },
          { offset: 0.4, opacity: 1, scale: '1.14 0.05' },
          { offset: 0.8, opacity: 0.65, scale: '1.03 1.02' },
          { offset: 1, opacity: 0, scale: '1.05 1.05' },
        ],
        options: { duration: 200, fill: 'both' },
      };
      mainEasing = 'cubic-bezier(0.25, 0.9, 0.3, 1)';
      break;

    case 'bubble':
      mainPop = {
        keyframes: [
          { offset: 0, opacity: 0, translate: '0px 24px', scale: '0.18 0.18', rotate: '-4deg' },
          {
            offset: 0.38,
            opacity: 1,
            translate: '0px -6px',
            scale: `${round(1 + sig.overshoot * 1.15)} ${round(1 + sig.overshoot * 0.85)}`,
            rotate: '2.5deg',
          },
          {
            offset: 0.56,
            opacity: 1,
            translate: '0px 3px',
            scale: `${round(1 - sig.overshoot * 0.55)} ${round(1 + sig.overshoot * 0.4)}`,
            rotate: '-2deg',
          },
          {
            offset: 0.74,
            opacity: 1,
            translate: '0px -2px',
            scale: `${round(1 + sig.overshoot * 0.35)} ${round(1 - sig.overshoot * 0.25)}`,
            rotate: '1deg',
          },
          { offset: 0.88, opacity: 1, translate: '0px 1px', scale: '0.99 1.02', rotate: '-0.4deg' },
          { offset: 1, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
        ],
        options: { duration: 640, fill: 'both' },
      };
      accent = {
        keyframes: [
          { offset: 0, opacity: 0, scale: '0.55' },
          { offset: 0.45, opacity: 0.9, scale: '1.18' },
          { offset: 1, opacity: 0, scale: '1.28' },
        ],
        options: { duration: 230, fill: 'both' },
      };
      mainEasing = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
      break;

    case 'drop':
      mainPop = {
        keyframes: [
          { offset: 0, opacity: 0, translate: '0px -140px', scale: '1', rotate: '0deg' },
          { offset: 0.25, opacity: 1, translate: '0px -96px', scale: '1', rotate: '0deg' },
          { offset: 0.5, opacity: 1, translate: '0px -48px', scale: '1', rotate: '0deg' },
          { offset: 0.72, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
          { offset: 0.84, opacity: 1, translate: '0px 6px', scale: '1', rotate: '0deg' },
          { offset: 1, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
        ],
        options: { duration: 640, fill: 'both' },
      };
      accent = {
        keyframes: [
          { offset: 0, opacity: 0, translate: '0px -4px', scale: '1' },
          { offset: 0.5, opacity: 1, translate: '0px 6px', scale: '1.04' },
          { offset: 1, opacity: 0, translate: '0px 0px', scale: '1.06' },
        ],
        options: { duration: 190, fill: 'both' },
      };
      break;

    case 'pop':
    default:
      mainPop = {
        keyframes: [
          { offset: 0, opacity: 0, translate: '0px 18px', scale: '0.35', rotate: '-6deg' },
          { offset: 0.22, opacity: 1, translate: '0px 6px', scale: '0.72', rotate: '-3deg' },
          { offset: 0.58, opacity: 1, translate: '0px -4px', scale: `${over}`, rotate: '2deg' },
          { offset: 0.82, opacity: 1, translate: '0px 1px', scale: `${under}`, rotate: '-0.5deg' },
          { offset: 1, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
        ],
        options: { duration: 640, fill: 'both' },
      };
      accent = {
        keyframes: [
          { offset: 0, opacity: 0, scale: '0.85', rotate: '0deg' },
          { offset: 0.45, opacity: 0.85, scale: `${round(1 + sig.overshoot * 1.2)}`, rotate: '1deg' },
          { offset: 1, opacity: 0, scale: `${round(1.08 + sig.overshoot)}`, rotate: '0deg' },
        ],
        options: { duration: 220, fill: 'both' },
      };
      break;
  }

  return [
    finalizeAct(mainPop, sig, mainEasing),
    finalizeAct(accent, sig, accentEasing),
  ];
}

export function titleActs(sig: IntroSignature, words: number): Act[] {
  const count = Math.max(0, Math.trunc(words));
  const peakScale = round(1.22 + sig.overshoot);
  const settleScale = round(1 - sig.squash * 0.25);

  const result: Act[] = [];
  for (let i = 0; i < count; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const act: Act = {
      keyframes: [
        { offset: 0, opacity: 0, translate: '0px 22px', scale: '0.45', rotate: `${-8 * dir}deg` },
        { offset: 0.52, opacity: 1, translate: '0px -6px', scale: `${peakScale}`, rotate: `${4 * dir}deg` },
        { offset: 0.78, opacity: 1, translate: '0px 2px', scale: `${settleScale}`, rotate: `${-1.5 * dir}deg` },
        { offset: 1, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
      ],
      options: {
        duration: 720,
        delay: i * 170,
        fill: 'both',
      },
    };
    result.push(finalizeAct(act, sig, 'cubic-bezier(0.22, 1, 0.36, 1)'));
  }
  return result;
}

export function enterAct(sig: IntroSignature, stage: IntroStage, who: 'girl' | 'boy'): Act {
  const vwEst = Math.max(
    stage.boy.x + stage.boy.w,
    Math.round(2 * (stage.board.x + stage.board.w / 2 + stage.centerOffset.dx)),
  );
  const startDx =
    who === 'girl'
      ? -Math.ceil(stage.girl.x + stage.girl.w + 32)
      : Math.ceil(vwEst - stage.boy.x + 32);

  const dir = who === 'girl' ? 1 : -1;
  const sx = round(1 + sig.squash);
  const sy = round(1 - sig.squash);
  const stretchX = round(1 - sig.squash * 0.5);
  const stretchY = round(1 + sig.squash * 0.6);
  const settleX = round(1 - sig.overshoot * 0.3);
  const settleY = round(1 + sig.overshoot * 0.35);

  const options: KeyframeAnimationOptions = {
    duration: 950,
    delay: who === 'boy' ? 160 : 0,
    fill: 'both',
  };

  let keyframes: Keyframe[];
  let easing = 'cubic-bezier(0.22, 1, 0.36, 1)';

  switch (sig.enter) {
    case 'dash':
      keyframes = [
        { offset: 0, opacity: 0, translate: `${startDx}px 0px`, scale: '1.32 0.86', rotate: `${5 * dir}deg` },
        { offset: 0.24, opacity: 1, translate: `${round(startDx * 0.25)}px 0px`, scale: '1.28 0.88', rotate: `${4 * dir}deg` },
        { offset: 0.48, opacity: 1, translate: `${-6 * dir}px 0px`, scale: '0.94 1.05', rotate: `${-3 * dir}deg` },
        { offset: 0.82, opacity: 1, translate: `${-4 * dir}px 0px`, scale: '0.98 1.02', rotate: `${-1.5 * dir}deg` },
        { offset: 1, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
      ];
      easing = 'cubic-bezier(0.16, 1, 0.3, 1)';
      break;

    case 'blink':
      keyframes = [
        { offset: 0, opacity: 0, translate: `${startDx}px 0px`, scale: '1 1', rotate: '0deg' },
        { offset: 0.08, opacity: 0.9, translate: `${8 * dir}px 0px`, scale: '1.04 0.96', rotate: `${2 * dir}deg` },
        { offset: 0.22, opacity: 0.12, translate: `${-6 * dir}px 2px`, scale: '0.98 1.02', rotate: `${-1 * dir}deg` },
        { offset: 0.38, opacity: 0.95, translate: `${5 * dir}px -2px`, scale: '1.02 0.98', rotate: `${1 * dir}deg` },
        { offset: 0.54, opacity: 0.2, translate: `${-3 * dir}px 0px`, scale: '0.99 1.01', rotate: '0deg' },
        { offset: 0.74, opacity: 1, translate: `${2 * dir}px 0px`, scale: '1 1', rotate: '0deg' },
        { offset: 1, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
      ];
      keyframes = jerky(keyframes);
      easing = 'linear';
      break;

    case 'roll':
      keyframes = [
        { offset: 0, opacity: 0, translate: `${startDx}px -18px`, scale: '1 1', rotate: `${-14 * dir}deg` },
        { offset: 0.28, opacity: 1, translate: `${round(startDx * 0.58)}px 10px`, scale: `${sx} ${sy}`, rotate: `${10 * dir}deg` },
        { offset: 0.55, opacity: 1, translate: `${round(startDx * 0.24)}px -12px`, scale: '1 1', rotate: `${-8 * dir}deg` },
        { offset: 0.78, opacity: 1, translate: `${-8 * dir}px 4px`, scale: `${sx} ${sy}`, rotate: `${6 * dir}deg` },
        { offset: 0.92, opacity: 1, translate: `${3 * dir}px -2px`, scale: `${settleX} ${settleY}`, rotate: `${-2 * dir}deg` },
        { offset: 1, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
      ];
      easing = 'cubic-bezier(0.32, 0.72, 0.38, 1)';
      break;

    case 'bounce':
      keyframes = [
        { offset: 0, opacity: 0, translate: `${startDx}px -10px`, scale: `${stretchX} ${stretchY}`, rotate: `${-8 * dir}deg` },
        { offset: 0.2, opacity: 1, translate: `${round(startDx * 0.68)}px -68px`, scale: `${stretchX} ${stretchY}`, rotate: `${5 * dir}deg` },
        { offset: 0.38, opacity: 1, translate: `${round(startDx * 0.44)}px 8px`, scale: `${sx} ${sy}`, rotate: `${-4 * dir}deg` },
        { offset: 0.54, opacity: 1, translate: `${round(startDx * 0.24)}px -38px`, scale: `${stretchX} ${stretchY}`, rotate: `${3 * dir}deg` },
        { offset: 0.7, opacity: 1, translate: `${round(startDx * 0.1)}px 5px`, scale: `${round(1 + sig.squash * 0.6)} ${round(1 - sig.squash * 0.6)}`, rotate: `${-2 * dir}deg` },
        { offset: 0.82, opacity: 1, translate: '0px -16px', scale: `${settleX} ${settleY}`, rotate: `${1 * dir}deg` },
        { offset: 0.92, opacity: 1, translate: '0px 3px', scale: `${round(1 + sig.squash * 0.3)} ${round(1 - sig.squash * 0.3)}`, rotate: '0deg' },
        { offset: 1, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
      ];
      easing = 'cubic-bezier(0.34, 1.4, 0.64, 1)';
      break;

    case 'step':
      keyframes = [
        { offset: 0, opacity: 0, translate: `${startDx}px 0px`, scale: '1 1', rotate: '0deg' },
        { offset: 0.25, opacity: 1, translate: `${Math.round(startDx * 0.66)}px -24px`, scale: '1 1', rotate: `${3 * dir}deg` },
        { offset: 0.5, opacity: 1, translate: `${Math.round(startDx * 0.33)}px 0px`, scale: '1 1', rotate: '0deg' },
        { offset: 0.75, opacity: 1, translate: '0px -20px', scale: '1 1', rotate: `${-2 * dir}deg` },
        { offset: 0.9, opacity: 1, translate: '0px 4px', scale: '1.06 0.94', rotate: '0deg' },
        { offset: 1, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
      ];
      break;

    case 'hop':
    default:
      keyframes = [
        { offset: 0, opacity: 0, translate: `${startDx}px 28px`, scale: `${sx} ${sy}`, rotate: `${-10 * dir}deg` },
        { offset: 0.2, opacity: 1, translate: `${round(startDx * 0.7)}px -36px`, scale: `${stretchX} ${stretchY}`, rotate: `${6 * dir}deg` },
        { offset: 0.54, opacity: 1, translate: `${round(startDx * 0.22)}px -54px`, scale: `${stretchX} ${stretchY}`, rotate: `${3 * dir}deg` },
        { offset: 0.8, opacity: 1, translate: '0px 6px', scale: `${sx} ${sy}`, rotate: `${-2 * dir}deg` },
        { offset: 0.92, opacity: 1, translate: '0px -3px', scale: `${settleX} ${settleY}`, rotate: `${1 * dir}deg` },
        { offset: 1, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
      ];
      break;
  }

  return finalizeAct({ keyframes, options }, sig, easing);
}

export function idleAct(sig: IntroSignature, who: 'girl' | 'boy'): Act {
  const dir = who === 'girl' ? 1 : -1;
  const bobY = round(6 + sig.overshoot * 25);
  const sx = round(1 + sig.squash * 0.35);
  const sy = round(1 - sig.squash * 0.35);
  const stretchX = round(1 - sig.squash * 0.2);
  const stretchY = round(1 + sig.squash * 0.25);

  const act: Act = {
    keyframes: [
      { offset: 0, translate: '0px 0px', scale: '1 1', rotate: `${-1.5 * dir}deg` },
      { offset: 0.5, translate: `0px ${-bobY}px`, scale: `${stretchX} ${stretchY}`, rotate: `${2 * dir}deg` },
      { offset: 1, translate: '0px 2px', scale: `${sx} ${sy}`, rotate: `${-1 * dir}deg` },
    ],
    options: {
      duration: who === 'girl' ? 560 : 620,
      iterations: Infinity,
      direction: 'alternate',
    },
  };

  return finalizeAct(act, sig, ' ease-in-out'.trim());
}

export function tossActs(sig: IntroSignature, stage: IntroStage): { couple: Act[]; boardDip: Act } {
  const crouchX = round(1 + sig.squash * 1.2);
  const crouchY = round(1 - sig.squash * 1.1);
  const leapX = round(1 - sig.squash * 0.7);
  const leapY = round(1 + sig.squash * 0.9);

  const couple = (['girl', 'boy'] as const).map((who) => {
    const dir = who === 'girl' ? -1 : 1;
    const box = who === 'girl' ? stage.girl : stage.boy;
    // Fall clear of the bottom edge: no fade, they tumble out of frame.
    const fallY = Math.ceil(stage.vh - box.y + 60);
    const spin = 18 * dir;
    let keyframes: Keyframe[];

    switch (sig.toss) {
      case 'impact':
        keyframes = [
          { offset: 0, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg', easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' },
          { offset: 0.16, opacity: 1, translate: '0px 22px', scale: '1.12 0.88', rotate: `${3 * dir}deg`, easing: 'cubic-bezier(0.1, 0.9, 0.2, 1)' },
          { offset: 0.3, opacity: 1, translate: '0px -74px', scale: '0.9 1.14', rotate: '0deg', easing: 'steps(1, end)' },
          { offset: 0.42, opacity: 1, translate: `${8 * dir}px -78px`, scale: '1.02 0.98', rotate: `${round(spin * 0.35)}deg`, easing: 'cubic-bezier(0.55, 0, 0.9, 0.5)' },
          { offset: 1, opacity: 1, translate: `${56 * dir}px ${fallY}px`, scale: '1 1', rotate: `${spin * 2.5}deg` },
        ];
        break;

      case 'pulse':
        keyframes = [
          { offset: 0, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          { offset: 0.18, opacity: 1, translate: '0px 14px', scale: '1.06 0.92', rotate: `${2 * dir}deg`, easing: 'cubic-bezier(0.18, 0.8, 0.3, 1)' },
          { offset: 0.35, opacity: 1, translate: '0px -64px', scale: '0.94 1.08', rotate: '0deg', easing: 'cubic-bezier(0.25, 0.5, 0.4, 1)' },
          { offset: 0.52, opacity: 1, translate: `${10 * dir}px -86px`, scale: '1 1', rotate: `${round(spin * 0.5)}deg`, easing: 'cubic-bezier(0.5, 0, 0.85, 0.5)' },
          { offset: 1, opacity: 1, translate: `${54 * dir}px ${fallY}px`, scale: '1 1', rotate: `${spin * 2}deg` },
        ];
        break;

      case 'double':
        keyframes = [
          { offset: 0, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg', easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
          { offset: 0.08, opacity: 1, translate: '0px 14px', scale: `${crouchX} ${crouchY}`, rotate: `${2 * dir}deg`, easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
          { offset: 0.15, opacity: 1, translate: '0px 3px', scale: '0.98 1.02', rotate: '0deg', easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
          { offset: 0.24, opacity: 1, translate: '0px 22px', scale: `${round(crouchX * 1.04)} ${round(crouchY * 0.95)}`, rotate: `${4 * dir}deg`, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
          { offset: 0.32, opacity: 1, translate: '0px -62px', scale: `${leapX} ${leapY}`, rotate: `${-3 * dir}deg`, easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
          { offset: 0.46, opacity: 1, translate: `${18 * dir}px -84px`, scale: '1 1', rotate: `${round(spin * 0.6)}deg`, easing: 'cubic-bezier(0.5, 0, 0.85, 0.5)' },
          { offset: 1, opacity: 1, translate: `${76 * dir}px ${fallY}px`, scale: '1 1', rotate: `${spin * 3.2}deg` },
        ];
        break;

      case 'jelly': {
        const jCrouchX = round(1 + sig.squash * 1.55);
        const jCrouchY = round(1 - sig.squash * 1.35);
        const jLeapX = round(1 - sig.squash * 0.95);
        const jLeapY = round(1 + sig.squash * 1.25);
        keyframes = [
          { offset: 0, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg', easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' },
          { offset: 0.22, opacity: 1, translate: '0px 24px', scale: `${jCrouchX} ${jCrouchY}`, rotate: `${6 * dir}deg`, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          { offset: 0.38, opacity: 1, translate: '0px -60px', scale: `${jLeapX} ${jLeapY}`, rotate: `${-4 * dir}deg`, easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
          { offset: 0.54, opacity: 1, translate: `${16 * dir}px -88px`, scale: `${round(1 + sig.squash * 0.45)} ${round(1 - sig.squash * 0.4)}`, rotate: `${round(spin * 0.45)}deg`, easing: 'cubic-bezier(0.5, 0, 0.85, 0.5)' },
          { offset: 1, opacity: 1, translate: `${72 * dir}px ${fallY}px`, scale: '0.96 1.06', rotate: `${spin * 3.5}deg` },
        ];
        break;
      }

      case 'step':
        keyframes = [
          { offset: 0, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
          { offset: 0.2, opacity: 1, translate: '0px 16px', scale: '1.08 0.92', rotate: '0deg' },
          { offset: 0.4, opacity: 1, translate: '0px -48px', scale: '0.94 1.06', rotate: '0deg' },
          { offset: 0.58, opacity: 1, translate: `${16 * dir}px -72px`, scale: '1 1', rotate: `${8 * dir}deg` },
          { offset: 0.78, opacity: 1, translate: `${48 * dir}px ${Math.round(fallY * 0.45)}px`, scale: '1 1', rotate: `${18 * dir}deg` },
          { offset: 1, opacity: 1, translate: `${64 * dir}px ${fallY}px`, scale: '1 1', rotate: `${24 * dir}deg` },
        ];
        break;

      case 'spring':
      default:
        keyframes = [
          { offset: 0, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg', easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
          { offset: 0.2, opacity: 1, translate: '0px 18px', scale: `${crouchX} ${crouchY}`, rotate: `${4 * dir}deg`, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
          { offset: 0.36, opacity: 1, translate: '0px -56px', scale: `${leapX} ${leapY}`, rotate: '0deg', easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
          { offset: 0.5, opacity: 1, translate: `${14 * dir}px -80px`, scale: '1 1', rotate: `${round(spin * 0.4)}deg`, easing: 'cubic-bezier(0.5, 0, 0.85, 0.5)' },
          { offset: 1, opacity: 1, translate: `${70 * dir}px ${fallY}px`, scale: '1 1', rotate: `${spin * 3}deg` },
        ];
        break;
    }

    const act: Act = {
      keyframes,
      options: {
        duration: 1000,
        fill: 'forwards',
      },
    };
    // Linear overall: each leg carries its own easing, so the fall accelerates
    // out of frame instead of drifting to a stop.
    return finalizeAct(act, sig, 'linear');
  });

  let dipKeyframes: Keyframe[];
  let dipEasing = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

  switch (sig.toss) {
    case 'impact':
      dipKeyframes = [
        { offset: 0, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
        { offset: 0.35, translate: '0px 16px', scale: '1.08 0.92', rotate: '-2deg' },
        { offset: 0.6, translate: '-3px -10px', scale: '0.96 1.06', rotate: '1.5deg' },
        { offset: 0.8, translate: '3px -12px', scale: '1.02 0.98', rotate: '-1deg' },
        { offset: 1, translate: '0px -14px', scale: '0.98 1.04', rotate: '0.5deg' },
      ];
      dipEasing = 'cubic-bezier(0.16, 1, 0.3, 1)';
      break;

    case 'pulse':
      dipKeyframes = [
        { offset: 0, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
        { offset: 0.4, translate: '0px 8px', scale: '1.05 0.94', rotate: '0deg' },
        { offset: 0.72, translate: '0px -6px', scale: '0.95 1.07', rotate: '0.5deg' },
        { offset: 1, translate: '0px -12px', scale: '1.02 1.02', rotate: '0deg' },
      ];
      dipEasing = 'cubic-bezier(0.22, 1, 0.36, 1)';
      break;

    case 'double':
      dipKeyframes = [
        { offset: 0, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
        { offset: 0.28, translate: '0px 8px', scale: '1.04 0.96', rotate: '-1deg' },
        { offset: 0.5, translate: '0px 2px', scale: '0.99 1.01', rotate: '0.5deg' },
        { offset: 0.76, translate: '0px 14px', scale: '1.07 0.93', rotate: '-2deg' },
        { offset: 1, translate: '0px -10px', scale: '0.96 1.05', rotate: '1.2deg' },
      ];
      break;

    case 'jelly':
      dipKeyframes = [
        { offset: 0, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
        { offset: 0.45, translate: '0px 18px', scale: `${round(1 + sig.squash * 0.75)} ${round(1 - sig.squash * 0.75)}`, rotate: '-2.5deg' },
        { offset: 0.75, translate: '0px -4px', scale: `${round(1 - sig.squash * 0.45)} ${round(1 + sig.squash * 0.55)}`, rotate: '2deg' },
        { offset: 1, translate: '0px -11px', scale: `${round(1 + sig.squash * 0.2)} ${round(1 - sig.squash * 0.15)}`, rotate: '1deg' },
      ];
      break;

    case 'step':
      dipKeyframes = [
        { offset: 0, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
        { offset: 0.5, translate: '0px 10px', scale: '1.05 0.95', rotate: '0deg' },
        { offset: 0.8, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
        { offset: 1, translate: '0px -8px', scale: '0.98 1.03', rotate: '0deg' },
      ];
      break;

    case 'spring':
    default:
      dipKeyframes = [
        { offset: 0, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
        {
          offset: 0.65,
          translate: '0px 12px',
          scale: `${round(1 + sig.squash * 0.5)} ${round(1 - sig.squash * 0.5)}`,
          rotate: '-1.5deg',
        },
        {
          offset: 1,
          translate: '0px -8px',
          scale: `${round(1 - sig.squash * 0.3)} ${round(1 + sig.squash * 0.4)}`,
          rotate: '1deg',
        },
      ];
      break;
  }

  const boardDip: Act = finalizeAct(
    {
      keyframes: dipKeyframes,
      options: {
        duration: 300,
        fill: 'forwards',
      },
    },
    sig,
    dipEasing,
  );

  return { couple, boardDip };
}

export function flightAct(sig: IntroSignature, stage: IntroStage): { x: Act; y: Act } {
  const dx = round(stage.centerOffset.dx);
  const dy = round(stage.centerOffset.dy);
  const sc = round(stage.centerOffset.scale);

  if (!stage.hasTarget) {
    const exitDy = -Math.ceil(stage.board.y + stage.board.h + 48);
    const x: Act = finalizeAct(
      {
        keyframes: [
          { offset: 0, translate: `${dx}px 0px`, scale: '1', rotate: '0deg' },
          { offset: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
        ],
        options: {
          duration: 760,
          fill: 'forwards',
        },
      },
      sig,
      'cubic-bezier(0.22, 1, 0.36, 1)',
    );

    const y: Act = finalizeAct(
      {
        keyframes: [
          { offset: 0, opacity: 1, translate: `0px ${dy}px`, scale: `${sc}`, rotate: '0deg' },
          {
            offset: 0.3,
            opacity: 1,
            translate: `0px ${round(dy - 36)}px`,
            scale: `${round(sc * (1 + sig.overshoot * 0.5))}`,
            rotate: '-3deg',
          },
          { offset: 1, opacity: 0, translate: `0px ${exitDy}px`, scale: '0.88', rotate: '4deg' },
        ],
        options: {
          duration: 760,
          fill: 'forwards',
        },
      },
      sig,
      'cubic-bezier(0.32, 0, 0.67, 0)',
    );

    return { x, y };
  }

  const duration = Math.round(flightSeconds(stage.desktop) * 1000);
  const peakDy = round(stage.flightPeakY - stage.board.y);
  const midScale = round((sc + 1) / 2);

  // No settle tail: the clone arrives moving, and the real sign's spring takes
  // that momentum on the same frame (lease.land). Each leg carries its own
  // easing over a linear overall timing, so nothing crawls into place.
  const x: Act = finalizeAct(
    {
      keyframes: [
        { offset: 0, translate: `${dx}px 0px`, scale: '1', rotate: '0deg' },
        { offset: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
      ],
      options: { duration, fill: 'forwards' },
    },
    sig,
    'cubic-bezier(0.32, 0.12, 0.42, 1)',
  );

  const y: Act = finalizeAct(
    stage.desktop
      ? {
          keyframes: [
            { offset: 0, translate: `0px ${dy}px`, scale: `${sc}`, rotate: '0deg', easing: 'cubic-bezier(0.18, 0.62, 0.36, 1)' },
            { offset: 0.46, translate: `0px ${peakDy}px`, scale: `${midScale}`, rotate: '-13deg', easing: 'cubic-bezier(0.55, 0, 0.8, 0.45)' },
            { offset: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
          ],
          options: { duration, fill: 'forwards' },
        }
      : {
          // Phones: shoot up out of frame, flip the tilt while unseen, drop back onto the strings.
          keyframes: [
            { offset: 0, translate: `0px ${dy}px`, scale: `${sc}`, rotate: '0deg', easing: 'cubic-bezier(0.25, 0.55, 0.55, 1)' },
            { offset: 0.4, translate: `0px ${peakDy}px`, scale: '1', rotate: '16deg', easing: 'steps(1, end)' },
            { offset: 0.52, translate: `0px ${peakDy}px`, scale: '1', rotate: '-7deg', easing: 'cubic-bezier(0.5, 0, 0.85, 0.55)' },
            { offset: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
          ],
          options: { duration, fill: 'forwards' },
        },
    sig,
    'linear',
  );

  return { x, y };
}

/** Where the ribbon tip sits inside the running-pair art, in % of its box. */
export const PAIR_TIP_X = 82;
export const PAIR_TIP_Y = 92;

export function runPose(sig: IntroSignature, tx: number, ty: number, t: number): string {
  const safeTx = Number.isFinite(tx) ? tx : 1;
  const safeTy = Number.isFinite(ty) ? ty : 0;
  const safeT = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;

  const rawDeg = (Math.atan2(safeTy, safeTx) * 180) / Math.PI;
  const clampedDeg = Math.max(-30, Math.min(30, rawDeg));

  let bob: number;
  let tilt: number;
  let sx: number;
  let sy: number;

  switch (sig.run) {
    case 'sprint': {
      const wave = Math.sin(safeT * Math.PI * 10);
      bob = round(wave * 3 - 2);
      tilt = round(clampedDeg + 11 + Math.cos(safeT * Math.PI * 10) * 1.5);
      sx = round(1.06 + wave * 0.04);
      sy = round(0.95 - wave * 0.03);
      break;
    }

    case 'hover': {
      const wave = Math.sin(safeT * Math.PI * 4);
      bob = round(wave * 2.5 - 3);
      tilt = round(clampedDeg + 6 + wave * 1.2);
      sx = 1.03;
      sy = 0.98;
      break;
    }

    case 'skate': {
      const wave = Math.sin(safeT * Math.PI * 5);
      bob = round(Math.abs(wave) * -9 + 3);
      tilt = round(clampedDeg + wave * 7);
      sx = round(1 + Math.abs(wave) * 0.06);
      sy = round(1 - Math.abs(wave) * 0.05);
      break;
    }

    case 'skip': {
      const hop = Math.abs(Math.sin(safeT * Math.PI * 8));
      bob = round(-hop * (10 + sig.overshoot * 25) + 2);
      tilt = round(clampedDeg + Math.cos(safeT * Math.PI * 8) * 6);
      sx = round(1 - hop * sig.squash * 0.35);
      sy = round(1 + hop * sig.squash * 0.4);
      break;
    }

    case 'sprite': {
      const frame = Math.floor(safeT * 12) % 2;
      bob = frame === 0 ? -6 : 1;
      tilt = round(clampedDeg + (frame === 0 ? -5 : 5));
      sx = frame === 0 ? 1.06 : 0.94;
      sy = frame === 0 ? 0.94 : 1.06;
      break;
    }

    case 'glide':
    default: {
      const phase = sig.steps > 0 ? Math.floor(safeT * sig.steps * 3) / (sig.steps * 3) : safeT;
      const wave = Math.sin(phase * Math.PI * 6);
      bob = round(wave * (4 + sig.overshoot * 20));
      tilt = round(clampedDeg + Math.cos(phase * Math.PI * 6) * 2.5);
      sx = round(1 + wave * sig.squash * 0.2);
      sy = round(1 - wave * sig.squash * 0.2);
      break;
    }
  }

  // The pair runs rightward along the band: anchor the front runner's feet
  // (≈82 % across, ≈92 % down the art) on the tip so both stand on revealed
  // ribbon and its cut end follows the leading step, with no gap ahead of it.
  return `translate3d(-${PAIR_TIP_X}%, calc(-${PAIR_TIP_Y}% + ${bob}px), 0) rotate(${tilt}deg) scale(${sx}, ${sy})`;
}

export function particleAct(sig: IntroSignature, seed: number): Act {
  const idx = Math.abs(Math.trunc(Number.isFinite(seed) ? seed : 0)) % 8;
  const dir = idx % 2 === 0 ? 1 : -1;
  const spreadX = dir * (8 + ((idx * 5) % 22));
  const riseY = -(54 + ((idx * 11) % 36));
  const peakScale = round(0.95 + sig.overshoot * 1.5);
  const delay = (idx * 190) % 900;
  const duration = 1150 + (idx % 3) * 140;

  let keyframes: Keyframe[];
  let easing = 'cubic-bezier(0.22, 1, 0.36, 1)';

  switch (sig.particle) {
    case 'petal':
      keyframes = [
        { offset: 0, opacity: 0, translate: `${-spreadX}px -18px`, scale: '0.45', rotate: `${-25 * dir}deg` },
        { offset: 0.3, opacity: 0.95, translate: `${round(spreadX * 0.4)}px -42px`, scale: `${peakScale}`, rotate: `${18 * dir}deg` },
        { offset: 0.72, opacity: 0.9, translate: `${round(spreadX * 1.3)}px -20px`, scale: '0.95', rotate: `${-16 * dir}deg` },
        { offset: 1, opacity: 0, translate: `${round(spreadX * 1.6)}px 22px`, scale: '0.6', rotate: `${28 * dir}deg` },
      ];
      easing = 'ease-in-out';
      break;

    case 'spark':
      keyframes = [
        { offset: 0, opacity: 0, translate: '0px 0px', scale: '0.2', rotate: '0deg' },
        { offset: 0.22, opacity: 1, translate: `${round(spreadX * 0.7)}px ${round(riseY * 0.4)}px`, scale: `${round(peakScale * 1.15)}`, rotate: `${45 * dir}deg` },
        { offset: 0.68, opacity: 0.9, translate: `${round(spreadX * 1.4)}px ${round(riseY * 0.85)}px`, scale: '0.8', rotate: `${90 * dir}deg` },
        { offset: 1, opacity: 0, translate: `${round(spreadX * 1.7)}px ${riseY}px`, scale: '0.1', rotate: `${135 * dir}deg` },
      ];
      easing = 'cubic-bezier(0.16, 1, 0.3, 1)';
      break;

    case 'note':
      keyframes = [
        { offset: 0, opacity: 0, translate: '0px 6px', scale: '0.4', rotate: `${-12 * dir}deg` },
        { offset: 0.28, opacity: 1, translate: `${round(spreadX * 0.6)}px ${round(riseY * 0.35)}px`, scale: `${peakScale}`, rotate: `${12 * dir}deg` },
        { offset: 0.65, opacity: 0.9, translate: `${round(-spreadX * 0.5)}px ${round(riseY * 0.72)}px`, scale: '0.95', rotate: `${-10 * dir}deg` },
        { offset: 1, opacity: 0, translate: `${round(spreadX * 0.5)}px ${riseY}px`, scale: '0.7', rotate: `${8 * dir}deg` },
      ];
      easing = 'ease-in-out';
      break;

    case 'candy':
      keyframes = [
        { offset: 0, opacity: 0, translate: '0px 10px', scale: '0.25', rotate: '0deg' },
        { offset: 0.26, opacity: 1, translate: `${round(spreadX * 0.55)}px ${round(riseY * 0.42)}px`, scale: `${round(peakScale * 1.2)}`, rotate: `${24 * dir}deg` },
        { offset: 0.7, opacity: 0.9, translate: `${spreadX}px ${round(riseY * 0.84)}px`, scale: '0.95', rotate: `${-18 * dir}deg` },
        { offset: 1, opacity: 0, translate: `${round(spreadX * 0.9)}px ${round(riseY * 1.05)}px`, scale: '0.5', rotate: `${15 * dir}deg` },
      ];
      easing = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
      break;

    case 'coin':
      keyframes = [
        { offset: 0, opacity: 0, translate: '0px 4px', scale: '0.8 0.8', rotate: '0deg' },
        { offset: 0.25, opacity: 1, translate: `${Math.round(spreadX * 0.4)}px ${Math.round(riseY * 0.55)}px`, scale: '0.35 1.05', rotate: '0deg' },
        { offset: 0.55, opacity: 1, translate: `${Math.round(spreadX * 0.8)}px ${Math.round(riseY * 0.95)}px`, scale: '1.05 1.05', rotate: '0deg' },
        { offset: 0.8, opacity: 1, translate: `${spreadX}px ${Math.round(riseY * 0.75)}px`, scale: '0.4 1', rotate: '0deg' },
        { offset: 1, opacity: 0, translate: `${spreadX}px ${Math.round(riseY * 0.9)}px`, scale: '0.9 0.9', rotate: '0deg' },
      ];
      break;

    case 'heart':
    default:
      keyframes = [
        { offset: 0, opacity: 0, translate: '0px 8px', scale: '0.35', rotate: '0deg' },
        {
          offset: 0.25,
          opacity: 0.95,
          translate: `${round(spreadX * 0.45)}px ${round(riseY * 0.35)}px`,
          scale: `${peakScale}`,
          rotate: `${10 * dir}deg`,
        },
        {
          offset: 0.75,
          opacity: 0.85,
          translate: `${spreadX}px ${round(riseY * 0.8)}px`,
          scale: '0.9',
          rotate: `${-8 * dir}deg`,
        },
        {
          offset: 1,
          opacity: 0,
          translate: `${round(spreadX * 0.8)}px ${riseY}px`,
          scale: '0.55',
          rotate: '0deg',
        },
      ];
      break;
  }

  return finalizeAct(
    {
      keyframes,
      options: {
        duration,
        delay,
        iterations: 2,
        fill: 'both',
      },
    },
    sig,
    easing,
  );
}

/** The spec's extras around a beat: Beat 1's expensive moment (< 0.25 s, once), the landing puff, the toss flash. */
export type IntroFx = 'speed' | 'slices' | 'shake' | 'dust' | 'impact' | 'pulse';

export function introFx(sig: IntroSignature): { board: IntroFx | null; enter: IntroFx | null; toss: IntroFx | null } {
  const board = ({ slam: 'speed', glitch: 'slices', drop: 'shake' } as const)[sig.board as 'slam'] ?? null;
  const toss = ({ impact: 'impact', pulse: 'pulse' } as const)[sig.toss as 'impact'] ?? null;
  return { board, enter: sig.enter === 'step' ? 'dust' : null, toss };
}

/** One piece of an effect; `i` is the slice (0..2) for slices and the char (0 girl, 1 boy) for dust. */
export function fxAct(fx: IntroFx, sig: IntroSignature, i: number): Act {
  const act = (keyframes: Keyframe[], duration: number, delay = 0): Act => finalizeAct({ keyframes, options: { duration, delay, fill: 'both' } }, sig, 'ease-out');
  switch (fx) {
    case 'speed': // lines rush in toward the board as it slams
      return act([{ offset: 0, opacity: 0, scale: '1.35' }, { offset: 0.25, opacity: 1, scale: '1.1' }, { offset: 1, opacity: 0, scale: '1' }], 220);
    case 'slices': { // three bands torn sideways, snapping back into one board
      const dx = [-22, 16, -10][i % 3];
      return act([{ offset: 0, opacity: 1, translate: `${dx}px 0px` }, { offset: 0.45, opacity: 1, translate: `${round(-dx * 0.4)}px 0px` }, { offset: 0.8, opacity: 1, translate: '0px 0px' }, { offset: 1, opacity: 0, translate: '0px 0px' }], 220);
    }
    case 'shake': // one cell, the moment the dropped board lands (0.72 of its 640 ms)
      return act([{ offset: 0, translate: '0px 0px' }, { offset: 0.34, translate: '0px 4px' }, { offset: 0.67, translate: '0px -4px' }, { offset: 1, translate: '0px 0px' }], 120, 460);
    case 'dust': // the 'step' hop lands at 0.9 of 950 ms; the boy starts 160 ms later
      return act([{ offset: 0, opacity: 0, scale: '0.4', translate: '0px 0px' }, { offset: 0.3, opacity: 1, scale: '1' }, { offset: 1, opacity: 0, scale: '1.3', translate: '0px -10px' }], 240, Math.round(0.88 * 950) + (i ? 160 : 0));
    case 'impact': // lines flash as the couple pushes off, before the board flies at 300 ms
      return act([{ offset: 0, opacity: 0, scale: '0.7' }, { offset: 0.2, opacity: 1, scale: '1' }, { offset: 0.6, opacity: 1, scale: '1.12' }, { offset: 1, opacity: 0, scale: '1.25' }], 240, 120);
    case 'pulse': // a band of light runs up the board while it is pressed down
    default:
      return act([{ offset: 0, opacity: 0, translate: '0px 120%' }, { offset: 0.2, opacity: 1 }, { offset: 0.85, opacity: 1 }, { offset: 1, opacity: 0, translate: '0px -120%' }], 300);
  }
}
