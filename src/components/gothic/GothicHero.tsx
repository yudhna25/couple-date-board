'use client';

import React, { useEffect, useState, type Ref } from 'react';
import gsap from 'gsap';
import { formatCountdownParts, type ResolvedDateState } from '@/lib/time';
import { pickMoment, type GothicMoment } from '@/lib/gothic-moments';
import { GOTHIC_SCENES } from '@/worlds/gothic/world';
import type { DatePlan, PartnerId } from '@/types/domain';
import type { CoverPartners } from '@/components/tab1-current/MangaTitlePage';
import { GothicBanner } from './GothicBanner';
import { Lantern } from './Lantern';
import { Petals, type ShedPetals } from './Petals';
import { Rose } from './Rose';
import { hasRun } from './once';
import { reducedMotion } from './motion';

export const GOTHIC_JOURNEY_ID = 'gothic-journey';

export function GothicHeroArt({ shed }: { shed?: Ref<ShedPetals> }) {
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
}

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
      <div className="gothic-hero-names">
        {partners?.partner_a.displayName ?? 'Minthư'} <span>&amp;</span> {partners?.partner_b.displayName ?? 'Jue'}
      </div>
      <div className="gothic-sheet-rule" aria-hidden="true"><Rose state="open" stem={false} /></div>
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
