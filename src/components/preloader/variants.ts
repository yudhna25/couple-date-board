import gsap from 'gsap';
import type { PreloaderSkin } from '@/worlds/types';
import type { WorldMotion } from '@/worlds/motion';
const ink = (el: HTMLElement, days: number, m: WorldMotion) => {
  const value = { n: 0 };
  return gsap.timeline().to(value, { n: days, duration: 1.6, ease: m.ease, onUpdate: () => { el.textContent = Math.round(value.n).toLocaleString('vi-VN'); } });
};
const tear = (root: HTMLElement, m: WorldMotion) => gsap.timeline()
  .to(root.querySelector('.intro-half-left'), { xPercent: -110, duration: .85, ease: m.ease }, 0)
  .to(root.querySelector('.intro-half-right'), { xPercent: 110, duration: .85, ease: m.ease }, 0);
export const COUNTERS: Record<PreloaderSkin['counter'], typeof ink> = { ink, roll: ink, glitch: ink, flip: ink, jelly: ink, step: ink };
export const CURTAINS: Record<PreloaderSkin['curtain'], typeof tear> = { tear, slash: tear, scan: tear, crt: tear, drip: tear, blocks: tear };
