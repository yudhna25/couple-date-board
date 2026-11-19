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
