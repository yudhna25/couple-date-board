'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CoupleArt } from '@/components/CoupleArt';
import { MascotPack } from '@/types/domain';

interface PreloaderProps {
  /** Kept for API compatibility; the intro now stars Minthư & Jue instead of mascot emoji. */
  mascotPack?: MascotPack;
  ribbonText: string;
  onComplete: () => void;
}

const LEAVE_AT_MS = 2100;
const DONE_AT_MS = 2650;

/**
 * Intro: the sign drops in on its strings, the ribbon draws itself across, the couple flies in,
 * then everything lifts away to reveal the board. Plays once per browser session.
 */
export function Preloader({ ribbonText, onComplete }: PreloaderProps) {
  const [phase, setPhase] = useState<'play' | 'leave' | 'done'>('play');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  function remember() {
    try {
      sessionStorage.setItem('cdb-preloader-seen', '1');
    } catch {
      // Private mode: the intro may simply play again next visit.
    }
  }

  function finishNow() {
    remember();
    setPhase('done');
    onCompleteRef.current();
  }

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('cdb-preloader-seen') === '1';
    } catch {
      seen = false;
    }
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('done');
      onCompleteRef.current();
      return;
    }
    const t1 = setTimeout(() => setPhase('leave'), LEAVE_AT_MS);
    const t2 = setTimeout(() => {
      remember();
      setPhase('done');
      onCompleteRef.current();
    }, DONE_AT_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === 'done') return null;

  const line = Array.from({ length: 4 }, () => ribbonText.trim()).join('   ✦   ');

  return (
    <div className={`intro ${phase === 'leave' ? 'is-leaving' : ''}`} role="status" aria-label="Đang mở bảng hẹn">
      <svg className="intro-ribbon" viewBox="0 0 1200 400" preserveAspectRatio="none" aria-hidden="true">
        <path id="intro-ribbon-path" d="M-60,330 C260,250 420,360 640,220 S1000,120 1260,90" className="intro-ribbon-outline" />
        <path d="M-60,330 C260,250 420,360 640,220 S1000,120 1260,90" className="intro-ribbon-body" />
        <text className="ribbon-text" dy="8">
          <textPath href="#intro-ribbon-path" startOffset="0">
            {line}
          </textPath>
        </text>
      </svg>

      <div className="intro-hang">
        <span className="intro-string l" aria-hidden="true" />
        <span className="intro-string r" aria-hidden="true" />
        <div className="sign intro-sign">
          <div className="eye l" />
          <div className="eye r" />
          <div className="intro-title display-title">Bảng hẹn đôi mình</div>
        </div>
      </div>

      <CoupleArt art="hug" decorative className="intro-couple" />

      <button type="button" onClick={finishNow} className="tactile-btn ghost intro-skip">
        Bỏ qua
      </button>
    </div>
  );
}
