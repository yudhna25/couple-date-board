'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { getSortedStages, resolveDateState } from '@/lib/time';
import { openingScene, poseForVibe, sceneAt, skyPhase, stageIndexById, vnClock } from '@/lib/day-story';
import { resolveArtAsset } from '@/worlds/art-worlds';
import { getIntroSignature } from '@/worlds';
import type { DatePlan, PartnerId } from '@/types/domain';
import { Sheet } from '@/components/Sheet';
import { LiveTimeline } from './LiveTimeline';
import { StageCard } from './StageCard';

interface DayStoryProps {
  date: DatePlan;
  viewerId: PartnerId;
  nowMs: number;
  onToggleTodo: (dateId: string, stageId: string, todoId: string) => void;
}

/** Transition window inside a scene: the next scene takes over from 55% on. */
const TAKEOVER = 0.55;

/** Is this scroll position inside the pinned scenes? Re-scrolls only ever happen there. */
const inStoryAt = (y: number, top: number, sceneH: number, count: number) => y >= top - 1 && y <= top + (count - 1) * sceneH + 1;

/**
 * The date's schedule as pinned scenes, one per stage: a sky for its hour, the
 * couple posed for its vibe, and its card. Scrolling walks through the day.
 */
export function DayStory({ date, viewerId, nowMs, onToggleTodo }: DayStoryProps) {
  const world = useArtStyle();
  const stages = getSortedStages(date.stages || []);
  const count = stages.length;
  const root = useRef<HTMLDivElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [reduced, setReduced] = useState(false);
  const [wholeDay, setWholeDay] = useState(false);
  const live = useRef({ top: 0, sceneH: 0, index: 0, local: 0, id: null as string | null, count: 0, opened: false });
  const kick = useRef<(relayout?: boolean) => void>(() => {});
  const stagesRef = useRef(stages);
  const rendered = useRef(0);
  const paintNow = useRef<() => void>(() => {});

  const ids = stages.map(s => s.id).join('|');
  const liveStageId = resolveDateState(date, viewerId, nowMs).activeStage?.id ?? null;
  const liveIdRef = useRef(liveStageId);
  liveIdRef.current = liveStageId;

  useEffect(() => {
    // No pinning without overflow-x: clip (body would trap sticky): those browsers get the list.
    const noClip = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && !CSS.supports('overflow-x', 'clip');
    setReduced(!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || noClip);
  }, []);

  useEffect(() => {
    if (reduced || count <= 1) return;
    let raf = 0, layoutDirty = true;
    const sig = getIntroSignature(world);
    const html = document.documentElement;

    const inStory = (y: number, top: number, sceneH: number) => inStoryAt(y, top, sceneH, live.current.count);
    const measure = () => {
      const header = document.querySelector('.app-header')?.getBoundingClientRect().height ?? 0;
      const tabbar = document.querySelector('.tabbar') as HTMLElement | null;
      const bar = tabbar && getComputedStyle(tabbar).position === 'fixed' ? tabbar.getBoundingClientRect().height : 0;
      const sceneH = Math.max(320, window.innerHeight - header - bar);
      const top = (root.current?.getBoundingClientRect().top ?? 0) + window.scrollY;
      const prevH = live.current.sceneH;
      live.current.top = top; live.current.sceneH = sceneH;
      const instant = 'instant' as ScrollBehavior;
      if (!live.current.opened) {
        // A live date opens on its current stage — only when the user has not scrolled yet.
        live.current.opened = true;
        const open = openingScene(stagesRef.current, liveIdRef.current);
        if (open > 0 && window.scrollY === 0) window.scrollTo({ top: top + open * sceneH, behavior: instant });
      } else if (prevH > 0 && prevH !== sceneH && inStory(window.scrollY, top, prevH)) {
        // Viewport height changed (address bar, rotation): stay on the same scene.
        window.scrollTo({ top: top + (live.current.index + live.current.local) * sceneH, behavior: instant });
      }
      root.current?.style?.setProperty?.('--scene-h', `${sceneH}px`);
      root.current?.style?.setProperty?.('--app-header-h', `${header}px`);
    };

    const update = () => {
      const { top, sceneH } = live.current;
      const { index: i, local } = sceneAt(window.scrollY, top, sceneH, live.current.count);
      live.current.local = local;
      // Linear take-over, eased; stepped worlds (Pixel) move in steps.
      let t = Math.max(0, Math.min(1, (local - TAKEOVER) / (1 - TAKEOVER)));
      t = t * t * (3 - 2 * t);
      if (sig.steps > 0) t = Math.round(t * sig.steps) / sig.steps;
      // React renders the new scene a frame later: hold the finished take-over (or its
      // start, going back) so the old scene never flashes; the layout effect repaints.
      const lag = i !== rendered.current;
      if (lag) t = i > rendered.current ? 1 : 0;
      const el = stage.current;
      if (el) {
        el.style.setProperty('--scene-index', String(i));
        el.style.setProperty('--scene-local', local.toFixed(4));
        el.style.setProperty('--scene-t', t.toFixed(4));
        el.style.setProperty('--hop', lag ? '0' : (4 * t * (1 - t) * (1 + sig.overshoot * 4)).toFixed(4));
      }
      if (i !== live.current.index) { live.current.index = i; live.current.id = stagesRef.current[i]?.id ?? null; setIndex(i); }
    };

    const frame = () => {
      raf = 0;
      if (layoutDirty) { layoutDirty = false; measure(); }
      update();
    };
    const schedule = (relayout = false) => {
      if (relayout) layoutDirty = true;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    kick.current = schedule;
    paintNow.current = update;

    const onScroll = () => schedule();
    const onResize = () => schedule(true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('animationend', onResize);
    const ro = new ResizeObserver(() => schedule(true));
    if (root.current) ro.observe(root.current);
    html.style.scrollSnapType = 'y proximity';
    schedule(true);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('animationend', onResize);
      ro.disconnect();
      html.style.scrollSnapType = '';
      kick.current = () => {};
      paintNow.current = () => {};
    };
  }, [reduced, count, world]);

  // Stages changed (data refresh, another date): stay on the same stage by id,
  // else clamp, and move the page so that scene is the one in view.
  useEffect(() => {
    live.current.count = count;
    stagesRef.current = stages;
    const next = stageIndexById(stages, live.current.id, live.current.index);
    live.current.id = stages[next]?.id ?? null;
    if (next !== live.current.index && live.current.sceneH > 0 && inStoryAt(window.scrollY, live.current.top, live.current.sceneH, count)) {
      live.current.index = next;
      setIndex(next);
      window.scrollTo({ top: live.current.top + next * live.current.sceneH, behavior: 'instant' as ScrollBehavior });
    }
    kick.current(true);
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only ±1 scenes render their couple: warm the cache for the rest so a far dot jump shows it at once.
  const poses = [...new Set(stages.map(st => resolveArtAsset(world, poseForVibe(st.vibe)).src))].join('|');
  useEffect(() => {
    if (reduced || !poses) return;
    for (const src of poses.split('|')) new Image().src = src;
  }, [reduced, poses]);

  const active = Math.min(index, Math.max(0, count - 1));
  // The new scene is in the DOM now: paint its real take-over before the browser does.
  useLayoutEffect(() => { rendered.current = active; paintNow.current(); }, [active]);
  const secretLocked = resolveDateState(date, viewerId, nowMs).isSecretLocked;

  // Reduced motion, no-clip browsers and a locked secret (its brief lives in the list) keep the list.
  if (reduced || secretLocked) return <LiveTimeline date={date} viewerId={viewerId} nowMs={nowMs} onToggleTodo={onToggleTodo} />;
  if (count === 0) return null;

  const toggle = (id: string) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  const goTo = (i: number) => window.scrollTo({ top: live.current.top + i * live.current.sceneH, behavior: 'smooth' });

  return (
    <div ref={root} className={count <= 1 ? 'day-story is-single' : 'day-story'}
      style={{ '--scene-count': count } as React.CSSProperties} aria-label="Ngày của hai đứa">
      {stages.map((_, i) => <span key={`snap-${i}`} className="ds-snap" style={{ '--i': i } as React.CSSProperties} aria-hidden="true" />)}
      <div ref={stage} className="day-story-stage">
        <div className="ds-nav">
          <nav className="ds-dots" aria-label="Các chặng trong ngày">
            {stages.map((st, i) => (
              <button key={st.id} type="button" className={`ds-dot${st.id === liveStageId ? ' is-live' : ''}`}
                aria-label={`${st.title}, ${vnClock(st.startAt)}`} aria-current={i === active ? 'step' : undefined}
                title={st.id === liveStageId ? 'Hai đứa đang ở đây' : undefined} onClick={() => goTo(i)}>
                <span className="ds-dot-time tabular-nums">{vnClock(st.startAt)}</span>
              </button>
            ))}
          </nav>
          <button type="button" className="tactile-btn ghost ds-whole-day" onClick={() => setWholeDay(true)}>Xem cả ngày</button>
        </div>
        {stages.map((st, i) => {
          const sky = skyPhase(st.startAt);
          const art = resolveArtAsset(world, poseForVibe(st.vibe));
          const state = i === active ? 'current' : i === active + 1 ? 'next' : i < active ? 'past' : 'future';
          // Only the scenes around the current one carry couple and card: a scene change re-renders 3, not all.
          const near = Math.abs(i - active) <= 1;
          return (
            <section key={st.id} className="ds-scene" data-state={state} role="group" aria-label={st.title}
              inert={state !== 'current'}>
              <div className="ds-sky" data-phase={sky.phase}>
                <span className="ds-orb" data-phase={sky.phase} style={{ '--arc': sky.arc } as React.CSSProperties} />
              </div>
              {near && (
                <>
                  <div className="ds-couple">
                    <img src={art.src} width={art.w} height={art.h} alt="" draggable={false} decoding="async" className={`couple-art ds-couple-img${world === 'pixel' ? ' is-pixel' : ''}`} />
                  </div>
                  <div className="ds-card">
                    <StageCard stage={st} index={i} nowMs={nowMs} viewerId={viewerId} dateId={date.id}
                      expanded={Boolean(expanded[st.id])} onToggleExpand={toggle} onToggleTodo={onToggleTodo} />
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
      {wholeDay && (
        <Sheet title="Cả ngày" onClose={() => setWholeDay(false)}>
          <LiveTimeline date={date} viewerId={viewerId} nowMs={nowMs} onToggleTodo={onToggleTodo} />
        </Sheet>
      )}
    </div>
  );
}
