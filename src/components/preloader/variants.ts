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
const tear = (root: HTMLElement, m: WorldMotion) => gsap.timeline()
  .to(root.querySelector('.intro-half-left'), { xPercent: -110, duration: .85, ease: m.ease }, 0)
  .to(root.querySelector('.intro-half-right'), { xPercent: 110, duration: .85, ease: m.ease }, 0);
const slash = (root: HTMLElement, m: WorldMotion) => gsap.timeline()
  .set(root.querySelector('.intro-half-left'), { clipPath: 'polygon(0 0, 76% 0, 24% 100%, 0 100%)' }, 0)
  .set(root.querySelector('.intro-half-right'), { clipPath: 'polygon(76% 0, 100% 0, 100% 100%, 24% 100%)' }, 0)
  .to(root.querySelector('.intro-half-left'), { xPercent: -110, yPercent: -15, duration: .75, ease: m.ease }, 0)
  .to(root.querySelector('.intro-half-right'), { xPercent: 110, yPercent: 15, duration: .75, ease: m.ease }, 0);
const scan = (root: HTMLElement, m: WorldMotion) => gsap.timeline()
  .fromTo(root.querySelector('.intro-scan'), { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: .22, ease: m.ease }, 0)
  .to(root.querySelector('.intro-scan'), { y: () => root.querySelector<HTMLElement>('.intro-board-motion')!.clientHeight, opacity: 0, duration: .2, ease: m.ease }, .22)
  .set(root.querySelector('.intro-half-left'), { clipPath: 'inset(0 0 50% 0)' }, .25)
  .set(root.querySelector('.intro-half-right'), { clipPath: 'inset(50% 0 0 0)' }, .25)
  .to(root.querySelector('.intro-half-left'), { yPercent: -110, duration: .55, ease: m.ease }, .25)
  .to(root.querySelector('.intro-half-right'), { yPercent: 110, duration: .55, ease: m.ease }, .25);
const crt = (root: HTMLElement, m: WorldMotion) => gsap.timeline()
  .to(root.querySelector('.intro-flash'), { opacity: 1, duration: .06 }, 0)
  .to(root.querySelector('.intro-flash'), { opacity: 0, duration: .15 }, .06)
  .to(root.querySelector('.intro-board-motion'), { scaleY: .01, duration: .4, ease: m.ease }, 0)
  .to(root.querySelector('.intro-board-motion'), { scaleX: 0, duration: .35, ease: m.ease }, .4);
const drip = (root: HTMLElement, m: WorldMotion) => gsap.timeline()
  .set(root.querySelectorAll('.intro-half'), { clipPath: 'polygon(0 0,17% 0,33% 0,50% 0,67% 0,83% 0,100% 0,100% 100%,0 100%)' }, 0)
  .to(root.querySelectorAll('.intro-half'), { clipPath: 'polygon(0 20%,17% 40%,33% 20%,50% 40%,67% 20%,83% 40%,100% 20%,100% 100%,0 100%)', duration: .3, ease: m.ease }, 0)
  .to(root.querySelectorAll('.intro-half'), { clipPath: 'polygon(0 55%,17% 75%,33% 55%,50% 75%,67% 55%,83% 75%,100% 55%,100% 100%,0 100%)', duration: .2, ease: m.ease }, .3)
  .to(root.querySelectorAll('.intro-half'), { clipPath: 'polygon(0 100%,17% 100%,33% 100%,50% 100%,67% 100%,83% 100%,100% 100%,100% 100%,0 100%)', duration: .3, ease: m.ease }, .5);
const blocks = (root: HTMLElement, m: WorldMotion) => {
  const board = root.querySelector<HTMLElement>('.intro-board-motion')!;
  const cells: HTMLElement[] = [];
  const cleanup = () => { cells.forEach(cell => cell.remove()); cells.length = 0; };
  const tl = gsap.timeline({ onInterrupt: cleanup, onComplete: cleanup });
  tl.call(() => {
    cleanup();
    for (let row = 0; row < 10; row++) for (let col = 0; col < 10; col++) {
      const cell = board.cloneNode(true) as HTMLElement;
      cell.classList.add('intro-block'); cell.style.pointerEvents = 'none'; cell.setAttribute('aria-hidden', 'true');
      cell.style.clipPath = `inset(${row * 10}% ${90 - col * 10}% ${90 - row * 10}% ${col * 10}%)`;
      board.parentElement!.append(cell); cells.push(cell);
    }
    gsap.set(board, { opacity: 0 });
    tl.add(gsap.to(cells, { opacity: 0, duration: .3, stagger: { grid: 'auto', from: 'random', amount: .5 }, ease: m.ease }), 0);
  }, [], 0).to({}, { duration: .8 }, 0);
  return tl;
};
export const COUNTERS: Record<PreloaderSkin['counter'], typeof ink> = { ink, roll, glitch, flip, jelly, step };
export const CURTAINS: Record<PreloaderSkin['curtain'], typeof tear> = { tear, slash, scan, crt, drip, blocks };
