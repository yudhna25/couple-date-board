import { flightSeconds } from './sequence';
import type { IntroSignature } from '@/worlds';
import type { IntroStage } from '@/lib/intro-stage';

export type Act = {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
};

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

  const mainPop: Act = {
    keyframes: [
      { offset: 0, opacity: 0, translate: '0px 18px', scale: '0.35', rotate: '-6deg' },
      { offset: 0.22, opacity: 1, translate: '0px 6px', scale: '0.72', rotate: '-3deg' },
      { offset: 0.58, opacity: 1, translate: '0px -4px', scale: `${over}`, rotate: '2deg' },
      { offset: 0.82, opacity: 1, translate: '0px 1px', scale: `${under}`, rotate: '-0.5deg' },
      { offset: 1, opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
    ],
    options: {
      duration: 640,
      fill: 'both',
    },
  };

  // World accent (< 0.25s, fires once during Beat 1)
  const accent: Act = {
    keyframes: [
      { offset: 0, opacity: 0, scale: '0.85', rotate: '0deg' },
      { offset: 0.45, opacity: 0.85, scale: `${round(1 + sig.overshoot * 1.2)}`, rotate: '1deg' },
      { offset: 1, opacity: 0, scale: `${round(1.08 + sig.overshoot)}`, rotate: '0deg' },
    ],
    options: {
      duration: 220,
      fill: 'both',
    },
  };

  return [
    finalizeAct(mainPop, sig, 'cubic-bezier(0.22, 1, 0.36, 1)'),
    finalizeAct(accent, sig, 'cubic-bezier(0.16, 1, 0.3, 1)'),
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

  const act: Act = {
    keyframes: [
      { offset: 0, opacity: 0, translate: `${startDx}px 28px`, scale: `${sx} ${sy}`, rotate: `${-10 * dir}deg` },
      { offset: 0.2, opacity: 1, translate: `${round(startDx * 0.7)}px -36px`, scale: `${stretchX} ${stretchY}`, rotate: `${6 * dir}deg` },
      { offset: 0.54, opacity: 1, translate: `${round(startDx * 0.22)}px -54px`, scale: `${stretchX} ${stretchY}`, rotate: `${3 * dir}deg` },
      { offset: 0.8, opacity: 1, translate: '0px 6px', scale: `${sx} ${sy}`, rotate: `${-2 * dir}deg` },
      { offset: 0.92, opacity: 1, translate: '0px -3px', scale: `${settleX} ${settleY}`, rotate: `${1 * dir}deg` },
      { offset: 1, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg' },
    ],
    options: {
      duration: 950,
      delay: who === 'boy' ? 160 : 0,
      fill: 'both',
    },
  };

  return finalizeAct(act, sig, 'cubic-bezier(0.22, 1, 0.36, 1)');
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
    const act: Act = {
      keyframes: [
        { offset: 0, opacity: 1, translate: '0px 0px', scale: '1 1', rotate: '0deg', easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
        { offset: 0.2, opacity: 1, translate: '0px 18px', scale: `${crouchX} ${crouchY}`, rotate: `${4 * dir}deg`, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
        { offset: 0.36, opacity: 1, translate: `0px -56px`, scale: `${leapX} ${leapY}`, rotate: '0deg', easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' },
        { offset: 0.5, opacity: 1, translate: `${14 * dir}px -80px`, scale: '1 1', rotate: `${round(spin * 0.4)}deg`, easing: 'cubic-bezier(0.5, 0, 0.85, 0.5)' },
        { offset: 1, opacity: 1, translate: `${70 * dir}px ${fallY}px`, scale: '1 1', rotate: `${spin * 3}deg` },
      ],
      options: {
        duration: 1000,
        fill: 'forwards',
      },
    };
    // Linear overall: each leg carries its own easing, so the fall accelerates
    // out of frame instead of drifting to a stop.
    return finalizeAct(act, sig, 'linear');
  });

  const boardDip: Act = finalizeAct(
    {
      keyframes: [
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
      ],
      options: {
        duration: 300,
        fill: 'forwards',
      },
    },
    sig,
    'cubic-bezier(0.34, 1.56, 0.64, 1)',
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
  const phase = sig.steps > 0 ? Math.floor(safeT * sig.steps * 3) / (sig.steps * 3) : safeT;
  const wave = Math.sin(phase * Math.PI * 6);
  const bob = round(wave * (4 + sig.overshoot * 20));
  const tilt = round(clampedDeg + Math.cos(phase * Math.PI * 6) * 2.5);
  const sx = round(1 + wave * sig.squash * 0.2);
  const sy = round(1 - wave * sig.squash * 0.2);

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

  const act: Act = {
    keyframes: [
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
    ],
    options: {
      duration,
      delay,
      iterations: 2,
      fill: 'both',
    },
  };

  return finalizeAct(act, sig, 'cubic-bezier(0.22, 1, 0.36, 1)');
}
