import { describe, expect, it } from 'vitest';
import { openingScene, poseForVibe, sceneAt, skyPhase, stageIndexById } from '@/lib/day-story';
import type { DateStage } from '@/types/domain';

/** ISO string at local h:m today. */
const T = (h: number, m: number) => { const d = new Date(2026, 10, 13, h, m, 0, 0); return d.toISOString(); };
const stage = (id: string): DateStage => ({ id, dateId: 'd', sortOrder: 0, startAt: T(9, 0), endAt: T(10, 0), title: id, vibe: 'main', locationName: '', todos: [] });

describe('sky phase', () => {
  it.each([
    [4, 59, 'night'], [5, 0, 'dawn'], [8, 59, 'dawn'], [9, 0, 'day'],
    [14, 59, 'day'], [15, 0, 'dusk'], [18, 59, 'dusk'], [19, 0, 'night'],
  ] as const)('%i:%i is %s', (h, m, phase) => {
    expect(skyPhase(T(h, m)).phase).toBe(phase);
  });
  it('places the sun on its arc and clamps it', () => {
    expect(skyPhase(T(6, 0)).arc).toBe(0);
    expect(skyPhase(T(12, 0)).arc).toBe(0.5);
    expect(skyPhase(T(18, 0)).arc).toBe(1);
    expect(skyPhase(T(5, 0)).arc).toBe(0);
  });
  it('places the moon on its arc at night', () => {
    expect(skyPhase(T(19, 0)).arc).toBeCloseTo(1 / 12, 6);
    expect(skyPhase(T(0, 0)).arc).toBe(0.5);
  });
});

describe('pose for vibe', () => {
  it('maps each stage vibe to a couple pose', () => {
    expect(poseForVibe('food')).toBe('cheers');
    expect(poseForVibe('move')).toBe('adventure');
    expect(poseForVibe('main')).toBe('selfie');
    expect(poseForVibe('chill')).toBe('hug');
    expect(poseForVibe('surprise')).toBe('love');
  });
});

describe('scene from scroll', () => {
  it('maps scroll inside the pinned container to a scene and its progress', () => {
    expect(sceneAt(0, 1000, 700, 4)).toEqual({ index: 0, local: 0 });
    expect(sceneAt(1000 + 350, 1000, 700, 4)).toEqual({ index: 0, local: 0.5 });
    expect(sceneAt(1000 + 1400, 1000, 700, 4)).toEqual({ index: 2, local: 0 });
    expect(sceneAt(99999, 1000, 700, 4)).toEqual({ index: 3, local: 0 });
  });
});

describe('opening scene and stage lookup', () => {
  const stages = [stage('a'), stage('b'), stage('c')];
  it('opens on the active stage, else the first', () => {
    expect(openingScene(stages, null)).toBe(0);
    expect(openingScene(stages, 'c')).toBe(2);
  });
  it('finds a stage by id or clamps the fallback', () => {
    expect(stageIndexById(stages, 'b', 0)).toBe(1);
    expect(stageIndexById(stages, 'zzz', 7)).toBe(2);
  });
});

describe('page scroll container', () => {
  it('html/body clip horizontal overflow without becoming a scroll container (sticky scenes need it)', async () => {
    const { readFileSync } = await import('node:fs');
    const postcss = (await import('postcss')).default;
    const css = postcss.parse(readFileSync('src/app/globals.css', 'utf8'));
    const values: string[] = [];
    css.walkRules(rule => { if (rule.selector.replace(/\s+/g, ' ') === 'html, body') rule.walkDecls('overflow-x', d => { values.push(d.value); }); });
    // `hidden` made body its own (never-scrolling) scroll container, so position: sticky never stuck.
    expect(values.at(-1)).toBe('clip');
  });
});

describe('Vietnam time', () => {
  it('I7: sky phase uses Asia/Ho_Chi_Minh hours whatever the device timezone', () => {
    const prev = process.env.TZ;
    process.env.TZ = 'UTC';
    try {
      expect(skyPhase('2026-11-13T07:00:00+07:00').phase).toBe('dawn');
      expect(skyPhase('2026-11-13T20:00:00+07:00').phase).toBe('night');
      expect(skyPhase('2026-11-13T12:00:00+07:00').arc).toBe(0.5);
    } finally { process.env.TZ = prev; }
  });
});

describe('scene at rest', () => {
  it('a scroll a sub-pixel short of a scene boundary rests on that scene, not at the end of the previous one', () => {
    // the browser scrolls to whole pixels while the container top is fractional
    expect(sceneAt(529 + 3 * 672 - 0.375 + 0, 529.375, 672, 9)).toEqual({ index: 3, local: 0 });
    expect(sceneAt(529.375 + 3 * 672 - 1.5, 529.375, 672, 9)).toEqual({ index: 3, local: 0 });
    expect(sceneAt(529.375 + 3 * 672 - 10, 529.375, 672, 9).index).toBe(2);
  });
});
