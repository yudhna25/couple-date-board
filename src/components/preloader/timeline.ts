import gsap from 'gsap';
import type { PreloaderSkin } from '@/worlds/types';
import type { WorldMotion } from '@/worlds/motion';
import { COUNTERS, CURTAINS } from './variants';
export const INTRO_LABELS = { counter: .2, title: 1.8, ribbon: 2.6, mascot: 3.8, open: 4.8 } as const;
export function buildIntroTimeline(root: HTMLElement, opts: { days: number | null; skin: PreloaderSkin; motion: WorldMotion; onDone: () => void }): gsap.core.Timeline {
  const { days, skin, motion: m } = opts, shift = days === null ? 1.6 : 0;
  const q = (s: string) => root.querySelectorAll<HTMLElement>(s);
  const tl = gsap.timeline({ paused: true, onComplete: opts.onDone });
  for (const [name, time] of Object.entries(INTRO_LABELS)) tl.addLabel(name, name === 'counter' ? time : time-shift);
  if (days !== null) tl.add(COUNTERS[skin.counter](root.querySelector('.intro-count')!, days, m), 'counter');
  else gsap.set(q('.intro-count-block'), { opacity: 0 });
  tl.to(q('.intro-count-block'), { scale: .5, y: -80, opacity: 0, duration: .45, ease: m.ease }, 'title')
    .to(q('.intro-title-mask'), { clipPath: 'inset(0% 0% 0% 0%)', duration: .65, ease: m.ease }, 'title')
    .to(q('.intro-frame'), { clipPath: 'inset(0% 0% 0% 0%)', duration: .7, ease: m.ease }, 'title')
    .to(q('.intro-ribbon-h'), { scaleX: 1, duration: .8, ease: m.ease }, 'ribbon')
    .to(q('.intro-ribbon-v'), { scaleY: 1, duration: .8, ease: m.ease }, 'ribbon')
    .to(q('.intro-marquee-track'), { xPercent: -50, duration: 3, ease: 'none' }, 'ribbon')
    .to(q('.intro-bow'), { scale: 1, opacity: 1, duration: .4, ease: m.popEase }, 'ribbon+=.75')
    .to(q('.intro-mascot'), { x: 0, opacity: 1, rotation: 0, duration: .55, ease: m.ease }, 'mascot')
    .to(q('.intro-mascot'), { x: -10, rotation: -5, duration: .3, ease: m.ease }, 'mascot+=.55')
    .to(q('.intro-board-motion'), { rotation: -1.5, duration: .16, yoyo: true, repeat: 1, ease: m.ease }, 'mascot+=.65')
    .to(q('.intro-bow'), { scale: .4, opacity: 0, duration: .25, ease: m.ease }, 'open')
    .to(q('.intro-ribbon-h, .intro-ribbon-v'), { y: 90, opacity: 0, duration: .55, ease: m.ease }, 'open')
    .to(q('.intro-mascot'), { opacity: 0, duration: .3 }, 'open')
    .add(CURTAINS[skin.curtain](root, m), 'open+=.2')
    .to(root, { opacity: 0, duration: .3 }, 'open+=.9');
  return tl;
}
