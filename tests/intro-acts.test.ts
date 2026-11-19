import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { WORLD_PACKS, getIntroSignature } from '@/worlds';
import { DEFAULT_INTRO } from '@/worlds/defaults';
import type { IntroSignature } from '@/worlds/types';
import { introStage } from '@/lib/intro-stage';
import * as acts from '@/components/intro/acts';

const { flightAct, runPose } = acts;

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

describe('intro acts', () => {
  it('exports none of the retired shared act builders', () => {
    const retired = [
      'boardAct', 'titleActs', 'enterAct', 'idleAct', 'toss' + 'Acts', 'particle' + 'Act', 'introFx', 'fxAct',
    ];
    expect(Object.keys(acts).filter((name) => retired.includes(name))).toEqual([]);
  });

  it.each(WORLD_PACKS.map((w) => [w.id, getIntroSignature(w.id)] as const))(
    '%s flight uses only composite-safe keyframe keys and finite durations',
    (_id, sig) => {
      for (const act of Object.values(flightAct(sig, desktopStage))) {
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

  it('sets the flight easing to steps(4) when steps is 4', () => {
    const sig = getIntroSignature('pixel');
    expect(sig.steps).toBe(4);
    for (const act of Object.values(flightAct(sig, mobileStage))) {
      expect(act.options.easing).toBe('steps(4)');
      for (const kf of act.keyframes) {
        if (kf.easing !== undefined) {
          expect(kf.easing).toBe('steps(4)');
        }
      }
    }
  });

  it('returns a valid transform string from runPose', () => {
    for (const pack of WORLD_PACKS) {
      const sig = getIntroSignature(pack.id);
      const pose = runPose(sig, 0.96, -0.28, 0.5);
      expect(pose).toContain('rotate(');
      expect(pose).not.toContain('NaN');
      // the tip sits under the front runner's feet, not mid-image (no gap ahead of the ribbon)
      expect(pose).toMatch(/^translate3d\(-82%, calc\(-92% \+ -?[\d.]+px\)/);
    }
  });

  it('gives every run style a distinct pose', () => {
    const runs: IntroSignature['run'][] = ['glide', 'sprint', 'hover', 'skate', 'skip', 'sprite'];
    const runOutputs = runs.map((run) => runPose({ ...DEFAULT_INTRO, run }, 0.96, -0.28, 0.35));
    expect(new Set(runOutputs).size).toBe(runs.length);

    // 'sprite' alternates between two distinct poses across adjacent frames
    const spriteSig: IntroSignature = { ...DEFAULT_INTRO, run: 'sprite' };
    expect(runPose(spriteSig, 1, 0, 0.02)).not.toBe(runPose(spriteSig, 1, 0, 0.12));
  });

  it('contains no hex colour literals in src/styles/intro.css', () => {
    const css = readFileSync('src/styles/intro.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
