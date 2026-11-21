import gsap from 'gsap';
import { CustomEase } from 'gsap/dist/CustomEase';
import { roseInner } from './Rose';
import { quad, thornPath, type Pt } from './thorns';

export const EASE_IN = 'cubic-bezier(0.16,1,0.3,1)';
export const EASE_OUT = 'cubic-bezier(0.7,0,0.84,0)';

const origin = { transformOrigin: '50% 50%', smoothOrigin: false };
let curves: { enter: gsap.EaseFunction; leave: gsap.EaseFunction } | undefined;

function easing() {
  if (!curves) {
    gsap.registerPlugin(CustomEase);
    curves = {
      enter: CustomEase.create('', EASE_IN.slice(13, -1)),
      leave: CustomEase.create('', EASE_OUT.slice(13, -1)),
    };
  }
  return curves;
}

export function gothicEase(): gsap.EaseFunction {
  return easing().enter;
}

export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && (
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    || (typeof document !== 'undefined' && document.documentElement.classList.contains('rm'))
  );
}

export function buzz(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined') navigator.vibrate?.(pattern);
  } catch { /* Vibration is optional. */ }
}

function prime(path: SVGPathElement, shown = false): number {
  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length} ${length}`;
  path.style.strokeDashoffset = shown ? '0' : String(length);
  return length;
}

export async function drawIn(path: SVGPathElement, sec = 0.8, delaySec = 0): Promise<void> {
  if (reducedMotion()) {
    gsap.set(path, { opacity: 1, strokeDashoffset: 0 });
    return;
  }
  prime(path);
  gsap.set(path, { opacity: 1 });
  await gsap.to(path, { strokeDashoffset: 0, duration: sec, delay: delaySec, ease: easing().enter });
}

export async function drawOut(path: SVGPathElement, sec = 0.8): Promise<void> {
  if (reducedMotion()) {
    gsap.set(path, { opacity: 0 });
    return;
  }
  const length = prime(path, true);
  await gsap.to(path, { strokeDashoffset: -length, duration: sec, ease: easing().leave });
}

export async function bloom(rose: SVGElement, to: 'open' | 'now' = 'open'): Promise<void> {
  const from = rose.dataset.state;
  rose.dataset.state = to;
  if (reducedMotion()) return;

  const bud = rose.querySelector('.r-bud');
  const inner = rose.querySelector('.ring-i');
  const middle = rose.querySelector('.ring-m');
  const outer = rose.querySelector('.ring-o');
  const core = rose.querySelector('.r-core');
  const { enter, leave } = easing();
  const tl = gsap.timeline({ defaults: { ease: enter, ...origin } });
  if (from === 'bud' || from === 'bud-lit') {
    tl.fromTo(bud, { opacity: 1 }, { scaleY: 0.3, scaleX: 1.25, opacity: 0, duration: 0.28, ease: leave }, 0)
      .fromTo(inner, { scale: 0.15, rotation: -70, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.51 }, 0.09)
      .fromTo(middle, { scale: 0.2, rotation: -50, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.59 }, 0.16)
      .fromTo(outer, { scale: 0.25, rotation: -35, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.66 }, 0.24)
      .fromTo(core, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.44 }, 0.22)
      .set(bud, { clearProps: 'all' });
  } else {
    tl.fromTo([outer, middle], { scale: 1 }, { scale: 1.16, rotation: 8, duration: 0.32 })
      .to([outer, middle], { scale: 1, rotation: 0, duration: 0.58 })
      .fromTo(core, { rotation: -90 }, { rotation: 0, duration: 0.72 }, 0);
  }
  await tl;
}

export async function wither(rose: SVGElement, sec = 0.45): Promise<void> {
  const petals = rose.querySelectorAll('.r-open .p');
  const opened = rose.querySelectorAll('.r-open');
  const darken = { fill: '#000', stroke: '#5a5a5a' };
  const wilt = { rotation: 32, y: -1, ...origin };
  if (reducedMotion()) {
    gsap.set(petals, darken);
    gsap.set(opened, wilt);
    gsap.set(rose, { opacity: 0.15 });
    return;
  }
  await gsap.timeline()
    .to(petals, { ...darken, duration: 0.3, ease: 'none' })
    .to(opened, { ...wilt, duration: 0.4, ease: easing().leave }, 0.05)
    .to(rose, { opacity: 0.15, duration: 0.25, ease: easing().leave }, 0.2)
    .duration(sec);
}

export async function revive(rose: SVGElement): Promise<void> {
  gsap.set(rose, { clearProps: 'opacity' });
  const open = rose.querySelectorAll('.r-open');
  gsap.set(open, { rotation: 0, y: -4, ...origin });
  gsap.set(rose.querySelectorAll('.r-open .p'), { clearProps: 'fill,stroke' });
  rose.dataset.state = 'bud';
  await bloom(rose, 'open');
}

export async function inkIn(el: Element, sec = 0.28): Promise<void> {
  if (reducedMotion()) {
    gsap.set(el, { opacity: 1, filter: 'none' });
    return;
  }
  await gsap.fromTo(el, { opacity: 0, filter: 'blur(6px)' }, {
    opacity: 1, filter: 'blur(0px)', clearProps: 'filter', duration: sec, ease: easing().enter,
  });
}

function burstLayer(): HTMLElement {
  const existing = document.getElementById('gothic-burst');
  if (existing) return existing;
  const layer = document.createElement('div');
  layer.id = 'gothic-burst';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, { position: 'fixed', inset: '0', zIndex: '120', pointerEvents: 'none', overflow: 'hidden' });
  document.body.appendChild(layer);
  return layer;
}

function overlay(layer: HTMLElement, view: string, markup: string): SVGSVGElement {
  layer.insertAdjacentHTML('beforeend', `<svg ${view} style="position:absolute;left:0;top:0">${markup}</svg>`);
  return layer.lastElementChild as SVGSVGElement;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function petal(layer: HTMLElement, width: number): SVGSVGElement {
  return overlay(layer, `viewBox="-6 -8 12 16" width="${width}" height="${width * 1.33}"`,
    '<path d="M0-7.5C5-4.5 4.4 4 0 7.5-4.4 4-5-4.5 0-7.5Z" fill="#ececec"/><path d="M0-5.5C.6-1 .4 2 0 5" stroke="#000" stroke-opacity=".35" stroke-width=".6" fill="none"/>');
}

export async function petalBurst(
  x: number, y: number, { n = 14, heart = true, power = 1 }: { n?: number; heart?: boolean; power?: number } = {},
): Promise<void> {
  if (typeof document === 'undefined' || reducedMotion() || (!heart && n <= 0)) return;
  const layer = burstLayer();
  const { enter, leave } = easing();
  const tl = gsap.timeline({ defaults: origin });
  if (heart) {
    const h = overlay(layer, 'viewBox="0 0 24 24" width="34" height="34"',
      '<path d="M12 21s-8.5-4.9-8.5-11A4.6 4.6 0 0 1 12 7.4 4.6 4.6 0 0 1 20.5 10c0 6.1-8.5 11-8.5 11z" fill="var(--hot)" stroke="#000" stroke-width="1"/>');
    gsap.set(h, { x: x - 17, y: y - 17, scale: 0, ...origin });
    tl.to(h, { scale: 1, duration: 0.55, ease: enter }, 0)
      .to(h, { y: '-=46', opacity: 0, duration: 0.8, ease: leave, onComplete: () => h.remove() }, 0.9);
  }
  for (let i = 0; i < n; i++) {
    const w = rnd(7, 13);
    const el = petal(layer, w);
    const angle = rnd(-Math.PI * 0.95, -Math.PI * 0.05);
    const dist = rnd(40, 120) * power;
    const rise = rnd(0.6, 0.9);
    gsap.set(el, { x: x - w / 2, y: y - w / 2, rotation: rnd(0, 360), transformPerspective: 400, ...origin });
    tl.to(el, {
      x: `+=${Math.cos(angle) * dist}`, y: `+=${Math.sin(angle) * dist}`,
      rotation: `+=${rnd(-160, 160)}`, rotationY: rnd(120, 420), duration: rise, ease: enter,
    }, 0).to(el, {
      y: `+=${rnd(60, 130)}`, x: `+=${rnd(-20, 20)}`, rotation: `+=${rnd(-90, 90)}`,
      opacity: 0, duration: rnd(0.9, 1.3), ease: leave, onComplete: () => el.remove(),
    }, rise);
  }
  await tl;
}

export async function vineBetween(from: Element, to: Element): Promise<void> {
  if (typeof document === 'undefined' || reducedMotion()) return;
  const at = (el: Element): Pt => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return [left + width / 2, top + height * 0.35];
  };
  const a = at(from);
  const b = at(to);
  const c: Pt = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 70];
  const d = thornPath(quad(a, c, b), { steps: 70, every: 6, len: 4.5 });
  const layer = burstLayer();
  const svg = overlay(layer, 'width="100%" height="100%"', `
    <path d="${d}" fill="none" stroke="#e8e8e8" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
    <g transform="translate(${b[0]} ${b[1] - 14})" opacity="0"><g class="rose" data-state="bud">${roseInner(false)}</g></g>`);
  const path = svg.querySelector('path')!;
  const rose = svg.querySelector<SVGGElement>('.rose')!;
  const length = prime(path);
  const { enter, leave } = easing();
  const tl = gsap.timeline();
  let opened: Promise<void> | undefined;
  tl.to(path, { strokeDashoffset: 0, duration: 1.1, ease: enter }, 0)
    .set(rose.parentElement, { opacity: 1 }, 1)
    .call(() => { opened = bloom(rose); }, [], 1);
  for (let i = 0; i < 6; i++) {
    const el = petal(layer, rnd(7, 11));
    const progress = { t: 0 };
    const start = 0.25 + i * 0.09;
    gsap.set(el, { opacity: 0 });
    tl.set(el, { opacity: 0.9 }, start)
      .to(progress, {
        t: 1, duration: 1.2, ease: 'power1.inOut',
        onUpdate: () => {
          const { t } = progress;
          const point = path.getPointAtLength(t * length);
          gsap.set(el, {
            x: point.x + Math.sin(t * 9 + i) * 8 - 5, y: point.y + Math.cos(t * 7 + i) * 8 - 6,
            rotation: t * 540 + i * 40, ...origin,
          });
        },
      }, start)
      .to(el, { opacity: 0, y: '+=30', ...origin, duration: 0.6, ease: leave, onComplete: () => el.remove() }, start + 1.2);
  }
  tl.to(svg, { opacity: 0, duration: 0.6, ease: leave }, 2.8);
  await tl;
  await opened;
  svg.remove();
}
