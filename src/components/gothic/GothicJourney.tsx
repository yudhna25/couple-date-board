'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import { gothicDateParts, roseCount, stageLore, toRoman } from '@/lib/gothic-lore';
import { formatVnTime, getFirstStageStartMs } from '@/lib/time';
import type { DateStage } from '@/types/domain';
import { GOTHIC_SCENES } from '@/worlds/gothic/world';
import type { LiveTimelineProps } from '@/components/tab1-current/LiveTimeline';
import { GOTHIC_JOURNEY_ID } from './GothicHero';
import { Rose, type RoseState } from './Rose';
import { bloom, buzz, drawIn, petalBurst, reducedMotion } from './motion';
import { hasRun, markRun } from './once';
import { gothicSound } from './sound';
import { circ, thornPath, wave } from './thorns';

const tickRing = thornPath(circ(12, 12, 9), { steps: 36, every: 6, start: 1, len: 2.6 });
const branch = thornPath(wave([6, 0], [6, 24], 1, 1), { steps: 24, every: 7, start: 3, len: 4 });
const seenJourneys = new Set<string>();
let journeyHydrated = false;

type JourneyProps = LiveTimelineProps & { stages: DateStage[] };

function stopState(stage: DateStage, nowMs: number): RoseState {
  if (nowMs >= Date.parse(stage.endAt)) return 'open';
  return nowMs >= Date.parse(stage.startAt) && nowMs < Date.parse(stage.endAt) ? 'now' : 'bud';
}

