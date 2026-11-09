'use client';

import React, { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { worldMotion } from '@/worlds/motion';
import { CoupleArt } from '@/components/CoupleArt';
import { INTRO_RIBBON_PARTS, introRibbonGeometry } from '@/lib/intro-ribbon';
import type { IntroRibbonPart } from '@/lib/intro-ribbon';
import type { MascotPack } from '@/types/domain';

interface PreloaderProps {
  mascotPack?: MascotPack;
  ribbonText: string;
  replay?: boolean;
  onComplete: () => void;
}

function RibbonPiece({ part, uid, line }: { part: IntroRibbonPart; uid: string; line: string }) {
  const id = `${uid}-${part}`;
  return <g className={`intro-fabric intro-fabric-${part}`}>
    <defs>
      <path id={`${id}-route`} data-intro-route={part} />
      <path id={`${id}-print`} data-intro-print={part} />
      <mask id={`${id}-mask`} data-intro-mask={part} maskUnits="userSpaceOnUse" x="-120" y="-120" width="100%" height="100%">
        <use href={`#${id}-route`} data-intro-reveal={part} fill="none" stroke="white" strokeWidth="60" />
      </mask>
    </defs>
    <g mask={`url(#${id}-mask)`}>
      <use href={`#${id}-route`} className="intro-fabric-edge" />
      <use href={`#${id}-route`} className="intro-fabric-color" />
      <use href={`#${id}-route`} className="intro-fabric-grain" />
      <text className="intro-fabric-print" dy="4.5"><textPath href={`#${id}-print`} startOffset="10">{line}</textPath></text>
    </g>
  </g>;
}

/** A single finite, skippable scene. Only the fabric reveal paints; the camera and actors use transforms. */
export function Preloader({ ribbonText, replay = false, onComplete }: PreloaderProps) {
  const artStyle = useArtStyle();
  const [done, setDone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const finished = useRef(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const uid = `intro-${useId().replace(/:/g, '')}`;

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
    const root = rootRef.current, anchor = anchorRef.current;
    if (!root || !anchor) { finish(); return; }
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    root.focus({ preventScroll: true });
    let disposed = false, readyToPlay = false, resizeFrame = 0;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const worldEasing = worldMotion(artStyle, motion.matches);
    const easeFor = (original: string) => artStyle === 'illustration' && !motion.matches ? original : worldEasing.ease;
    const draw = { progress: 0 };
    let total = 1;
    const lengths = new Map<IntroRibbonPart, number>();
    const reveal = new Map(INTRO_RIBBON_PARTS.map(key => [key, root.querySelector<SVGUseElement>(`[data-intro-reveal="${key}"]`)!]));
    const paint = () => {
      let traveled = draw.progress * total;
      for (const key of INTRO_RIBBON_PARTS) {
        const len = lengths.get(key) || 1;
        reveal.get(key)!.style.strokeDashoffset = String(len - Math.max(0, Math.min(len, traveled)));
        traveled -= len;
      }
    };
    const layout = () => {
      const w = root.clientWidth, h = root.clientHeight;
      // The anchor is never animated: no feedback from camera scale into ribbon geometry.
      const box = { left: anchor.offsetLeft, top: anchor.offsetTop, width: anchor.offsetWidth, height: anchor.offsetHeight };
      const geometry = introRibbonGeometry(w, box);
      root.querySelectorAll<SVGSVGElement>('.intro-ribbon').forEach(svg => svg.setAttribute('viewBox', `0 0 ${w} ${h}`));
      total = 0;
      for (const key of INTRO_RIBBON_PARTS) {
        const route = root.querySelector<SVGPathElement>(`[data-intro-route="${key}"]`)!;
        const mask = root.querySelector<SVGMaskElement>(`[data-intro-mask="${key}"]`)!;
        mask.setAttribute('width', String(w + 240)); mask.setAttribute('height', String(h + 240));
        route.setAttribute('d', geometry[key].route);
        root.querySelector(`[data-intro-print="${key}"]`)!.setAttribute('d', geometry[key].text);
        const length = route.getTotalLength();
        lengths.set(key, length); total += length;
        reveal.get(key)!.style.strokeDasharray = `${length} ${length}`;
      }
      root.querySelector<HTMLElement>('.intro-camera')!.style.transformOrigin = `${w / 2}px ${box.top + box.height * .72}px`;
      paint();
    };
    layout();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(layout);
    });
    observer.observe(root); observer.observe(anchor);
    const armWatchdog = () => { clearTimeout(watchdog); if (!document.hidden) watchdog = setTimeout(finish, 10000); };
    const visibility = () => {
      if (document.hidden) { tlRef.current?.pause(); clearTimeout(watchdog); }
      else { if (readyToPlay) tlRef.current?.resume(); armWatchdog(); }
    };
    const reduceMotion = () => { if (motion.matches) finish(); };
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', reduceMotion);
    armWatchdog();

    const ctx = gsap.context(() => {
      if (motion.matches) {
        readyToPlay = true;
        tlRef.current = gsap.timeline({ onComplete: finish }).to(root, { autoAlpha: 0, duration: .2 });
        return;
      }
      gsap.set('.intro-board-motion', { autoAlpha: 0, y: -44, rotation: -3, transformOrigin: '50% -50%' });
      gsap.set('.intro-copy > *', { autoAlpha: 0, y: 8 });
      gsap.set('.intro-mascot-motion', { autoAlpha: 0, x: 30, y: 26, rotation: 4, scale: .94, transformOrigin: '50% 90%' });
      gsap.set('.intro-drawn-heart', { autoAlpha: 0, scale: .6, y: 8 });
      const tl = gsap.timeline({ paused: true, onComplete: finish });
      tlRef.current = tl;
      tl.to('.intro-board-motion', { autoAlpha: 1, y: 0, rotation: 0, duration: 1.15, ease: easeFor('power3.out') }, .16)
        .to('.intro-copy > *', { autoAlpha: 1, y: 0, stagger: .13, duration: .6, ease: easeFor('power2.out') }, .66)
        .to(draw, { progress: 1, duration: 2.65, ease: easeFor('sine.inOut'), onUpdate: paint }, .34)
        .to('.intro-mascot-motion', { autoAlpha: 1, x: 0, y: 0, rotation: 0, scale: 1, duration: .95, ease: easeFor('power3.out') }, 1.72)
        // Anticipation, a gentle tug, and an overlapping settle rather than unrelated bounces.
        .to('.intro-mascot-motion', { x: -7, y: 2, rotation: -2, duration: .28, ease: easeFor('sine.inOut') }, 2.95)
        .to('.intro-board-motion', { rotation: -1.2, y: 2, duration: .3, ease: easeFor('sine.inOut') }, 3.04)
        .to('.intro-ribbon', { y: -3, duration: .3, ease: easeFor('sine.inOut') }, 3.04)
        .to('.intro-mascot-motion', { x: 0, y: -3, rotation: .6, duration: .6, ease: easeFor('sine.inOut') }, 3.23)
        .to('.intro-board-motion', { rotation: 0, y: 0, duration: .7, ease: easeFor('sine.inOut') }, 3.34)
        .to('.intro-ribbon', { y: 0, duration: .7, ease: easeFor('sine.inOut') }, 3.34)
        .to('.intro-mascot-motion', { y: 0, rotation: 0, duration: .42, ease: easeFor('sine.out') }, 3.83)
        .to('.intro-drawn-heart', { autoAlpha: 1, scale: 1, y: 0, duration: .45, stagger: .12, ease: easeFor('power2.out') }, 3.36)
        .to('.intro-drawn-heart', { autoAlpha: 0, y: -16, duration: .55, stagger: .12, ease: easeFor('sine.in') }, 4.15)
        // One long camera ease, with the dissolve overlapping its fastest part.
        .to('.intro-camera', {
          scale: () => root.clientHeight < 600 ? 1.28 : root.clientWidth < 600 ? 1.4 : 1.6,
          x: () => root.clientWidth < 600 ? -root.clientWidth * .06 : 0,
          y: () => -Math.min(92, root.clientHeight * .14),
          duration: 1.65, ease: easeFor('power2.inOut'),
        }, 4.25)
        .to('.intro-footer', { autoAlpha: 0, duration: .35 }, 4.65)
        .to(root, { autoAlpha: 0, duration: .7, ease: easeFor('sine.inOut') }, 5.15);

      // Avoid a late font/mascot popping into the moving scene. The short bound preserves a fast exit on poor networks.
      const image = root.querySelector<HTMLImageElement>('.intro-couple');
      const ready = Promise.allSettled([document.fonts.ready, image?.decode() ?? Promise.resolve()]);
      let readyTimer: ReturnType<typeof setTimeout>;
      Promise.race([ready, new Promise(resolve => { readyTimer = setTimeout(resolve, 650); })]).then(() => {
        clearTimeout(readyTimer);
        if (!disposed && !finished.current) { readyToPlay = true; layout(); root.dataset.introReady = 'true'; if (!document.hidden) tl.play(); }
      });
    }, root);

    return () => {
      disposed = true;
      clearTimeout(watchdog); cancelAnimationFrame(resizeFrame); observer.disconnect(); ctx.revert();
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', reduceMotion);
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      if (finished.current && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [finish, replay, artStyle]);

  if (done) return null;
  const line = Array.from({ length: 16 }, () => ribbonText.trim() || 'OUR DATE BOARD').join('   ·   ');
  return (
    <div ref={rootRef} className="intro intro-v3" role="dialog" aria-modal="true" aria-label="Our Date Board" tabIndex={-1}
      onKeyDown={e => { if (e.key === 'Escape') finish(); if (e.key === 'Tab') { e.preventDefault(); skipRef.current?.focus(); } }}>
      <div className="intro-camera">
        <svg className="intro-ribbon intro-ribbon-back" aria-hidden="true">
          <defs><pattern id={`${uid}-grain`} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".55" fill="currentColor" opacity=".15" /></pattern></defs>
          {(['entry', 'back', 'wrap'] as const).map(part => <RibbonPiece key={part} part={part} uid={uid} line={line} />)}
        </svg>
        <div ref={anchorRef} className="intro-anchor">
          <div className="intro-board-motion">
            <span className="intro-cord intro-cord-left" aria-hidden="true" /><span className="intro-cord intro-cord-right" aria-hidden="true" />
            <div className="intro-sign">
              <span className="intro-eyelet intro-eyelet-left" aria-hidden="true" /><span className="intro-eyelet intro-eyelet-right" aria-hidden="true" />
              <div className="intro-copy">
                <p className="intro-eyebrow">JUST THE TWO OF US</p>
                <h1 className="intro-title">Our Date <span>Board</span></h1>
                <p className="intro-caption">Hẹn nhau một chút nhé.</p>
              </div>
            </div>
          </div>
          <div className="intro-mascot-motion">
            <CoupleArt art="greet" decorative className="intro-couple" loading="eager" fetchPriority="high" />
          </div>
          <svg className="intro-drawn-heart intro-heart-one" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27S3 19 3 10C3 2 13 2 16 9 20 1 29 3 29 10 29 19 16 27 16 27Z" /></svg>
          <svg className="intro-drawn-heart intro-heart-two" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27S3 19 3 10C3 2 13 2 16 9 20 1 29 3 29 10 29 19 16 27 16 27Z" /></svg>
        </div>
        <svg className="intro-ribbon intro-ribbon-front" aria-hidden="true">
          <RibbonPiece part="tail" uid={uid} line={line} />
        </svg>
      </div>
      <div className="intro-footer"><span className="intro-footer-note">Một góc nhỏ của hai đứa mình.</span></div>
      <button ref={skipRef} type="button" onClick={finish} className="intro-skip">Bỏ qua <span aria-hidden="true">↗</span></button>
      <style>{`.intro-fabric-grain { stroke: url(#${uid}-grain); }`}</style>
    </div>
  );
}
