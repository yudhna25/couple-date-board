'use client';
import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { CoupleArt } from '@/components/CoupleArt';
import { introLayout, type Box } from '@/lib/intro-layout';
import { createIntroController } from '@/lib/intro-controller';
import { introDays, parseIntroMemory } from '@/lib/intro-memory';
import { getPreloaderSkin } from '@/worlds';
import { WORLD_UI } from '@/worlds/ui';
import { IllustrationBow } from '@/worlds/illustration/bow';
import { worldMotion } from '@/worlds/motion';
import type { ArtStyle, MascotPack } from '@/types/domain';
import { buildIntroTimeline } from './timeline';

interface Props { mascotPack?: MascotPack; ribbonText: string; replay?: boolean; onComplete: () => void }
export function Preloader({ ribbonText, replay = false, onComplete }: Props) {
  const rootRef = useRef<HTMLDivElement>(null), skipRef = useRef<HTMLButtonElement>(null);
  const finishRef = useRef<() => void>(() => {}), completeRef = useRef(onComplete), completedRef = useRef(false);
  completeRef.current = onComplete;
  const [done, setDone] = useState(false), [style, setStyle] = useState<ArtStyle>('illustration');
  const [daysCount, setDaysCount] = useState<number | null>(null);
  const Bow = WORLD_UI[style]?.bow ?? IllustrationBow;
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let disposed = false, ready = false, frame = 0, readyTimer: ReturnType<typeof setTimeout> | undefined;
    let timeline: gsap.core.Timeline | null = null;
    let release = () => {};
    const previousFocus = document.activeElement as HTMLElement | null;
    const bodyOverflow = document.body.style.overflow, rootOverflow = document.documentElement.style.overflow;
    const controller = createIntroController({ onComplete: () => {
      timeline?.kill(); release();
      try { sessionStorage.setItem('cdb-preloader-seen', '1'); } catch { /* storage is optional */ }
      setDone(true); if (!completedRef.current) { completedRef.current = true; completeRef.current(); }
    }, setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: h => clearTimeout(h as ReturnType<typeof setTimeout>) });
    finishRef.current = controller.finish;
    let seen = false;
    try { seen = sessionStorage.getItem('cdb-preloader-seen') === '1'; } catch { /* storage is optional */ }
    if (seen && !replay) { controller.finish(); return; }
    let memory = null;
    try { memory = parseIntroMemory(localStorage.getItem('cdb-intro')); } catch { /* storage is optional */ }
    const world = (memory?.artStyle ?? 'illustration') as ArtStyle;
    const days = introDays(memory, Date.now());
    setStyle(world); setDaysCount(days);
    document.body.style.overflow = 'hidden'; document.documentElement.style.overflow = 'hidden';
    root.focus({ preventScroll: true });
    const keydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); controller.finish(); }
      if (e.key === 'Tab') { e.preventDefault(); skipRef.current?.focus(); }
    };
    document.addEventListener('keydown', keydown);
    const place = (selector: string, box: Box) => root.querySelectorAll<HTMLElement>(selector).forEach(el => {
      Object.assign(el.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    });
    const layout = () => {
      const l = introLayout(root.clientWidth, root.clientHeight);
      place('.intro-board-motion', l.board);
      place('.intro-scan', { ...l.board, h: 4 });
      root.style.setProperty('--intro-title-size', `${Math.max(0, (l.title.h - 25) / 1.92)}px`);
      place('.intro-ribbon-h', l.ribbonH); place('.intro-ribbon-v', l.ribbonV);
      place('.intro-bow', l.bow); place('.intro-mascot', l.mascot); place('.intro-skip', l.skip);
    };
    layout();
    const observer = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(layout); });
    observer.observe(root);
    const visibility = () => { if (document.hidden) { controller.pause(); timeline?.pause(); } else { controller.resume(); if (ready) timeline?.resume(); } };
    document.addEventListener('visibilitychange', visibility);
    if (!document.hidden) controller.armWatchdog();
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motionChange = (e: MediaQueryListEvent) => { if (e.matches) controller.finish(); };
    motionQuery.addEventListener('change', motionChange);
    const image = root.querySelector<HTMLImageElement>('.intro-couple');
    const assets = new Promise<void>(resolve => requestAnimationFrame(() => { void Promise.allSettled([document.fonts.ready, image?.decode() ?? Promise.resolve()]).then(() => resolve()); }));
    Promise.race([assets, new Promise<void>(resolve => { readyTimer = setTimeout(resolve, 600); })]).then(() => {
      if (readyTimer) clearTimeout(readyTimer);
      if (disposed || controller.finished) return;
      if (motionQuery.matches) {
        gsap.set(root.querySelectorAll('.intro-count-block, .intro-ribbon-h, .intro-ribbon-v, .intro-bow, .intro-mascot'), { opacity: 0 });
        gsap.set(root.querySelectorAll('.intro-title-mask, .intro-frame'), { clipPath: 'inset(0% 0% 0% 0%)' });
        timeline = gsap.timeline({ paused: true, onComplete: controller.finish }).to(root, { opacity: 0, duration: .4 });
      } else timeline = buildIntroTimeline(root, { days, skin: getPreloaderSkin(world), motion: worldMotion(world), onDone: controller.finish });
      ready = true; if (!document.hidden) timeline.play();
    });
    release = () => {
      if (disposed) return;
      disposed = true; if (readyTimer) clearTimeout(readyTimer); controller.pause(); timeline?.kill();
      root.querySelectorAll('.intro-block').forEach(node => node.remove());
      cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener('visibilitychange', visibility); document.removeEventListener('keydown', keydown);
      motionQuery.removeEventListener('change', motionChange);
      document.body.style.overflow = bodyOverflow; document.documentElement.style.overflow = rootOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
    return release;
  }, [replay]);
  if (done) return null;
  const line = ribbonText.trim() || 'OUR DATE BOARD';
  return <div ref={rootRef} className={`intro intro-world-${style}`} role="dialog" aria-modal="true" aria-label="Our Date Board" tabIndex={-1}>
    <div className="intro-board-motion">
      {['left', 'right'].map(side => <div key={side} className={`intro-half intro-half-${side}`} aria-hidden={side === 'right' ? true : undefined}><div className="intro-board"><div className="intro-frame" /><div className="intro-title-position"><div className="intro-title-mask"><h1>Our Date<br />Board</h1>{daysCount !== null && <p>{daysCount.toLocaleString('vi-VN')} ngày bên nhau</p>}</div></div></div></div>)}
    </div>
    <div className="intro-scan" aria-hidden="true" /><div className="intro-flash" aria-hidden="true" />
    <div className="intro-count-block" data-ready={daysCount !== null}><span className="intro-count" aria-hidden="true">0</span><span className="intro-sr-only">{daysCount?.toLocaleString('vi-VN')}</span><span>ngày bên nhau</span></div>
    <div className={`intro-ribbon-v ${getPreloaderSkin(style).ribbonClass}`} aria-hidden="true" />
    <div className={`intro-ribbon-h ${getPreloaderSkin(style).ribbonClass}`} aria-hidden="true"><div className="intro-marquee-track"><span>{line} &nbsp; · &nbsp; </span><span>{line} &nbsp; · &nbsp; </span></div></div>
    <div className="intro-bow" aria-hidden="true"><Bow /></div>
    <div className="intro-mascot" aria-hidden="true"><CoupleArt art="greet" artStyle={style} decorative className="intro-couple" loading="eager" fetchPriority="high" /></div>
    <button ref={skipRef} type="button" className="intro-skip" onClick={() => finishRef.current()}>Bỏ qua</button>
  </div>;
}
