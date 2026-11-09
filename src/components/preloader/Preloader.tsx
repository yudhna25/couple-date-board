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
import { SilkRibbon, type SilkRibbonHandle } from '@/components/silk/SilkRibbon';
import { acquireHeroHandoff, getHeroHandoff, subscribeHeroHandoff } from '@/lib/hero-handoff';
import { createGiftPaths, giftFlip, interpolateGiftPath } from './gift-path';

interface Props { mascotPack?: MascotPack; ribbonText: string; replay?: boolean; onComplete: () => void }
export function Preloader({ ribbonText, replay = false, onComplete }: Props) {
  const rootRef = useRef<HTMLDivElement>(null), skipRef = useRef<HTMLButtonElement>(null);
  const finishRef = useRef<() => void>(() => {}), completeRef = useRef(onComplete), completedRef = useRef(false);
  const frontRef = useRef<SilkRibbonHandle>(null), backRef = useRef<SilkRibbonHandle>(null);
  const pathsRef = useRef<ReturnType<typeof createGiftPaths> | null>(null);
  if (!pathsRef.current) pathsRef.current = createGiftPaths(375,812);
  const frontPath = useRef(pathsRef.current.front.fly.map(p => [...p] as [number,number,number]));
  const backPath = useRef(pathsRef.current.back.fly.map(p => [...p] as [number,number,number]));
  const silkReady = useRef([false,false]), silkFailed = useRef(false);
  const [silkWidth,setSilkWidth] = useState(64);
  const [domRibbon,setDomRibbon] = useState(false);
  const markSilk = (index: number, ready: boolean, failed = false) => {
    silkReady.current[index] = ready;
    if (failed) { silkFailed.current = true; setDomRibbon(true); }
    if (rootRef.current) rootRef.current.dataset.silkReady = String(!silkFailed.current && silkReady.current.every(Boolean));
  };
  completeRef.current = onComplete;
  const [done, setDone] = useState(false), [style, setStyle] = useState<ArtStyle>('illustration');
  const [daysCount, setDaysCount] = useState<number | null>(null);
  const Bow = WORLD_UI[style]?.bow ?? IllustrationBow;
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let disposed = false, ready = false, frame = 0, readyTimer: ReturnType<typeof setTimeout> | undefined;
    let timeline: gsap.core.Timeline | null = null;
    let lease: ReturnType<typeof acquireHeroHandoff> = null;
    let targetPath = pathsRef.current!.front.guest;
    let unwrapping = false;
    const fabricFrame = { phase:0, offset:0 };
    let targetFrame = {phase:0,offset:0};
    let motionEase = gsap.parseEase('none');
    const eased = (value: number) => motionEase(Math.max(0,Math.min(1,value)));
    let storyTime = 0;
    const drawGift = (time: number) => {
      storyTime = time;
      const paths = pathsRef.current!, f = paths.front;
      const worldEase = eased;
      if (time < 2.5) interpolateGiftPath(f.fly,f.land,worldEase((time-1.8)/.7),frontPath.current);
      else if (time < 3.5) interpolateGiftPath(f.land,f.wrap,worldEase(time-2.5),frontPath.current);
      else if (time < 4.9) interpolateGiftPath(f.wrap,f.wrap,0,frontPath.current);
      else if (time < 6) interpolateGiftPath(f.wrap,f.tug,worldEase((time-4.9)/.65),frontPath.current);
      else if (time < 6.7) interpolateGiftPath(f.tug,f.loose,worldEase((time-6)/.7),frontPath.current);
      else interpolateGiftPath(f.loose,targetPath,worldEase((time-6.7)/2.8),frontPath.current);
      if (time < 6.7) interpolateGiftPath(paths.back.fly,paths.back.wrap,worldEase((time-1.8)/1.7),backPath.current);
      else interpolateGiftPath(paths.back.wrap,paths.back.guest,worldEase((time-6.7)/1.4),backPath.current);
      const blend = Math.max(0,Math.min(1,(time-6.7)/2.8));
      fabricFrame.phase = time*.22*(1-blend)+targetFrame.phase*blend;
      fabricFrame.offset = (time*.035)*(1-blend)+targetFrame.offset*blend;
      frontRef.current?.setPath(frontPath.current); backRef.current?.setPath(backPath.current);
      frontRef.current?.setProgress(Math.max(0,Math.min(1,(time-1.8)/1.1)));
      backRef.current?.setProgress(Math.max(0,Math.min(1,(time-1.8)/1.1)));
      frontRef.current?.setFrame?.(fabricFrame); backRef.current?.setFrame?.(fabricFrame);
    };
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
    root.style.opacity = '1';
    let memory = null;
    try { memory = parseIntroMemory(localStorage.getItem('cdb-intro')); } catch { /* storage is optional */ }
    const world = (memory?.artStyle ?? 'illustration') as ArtStyle;
    motionEase = gsap.parseEase(worldMotion(world).ease);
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
      if (unwrapping) { controller.finish(); return; }
      const l = introLayout(root.clientWidth, root.clientHeight);
      pathsRef.current = createGiftPaths(root.clientWidth,root.clientHeight);
      targetPath = pathsRef.current.front.guest;
      setSilkWidth(pathsRef.current.width);
      place('.intro-board-motion', l.board);
      root.style.setProperty('--intro-title-size', `${Math.max(0, (l.title.h - 25) / 1.92)}px`);
      place('.intro-ribbon-h', l.ribbonH); place('.intro-ribbon-v', l.ribbonV);
      place('.intro-bow', l.bow); place('.intro-mascot', l.mascot); place('.intro-skip', l.skip);
      drawGift(storyTime);
    };
    layout();
    const observer = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(layout); });
    observer.observe(root);
    // Late hero registration is read at the unwrap boundary, never in RAF.
    let heroReady = !!getHeroHandoff().signRect;
    const unsubscribe = subscribeHeroHandoff(() => { heroReady = !!getHeroHandoff().signRect; });
    const unwrap = () => {
      unwrapping = true;
      lease = heroReady ? acquireHeroHandoff() : null;
      const rootRect = root.getBoundingClientRect();
      const target = lease?.signRect ?? document.querySelector<HTMLElement>('.pin-gate')?.getBoundingClientRect();
      if (lease?.ribbonPath?.length === frontPath.current.length) {
        targetPath = lease.ribbonPath.map(p => [p[0]-rootRect.left,p[1]-rootRect.top,p[2]]);
        targetFrame = lease.frame ?? targetFrame;
      }
      const l = introLayout(root.clientWidth,root.clientHeight);
      const flip = giftFlip(l.board,target ? {x:target.left-rootRect.left,y:target.top-rootRect.top,w:target.width,h:target.height} : null);
      timeline?.to(root.querySelectorAll('.intro-board-motion'), {...flip, rotation:0,duration:2.45,ease:worldMotion(world).ease}, 'morph');
      if (lease && target) {
        const top = Math.max(0,(lease.ribbonViewport?.top ?? target.top)-rootRect.top);
        root.querySelectorAll<HTMLElement>('.intro-string').forEach((el,i) => Object.assign(el.style, {
          left:`${target.left-rootRect.left+(i===0?36:target.width-36)}px`, top:`${top}px`, height:`${Math.max(0,target.top-rootRect.top-top+18)}px`,
        }));
      }
    };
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
      if (!document.hidden) controller.armWatchdog();
      if (motionQuery.matches) {
        gsap.set(root.querySelectorAll('.intro-count-block, .intro-ribbon-h, .intro-ribbon-v, .intro-bow, .intro-mascot'), { opacity: 0 });
        gsap.set(root.querySelectorAll('.intro-title-mask, .intro-frame'), { scaleY:1,opacity:1 });
        timeline = gsap.timeline({ paused: true, onComplete: controller.finish }).to(root, { opacity: 0, duration: .4 });
      } else timeline = buildIntroTimeline(root, { days, skin: getPreloaderSkin(world), motion: worldMotion(world), onDone: controller.finish, onRibbonFrame:drawGift, onUnwrap:unwrap,
        onSignReveal:progress => lease?.revealSign(progress),
        onHandoff: () => { drawGift(9.5); root.style.opacity='0'; lease?.release(); },
      });
      ready = true; if (!document.hidden) timeline.play();
    });
    release = () => {
      if (disposed) return;
      disposed = true; if (readyTimer) clearTimeout(readyTimer); controller.pause(); timeline?.kill();
      root.style.opacity='0'; lease?.release(); unsubscribe();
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
    <div className="intro-backdrop" aria-hidden="true" />
    <div className="intro-silk intro-silk-back">{!domRibbon && <SilkRibbon ref={backRef} points={backPath.current} ribbonText={ribbonText} width={silkWidth} twist={Math.PI*2.5} twistSpeed={.22} artStyle={style} pauseWhileScrolling onReady={() => markSilk(0,true)} onNotReady={() => markSilk(0,false)} onFallback={() => markSilk(0,false,true)} />}</div>
    <div className="intro-strings" aria-hidden="true"><i className="intro-string" /><i className="intro-string" /></div>
    <div className="intro-board-motion">
      <div className="intro-board"><div className="intro-frame" /><div className="intro-title-position"><div className="intro-title-mask"><h1>Our Date<br />Board</h1>{daysCount !== null && <p>{daysCount.toLocaleString('vi-VN')} ngày bên nhau</p>}</div></div></div>
    </div>
    <div className="intro-silk intro-silk-front">{!domRibbon && <SilkRibbon ref={frontRef} points={frontPath.current} ribbonText={ribbonText} width={silkWidth} twist={Math.PI*2.5} twistSpeed={.22} artStyle={style} pauseWhileScrolling onReady={() => markSilk(1,true)} onNotReady={() => markSilk(1,false)} onFallback={() => markSilk(1,false,true)} />}</div>
    <div className="intro-count-block" data-ready={daysCount !== null}><span className="intro-count" aria-hidden="true">0</span><span className="intro-sr-only">{daysCount?.toLocaleString('vi-VN')}</span><span>ngày bên nhau</span></div>
    <div className={`intro-ribbon-v ${getPreloaderSkin(style).ribbonClass}`} aria-hidden="true" />
    <div className={`intro-ribbon-h ${getPreloaderSkin(style).ribbonClass}`} aria-hidden="true"><div className="intro-marquee-track"><span>{line} &nbsp; · &nbsp; </span><span>{line} &nbsp; · &nbsp; </span></div></div>
    <div className="intro-bow" aria-hidden="true"><Bow /></div>
    <div className="intro-mascot" aria-hidden="true"><CoupleArt art="greet" artStyle={style} decorative className="intro-couple" loading="eager" fetchPriority="high" /></div>
    <button ref={skipRef} type="button" className="intro-skip" onClick={() => finishRef.current()}>Bỏ qua</button>
  </div>;
}
