import gsap from 'gsap';
import type { PreloaderSkin } from '@/worlds/types';
import type { WorldMotion } from '@/worlds/motion';

const format = (n: number) => Math.round(n).toLocaleString('vi-VN');
const ink = (el: HTMLElement, days: number, m: WorldMotion) => {
  const value = { n: 0 };
  return gsap.timeline().to(value, { n: days, duration: 1.6, ease: m.ease, onUpdate: () => { el.textContent = format(value.n); } });
};
const roll = (el: HTMLElement, days: number, m: WorldMotion) => {
  el.replaceChildren();
  const tl = gsap.timeline();
  for (const digit of format(days)) {
    if (!/\d/.test(digit)) { el.append(document.createTextNode(digit)); continue; }
    const column = document.createElement('span'), strip = document.createElement('span');
    column.className = 'intro-digit-column'; strip.className = 'intro-digit-strip';
    for (let i = 0; i <= 9; i++) { const cell = document.createElement('span'); cell.textContent = String(i); strip.append(cell); }
    column.append(strip); el.append(column);
    tl.to(strip, { yPercent: -Number(digit) * 10, duration: 1.6, ease: m.ease }, 0);
  }
  return tl;
};
const glitch = (el: HTMLElement, days: number, m: WorldMotion) => {
  const value = { n: 0 };
  return gsap.timeline().call(() => el.classList.add('intro-glitch-active'), [], 0).to(value, { n: 1, duration: .6, ease: 'none', onUpdate: () => {
    el.textContent = format(Math.floor(Math.random() * (days + 1))); el.dataset.glitch = el.textContent;
  }, onComplete: () => { el.textContent = format(days); el.dataset.glitch = ''; el.classList.remove('intro-glitch-active'); } })
    .to(el, { x: -3, duration: .06, ease: m.ease }, .12)
    .to(el, { x: 3, duration: .06, ease: m.ease }, .18)
    .to(el, { x: 0, duration: .06 }, .24);
};
const flip = (el: HTMLElement, days: number, m: WorldMotion) => {
  el.replaceChildren();
  const top = document.createElement('span'), bottom = document.createElement('span');
  top.className = 'intro-flap intro-flap-top'; bottom.className = 'intro-flap intro-flap-bottom';
  top.textContent = bottom.textContent = '0'; el.append(top, bottom);
  gsap.set([top, bottom], { transformPerspective: 600 });
  const value = { n: 0 };
  return gsap.timeline().to(value, { n: days, duration: 1.6, ease: m.ease, onUpdate: () => { top.textContent = bottom.textContent = format(value.n); } }, 0)
    .to(top, { rotationX: -85, duration: .15, repeat: 5, yoyo: true, ease: m.ease }, 0)
    .to(bottom, { rotationX: 85, duration: .15, repeat: 5, yoyo: true, ease: m.ease }, .15);
};
const jelly = (el: HTMLElement, days: number, m: WorldMotion) => gsap.timeline()
  .add(ink(el, days, m), 0)
  .to(el, { scaleX: 1.13, scaleY: .85, duration: .14, repeat: 5, yoyo: true, ease: m.popEase }, 0)
  .to(el, { scaleX: 1, scaleY: 1, duration: .15, ease: m.ease }, 1.4);
const step = (el: HTMLElement, days: number, m: WorldMotion) => {
  const value = { n: 0 };
  return gsap.timeline().to(value, { n: days, duration: 1.6, ease: `steps(${Math.max(1, m.steps || 10)})`, onUpdate: () => { el.textContent = format(value.n); } });
};
export const COUNTERS: Record<PreloaderSkin['counter'], typeof ink> = { ink, roll, glitch, flip, jelly, step };
