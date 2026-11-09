'use client';

import React, { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { CoupleArt } from '@/components/CoupleArt';
import type { MascotPack } from '@/types/domain';

interface PreloaderProps {
  mascotPack?: MascotPack;
  ribbonText: string;
  replay?: boolean;
  onComplete: () => void;
}

/** One finite scene: ribbon behind / in front of the sign, a mascot tug, then an approach cut. */
export function Preloader({ ribbonText, replay = false, onComplete }: PreloaderProps) {
  const [done, setDone] = useState(false);
  const [embrace, setEmbrace] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const signRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const finished = useRef(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const uid = useId().replace(/:/g, '');

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    tlRef.current?.kill();
    try { sessionStorage.setItem('cdb-preloader-seen', '1'); } catch { /* private mode */ }
    setDone(true);
    completeRef.current();
  }, []);

  useLayoutEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem('cdb-preloader-seen') === '1'; } catch { /* optional */ }
    if (seen && !replay) { finish(); return; }
    const root = rootRef.current, sign = signRef.current;
    if (!root || !sign) { finish(); return; }
    const previousFocus = document.activeElement as HTMLElement | null;
    skipRef.current?.focus({ preventScroll: true });
    const fallback = setTimeout(finish, 7500);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = { back: 0, front: 0 };
    const lengths = { back: 1, front: 1 };
    const paint = (which: 'back' | 'front') => {
      root.querySelectorAll<SVGPathElement>(`.intro-ribbon-${which} path`).forEach((p) => {
        p.style.strokeDasharray = String(lengths[which]);
        p.style.strokeDashoffset = String(lengths[which] * (1 - draw[which]));
      });
    };
    const layout = () => {
      const w = root.clientWidth, h = root.clientHeight;
      const sw = Math.min(w * 0.82, 400), left = (w - sw) / 2, right = left + sw;
      const top = sign.parentElement?.offsetTop ?? h * 0.32, bottom = top + sign.offsetHeight;
      const back = `M -100 ${bottom + 40} C ${left - 110} ${top - 65}, ${right + 105} ${top - 70}, ${right + 44} ${top + 80} C ${right + 5} ${bottom + 120}, ${left - 35} ${bottom + 85}, ${left - 40} ${top + 80}`;
      const front = `M -100 ${top + 80} C ${left - 80} ${top + 48}, ${left + 50} ${bottom - 50}, ${w / 2} ${bottom - 18} C ${right - 50} ${bottom + 15}, ${right + 140} ${bottom + 115}, ${w + 100} ${bottom - 55}`;
      for (const which of ['back', 'front'] as const) {
        root.querySelectorAll<SVGSVGElement>(`.intro-ribbon-${which}`).forEach((s) => s.setAttribute('viewBox', `0 0 ${w} ${h}`));
        const paths = root.querySelectorAll<SVGPathElement>(`.intro-ribbon-${which} path`);
        paths.forEach((p) => p.setAttribute('d', which === 'back' ? back : front));
        lengths[which] = paths[0]?.getTotalLength() || w;
        paint(which);
      }
    };
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(root);
    const ctx = gsap.context(() => {
      if (reduced) {
        draw.back = draw.front = 1; paint('back'); paint('front');
        tlRef.current = gsap.timeline({ onComplete: finish }).to(root, { autoAlpha: 0, duration: 0.24 });
        return;
      }
      gsap.set('.intro-hang', { xPercent: -50, x: 0 });
      gsap.set('.intro-couple', { xPercent: -35, x: 0 });
      const tl = gsap.timeline({ onComplete: finish });
      tlRef.current = tl;
      tl.fromTo('.intro-hang', { y: -window.innerHeight * 0.8, rotation: -9 }, { y: 0, rotation: 0, duration: 1.2, ease: 'elastic.out(1,0.6)' }, 0.15)
        .to(draw, { back: 1, duration: 1.2, ease: 'power2.inOut', onUpdate: () => paint('back') }, 0.35)
        .fromTo('.intro-title, .intro-caption', { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, stagger: 0.1, duration: 0.55 }, 0.9)
        .to(draw, { front: 1, duration: 1.3, ease: 'power2.inOut', onUpdate: () => paint('front') }, 1.1)
        .fromTo('.intro-couple', { autoAlpha: 0, y: 120, x: 80, rotation: 12, scale: 0.7 }, { autoAlpha: 1, y: 0, x: 0, rotation: 0, scale: 1, duration: 0.9, ease: 'back.out(1.5)' }, 1.5)
        .fromTo('.intro-front-text', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 2.15)
        .to('.intro-couple', { x: -20, y: -16, rotation: -5, duration: 0.3, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 2.65)
        .to('.intro-ribbon-front', { y: -10, rotation: -0.7, duration: 0.3, yoyo: true, repeat: 1 }, 2.7)
        .to('.intro-hang', { rotation: -3, duration: 0.24, ease: 'sine.inOut' }, 2.72)
        .to('.intro-hang', { rotation: 0, duration: 0.65, ease: 'elastic.out(1,0.4)' }, 2.96)
        .call(() => setEmbrace(true), [], 3.28)
        .fromTo('.intro-spark', { autoAlpha: 0, scale: 0 }, { autoAlpha: 1, scale: 1, stagger: 0.09, duration: 0.4, ease: 'back.out(2)' }, 3.3)
        .to('.intro-scene', { scale: 2.65, y: -85, rotation: 1.2, duration: 1.1, ease: 'power3.in' }, 4.15)
        .to('.intro-progress-fill', { scaleX: 1, duration: 5.1, ease: 'none' }, 0)
        .to(root, { autoAlpha: 0, duration: 0.6, ease: 'power2.inOut' }, 4.95);
    }, root);
    return () => {
      clearTimeout(fallback); observer.disconnect(); ctx.revert();
      if (finished.current && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [finish, replay]);

  if (done) return null;
  const line = Array.from({ length: 8 }, () => ribbonText.trim() || 'OUR DATE BOARD').join('   ✦   ');
  return (
    <div ref={rootRef} className="intro intro-v2" role="dialog" aria-modal="true" aria-label="Our Date Board"
      onKeyDown={(e) => { if (e.key === 'Escape') finish(); if (e.key === 'Tab') { e.preventDefault(); skipRef.current?.focus(); } }}>
      <div className="intro-scene">
        <svg className="intro-ribbon intro-ribbon-back" aria-hidden="true"><path className="intro-ribbon-outline" /><path className="intro-ribbon-body" /></svg>
        <div className="intro-hang">
          <span className="intro-string l" aria-hidden="true" /><span className="intro-string r" aria-hidden="true" />
          <div ref={signRef} className="sign intro-sign">
            <span className="eye l" aria-hidden="true" /><span className="eye r" aria-hidden="true" />
            <div className="intro-title display-title">Our Date Board</div>
            <p className="intro-caption">Hẹn nhau một chút nhé.</p>
          </div>
        </div>
        <svg className="intro-ribbon intro-ribbon-front" aria-hidden="true">
          <path id={`intro-front-${uid}`} className="intro-ribbon-outline" /><path className="intro-ribbon-body" />
          <text className="ribbon-text intro-front-text" dy="7"><textPath href={`#intro-front-${uid}`}>{line}</textPath></text>
        </svg>
        <CoupleArt art={embrace ? 'hug' : 'greet'} decorative className="intro-couple" loading="eager" />
        <span className="intro-spark s1" aria-hidden="true">✦</span><span className="intro-spark s2" aria-hidden="true">♥</span><span className="intro-spark s3" aria-hidden="true">✧</span>
      </div>
      <div className="intro-progress" aria-hidden="true"><span className="intro-progress-fill" /></div>
      <button ref={skipRef} type="button" onClick={finish} className="tactile-btn ghost intro-skip">Bỏ qua</button>
    </div>
  );
}
