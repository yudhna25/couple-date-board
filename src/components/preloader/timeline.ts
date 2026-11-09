import gsap from 'gsap';
import type { PreloaderSkin } from '@/worlds/types';
import type { WorldMotion } from '@/worlds/motion';
import { COUNTERS } from './variants';

export const INTRO_LABELS = { counter: 0, title: 1.5, ribbon: 1.8, knot: 3.5, mascot: 4, tug: 4.9, unwrap: 6, morph: 6.7, strings: 7.5, reveal: 7, handoff: 9.5 } as const;
export const INTRO_RETARGET = INTRO_LABELS.handoff-1;
export const INTRO_LANDING = INTRO_LABELS.handoff-.35;
export const introDuration = (days: number | null) => INTRO_LABELS.handoff-(days === null ? INTRO_LABELS.title : 0);
interface IntroOptions {
  days: number | null; skin: PreloaderSkin; motion: WorldMotion; onDone: () => void;
  onRibbonFrame?: (storyTime: number) => void;
  onUnwrap?: () => void;
  onRetarget?: () => void;
  onHandoff?: () => void;
  onSignReveal?: (progress: number) => void;
}
export function buildIntroTimeline(root: HTMLElement, opts: IntroOptions): gsap.core.Timeline {
  const { days, skin, motion: m } = opts, shift = days === null ? INTRO_LABELS.title : 0;
  const q = (s: string) => root.querySelectorAll<HTMLElement>(s);
  const tl = gsap.timeline({ paused: true, onComplete: () => { opts.onHandoff?.(); opts.onDone(); } });
  for (const [name,time] of Object.entries(INTRO_LABELS)) tl.addLabel(name, name === 'counter' ? time : time-shift);
  if (days !== null) tl.add(COUNTERS[skin.counter](root.querySelector('.intro-count')!, days, m).duration(1.5), 'counter');
  else gsap.set(q('.intro-count-block'), { opacity: 0 });
  const story = { time: shift };
  const sign = { progress: 0 };
  // A single reused scalar drives precomputed WebGL paths, independently of DOM.
  tl.to(story, { time: INTRO_LABELS.handoff, duration: introDuration(days), ease: 'none', onUpdate: () => opts.onRibbonFrame?.(story.time) }, 0);
  tl.fromTo(q('.intro-atmosphere'), { opacity: 0 }, { opacity: 1, duration: 1.2, ease: m.ease }, 0);
  tl.to(q('.intro-count-block'), { scale: .5, y: -60, opacity: 0, duration: .6, ease: m.ease }, 'title')
    .to(q('.intro-title-mask, .intro-frame'), { scaleY: 1, opacity: 1, duration: .8, ease: m.ease }, 'title')
    .to(q('.intro-ribbon-h'), { scaleX: 1, duration: 1.4, ease: m.ease }, 'ribbon')
    .to(q('.intro-ribbon-v'), { scaleY: 1, duration: 1.4, ease: m.ease }, 'ribbon+=.3')
    .to(q('.intro-marquee-track'), { xPercent: -50, duration: 4.2, ease: 'none' }, 'ribbon')
    .to(q('.intro-bow'), { scale: 1, opacity: 1, duration: .5, ease: m.ease }, 'knot')
    .to(q('.intro-mascot'), { x: 0, opacity: 1, rotation: 0, duration: .8, ease: m.ease }, 'mascot')
    .to(q('.intro-mascot'), { x: -8, y: 6, rotation: -4, duration: .65, ease: m.ease }, 'tug')
    .to(q('.intro-board-motion'), { rotation: -1, duration: .4, yoyo: true, repeat: 1, ease: m.ease }, 'tug+=.15')
    .call(() => opts.onUnwrap?.(), [], 'unwrap')
    .call(() => opts.onRetarget?.(), [], INTRO_RETARGET-shift)
    .to(q('.intro-bow'), { scale: 1.15, x: 8, y: 6, opacity: 0, duration: .7, ease: m.ease }, 'unwrap')
    // Text is gone before the free silk sweeps across the departing board.
    .to(q('.intro-title-mask'), { opacity: 0, duration: .5, ease: m.ease }, 'unwrap')
    .to(q('.intro-ribbon-h, .intro-ribbon-v'), { y: 90, opacity: 0, duration: 1.2, ease: m.ease }, 'unwrap')
    .to(q('.intro-mascot'), { x: 20, opacity: 0, duration: .8, ease: m.ease }, 'unwrap')
    .to(q('.intro-backdrop'), { opacity: 0, duration: 2.5, ease: m.ease }, 'reveal')
    .to(q('.intro-strings'), { scaleY: 1, opacity: 1, duration: 1.2, ease: m.ease }, 'strings')
    .to(sign, { progress: 1, duration: .35, ease: m.ease, onUpdate: () => opts.onSignReveal?.(sign.progress) }, 'handoff-=.35')
    .to(q('.intro-board-motion'), { opacity: 0, duration: .35, ease: m.ease }, 'handoff-=.35');
  return tl;
}
