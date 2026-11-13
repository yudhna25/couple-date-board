import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WORLD_PACKS, getIntroSignature } from '@/worlds';
import { DEFAULT_INTRO } from '@/worlds/defaults';
import type { IntroSignature } from '@/worlds/types';
import { introStage } from '@/lib/intro-stage';
import {
  boardAct,
  titleActs,
  enterAct,
  idleAct,
  tossActs,
  flightAct,
  runPose,
  particleAct,
  type Act,
} from '@/components/intro/acts';
import { IntroParticle } from '@/components/intro/particles';

const ALLOWED_KEYS = new Set([
  'transform',
  'translate',
  'rotate',
  'scale',
  'opacity',
  'offset',
  'easing',
]);

const desktopStage = introStage({
  vw: 1440,
  vh: 900,
  signRect: { x: 510, y: 84, w: 420, h: 240 },
  girlAspect: 560 / 844,
  boyAspect: 560 / 818,
});

const mobileStage = introStage({
  vw: 375,
  vh: 812,
  signRect: { x: 30, y: 120, w: 315, h: 184 },
  girlAspect: 560 / 844,
  boyAspect: 560 / 818,
});

const guestStage = introStage({
  vw: 375,
  vh: 812,
  signRect: null,
  girlAspect: 560 / 844,
  boyAspect: 560 / 818,
});