export function GothicJourney({ date, stages, viewerId, nowMs, onToggleTodo, gothicBloomKey }: JourneyProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  // Render full list on SSR / initial hydration; on client tab remounts, defer the below-the-fold
  // rose/branch DOM until the journey approaches the viewport or receives focus ("Xem hành trình").
  const [stopsMounted, setStopsMounted] = useState(() => !journeyHydrated || stages.length === 0);
  const calendar = gothicDateParts(getFirstStageStartMs(date));
  const completed = stages.filter(stage => stopState(stage, nowMs) === 'open').length;

  useEffect(() => {
    journeyHydrated = true;
    if (stopsMounted) return;
    const target = list.current ?? sectionRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      setStopsMounted(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        setStopsMounted(true);
      },
      { rootMargin: '200px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [stopsMounted]);

  useEffect(() => {
    const el = list.current;
    if (!el || !stopsMounted || seenJourneys.has(date.id)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      seenJourneys.add(date.id);
      if (reducedMotion()) return;
      const paths = el.querySelectorAll<SVGPathElement>('.gothic-branch-reveal');
      paths.forEach((path, i) => { void drawIn(path, .54, .36 * i / paths.length); });
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      for (const path of el.querySelectorAll<SVGPathElement>('.gothic-branch-reveal')) gsap.killTweensOf(path);
    };
  }, [date.id, stopsMounted]);

  return (
    <section
      ref={sectionRef}
      id={GOTHIC_JOURNEY_ID}
      className="gothic-journey"
      tabIndex={-1}
      aria-label="Hành trình hôm nay"
      onFocus={() => { if (!stopsMounted) setStopsMounted(true); }}
    >
      <div className="gothic-journey-head">
        <img src={GOTHIC_SCENES.journey} alt="" loading="lazy" />
        {calendar && <div className="gothic-journey-day"><b>{calendar.day}</b><small>{calendar.weekday}</small></div>}
      </div>
      <header className="gothic-journey-title">
        <h2>Hành trình hôm nay</h2>
        <p>{roseCount(stages.length, completed)}</p>
        {!stages.length && <p>{date.title}</p>}
      </header>
      <ol className="gothic-stops" ref={list} style={!stopsMounted && stages.length ? { minHeight: stages.length * 140 } : undefined}>
        {stopsMounted && stages.map((stage, index) => {
          const state = stopState(stage, nowMs);
          const minutes = state === 'now' ? Math.ceil((Date.parse(stage.endAt) - nowMs) / 60_000) : 0;
          return (
            <GothicStop key={stage.id} stage={stage} index={index} state={state} minutes={minutes}
              viewerId={viewerId} onToggleTodo={onToggleTodo} dateId={date.id} gothicBloomKey={gothicBloomKey} />
          );
        })}
      </ol>
    </section>
  );
}

type StopProps = Pick<LiveTimelineProps, 'viewerId' | 'onToggleTodo' | 'gothicBloomKey'> & {
  stage: DateStage;
  index: number;
  dateId: string;
  state: RoseState;
  minutes: number;
};

const GothicStop = React.memo(function GothicStop({ stage, index, state, minutes, viewerId, onToggleTodo, dateId, gothicBloomKey }: StopProps) {
  const [expanded, setExpanded] = useState(false);
  const [inView, setInView] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const id = useId();
  const live = state === 'now';
  const start = Date.parse(stage.startAt);
  const end = Date.parse(stage.endAt);
  const clipBottom = state === 'open' ? '0%' : live ? '50%' : '100%';

  useEffect(() => {
    if (!live) return;
    const el = row.current!;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [live]);

  useEffect(() => {
    if (state !== 'open' || gothicBloomKey !== `stage:${stage.id}`) return;
    const key = `bloom:${stage.id}`;
    if (hasRun(key)) return;
    const rose = row.current!.querySelector<SVGSVGElement>('.gothic-stop-rose')!;
    markRun(key);
    gothicSound.play('bloom');
    buzz(20);
    if (reducedMotion()) return;
    rose.dataset.state = 'bud';
    void bloom(rose);
    const rect = rose.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) {
      void petalBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, { n: 4, heart: false, power: .45 });
    }
  }, [state, stage.id, gothicBloomKey]);

  return (
    <li ref={row} className="gothic-stop" data-state={state} data-expanded={expanded || undefined} data-in-view={live && inView || undefined}>
      <span className="gothic-stop-band" aria-hidden="true" />
      <div className="gothic-stop-mark" aria-hidden="true">
        <Rose state={state} className="gothic-stop-rose" stem={false} />
        <svg className="gothic-branch" width="14" height="100%">
          <defs>
            <pattern id={`${id}-thorn`} width="14" height="24" patternUnits="userSpaceOnUse">
              <path d={branch} className="gothic-branch-stem" />
            </pattern>
            <pattern id={`${id}-thorn-dim`} width="14" height="24" patternUnits="userSpaceOnUse">
              <path d={branch} className="gothic-branch-stem" strokeDasharray="2 2" />
            </pattern>
            <mask id={`${id}-draw`} maskContentUnits="objectBoundingBox">
              <path className="gothic-branch-reveal" d="M.5 0v1" stroke="white" strokeWidth="1" />
            </mask>
          </defs>
          <g mask={`url(#${id}-draw)`}>
            <rect width="14" height="100%" fill={`url(#${id}-thorn-dim)`} className="gothic-branch-dim" />
            <rect width="14" height="100%" fill={`url(#${id}-thorn)`} className="gothic-branch-lit" style={{ clipPath: `inset(0 0 ${clipBottom} 0)` }} />
          </g>
        </svg>
      </div>
      <div className="gothic-stop-body">
        {live && (
          <>
            <p className="gothic-stop-here"><span>Hai đứa đang ở đây</span><small>Còn {minutes} phút</small></p>
            <img className="gothic-stop-vibe" src={GOTHIC_SCENES.vibe[stage.vibe] ?? GOTHIC_SCENES.vibe.main} alt="" loading="lazy" />
          </>
        )}
        <h3>
          <button className="gothic-stop-opener" type="button" aria-expanded={expanded}
            aria-controls={`${id}-details`} onClick={() => setExpanded(!expanded)}>
            <span className="gothic-stop-time">
              {toRoman(index + 1)} · {Number.isFinite(start) && Number.isFinite(end) && start < end
                ? `${formatVnTime(stage.startAt)} – ${formatVnTime(stage.endAt)}` : 'Chưa rõ giờ'}
            </span>
            <span className="gothic-stop-name">{stage.title}</span>
            {!live && <span className="gothic-sr-only"> {state === 'open' ? 'Đã xong' : 'Sắp tới'}</span>}
          </button>
        </h3>
        {stage.locationName && <span className="gothic-stop-location">{stage.locationName}</span>}
        {stage.mapUrl && <a className="gothic-home-link" href={stage.mapUrl} target="_blank" rel="noreferrer">Mở bản đồ</a>}
        {stage.dresscode && <p>Dresscode: {stage.dresscode}</p>}
        <p className="gothic-stop-lore">{stageLore(stage)}</p>
        <div id={`${id}-details`} className="gothic-stop-details" inert={!expanded}>
          <div>
            {stage.todos?.length ? (
              <ul>
                {stage.todos.map((todo, todoIndex) => (
                  <li key={todo.id}>
                    <label className="gothic-stop-todo">
                      <input type="checkbox" checked={viewerId === 'partner_a' ? todo.doneByA : todo.doneByB}
                        onChange={() => {
                          gothicSound.play('tick', todoIndex);
                          buzz(10);
                          onToggleTodo(dateId, stage.id, todo.id);
                        }} />
                      <span className="gothic-tick" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path d={tickRing} /></svg>
                        <Rose state="bud" stem={false} />
                      </span>
                      <span className="gothic-stop-task">{todo.text}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : <p>Chưa có việc cần làm cho chặng này.</p>}
          </div>
        </div>
      </div>
    </li>
  );
});
