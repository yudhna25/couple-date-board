'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  acquireHeroHandoff,
  getHeroHandoff,
  subscribeHeroHandoff,
  type HeroHandoffLease,
} from '@/lib/hero-handoff';
import { parseIntroMemory } from '@/lib/intro-memory';
import { introStage, type Box, type IntroStage } from '@/lib/intro-stage';
import { resolveArtAsset } from '@/lib/art-worlds';
import { getIntroSignature, getWorldPack } from '@/worlds';
import { WORLD_UI } from '@/worlds/ui';
import type { ArtStyle } from '@/types/domain';
import { INTRO_BEATS, flightSeconds, introDuration, pullSeconds } from './sequence';
import {
  MANGA_SCRIPT,
  avoidFaceOverlap,
  coverCropRect,
  mangaPage,
  panelActs,
  placePanelLines,
  projectImageBox,
} from './manga/script';
import { mangaPanels } from './manga/MangaPanels';
import { flightAct, runPose, type Act } from './acts';
import { loadScene } from './scenes';
import { partnerNames, sceneFit, sceneOffset, sceneVars, slotToViewport } from './scenes/stage';
import { sceneAct, type IntroScene } from './scenes/types';
import { loadLoomAsset } from '@/lib/loom/asset';
import { gothicSound } from '@/components/gothic/sound';
import { canvasTextRaster } from './loom/dom-routes';
import { createLoomRenderer } from './loom/renderer';
import { runLoomIntro } from './loom/run';

export interface IntroProps {
  replay?: boolean;
  ribbonText: string;
  onReveal: () => void;
  onComplete: () => void;
}

const TITLE_WORDS = ['Our', 'Date', 'Board'] as const;
const SUBTITLE_LINE = 'Hẹn nhau một chút nhé.';

function shouldSkipInitially(replay: boolean): boolean {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
  } catch {
    // ignore matchMedia errors
  }

  if (!replay) {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('cdb-preloader-seen') === '1') {
        return true;
      }
    } catch {
      // storage is optional
    }
  }

  return false;
}

function readInitialWorld(): ArtStyle {
  try {
    if (typeof document !== 'undefined') {
      const attr = document.documentElement?.getAttribute?.('data-art-style');
      if (attr) return getWorldPack(attr).id;
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const mem = parseIntroMemory(localStorage.getItem('cdb-intro'));
      if (mem?.artStyle) return getWorldPack(mem.artStyle).id;
    }
  } catch {
    // ignore
  }
  return 'illustration';
}

/** The couple's own tag line (the ribbon's first segment, e.g. "An ♥ Bình"),
 * shown as the board's pill so it opens like the real sign: pill, title, note. */
export function introPill(ribbonText: string): string | null {
  const first = ribbonText.split('✦')[0]?.trim() ?? '';
  if (!first || first.length > 24) return null;
  if (first.toLowerCase() === TITLE_WORDS.join(' ').toLowerCase()) return null;
  return first;
}

function toSignBox(rect: DOMRect | undefined | null): Box | null {
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: rect.left,
    y: rect.top,
    w: rect.width,
    h: rect.height,
  };
}