function parseTranslateX(kf: Keyframe): number {
  if (typeof kf.translate === 'string') {
    const match = /^\s*(-?[\d.]+)(?:px)?/.exec(kf.translate);
    if (match) return Number(match[1]);
  }
  if (typeof kf.transform === 'string') {
    const match = /translate(?:3d|X)?\(\s*(-?[\d.]+)(?:px)?/.exec(kf.transform);
    if (match) return Number(match[1]);
  }
  return NaN;
}

function collectActs(sig = DEFAULT_INTRO, stage = desktopStage): Act[] {
  const toss = tossActs(sig, stage);
  const flight = flightAct(sig, stage);
  return [
    ...boardAct(sig, stage),
    ...titleActs(sig, 3),
    enterAct(sig, stage, 'girl'),
    enterAct(sig, stage, 'boy'),
    idleAct(sig, 'girl'),
    idleAct(sig, 'boy'),
    ...toss.couple,
    toss.boardDip,
    flight.x,
    flight.y,
    particleAct(sig, 0),
    particleAct(sig, 3),
  ];
}

describe('intro acts', () => {
  it.each(WORLD_PACKS.map((w) => [w.id, getIntroSignature(w.id)] as const))(
    '%s uses only composite-safe keyframe keys and finite durations',
    (_id, sig) => {
      const acts = collectActs(sig, desktopStage);
      expect(acts.length).toBeGreaterThan(0);

      for (const act of acts) {
        expect(act.keyframes.length).toBeGreaterThanOrEqual(2);
        expect(typeof act.options.duration).toBe('number');
        expect(Number.isFinite(act.options.duration as number)).toBe(true);
        expect(act.options.duration as number).toBeGreaterThan(0);

        for (const kf of act.keyframes) {
          for (const key of Object.keys(kf)) {
            expect(ALLOWED_KEYS.has(key), `disallowed keyframe key "${key}"`).toBe(true);
          }
        }
      }
    },
  );

  it.each([
    ['desktop', desktopStage],
    ['mobile', mobileStage],
  ] as const)('flightAct ends at identity on %s when a target exists', (_label, stage) => {
    for (const pack of WORLD_PACKS) {
      const sig = getIntroSignature(pack.id);
      const { x, y } = flightAct(sig, stage);
      const lastX = x.keyframes.at(-1)!;
      const lastY = y.keyframes.at(-1)!;

      for (const last of [lastX, lastY]) {
        expect(String(last.translate)).toMatch(/^0(?:px)?\s+0(?:px)?$/);
        expect(String(last.scale)).toMatch(/^1(?:\s+1)?$/);
        expect(String(last.rotate)).toMatch(/^0(?:deg)?$/);
      }
    }
  });

  it('flightAct without a target sends the board up past the top edge in 0.76 s', () => {
    const { x, y } = flightAct(DEFAULT_INTRO, guestStage);
    expect(x.options.duration).toBe(760);
    expect(y.options.duration).toBe(760);
    const lastY = y.keyframes.at(-1)!;
    const match = /^\s*(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?/.exec(String(lastY.translate));
    expect(match).not.toBeNull();
    const dy = Number(match![2]);
    expect(guestStage.board.y + guestStage.board.h + dy).toBeLessThanOrEqual(0);
  });

  it('sets every act easing to steps(4) when steps is 4', () => {
    const sig = getIntroSignature('pixel');
    expect(sig.steps).toBe(4);
    for (const act of collectActs(sig, mobileStage)) {
      expect(act.options.easing).toBe('steps(4)');
      for (const kf of act.keyframes) {
        if (kf.easing !== undefined) {
          expect(kf.easing).toBe('steps(4)');
        }
      }
    }
  });

  it.each([
    ['desktop', desktopStage, 1440],
    ['mobile', mobileStage, 375],
  ] as const)('enterAct starts girl left of the viewport and boy right of it on %s', (_label, stage, vw) => {
    for (const pack of WORLD_PACKS) {
      const sig = getIntroSignature(pack.id);
      const girlEnter = enterAct(sig, stage, 'girl');
      const boyEnter = enterAct(sig, stage, 'boy');

      const girlStartDx = parseTranslateX(girlEnter.keyframes[0]);
      const boyStartDx = parseTranslateX(boyEnter.keyframes[0]);

      expect(girlStartDx).toBeLessThan(0);
      expect(stage.girl.x + stage.girl.w + girlStartDx).toBeLessThanOrEqual(0);

      expect(boyStartDx).toBeGreaterThan(0);
      expect(stage.boy.x + boyStartDx).toBeGreaterThanOrEqual(vw);
    }
  });

  it('returns a valid transform string from runPose and renders token-only SVG particles', () => {
    for (const pack of WORLD_PACKS) {
      const sig = getIntroSignature(pack.id);
      const pose = runPose(sig, 0.96, -0.28, 0.5);
      expect(pose).toContain('rotate(');
      expect(pose).not.toContain('NaN');
      // the tip sits under the front runner's feet, not mid-image (no gap ahead of the ribbon)
      expect(pose).toMatch(/^translate3d\(-82%, calc\(-92% \+ -?[\d.]+px\)/);

      const svg = renderToStaticMarkup(React.createElement(IntroParticle, { kind: sig.particle, index: 0 }));
      expect(svg).toContain('<svg');
      expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });

  it('illustration acts carry anticipation and settle', () => {
    const sig = getIntroSignature('illustration');
    const [pop] = boardAct(sig, mobileStage);
    expect(pop.keyframes.length).toBeGreaterThanOrEqual(4);
    // overshoot past 1 then settle back to exactly 1
    const scales = pop.keyframes.map((kf) => Number(String(kf.scale)));
    expect(Math.max(...scales)).toBeGreaterThan(1);
    expect(scales[scales.length - 1]).toBe(1);

    for (const who of ['girl', 'boy'] as const) {
      expect(enterAct(sig, mobileStage, who).keyframes.length).toBeGreaterThanOrEqual(5);
    }

    // toss wind-up: the couple crouches (moves down) before leaping up
    const { couple } = tossActs(sig, mobileStage);
    for (const act of couple) {
      const ys = act.keyframes.map((kf) => Number(String(kf.translate).split(/\s+/)[1]?.replace('px', '')));
      expect(ys[1]).toBeGreaterThan(0);
      expect(ys[2]).toBeLessThan(0);
    }
  });

  it('gives every board, enter, toss, run, and particle enum value its own distinct builder', () => {
    const boards: IntroSignature['board'][] = ['pop', 'slam', 'glitch', 'crt', 'bubble', 'drop'];
    const boardOutputs = boards.map((board) => {
      const sig: IntroSignature = { ...DEFAULT_INTRO, board };
      const [main] = boardAct(sig, mobileStage);
      return JSON.stringify(main.keyframes);
    });
    expect(new Set(boardOutputs).size).toBe(boards.length);

    const enters: IntroSignature['enter'][] = ['hop', 'dash', 'blink', 'roll', 'bounce', 'step'];
    const enterOutputs = enters.map((enter) => {
      const sig: IntroSignature = { ...DEFAULT_INTRO, enter };
      return JSON.stringify(enterAct(sig, mobileStage, 'girl').keyframes);
    });
    expect(new Set(enterOutputs).size).toBe(enters.length);

    const tosses: IntroSignature['toss'][] = ['spring', 'impact', 'pulse', 'double', 'jelly', 'step'];
    const tossCoupleOutputs = tosses.map((toss) => {
      const sig: IntroSignature = { ...DEFAULT_INTRO, toss };
      return JSON.stringify(tossActs(sig, mobileStage).couple[0].keyframes);
    });
    const tossDipOutputs = tosses.map((toss) => {
      const sig: IntroSignature = { ...DEFAULT_INTRO, toss };
      return JSON.stringify(tossActs(sig, mobileStage).boardDip.keyframes);
    });
    expect(new Set(tossCoupleOutputs).size).toBe(tosses.length);
    expect(new Set(tossDipOutputs).size).toBe(tosses.length);

    // 'double' toss has two downward wind-ups before leaping up
    const doubleToss = tossActs({ ...DEFAULT_INTRO, toss: 'double' }, mobileStage).couple[0];
    const doubleYs = doubleToss.keyframes.map((kf) => Number(String(kf.translate).split(/\s+/)[1]?.replace('px', '')));
    expect(doubleYs[1]).toBeGreaterThan(0);
    expect(doubleYs[2]).toBeLessThan(doubleYs[1]);
    expect(doubleYs[3]).toBeGreaterThan(doubleYs[2]);
    expect(doubleYs[4]).toBeLessThan(0);

    const runs: IntroSignature['run'][] = ['glide', 'sprint', 'hover', 'skate', 'skip', 'sprite'];
    const runOutputs = runs.map((run) => runPose({ ...DEFAULT_INTRO, run }, 0.96, -0.28, 0.35));
    expect(new Set(runOutputs).size).toBe(runs.length);

    // 'sprite' alternates between two distinct poses across adjacent frames
    const spriteSig: IntroSignature = { ...DEFAULT_INTRO, run: 'sprite' };
    expect(runPose(spriteSig, 1, 0, 0.02)).not.toBe(runPose(spriteSig, 1, 0, 0.12));

    const particles: IntroSignature['particle'][] = ['heart', 'petal', 'spark', 'note', 'candy', 'coin'];
    const particleSvgs = particles.map((kind) =>
      renderToStaticMarkup(React.createElement(IntroParticle, { kind, index: 0 })),
    );
    expect(new Set(particleSvgs).size).toBe(particles.length);
    for (const svg of particleSvgs) {
      expect(svg).toContain('<svg');
      expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }

    const particleActOutputs = particles.map((particle) =>
      JSON.stringify(particleAct({ ...DEFAULT_INTRO, particle }, 1).keyframes),
    );
    expect(new Set(particleActOutputs).size).toBe(particles.length);
  });

  it('keeps each world accent under 0.25 s', () => {
    for (const pack of WORLD_PACKS) {
      const sig = getIntroSignature(pack.id);
      const [, accent] = boardAct(sig, mobileStage);
      expect(accent, pack.id).toBeDefined();
      expect(accent.options.duration as number, pack.id).toBeLessThan(250);
    }
  });

  it('configures portrait introFit for the five new worlds', () => {
    for (const id of ['anime', 'cyberpunk', 'retro', 'lollipop', 'pixel'] as const) {
      const pack = WORLD_PACKS.find((w) => w.id === id);
      expect(pack?.introFit?.girl, `${id}.girl`).toBeDefined();
      expect(pack?.introFit?.boy, `${id}.boy`).toBeDefined();
    }
  });

  it('contains no hex colour literals in src/styles/intro.css', () => {
    const css = readFileSync('src/styles/intro.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
