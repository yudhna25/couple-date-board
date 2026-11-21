'use client';

import React, { useEffect, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import { Portal } from '@/components/Portal';
import type { GothicMoment } from '@/lib/gothic-moments';
import { inkIn, reducedMotion } from './motion';
import { hasRun, markRun } from './once';
import { gothicSound } from './sound';

export function GothicBanner({ moment, onDone }: { moment: GothicMoment | null; onDone(): void }) {
  return (
    <Portal>
      <div role="status" aria-live="polite" aria-atomic="true">
        {moment && <MomentStrip key={moment.key} moment={moment} onDone={onDone} />}
      </div>
    </Portal>
  );
}

function MomentStrip({ moment, onDone }: { moment: GothicMoment; onDone(): void }) {
  const [phase, setPhase] = useState<'pending' | 'shown' | 'leaving' | 'done'>('pending');
  const claimed = useRef(false);
  const subtitle = useRef<HTMLElement>(null);
  const done = useRef(onDone);

  useEffect(() => { done.current = onDone; }, [onDone]);

  useEffect(() => {
    if (claimed.current) return;
    claimed.current = true;
    if (hasRun(moment.key)) {
      done.current();
      return;
    }
    markRun(moment.key);
    gothicSound.play('banner');
    setPhase('shown');
  }, [moment.key]);

  useEffect(() => {
    if (phase !== 'shown') return;
    const sub = subtitle.current;
    const still = reducedMotion();
    const reveal = still ? undefined : window.setTimeout(() => { if (sub) void inkIn(sub, 0.7); }, 550);
    const hold = window.setTimeout(() => setPhase('leaving'), still ? 3000 : 4400);
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(hold);
      // Keep the subtitle's current opacity during the strip's exit.
      if (sub) gsap.killTweensOf(sub);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    function finish() {
      setPhase('done');
      done.current();
    }
    if (reducedMotion()) {
      finish();
      return;
    }
    const exit = window.setTimeout(finish, 200);
    return () => window.clearTimeout(exit);
  }, [phase]);

  if (phase === 'pending' || phase === 'done') return null;

  return (
    <div className="gothic-banner" data-leaving={phase === 'leaving' || undefined}>
      <span className="gothic-banner-rule" aria-hidden="true" />
      <button type="button" onClick={() => setPhase('leaving')}>
        <span className="gothic-banner-title">
          {moment.main.split(' ').map((word, index) => (
            <span key={index} style={{ '--gothic-word': index } as CSSProperties}>{word}{' '}</span>
          ))}
        </span>
        <small ref={subtitle}>{moment.sub}</small>
        <span className="gothic-sr-only">Đóng thông báo</span>
      </button>
      <span className="gothic-banner-rule" aria-hidden="true" />
    </div>
  );
}
