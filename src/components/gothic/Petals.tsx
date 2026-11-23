'use client';

import React, { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { reducedMotion } from './motion';
import { gothicSound } from './sound';

export type ShedPetals = (x: number, y: number, count: number) => void;

export function Petals({ ref }: { ref?: Ref<ShedPetals> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shed = useRef<ShedPetals>(() => {});
  useImperativeHandle(ref, () => (x, y, count) => shed.current(x, y, count), []);

  useEffect(() => {
    const el = canvas.current!;
    const art = el.parentElement!.querySelector('.hero-art')!;
    const ctx = el.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0, dpr = 1, raf = 0, last = 0, visible = false;
    const lite = window.innerWidth < 900 || matchMedia('(pointer: coarse)').matches;
    const minFrameMs = lite ? 33 : 0;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const rand = (min: number, max: number) => min + Math.random() * (max - min);
    const spawn = (x = rand(0, w), y = rand(-80, -12), falling = false) => ({
      x, y, falling, r: rand(2.6, 5.2), vx: rand(-8, 8), vy: rand(14, 30),
      phase: rand(0, Math.PI * 2), spin: rand(.8, 2), fade: 0,
    });
    let petals: ReturnType<typeof spawn>[] = [];
    const dust: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    const unitPetal = typeof Path2D !== 'undefined'
      ? new Path2D('M0-1.3C1-1 1 1 0 1.3C-1 1 -1-1 0-1.3Z')
      : null;

    function size() {
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      petals = Array.from({ length: 16 }, () => spawn(rand(0, w), rand(0, h)));
    }

    function draw(now: number) {
      const elapsed = now - last;
      if (minFrameMs && elapsed < minFrameMs) {
        raf = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(.05, elapsed / 1000);
      last = now;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, w, h);
      ctx!.fillStyle = '#e9e9e9';
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.phase += dt * (p.fade ? 22 : p.spin);
        p.x += (p.vx + Math.sin(p.phase) * 10) * dt;
        p.y += p.vy * dt;
        if (p.fade) p.fade += dt * 2;
        if (p.y > h + 12 || p.fade >= 1) {
          if (p.falling) petals.splice(i, 1);
          else petals[i] = spawn();
          continue;
        }
        const r = p.r;
        const rot = p.phase * .6;
        const c = Math.cos(rot), s = Math.sin(rot);
        const sx = Math.cos(p.phase) * r;
        ctx!.globalAlpha = .75 * (1 - p.fade);
        if (unitPetal) {
          ctx!.setTransform(dpr * c * sx, dpr * s * sx, -dpr * s * r, dpr * c * r, dpr * p.x, dpr * p.y);
          ctx!.fill(unitPetal);
        } else {
          ctx!.save();
          ctx!.translate(p.x, p.y);
          ctx!.rotate(rot);
          ctx!.scale(Math.cos(p.phase), 1);
          ctx!.beginPath();
          ctx!.moveTo(0, -r * 1.3);
          ctx!.bezierCurveTo(r, -r, r, r, 0, r * 1.3);
          ctx!.bezierCurveTo(-r, r, -r, -r, 0, -r * 1.3);
          ctx!.fill();
          ctx!.restore();
        }
      }
      if (dust.length) {
        ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx!.fillStyle = '#fff';
        for (let i = dust.length - 1; i >= 0; i--) {
          const p = dust[i];
          p.life -= dt * 2;
          if (p.life <= 0) {
            dust.splice(i, 1);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx!.globalAlpha = p.life;
          ctx!.fillRect(p.x, p.y, 1, 1);
        }
      }
      ctx!.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    }

    function sync() {
      if (visible && !document.hidden && !reducedMotion()) {
        if (!raf) {
          last = performance.now();
          raf = requestAnimationFrame(draw);
        }
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
        ctx!.clearRect(0, 0, w, h);
      }
    }

    function touch(e: Event) {
      if (!raf) return;
      const { clientX, clientY } = e as PointerEvent;
      const rect = el.getBoundingClientRect();
      const found = petals.find(p => !p.fade && Math.hypot(p.x - (clientX - rect.left), p.y - (clientY - rect.top)) < 18);
      if (!found) return;
      found.fade = .01;
      found.vy = -14;
      for (let i = 0; i < 12; i++) {
        dust.push({ x: found.x, y: found.y, vx: rand(-26, 26), vy: rand(-30, 8), life: rand(.5, 1) });
      }
      gothicSound.play('petal');
    }

    shed.current = (x, y, count) => {
      if (!raf || reducedMotion()) return;
      const rect = el.getBoundingClientRect();
      for (let i = 0; i < count; i++) {
        const p = spawn(x - rect.left + rand(-8, 8), y - rect.top + rand(-5, 5), true);
        p.vx = rand(-30, 30);
        petals.push(p);
      }
      if (petals.length > 26) petals.splice(16, petals.length - 26);
    };

    const resize = new ResizeObserver(size);
    resize.observe(el);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    art.addEventListener('pointerdown', touch);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      shed.current = () => {};
      cancelAnimationFrame(raf);
      resize.disconnect();
      observer.disconnect();
      art.removeEventListener('pointerdown', touch);
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }, []);

  return <canvas className="gothic-petals" ref={canvas} aria-hidden="true" />;
}
