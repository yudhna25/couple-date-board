'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { CoupleArt } from '@/components/CoupleArt';
import { catmullRomToSvgPath, ribbonPoints } from '@/lib/ribbon-math';
import { MascotPack } from '@/types/domain';

interface PreloaderProps {
  /** Kept for API compatibility; the intro stars the couple instead of mascot emoji. */
  mascotPack?: MascotPack;
  ribbonText: string;
  onComplete: () => void;
}

/**
 * Intro, one GSAP timeline: the sign drops in on its strings with a swing, the ribbon draws itself
 * edge to edge, the couple flies in, then everything lifts away. Plays once per browser session.
 */
export function Preloader({ ribbonText, onComplete }: PreloaderProps) {
  const [done, setDone] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  function finish() {
    try {
      sessionStorage.setItem('cdb-preloader-seen', '1');
    } catch {
      // Private mode: the intro may simply play again next visit.
    }
    tlRef.current?.kill();
    setDone(true);
    onCompleteRef.current();
  }

  useLayoutEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('cdb-preloader-seen') === '1';
    } catch {
      seen = false;
    }
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    const root = rootRef.current;
    const svg = svgRef.current;
    if (!root || !svg) return;

    // Lay the ribbon out in real pixels for this screen, so its text is never stretched.
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    const d = catmullRomToSvgPath(ribbonPoints(W, H, { centerY: H * 0.58 }));
    const paths = svg.querySelectorAll<SVGPathElement>('path');
    paths.forEach((p) => p.setAttribute('d', d));
    const len = paths[0]?.getTotalLength() || W * 1.4;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: finish });
      tlRef.current = tl;
      gsap.set(paths, { strokeDasharray: len, strokeDashoffset: len });
      tl.from('.intro-hang', {
        y: () => -window.innerHeight * 0.9,
        rotation: -10,
        duration: 0.9,
        ease: 'back.out(1.6)',
      })
        .to('.intro-hang', { rotation: 3, duration: 0.18, ease: 'sine.out' }, '-=0.2')
        .to('.intro-hang', { rotation: 0, duration: 0.6, ease: 'elastic.out(1, 0.35)' })
        .to(paths, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' }, 0.35)
        .from('.intro-ribbon .ribbon-text', { autoAlpha: 0, duration: 0.35 }, 1.05)
        .from(
          '.intro-couple',
          { x: () => -window.innerWidth * 0.6, y: 160, rotation: -25, scale: 0.7, autoAlpha: 0, duration: 0.85, ease: 'back.out(1.4)' },
          0.6
        )
        .from('.intro-skip', { scale: 0.6, autoAlpha: 0, duration: 0.4, ease: 'back.out(2)' }, 0.8)
        .to({}, { duration: 0.55 })
        .addLabel('leave')
        .to('.intro-hang', { y: () => -window.innerHeight * 0.8, rotation: -4, duration: 0.5, ease: 'power3.in' }, 'leave')
        .to('.intro-couple', { x: () => window.innerWidth * 0.4, y: -320, rotation: 18, scale: 0.8, autoAlpha: 0, duration: 0.5, ease: 'power3.in' }, 'leave')
        .to(root, { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, 'leave+=0.15');
    }, root);

    return () => ctx.revert();
    // finish is stable for the lifetime of the intro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (done) return null;

  const line = Array.from({ length: 6 }, () => ribbonText.trim()).join('   ✦   ');

  return (
    <div ref={rootRef} className="intro" role="status" aria-label="Đang mở bảng hẹn">
      <svg ref={svgRef} className="intro-ribbon" aria-hidden="true">
        <path id="intro-ribbon-path" className="intro-ribbon-outline" />
        <path className="intro-ribbon-body" />
        <text className="ribbon-text" dy="8">
          <textPath href="#intro-ribbon-path" startOffset="0">
            {line}
          </textPath>
        </text>
      </svg>

      <div className="intro-hang">
        <span className="intro-string l" aria-hidden="true" />
        <span className="intro-string r" aria-hidden="true" />
        <div className="sign intro-sign">
          <div className="eye l" />
          <div className="eye r" />
          <div className="intro-title display-title">Bảng hẹn đôi mình</div>
        </div>
      </div>

      <CoupleArt art="hug" decorative className="intro-couple" />

      <button type="button" onClick={finish} className="tactile-btn ghost intro-skip">
        Bỏ qua
      </button>
    </div>
  );
}
