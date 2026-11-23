'use client';

import React, { useEffect, useRef, useState, type Ref } from 'react';
import gsap from 'gsap';
import { formatCountdownParts, type ResolvedDateState } from '@/lib/time';
import { pickMoment, type GothicMoment } from '@/lib/gothic-moments';
import { fitGothicNameSize } from '@/lib/gothic-ribbon';
import { GOTHIC_SCENES } from '@/worlds/gothic/world';
import type { DatePlan, PartnerId } from '@/types/domain';
import type { CoverPartners } from '@/components/tab1-current/MangaTitlePage';
import { GothicBanner } from './GothicBanner';
import { Lantern } from './Lantern';
import { Petals, type ShedPetals } from './Petals';
import { RoseRule } from './RoseRule';
import { hasRun } from './once';
import { reducedMotion } from './motion';

export const GOTHIC_JOURNEY_ID = 'gothic-journey';

export const GothicHeroArt = React.memo(function GothicHeroArt({ shed }: { shed?: Ref<ShedPetals> }) {
  return (
    <>
      <div className="hero-art gothic-hero-art">
        <img src={GOTHIC_SCENES.home} alt="" fetchPriority="high" />
        <Lantern />
      </div>
      <div className="gothic-hero-shade" aria-hidden="true" />
      <Petals ref={shed} />
    </>
  );
});

export function GothicHero({
  heroDates, viewerId, nowMs, selected, partners, onBloomKey, hideMoment,
}: {
  heroDates: DatePlan[];
  viewerId: PartnerId;
  nowMs: number;
  selected?: ResolvedDateState;
  partners?: CoverPartners;
  onBloomKey?: (key: string | null) => void;
  hideMoment?: boolean;
}) {
  const [moment, setMoment] = useState<GothicMoment | null>(null);
  const namesRef = useRef<HTMLDivElement>(null);
  const nameA = partners?.partner_a.displayName ?? 'Minthư';
  const nameB = partners?.partner_b.displayName ?? 'Jue';

  useEffect(() => {
    const el = namesRef.current;
    if (!el || typeof window === 'undefined') return;
    let alive = true;
    let lastFitKey = '';
    const fit = () => {
      if (!alive || !el.isConnected) return;
      const available = el.clientWidth;
      const fontsStatus = document.fonts?.status ?? '';
      const key = `${available}|${fontsStatus}`;
      if (key === lastFitKey && available > 0) return;
      lastFitKey = key;

      const prevFontSize = el.style.fontSize;
      const prevWhiteSpace = el.style.whiteSpace;
      el.style.fontSize = '';
      el.style.whiteSpace = 'nowrap';
      const needed = el.scrollWidth;
      if (available > 0 && needed > available + 1) {
        const designPx = parseFloat(getComputedStyle(el).fontSize);
        if (Number.isFinite(designPx) && designPx > 0) {
          const fitted = fitGothicNameSize(designPx, needed, available);
          el.style.fontSize = `${fitted}px`;
          // If even at the 60% floor the text overflows (e.g. 320 px), allow clean wrapping instead of clipping.
          if (el.scrollWidth > el.clientWidth + 1) el.style.whiteSpace = '';
        } else {
          el.style.whiteSpace = '';
        }
      } else {
        el.style.whiteSpace = '';
      }
      if (el.style.fontSize !== prevFontSize || el.style.whiteSpace !== prevWhiteSpace) {
        el.dispatchEvent(new CustomEvent('gothic-names-fit', { bubbles: true }));
      }
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(el.parentElement ?? el);
    if (document.fonts?.status !== 'loaded') {
      void document.fonts?.ready?.then(fit);
    }
    return () => {
      alive = false;
      ro?.disconnect();
    };
  }, [nameA, nameB]);

  useEffect(() => {
    if (hideMoment) {
      if (moment) {
        setMoment(null);
        onBloomKey?.(null);
      }
      return;
    }
    if (moment) return;
    const next = pickMoment(heroDates, viewerId, nowMs, hasRun);
    if (!next) return;
    setMoment(next);
    onBloomKey?.(next.kind === 'stage' ? next.key : null);
  }, [heroDates, viewerId, nowMs, moment, onBloomKey, hideMoment]);

  useEffect(() => () => onBloomKey?.(null), [onBloomKey]);

  let countdown: string | undefined;
  if (selected?.phase === 'before' && !selected.isSecretLocked && Number.isFinite(selected.countdownTargetMs)) {
    const cd = formatCountdownParts(selected.countdownTargetMs, nowMs);
    const days = Number(cd.days), hours = Number(cd.hours), minutes = Number(cd.minutes);
    const time = days ? `${days} ngày${hours ? ` ${hours} giờ` : ''}`
      : hours ? `${hours} giờ${minutes ? ` ${minutes} phút` : ''}`
      : minutes ? `${minutes} phút` : 'chưa đầy một phút';
    countdown = `Còn ${time} trước điệu valse đầu tiên`;
  }

  return (
    <div className="gothic-hero-foot">
      <div ref={namesRef} className="gothic-hero-names">
        {nameA} <span>&amp;</span> {nameB}
      </div>
      <RoseRule className="gothic-sheet-rule" />
      {countdown && <p key={countdown} className="gothic-hero-countdown">{countdown}</p>}
      {selected && (
        <a className="gothic-home-link" href={`#${GOTHIC_JOURNEY_ID}`} onClick={(e) => {
          const journey = document.getElementById(GOTHIC_JOURNEY_ID);
          if (!journey) return;
          e.preventDefault();
          journey.focus({ preventScroll: true });
          const scroller = document.scrollingElement;
          if (reducedMotion() || !scroller) {
            journey.scrollIntoView({ behavior: 'instant' });
          } else {
            const scrollTop = Math.max(0, scroller.scrollTop + journey.getBoundingClientRect().top - 18);
            gsap.to(scroller, { scrollTop, duration: .32, ease: 'power2.out', overwrite: 'auto' });
          }
        }}>Xem hành trình</a>
      )}
      <GothicBanner moment={hideMoment ? null : moment} onDone={() => {
        setMoment(null);
        onBloomKey?.(null);
      }} />
    </div>
  );
}
