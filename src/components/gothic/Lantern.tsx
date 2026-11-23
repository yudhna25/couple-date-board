'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { reducedMotion } from './motion';

export function Lantern() {
  const light = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = light.current!;
    const art = el.parentElement!;
    const stage = art.parentElement!;
    const cursor = matchMedia('(hover: hover) and (pointer: fine)');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let held: number | null = null;
    let moved = false;
    let xTo: ReturnType<typeof gsap.quickTo> | null = null;
    let yTo: ReturnType<typeof gsap.quickTo> | null = null;
    const active = () => visible && !document.hidden && !reducedMotion();

    function ensureMouseTweens() {
      if (!xTo) {
        xTo = gsap.quickTo(el, 'x', { duration: .45, ease: 'power3.out' });
        yTo = gsap.quickTo(el, 'y', { duration: .45, ease: 'power3.out' });
      }
    }

    function sync() {
      const isOn = active();
      el.toggleAttribute('data-paused', !isOn);
      if (isOn) return;
      held = null;
      el.removeAttribute('data-follow');
      xTo?.tween.pause();
      yTo?.tween.pause();
      if (moved) {
        moved = false;
        gsap.set(el, { x: 0, y: 0 });
      }
    }

    function move(e: PointerEvent) {
      if (!active() || (e.pointerId !== held && !(e.pointerType === 'mouse' && cursor.matches))) return;
      const { left, top, width, height } = art.getBoundingClientRect();
      const x = e.clientX - left - width / 2;
      const y = e.clientY - top - height * .46;
      el.setAttribute('data-follow', '');
      moved = true;
      if (e.pointerType === 'mouse') {
        ensureMouseTweens();
        xTo!(x);
        yTo!(y);
      } else {
        gsap.set(el, { x, y });
      }
    }

    function down(e: PointerEvent) {
      if (!active() || e.pointerType === 'mouse') return;
      held = e.pointerId;
      move(e);
    }

    function release(e: PointerEvent) {
      if (e.pointerId !== held) return;
      held = null;
      el.removeAttribute('data-follow');
      if (moved) {
        moved = false;
        gsap.set(el, { x: 0, y: 0 });
      }
    }

    function leave(e: PointerEvent) {
      if (e.pointerType === 'mouse' && active() && moved) {
        moved = false;
        xTo?.(0);
        yTo?.(0);
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(art);
    sync();
    art.addEventListener('pointerdown', down);
    stage.addEventListener('pointermove', move, { passive: true });
    stage.addEventListener('pointerleave', leave);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      art.removeEventListener('pointerdown', down);
      stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
      xTo?.tween.kill();
      yTo?.tween.kill();
    };
  }, []);

  return <div className="gothic-lantern" ref={light} aria-hidden="true" />;
}
