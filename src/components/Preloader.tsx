'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MascotPack } from '@/types/domain';

interface PreloaderProps {
  mascotPack: MascotPack;
  ribbonText: string;
  onComplete: () => void;
}

const MASCOT_ICONS: Record<MascotPack, string[]> = {
  elements: ['🌿', '🔥', '💧', '⚡'],
  pets: ['🐱', '🐶', '🐻', '🐰'],
  tarot: ['☀️', '🌙', '⭐', '☁️'],
};

export function Preloader({ mascotPack, ribbonText, onComplete }: PreloaderProps) {
  const [step, setStep] = useState<'enter' | 'toss' | 'done'>('enter');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  function finishNow() {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('cdb-preloader-seen', '1');
    }
    setStep('done');
    onCompleteRef.current();
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const alreadySeen = sessionStorage.getItem('cdb-preloader-seen') === '1';
      if (reduced || alreadySeen) {
        onCompleteRef.current();
        return;
      }
    }

    const t1 = setTimeout(() => setStep('toss'), 1400);
    const t2 = setTimeout(() => {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('cdb-preloader-seen', '1');
      }
      setStep('done');
      onCompleteRef.current();
    }, 2400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (step === 'done') return null;

  const icons = MASCOT_ICONS[mascotPack] || MASCOT_ICONS.elements;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'var(--bg)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        transition: 'opacity 0.45s ease',
        opacity: step === 'toss' ? 0 : 1,
        pointerEvents: step === 'toss' ? 'none' : 'auto',
      }}
    >
      <div
        className="sign"
        style={{
          maxWidth: 380,
          textAlign: 'center',
          transform:
            step === 'toss'
              ? 'translateY(-140px) scale(0.88) rotate(-3deg)'
              : 'translateY(0) scale(1)',
          transition: 'transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        <div className="eye l" />
        <div className="eye r" />
        <div style={{ fontSize: '0.8rem', fontWeight: 800, letterSpacing: '0.1em' }}>
          ✦ WHERE OUR HEARTS ALIGN ✦
        </div>
        <h2 className="display-title" style={{ fontSize: '2.1rem', margin: '10px 0 6px' }}>
          {ribbonText}
        </h2>
        <div className="tabular-nums" style={{ fontWeight: 800, fontSize: '1.1rem' }}>
          ♪ ♫ Đang kéo ruy-băng kỷ niệm... ♫ ♪
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 18,
          marginTop: 28,
          fontSize: '2.5rem',
          transform: step === 'toss' ? 'scale(1.08, 0.86) translateY(-18px)' : 'scale(1)',
          transition: 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        {icons.map((ic, idx) => (
          <span key={idx} role="img" aria-label="mascot">
            {ic}
          </span>
        ))}
      </div>

      <button
        type="button"
        onClick={finishNow}
        className="tactile-btn ghost"
        style={{ marginTop: 24, padding: '8px 16px', fontSize: '0.85rem' }}
      >
        Bỏ qua Intro →
      </button>
    </div>
  );
}
