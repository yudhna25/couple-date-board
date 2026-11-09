import { expect, it } from 'vitest';
import gsap from 'gsap';
import { INTRO_LABELS, buildIntroTimeline } from '@/components/preloader/timeline';
import { getPreloaderSkin } from '@/worlds';
import { worldMotion } from '@/worlds/motion';

it('exports the slower gift storyboard and shifts every post-counter beat by 1.5s', () => {
  expect(INTRO_LABELS).toEqual({ counter: 0, title: 1.5, ribbon: 1.8, knot: 3.5, mascot: 4, tug: 4.9, unwrap: 6, morph: 6.7, strings: 7.5, reveal: 7, handoff: 9.5 });
});
it.each([365, null])('runs the actual story to its handoff with days=%s', (days) => {
  const nodes = new Map<string, object[]>();
  const root = { opacity: 1, querySelectorAll(s: string) {
    if (!nodes.has(s)) nodes.set(s, [{ opacity: 0, scaleX: 0, scaleY: 0, scale: 0, x: 0, y: 0, xPercent: 0, rotation: 0 }]);
    return nodes.get(s)!;
  }, querySelector() { return { textContent: '', n: 0 }; } } as unknown as HTMLElement;
  let finished = 0;
  const frames: number[] = [];
  const tl = buildIntroTimeline(root, { days, skin: getPreloaderSkin('anime'), motion: worldMotion('retro'), onDone: () => finished++, onRibbonFrame: (time: number) => frames.push(time), onUnwrap: () => {}, onHandoff: () => {} });
  expect(tl.duration()).toBe(days === null ? 8 : 9.5);
  expect(tl.labels.unwrap).toBe(days === null ? 4.5 : 6);
  tl.seek(tl.duration() - .01); expect(finished).toBe(0);
  tl.progress(1); expect(finished).toBe(1);
  expect(frames.at(-1)).toBe(9.5);
  tl.kill(); gsap.globalTimeline.clear();
});
