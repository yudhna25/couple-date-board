'use client';

import gsap from 'gsap';

const COLORS = ['#FC322A', '#FF7AA2', '#FFD366', '#7F5BFD'];
const HEART = 'M12 21s-8.5-4.9-8.5-11A4.6 4.6 0 0 1 12 7.4 4.6 4.6 0 0 1 20.5 10c0 6.1-8.5 11-8.5 11z';

function layer(): HTMLDivElement {
  let el = document.getElementById('heart-layer') as HTMLDivElement | null;
  if (!el) {
    el = document.createElement('div');
    el.id = 'heart-layer';
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '120', overflow: 'hidden' });
    document.body.appendChild(el);
  }
  return el;
}

function makeHeart(size: number, color: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible' });
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', HEART);
  path.setAttribute('fill', color);
  path.setAttribute('stroke', '#221429');
  path.setAttribute('stroke-width', '1.6');
  svg.appendChild(path);
  return svg;
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// The manga page promises that nothing moves under reduced motion; other worlds keep a shortened burst.
const still = () => reduced() && document.documentElement.dataset.artStyle === 'anime';

/** A little fountain of hearts from a screen point (double-tap a sign, save a 10/10, …). */
export function burstHearts(x: number, y: number, count = 12) {
  if (typeof window === 'undefined' || still()) return;
  if (document.documentElement.dataset.artStyle === 'gothic') {
    return import('@/components/gothic/motion').then(({ petalBurst }) => petalBurst(x, y, { n: count, heart: true }));
  }
  const root = layer();
  const n = reduced() ? 3 : count;
  for (let i = 0; i < n; i++) {
    const size = gsap.utils.random(14, 30);
    const h = makeHeart(size, gsap.utils.random(COLORS));
    root.appendChild(h);
    gsap.set(h, { x: x - size / 2, y: y - size / 2, scale: 0, rotation: gsap.utils.random(-30, 30) });
    const angle = gsap.utils.random(-Math.PI * 0.95, -Math.PI * 0.05);
    const dist = gsap.utils.random(60, 150);
    gsap
      .timeline({ onComplete: () => h.remove() })
      .to(h, { scale: 1, duration: 0.25, ease: 'back.out(3)' })
      .to(
        h,
        {
          x: `+=${Math.cos(angle) * dist}`,
          y: `+=${Math.sin(angle) * dist - 40}`,
          rotation: `+=${gsap.utils.random(-60, 60)}`,
          duration: reduced() ? 0.4 : gsap.utils.random(0.8, 1.3),
          ease: 'power2.out',
        },
        0
      )
      .to(h, { autoAlpha: 0, scale: 0.6, duration: 0.35, ease: 'power1.in' }, '-=0.35');
  }
}

/** Hearts drift from one element to another along a soft arc: "send a hug". */
export function flyHearts(from: Element, to: Element, count = 9): Promise<void> {
  if (typeof document !== 'undefined' && document.documentElement.dataset.artStyle === 'gothic') {
    return Promise.all([
      import('@/components/gothic/sound'),
      import('@/components/gothic/motion'),
    ]).then(([{ gothicSound }, { buzz, vineBetween }]) => {
      gothicSound.play('hug');
      buzz([10, 30, 10, 30, 40]);
      return vineBetween(from, to);
    });
  }
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || still()) return resolve();
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const root = layer();
    const n = reduced() ? 1 : count;
    let left = n;
    for (let i = 0; i < n; i++) {
      const size = gsap.utils.random(16, 28);
      const h = makeHeart(size, gsap.utils.random(COLORS));
      root.appendChild(h);
      const sx = a.left + a.width / 2 - size / 2;
      const sy = a.top + a.height / 2 - size / 2;
      const ex = b.left + b.width / 2 - size / 2 + gsap.utils.random(-14, 14);
      const ey = b.top + b.height / 2 - size / 2 + gsap.utils.random(-14, 14);
      const lift = gsap.utils.random(80, 180);
      const proxy = { t: 0 };
      gsap.set(h, { x: sx, y: sy, scale: 0 });
      gsap.to(proxy, {
        t: 1,
        duration: reduced() ? 0.3 : gsap.utils.random(0.9, 1.3),
        delay: i * 0.07,
        ease: 'power1.inOut',
        onStart: () => {
          gsap.to(h, { scale: 1, duration: 0.2, ease: 'back.out(3)' });
        },
        onUpdate: () => {
          const t = proxy.t;
          // Quadratic arc that lifts above the straight line between the two avatars.
          const x = sx + (ex - sx) * t;
          const y = sy + (ey - sy) * t - Math.sin(Math.PI * t) * lift;
          gsap.set(h, { x, y, rotation: Math.sin(t * 6) * 18 });
        },
        onComplete: () => {
          gsap.to(h, {
            scale: 1.6,
            autoAlpha: 0,
            duration: 0.25,
            onComplete: () => {
              h.remove();
              left -= 1;
              if (left === 0) resolve();
            },
          });
        },
      });
    }
  });
}
