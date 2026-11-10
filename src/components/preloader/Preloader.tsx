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
import { buildIntroTimeline, INTRO_LABELS as BEATS, INTRO_RETARGET, INTRO_LANDING, introDuration } from './timeline';
import { SilkRibbon, type SilkRibbonHandle } from '@/components/silk/SilkRibbon';
import { acquireHeroHandoff, getHeroHandoff, subscribeHeroHandoff } from '@/lib/hero-handoff';
import { createGiftPaths, giftFlip, interpolateGiftPath, resampleGiftPath, visibleGiftTarget } from './gift-path';
import type { RibbonPoint } from '@/lib/silk-ribbon';

interface Props { mascotPack?: MascotPack; ribbonText: string; replay?: boolean; onComplete: () => void }
export function Preloader({ ribbonText, replay = false, onComplete }: Props) {
  const rootRef = useRef<HTMLDivElement>(null), skipRef = useRef<HTMLButtonElement>(null);
  const finishRef = useRef<() => void>(() => {}), completeRef = useRef(onComplete), completedRef = useRef(false);
  const frontRef = useRef<SilkRibbonHandle>(null), backRef = useRef<SilkRibbonHandle>(null);
  const pathsRef = useRef<ReturnType<typeof createGiftPaths> | null>(null);
  if (!pathsRef.current) pathsRef.current = createGiftPaths(375,812);
  const frontPath = useRef<RibbonPoint[] | null>(null), backPath = useRef<RibbonPoint[] | null>(null);
  if (!frontPath.current) frontPath.current = pathsRef.current.front.fly.map(p => [...p]);
  if (!backPath.current) backPath.current = pathsRef.current.back.fly.map(p => [...p]);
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
  const Atmosphere = WORLD_UI[style]?.atmosphere ?? WORLD_UI.illustration.atmosphere!;
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let disposed = false, ready = false, frame = 0, readyTimer: ReturnType<typeof setTimeout> | undefined;
    let timeline: gsap.core.Timeline | null = null;
    let lease: ReturnType<typeof acquireHeroHandoff> = null;
    let targetPath = pathsRef.current!.front.guest;
    let unwrapping = false;
    const front = frontPath.current!, back = backPath.current!;
    const board = root.querySelector<HTMLElement>('.intro-board-motion');
    const frontLayer = root.querySelector<HTMLElement>('.intro-silk-front');
    let morphFrom: RibbonPoint[] | null = null, morphStart = BEATS.morph as number;
    let frameFrom: {phase:number;offset:number} | null = null;
    let boardFrom = {x:0,y:0,scaleX:1,scaleY:1}, boardTarget = {...boardFrom};
    const boardPose = {...boardFrom};
    // quickSetter does not infer CSS units. Unitless nonzero translations make
    // the entire transform invalid, so the browser would discard the FLIP.
    const boardSetters = (['x','y','scaleX','scaleY'] as const).map(key=>({key,set:gsap.quickSetter(board,key,key==='x'||key==='y'?'px':undefined)}));
    let boardStart = BEATS.morph as number;
    const fabricFrame = { phase:0, offset:0 };
    let targetFrame = {phase:0,offset:0};
    let motionEase = gsap.parseEase('none');
    const eased = (value: number) => motionEase(Math.max(0,Math.min(1,value)));
    let storyTime = 0;
    const drawGift = (time: number, flush = false) => {
      storyTime = time;
      const paths = pathsRef.current!, f = paths.front;
      const worldEase = eased;
      const land = BEATS.ribbon+.7;
      if (time < land) interpolateGiftPath(f.fly,f.land,worldEase((time-BEATS.ribbon)/.7),front);
      else if (time < BEATS.knot) interpolateGiftPath(f.land,f.wrap,worldEase((time-land)/(BEATS.knot-land)),front);
      else if (time < BEATS.tug) interpolateGiftPath(f.wrap,f.wrap,0,front);
      else if (time < BEATS.unwrap) interpolateGiftPath(f.wrap,f.tug,worldEase((time-BEATS.tug)/.65),front);
      else if (time < BEATS.morph) interpolateGiftPath(f.tug,f.loose,worldEase((time-BEATS.unwrap)/(BEATS.morph-BEATS.unwrap)),front);
      else interpolateGiftPath(morphFrom ?? f.loose,targetPath,worldEase((time-morphStart)/(BEATS.handoff-morphStart)),front);
      if (time < BEATS.morph) interpolateGiftPath(paths.back.fly,paths.back.wrap,worldEase((time-BEATS.ribbon)/(BEATS.knot-BEATS.ribbon)),back);
      else interpolateGiftPath(paths.back.wrap,paths.back.guest,worldEase((time-BEATS.morph)/1.4),back);
      const blend = Math.max(0,Math.min(1,(time-morphStart)/(BEATS.handoff-morphStart)));
      fabricFrame.phase = (frameFrom?.phase ?? time*.22)*(1-blend)+targetFrame.phase*blend;
      fabricFrame.offset = (frameFrom?.offset ?? time*.035)*(1-blend)+targetFrame.offset*blend;
      if (time >= BEATS.morph) {
        const progress = worldEase((time-boardStart)/(INTRO_LANDING-boardStart));
        for (const {key,set} of boardSetters) {
          boardPose[key] = boardFrom[key]+(boardTarget[key]-boardFrom[key])*progress;
          set(boardPose[key]);
        }
        // Guest silk occupies the back compositing pass while the board departs.
        if (frontLayer) frontLayer.style.zIndex = lease ? '3' : '1';
      }
      frontRef.current?.setProgress(Math.max(0,Math.min(1,(time-BEATS.ribbon)/1.1)));
      backRef.current?.setProgress(Math.max(0,Math.min(1,(time-BEATS.ribbon)/1.1)));
      frontRef.current?.setPathAndFrame?.(front,fabricFrame,flush);
      backRef.current?.setPathAndFrame?.(back,fabricFrame,flush);
    };
    let release = () => {};
    const previousFocus = document.activeElement as HTMLElement | null;
    const bodyOverflow = document.body.style.overflow, rootOverflow = document.documentElement.style.overflow;
    let memory = null;
    try { memory = parseIntroMemory(localStorage.getItem('cdb-intro')); } catch { /* storage is optional */ }
    const world = (memory?.artStyle ?? 'illustration') as ArtStyle;
    const days = introDays(memory, Date.now());
    const controller = createIntroController({ onComplete: () => {
      timeline?.kill(); release();
      try { sessionStorage.setItem('cdb-preloader-seen', '1'); } catch { /* storage is optional */ }
      setDone(true); if (!completedRef.current) { completedRef.current = true; completeRef.current(); }
    }, watchdogMs:(introDuration(days)+3)*1000, setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: h => clearTimeout(h as ReturnType<typeof setTimeout>) });
    finishRef.current = controller.finish;
    let seen = false;
    try { seen = sessionStorage.getItem('cdb-preloader-seen') === '1'; } catch { /* storage is optional */ }
    if (seen && !replay) { controller.finish(); return; }
    root.style.opacity = '1';
    motionEase = gsap.parseEase(worldMotion(world).ease);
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
    let layoutWidth = 0, layoutHeight = 0;
    const layout = () => {
      if (disposed || (layoutWidth && storyTime >= INTRO_RETARGET)) return;
      const width = root.clientWidth, height = root.clientHeight;
      if (layoutWidth === width && Math.abs(layoutHeight-height)<120) return;
      layoutWidth = width; layoutHeight = height;
      const l = introLayout(root.clientWidth, root.clientHeight);
      pathsRef.current = createGiftPaths(root.clientWidth,root.clientHeight);
      if (!lease) targetPath = pathsRef.current.front.guest;
      setSilkWidth(pathsRef.current.width);
      place('.intro-board-motion', l.board);
      // Clear the whole board plus the counter's upward exit, across the viewport.
      // Title/ribbon text is gone before the board starts its handoff FLIP.
      root.style.setProperty('--intro-atmosphere-top', `${Math.max(0, Math.min(l.board.y-16, height/2-132))}px`);
      root.style.setProperty('--intro-atmosphere-bottom', `${Math.min(height, Math.max(l.board.y+l.board.h+16, height/2+80))}px`);
      root.style.setProperty('--intro-title-size', `${Math.max(0, (l.title.h - 25) / 1.92)}px`);
      place('.intro-ribbon-h', l.ribbonH); place('.intro-ribbon-v', l.ribbonV);
      place('.intro-bow', l.bow); place('.intro-mascot', l.mascot); place('.intro-skip', l.skip);
      drawGift(storyTime);
      if (unwrapping) retarget(storyTime);
    };
    layout();
    const observer = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(layout); });
    observer.observe(root);
    // Geometry reads happen at story/layout boundaries, never in the draw loop.
    let heroReady = !!getHeroHandoff().signRect;
    const unsubscribe = subscribeHeroHandoff(() => { heroReady = !!getHeroHandoff().signRect; });
    const retarget = (time: number) => {
      const resumeTime = Math.max(time,storyTime);
      drawGift(time);
      if (time >= BEATS.morph) {
        morphFrom = front.map(p=>[...p]); morphStart = time;
        frameFrom = {...fabricFrame}; boardFrom = {...boardPose}; boardStart = time;
      }
      const rootRect = root.getBoundingClientRect();
      const snapshot = getHeroHandoff();
      const localBox = (rect: DOMRect | undefined | null) => visibleGiftTarget(rect ? {x:rect.left-rootRect.left,y:rect.top-rootRect.top,w:rect.width,h:rect.height} : null,root.clientWidth,root.clientHeight);
      let target = localBox(snapshot.signRect);
      if (!target && lease) { lease.release(); lease = null; }
      if (target && !lease && heroReady) lease = acquireHeroHandoff();
      if (lease && target) {
        const current = getHeroHandoff();
        target = localBox(current.signRect);
        if (current.ribbonPath && current.ribbonPath.length >= 2) targetPath = resampleGiftPath(current.ribbonPath,front.length).map(p => [p[0]-rootRect.left,p[1]-rootRect.top,p[2]]);
        targetFrame = lease.frame ?? targetFrame;
      } else {
        target = localBox(document.querySelector<HTMLElement>('.pin-gate')?.getBoundingClientRect());
        targetPath = pathsRef.current!.front.guest;
      }
      const l = introLayout(root.clientWidth,root.clientHeight);
      boardTarget = giftFlip(l.board,target);
      if (lease && target) {
        const top = Math.max(0,(snapshot.ribbonViewport?.top ?? (target.y+rootRect.top))-rootRect.top);
        const strings = root.querySelector<HTMLElement>('.intro-strings');
        if (strings) strings.style.transformOrigin = `0px ${target.y}px`;
        root.querySelectorAll<HTMLElement>('.intro-string').forEach((el,i) => Object.assign(el.style, {
          left:`${target.x+(i===0?Math.min(36,target.w/3):target.w-Math.min(36,target.w/3))}px`, top:`${top}px`, height:`${Math.max(0,target.y-top+18)}px`,
        }));
      }
      drawGift(resumeTime);
    };
    const unwrap = () => { unwrapping = true; retarget(BEATS.unwrap); };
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
      } else timeline = buildIntroTimeline(root, { days, skin: getPreloaderSkin(world), motion: worldMotion(world), onDone: controller.finish, onRibbonFrame:drawGift, onUnwrap:unwrap, onRetarget:()=>retarget(INTRO_RETARGET),
        onSignReveal:progress => lease?.revealSign(progress),
        onHandoff: () => { drawGift(BEATS.handoff,true); root.style.opacity='0'; lease?.release(); },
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
    <div className="intro-backdrop" aria-hidden="true"><Atmosphere /></div>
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