export function Intro({ replay = false, ribbonText, onReveal, onComplete }: IntroProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const boardXRef = useRef<HTMLDivElement | null>(null);
  const boardYRef = useRef<HTMLDivElement | null>(null);
  const boardDipRef = useRef<HTMLDivElement | null>(null);
  const boardInnerRef = useRef<HTMLDivElement | null>(null);
  const lineRef = useRef<HTMLParagraphElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const headRef = useRef<HTMLDivElement | null>(null);
  const pairWrapRef = useRef<HTMLDivElement | null>(null);
  const pairImgRef = useRef<HTMLImageElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const sceneRootRef = useRef<HTMLDivElement | null>(null);
  const sceneCanvasRef = useRef<HTMLDivElement | null>(null);
  const mangaRootRef = useRef<HTMLDivElement | null>(null);
  const mangaPanelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mangaArtRefs = useRef<(HTMLImageElement | null)[]>([]);
  const mangaBorderRefs = useRef<(SVGRectElement | null)[]>([]);
  const mangaLineRefs = useRef<(HTMLSpanElement | null)[][]>([]);
  const loomCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const revealCallbackRef = useRef(onReveal);
  const completeCallbackRef = useRef(onComplete);
  revealCallbackRef.current = onReveal;
  completeCallbackRef.current = onComplete;

  const revealedRef = useRef(false);
  const completedRef = useRef(false);
  const finishRef = useRef<() => void>(() => {});

  // Server and first client render must match: start neutral, then resolve the
  // world and the skip decision in a layout effect, before the first paint.
  const [done, setDone] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [world, setWorld] = useState<ArtStyle>('illustration');
  useLayoutEffect(() => {
    setWorld(readInitialWorld());
    setMounted(true);
  }, []);

  const girlAsset = resolveArtAsset(world, 'girl');
  const boyAsset = resolveArtAsset(world, 'boy');
  const pairAsset = resolveArtAsset(world, 'adventure');
  const pack = getWorldPack(world);
  const sig = getIntroSignature(world);
  const manga = pack.introScript === 'manga';
  const loom = pack.introScript === 'loom';
  const SignFrame = WORLD_UI[world]?.frames?.sign;
  const pill = introPill(ribbonText);
  // The saved ribbon text can arrive after the intro started (cold load); the scene reads the latest one.
  const pillRef = useRef(pill);
  pillRef.current = pill;
  const mountedSceneRef = useRef<IntroScene | null>(null);

  useLayoutEffect(() => {
    const fireReveal = () => {
      if (revealedRef.current) return;
      revealedRef.current = true;
      try {
        document.documentElement?.setAttribute('data-intro', 'reveal');
      } catch {
        // ignore
      }
      revealCallbackRef.current();
    };

    const fireComplete = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      try {
        sessionStorage.setItem('cdb-preloader-seen', '1');
      } catch {
        // storage is optional
      }
      completeCallbackRef.current();
    };

    if (!mounted) return;
    if (replay) {
      try { document.documentElement?.removeAttribute?.('data-intro-skip'); } catch { /* ignore */ }
    }
    if (done || shouldSkipInitially(replay)) {
      fireReveal();
      fireComplete();
      setDone(true);
      return;
    }

    const root = rootRef.current;
    if (!root) {
      fireReveal();
      fireComplete();
      setDone(true);
      return;
    }

    let disposed = false;
    let started = false;
    let tossStarted = false;
    let scene: IntroScene | null = null;
    let boardArrival: (Animation | null)[] = [];
    let preparingScene = false;
    const canvas = sceneCanvasRef.current;
    let lease: HeroHandoffLease | null = null;
    let loomRun: { skip(): void; dispose(): void } | null = null;
    let unsubHero: (() => void) | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const rafs = new Set<number>();
    const animations: Animation[] = [];
    let rider: HTMLElement | null = null;

    const previousFocus = (typeof document !== 'undefined' ? document.activeElement : null) as HTMLElement | null;
    const prevBodyOverflow = document.body?.style.overflow ?? '';
    const prevDocOverflow = document.documentElement?.style.overflow ?? '';
    const initialVw = window.innerWidth || root.clientWidth || 375;
    const initialVh = window.innerHeight || root.clientHeight || 812;

    document.documentElement?.setAttribute('data-intro', 'on');
    if (loom) {
      document.documentElement?.setAttribute('data-intro-script', 'loom');
    }
    if (document.body) document.body.style.overflow = 'hidden';
    if (document.documentElement) document.documentElement.style.overflow = 'hidden';
    root.focus?.({ preventScroll: true });

    const scheduleTimer = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!disposed) fn();
      }, ms);
      timers.add(id);
      return id;
    };

    const sceneReady = (manga || loom) ? null : new Promise<IntroScene | null>((resolve) => {
      const deadline = scheduleTimer(() => resolve(null), 2500);
      void loadScene(world).then((loadedScene) => {
        clearTimeout(deadline);
        timers.delete(deadline);
        resolve(loadedScene);
      });
    });

    const scheduleRaf = (fn: FrameRequestCallback) => {
      const id = requestAnimationFrame((now) => {
        rafs.delete(id);
        if (!disposed) fn(now);
      });
      rafs.add(id);
      return id;
    };

    const runAct = (el: HTMLElement | null | undefined, act: Act): Animation | null => {
      if (!el || typeof el.animate !== 'function') return null;
      const anim = el.animate(act.keyframes, act.options);
      animations.push(anim);
      return anim;
    };

    const computeStage = (signRect: Box | null): IntroStage => {
      const vw = window.innerWidth || root.clientWidth || 375;
      const vh = window.innerHeight || root.clientHeight || 812;
      const s = introStage({
        vw,
        vh,
        signRect,
        girlAspect: girlAsset.w / girlAsset.h,
        boyAspect: boyAsset.w / boyAsset.h,
      });
      // Manga: the board waits inside panel 4, so the flight starts from there instead of mid-screen.
      if (manga) return { ...s, centerOffset: mangaPage(s, vw).offset };
      if (scene) {
        const slot = slotToViewport(scene.slot, sceneFit(vw, vh));
        return { ...s, centerOffset: sceneOffset(s.board, slot) };
      }
      return s;
    };

    const applyStageStyles = (stage: IntroStage) => {
      if (boardXRef.current) {
        Object.assign(boardXRef.current.style, {
          left: `${stage.board.x}px`,
          top: `${stage.board.y}px`,
          width: `${stage.board.w}px`,
          height: `${stage.board.h}px`,
          translate: `${stage.centerOffset.dx}px 0px`,
        });
      }
      if (boardYRef.current) {
        Object.assign(boardYRef.current.style, {
          translate: `0px ${stage.centerOffset.dy}px`,
          scale: `${stage.centerOffset.scale}`,
        });
      }
    };

    const tryAcquireLease = () => {
      if (lease || tossStarted || disposed) return;
      const snap = getHeroHandoff();
      if (!snap.signRect) return;
      lease = acquireHeroHandoff();
      if (lease) {
        lease.setRibbonReveal(0);
      }
      return lease;
    };

    const finish = () => {
      if (disposed) return;
      disposed = true;

      for (const t of timers) clearTimeout(t);
      timers.clear();
      for (const r of rafs) cancelAnimationFrame(r);
      rafs.clear();

      for (const anim of animations) {
        try {
          anim.cancel();
        } catch {
          // ignore
        }
      }

      if (loomRun) {
        const activeRun = loomRun;
        loomRun = null;
        activeRun.dispose();
      }

      if (unsubHero) {
        unsubHero();
        unsubHero = null;
      }

      rider?.remove();
      rider = null;

      if (lease) {
        const activeLease = lease;
        lease = null;
        activeLease.release();
      }

      try {
        document.documentElement?.removeAttribute('data-intro-script');
      } catch {
        // ignore
      }

      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      motionQuery?.removeEventListener?.('change', onMotionChange);

      if (document.body) document.body.style.overflow = prevBodyOverflow;
      if (document.documentElement) document.documentElement.style.overflow = prevDocOverflow;

      // React owns this node and unmounts it after setDone(true); hide it now
      // instead of removing it, or React's removeChild throws and the app crashes.
      root.style.visibility = 'hidden';
      root.style.pointerEvents = 'none';

      fireReveal();
      fireComplete();
      setDone(true);

      if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    };

    finishRef.current = finish;

    const startPlayback = () => {
      if (disposed || started) return;
      started = true;

      if (loom) {
        const loomCanvas = loomCanvasRef.current;
        if (!loomCanvas) {
          finish();
          return;
        }
        const snap = getHeroHandoff();
        if (snap.signRect) {
          lease = acquireHeroHandoff({ keepSign: true });
        }
        loomRun = runLoomIntro({
          canvas: loomCanvas,
          doc: document,
          lease,
          asset: loadLoomAsset,
          renderer: createLoomRenderer,
          raster: canvasTextRaster,
          sound: gothicSound,
          now: () => performance.now(),
          onDone: finish,
        });
        return;
      }

      tryAcquireLease();
      if (manga && !lease) {
        unsubHero = subscribeHeroHandoff(() => {
          if (!tossStarted && !disposed) {
            tryAcquireLease();
          }
        });
      }

      let stage = computeStage(toSignBox(lease?.signRect));
      applyStageStyles(stage);

      // Manga (Anime): four panels ink in one by one; the board shows up inside panel 4 with its words
      // already set, then the page zooms toward it and fades as the shared flight takes over at INTRO_BEATS.land.
      const runManga = () => {
        const vw = window.innerWidth || root.clientWidth || 375;
        const page = mangaPage(stage, vw);
        mangaPanelRefs.current.forEach((el, i) => {
          const p = page.panels[i];
          if (el && p) Object.assign(el.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` });
          const frame = mangaBorderRefs.current[i];
          if (frame && p) {
            frame.setAttribute('width', String(p.w - 3));
            frame.setAttribute('height', String(p.h - 3));
          }
        });
        const slot = page.boardSlot;
        if (mangaRootRef.current) mangaRootRef.current.style.transformOrigin = `${slot.x + slot.w / 2}px ${slot.y + slot.h / 2}px`;
        MANGA_SCRIPT.forEach((entry, i) => {
          const p = page.panels[i];
          const lineEls = mangaLineRefs.current[i] ?? [];
          if (p) {
            const measured = entry.sfx.map((_, j) => {
              const el = lineEls[j];
              if (!el || !(el.offsetWidth > 0 && el.offsetHeight > 0)) return null;
              const fs = typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(el).fontSize) : NaN;
              return { w: el.offsetWidth, h: el.offsetHeight, fontSize: Number.isFinite(fs) && fs > 0 ? fs : undefined };
            });
            const extraAvoid = entry.panel === 4
              ? [{ x: slot.x - p.x, y: slot.y - p.y, w: slot.w, h: slot.h }]
              : [];
            const placed = placePanelLines(entry, p, vw, { extraAvoid, measured });
            const crop = coverCropRect(p, entry.size, entry.position);
            const avoid = [...entry.faces.map((f) => projectImageBox(crop, f)), ...extraAvoid];
            const order = entry.sfx
              .map((line, j) => ({ line, j }))
              .sort((a, b) => (a.line.kind === 'line' ? 0 : 1) - (b.line.kind === 'line' ? 0 : 1));
            for (const { line, j } of order) {
              const el = lineEls[j];
              const box = placed[j];
              if (!el || !box) continue;
              const applyFontAndPadding = (fontSize: number, scale: number) => {
                el.style.fontSize = `${Math.round(fontSize * 10) / 10}px`;
                if (line.kind === 'line') {
                  const pv = Math.max(6, Math.round(12 * scale));
                  const ph = Math.max(4, Math.round(8 * scale));
                  el.style.padding = `${pv}px ${ph}px`;
                }
              };
              if (box.scale < 1) applyFontAndPadding(box.fontSize, box.scale);
              let finalBox: Box = box;
              if (el.offsetWidth > 0 && el.offsetHeight > 0) {
                const minFont = line.kind === 'sfx' ? 18 : 12;
                const live = avoidFaceOverlap({
                  panel: p,
                  textBox: { w: el.offsetWidth, h: el.offsetHeight },
                  target: { x: box.x + box.w / 2, y: box.y + box.h / 2 },
                  faces: avoid,
                  minScale: Math.min(1, minFont / box.fontSize),
                });
                if (live.scale < 1) {
                  applyFontAndPadding(box.fontSize * live.scale, box.scale * live.scale);
                  finalBox = avoidFaceOverlap({
                    panel: p,
                    textBox: { w: el.offsetWidth, h: el.offsetHeight },
                    target: { x: live.x + live.w / 2, y: live.y + live.h / 2 },
                    faces: avoid,
                    minScale: 1,
                  });
                } else {
                  finalBox = live;
                }
              }
              el.style.left = `${Math.round(finalBox.x * 10) / 10}px`;
              el.style.top = `${Math.round(finalBox.y * 10) / 10}px`;
              avoid.push({ x: finalBox.x, y: finalBox.y, w: finalBox.w, h: finalBox.h });
            }
          }
          const acts = panelActs(entry, sig);
          runAct(mangaBorderRefs.current[i] as unknown as HTMLElement, acts.border);
          runAct(mangaArtRefs.current[i], acts.art);
          acts.sfx.forEach((act, j) => runAct(mangaLineRefs.current[i]?.[j], act));
        });
        const panel4Ms = Math.round(MANGA_SCRIPT[3].at * 1000);
        [headRef.current, titleRef.current, lineRef.current, ...wordRefs.current].forEach((el) => {
          if (el) el.style.opacity = '1';
        });
        runAct(boardInnerRef.current, {
          keyframes: [{ opacity: 0 }, { opacity: 1 }],
          options: { duration: 180, delay: panel4Ms + 180, easing: 'steps(2, end)', fill: 'both' },
        });
        scheduleTimer(() => {
          tossStarted = true;
          if (unsubHero) {
            unsubHero();
            unsubHero = null;
          }
        }, panel4Ms);
        scheduleTimer(() => {
          runAct(mangaRootRef.current, {
            keyframes: [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.12' }],
            options: { duration: 400, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' },
          });
        }, Math.round(INTRO_BEATS.land * 1000));
      };

      const runScene = (scene: IntroScene, canvas: HTMLDivElement) => {
        const { x, y, scale } = sceneFit(initialVw, initialVh);
        Object.assign(canvas.style, { translate: `${x}px ${y}px`, scale: String(scale), visibility: 'visible' });
        [headRef.current, titleRef.current, lineRef.current, ...wordRefs.current].forEach((el) => {
          if (el) el.style.opacity = '1';
        });

        const t0 = Date.now();
        for (const track of scene.tracks) {
          canvas.querySelectorAll<HTMLElement>(track.target).forEach((el, i) => runAct(el, sceneAct(track, i)));
        }
        const boardTracks = scene.board(stage.board.w / scene.slot.w);
        const boardAnimations = boardTracks.map((track) => runAct(boardDipRef.current, sceneAct(track, 0)));
        boardArrival = boardAnimations;
        const boardStartMs = Math.min(...boardTracks.map((track) => track.at));
        if (!lease) {
          unsubHero = subscribeHeroHandoff(() => {
            if (lease || Date.now() - t0 >= boardStartMs) return;
            const acquired = tryAcquireLease();
            if (!acquired) return;
            const previousWidth = stage.board.w;
            stage = computeStage(toSignBox(acquired.signRect));
            applyStageStyles(stage);
            if (stage.board.w === previousWidth) return;
            // Rescale the arrival for the real board while preserving the track's start time.
            scene.board(stage.board.w / scene.slot.w).forEach((track, i) => {
              const effect = boardAnimations[i]?.effect as KeyframeEffect | null | undefined;
              effect?.setKeyframes(sceneAct(track, 0).keyframes);
            });
          });
        }
        scheduleTimer(() => {
          tossStarted = true;
          unsubHero?.();
          unsubHero = null;
        }, boardStartMs);

        const tick = scene.tick;
        if (tick) {
          const frame = () => {
            const elapsed = Date.now() - t0;
            if (elapsed >= INTRO_BEATS.land * 1000) return;
            tick(canvas, elapsed);
            scheduleRaf(frame);
          };
          scheduleRaf(frame);
        }
      };

      if (manga) runManga();
      else if (scene && canvas) runScene(scene, canvas);

      // The board flies to the real hero sign or off-screen, with a 560 ms backdrop fade.
      scheduleTimer(() => {
        // Animations start on the next frame, timers now: on a busy phone the arrival can still owe its last
        // step at take-off, so land it first and the flight always leaves from the slot.
        for (const arrival of boardArrival) {
          try { arrival?.finish(); } catch { /* an arrival that cannot finish just keeps its last frame */ }
        }
        stage = computeStage(toSignBox(lease?.signRect));
        const flight = flightAct(sig, stage);
        runAct(boardXRef.current, flight.x);
        runAct(boardYRef.current, flight.y);

        // The words fall off the board as it takes off, so it lands clean and
        // the real sign's own content takes over without a text swap.
        const fallOff: Act = {
          keyframes: [
            { offset: 0, opacity: 1, translate: '0px 0px', rotate: '0deg' },
            { offset: 0.3, opacity: 1, translate: '0px 10px', rotate: '3deg' },
            { offset: 1, opacity: 0, translate: '0px 90px', rotate: '8deg' },
          ],
          options: {
            duration: 420,
            easing: sig.steps > 0 ? `steps(${sig.steps})` : 'cubic-bezier(0.5, 0, 0.9, 0.6)',
            fill: 'forwards',
          },
        };
        runAct(headRef.current, { ...fallOff, options: { ...fallOff.options, delay: 0 } });
        runAct(titleRef.current, { ...fallOff, options: { ...fallOff.options, delay: 30 } });
        runAct(lineRef.current, { ...fallOff, options: { ...fallOff.options, delay: 60 } });

        const fade: Act = {
          keyframes: [
            { offset: 0, opacity: 1 },
            { offset: 1, opacity: 0 },
          ],
          options: {
            duration: 560,
            easing: sig.steps > 0 ? `steps(${sig.steps})` : 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
          },
        };
        runAct(backdropRef.current, fade);
        runAct(sceneRootRef.current, fade);
      }, Math.round(INTRO_BEATS.land * 1000));

      // Reveal (land + 0.17 s = 4.37 s): page plays its own entrance animations
      scheduleTimer(() => {
        fireReveal();
      }, Math.round((INTRO_BEATS.land + 0.17) * 1000));

      // Flight end: land on the hero sign if hasTarget, or finish if guest path
      const flightEndMs = Math.round((INTRO_BEATS.land + flightSeconds(stage.desktop)) * 1000);
      scheduleTimer(() => {
        if (!lease || !stage.hasTarget) {
          finish();
          return;
        }
        if (boardXRef.current) {
          boardXRef.current.style.opacity = '0';
        }
        lease.land(stage.desktop ? { vx: -380, vy: 520, vr: -1.3 } : { vx: 0, vy: 760, vr: 0.9 });
        // The clone arrived blank (its words fell off at take-off); the real
        // sign's own face rolls in as it takes the hit, so there is no swap beat.
        const face = document.querySelector?.('.hang-slot.is-selected .face-full') as HTMLElement | null;
        const rows = face?.children ? Array.from(face.children) as HTMLElement[] : [];
        rows.forEach((row, i) => {
          runAct(row, {
            keyframes: [
              { offset: 0, opacity: 0, translate: '0px 14px' },
              { offset: 1, opacity: 1, translate: '0px 0px' },
            ],
            options: {
              duration: 320,
              delay: 40 + i * 55,
              easing: sig.steps > 0 ? `steps(${sig.steps})` : 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'backwards',
            },
          });
        });
      }, flightEndMs);

      // Ribbon pull behind the running pair (only when lease/target exists)
      const ribbonStartMs = Math.round(INTRO_BEATS.ribbon * 1000);
      const pullMs = Math.round(pullSeconds(stage.desktop) * 1000);
      const totalWithRibbonMs = Math.round(introDuration({ desktop: stage.desktop, ribbon: true }) * 1000);

      scheduleTimer(() => {
        if (!lease || !stage.hasTarget) {
          finish();
          return;
        }

        const ribbonEl = (typeof document !== 'undefined'
          ? (document.querySelector?.('.ribbon') as HTMLElement | null)
          : null);
        const silkStartedReady = ribbonEl?.dataset?.silkReady === 'true';

        let smoothTx = 1;
        let smoothTy = 0;
        let hasTip = false;
        let elapsedMs = 0;

        // Ride inside the hero's ribbon layer (below the signs), like the ribbon
        // itself, so the pair passes behind the board instead of across its face.
        // This node is ours, not React's: we create it and remove it in finish().
        // The band crosses behind the sign on every viewport, so the rider rides
        // in the ribbon layer and passes behind the sign with it.
        const host = ribbonEl;
        const layerRect = host?.getBoundingClientRect?.();
        let riderWrap: HTMLElement | null = pairWrapRef.current;
        let riderImg: HTMLElement | null = pairImgRef.current;
        let originX = 0;
        let originY = 0;
        if (host && layerRect && typeof document.createElement === 'function' && typeof host.appendChild === 'function') {
          const wrap = document.createElement('div');
          wrap.className = `intro-rider intro-world-${world}`;
          wrap.setAttribute('aria-hidden', 'true');
          const img = document.createElement('img');
          img.src = pairAsset.src;
          img.alt = '';
          img.draggable = false;
          img.className = 'couple-art intro-pair-img';
          wrap.appendChild(img);
          host.appendChild(wrap);
          rider = wrap;
          riderWrap = wrap;
          riderImg = img;
          originX = layerRect.left;
          originY = layerRect.top;
        }

        const applyTip = (x: number, y: number, tx: number, ty: number, progress: number) => {
          if (!hasTip) {
            smoothTx = tx;
            smoothTy = ty;
            hasTip = true;
          } else {
            smoothTx += (tx - smoothTx) * 0.2;
            smoothTy += (ty - smoothTy) * 0.2;
          }
          if (riderWrap) {
            riderWrap.style.opacity = '1';
            riderWrap.style.translate = `${Math.round((x - originX) * 10) / 10}px ${Math.round((y - originY) * 10) / 10}px`;
          }
          if (riderImg) {
            riderImg.style.transform = runPose(sig, smoothTx, smoothTy, progress);
          }
        };

        const stepPull = (progress: number) => {
          if (disposed || !lease) return;
          if (silkStartedReady && ribbonEl?.dataset?.silkReady === 'false') {
            lease.setRibbonReveal(1);
            finish();
            return;
          }
          const clamped = Math.max(0, Math.min(1, progress));
          const quantized =
            sig.steps > 0 && clamped < 1
              ? Math.floor(clamped * (sig.steps * 4)) / (sig.steps * 4)
              : clamped;
          lease.setRibbonReveal(quantized, (x, y, tx, ty) => {
            applyTip(x, y, tx, ty, clamped);
          });
        };

        stepPull(0);

          const tick = () => {
          if (disposed || !lease) return;
          elapsedMs += 16;
          const progress = Math.min(1, elapsedMs / pullMs);
          stepPull(progress);
          if (!disposed && progress < 1) {
            scheduleRaf(tick);
          } else if (!disposed && riderWrap) {
            riderWrap.style.opacity = '0';
          }
        };

        scheduleRaf(tick);
      }, ribbonStartMs);

      scheduleTimer(() => {
        if (!lease || !stage.hasTarget) return;
        finish();
      }, totalWithRibbonMs);
    };

    const waitSilkIfPending = (): Promise<void> => {
      const ribbonEl =
        typeof document !== 'undefined' ? (document.querySelector?.('.ribbon') as HTMLElement | null) : null;
      if (!ribbonEl) return Promise.resolve();
      const state = ribbonEl.dataset?.silkReady;
      if (state === 'true' || state === 'false') return Promise.resolve();

      return new Promise<void>((resolve) => {
        const deadline = scheduleTimer(resolve, 2500);
        const check = () => {
          if (disposed) {
            resolve();
            return;
          }
          const current = ribbonEl.dataset?.silkReady;
          if (current === 'true' || current === 'false') {
            clearTimeout(deadline);
            timers.delete(deadline);
            resolve();
            return;
          }
          scheduleRaf(check);
        };
        scheduleRaf(check);
      });
    };

    const runPrepAndStart = async () => {
      if (disposed || started || preparingScene) return;
      const images = [pairImgRef.current];
      if (sceneReady) {
        preparingScene = true;
        const loadedScene = await sceneReady;
        if (disposed) return;
        if (!loadedScene || !canvas) {
          finish();
          return;
        }
        if (!scene) {
          loadedScene.mount(canvas, {
            src: (pose) => resolveArtAsset(world, pose).src,
            names: partnerNames(pillRef.current),
          });
          scene = loadedScene;
          mountedSceneRef.current = loadedScene;
        }
        images.push(...canvas.querySelectorAll('img'));
      }
      const fontReady = Promise.resolve(document.fonts?.ready).catch(() => {});
      const decodes = images.map((img) =>
        img && typeof img.decode === 'function' ? Promise.resolve(img.decode()).catch(() => {}) : Promise.resolve(),
      );

      let prepTimeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<void>((resolve) => {
        prepTimeoutId = scheduleTimer(resolve, 600);
      });

      void Promise.race([Promise.all([fontReady, ...decodes]), timeoutPromise])
        .then(() => {
          if (prepTimeoutId !== undefined) {
            clearTimeout(prepTimeoutId);
            timers.delete(prepTimeoutId);
          }
          if (disposed || document.hidden) return;
          return waitSilkIfPending();
        })
        .then(() => {
          if (disposed || document.hidden) {
            preparingScene = false;
            return;
          }
          scheduleTimer(() => {
            preparingScene = false;
            if (!disposed && !document.hidden) {
              startPlayback();
            }
          }, 0);
        });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        finish();
        return;
      }
      if (
        e.key === 'Tab' ||
        e.key === 'PageUp' ||
        e.key === 'PageDown' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        (typeof e.key === 'string' && e.key.startsWith('Arrow'))
      ) {
        e.preventDefault();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (started) {
          finish();
        }
      } else if (!started) {
        if (loom) startPlayback();
        else void runPrepAndStart();
      }
    };

    const onResize = () => {
      if (window.innerWidth !== initialVw || window.innerHeight !== initialVh || started) {
        finish();
      }
    };

    const motionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const onMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) finish();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', onResize);
    motionQuery?.addEventListener?.('change', onMotionChange);

    if (!document.hidden) {
      if (loom) startPlayback();
      else void runPrepAndStart();
    }

    return () => {
      if (!disposed) {
        finish();
      }
    };
  }, [replay, mounted]);

  useLayoutEffect(() => {
    const canvas = sceneCanvasRef.current;
    if (canvas) mountedSceneRef.current?.names?.(canvas, partnerNames(pill));
  }, [pill]);

  if (done) return null;

  return (
    <div
      ref={rootRef}
      className={`intro intro-world-${world}${replay ? ' is-replay' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Our Date Board"
      tabIndex={-1}
      data-ribbon-text={ribbonText}
      onClick={() => finishRef.current()}
    >
      {loom ? (
        <div className="intro-loom" aria-hidden="true">
          <canvas ref={loomCanvasRef} />
        </div>
      ) : (
        <>
          <div ref={backdropRef} className="intro-backdrop" aria-hidden="true" />

          {mounted && (<>

          <div ref={boardXRef} className="intro-board-x" aria-hidden="true">
            <div ref={boardYRef} className="intro-board-y">
              <div ref={boardDipRef} className="intro-board-dip" style={manga ? undefined : { opacity: 0 }}>
                <div ref={boardInnerRef} className="sign intro-board-sign">
                  {SignFrame ? <SignFrame /> : null}
                  <div className="eye l" />
                  <div className="eye r" />
                  {pill ? (
                    <div ref={headRef} className="sign-head intro-head">
                      <span className="sign-pill">{pill}</span>
                    </div>
                  ) : null}
                  <h1 ref={titleRef} className="display-title sign-title intro-title">
                    {TITLE_WORDS.map((word, i) => (
                      <span
                        key={word}
                        ref={(el) => {
                          wordRefs.current[i] = el;
                        }}
                        className="intro-word"
                      >
                        {word}
                      </span>
                    ))}
                  </h1>
                  <p ref={lineRef} className="sign-note intro-line">
                    {SUBTITLE_LINE}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {manga ? mangaPanels({ root: mangaRootRef, panels: mangaPanelRefs, arts: mangaArtRefs, borders: mangaBorderRefs, lines: mangaLineRefs }) : null}

          {pack.introScript === 'scene' && (
            <div ref={sceneRootRef} className={`intro-scene intro-scene-${world}`} style={sceneVars(pack) as React.CSSProperties} aria-hidden="true">
              <div ref={sceneCanvasRef} className="intro-scene-canvas" />
            </div>
          )}

          <div ref={pairWrapRef} className="intro-pair" aria-hidden="true">
            <img
              ref={pairImgRef}
              src={pairAsset.src}
              width={pairAsset.w}
              height={pairAsset.h}
              alt=""
              draggable={false}
              decoding="async"
              className="couple-art intro-pair-img"
            />
          </div>
          </>)}
        </>
      )}
    </div>
  );
}
