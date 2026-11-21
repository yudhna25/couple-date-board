'use client';

import React from 'react';
import { reducedMotion } from './motion';
import { Rose } from './Rose';
import { thornPath, wave } from './thorns';

const filigree = [
  thornPath(wave([4, 7], [96, 7], 1.6, 2.5), { steps: 55, every: 5, len: 2.2 }),
  thornPath(wave([4, 7], [96, 7], 1.6, 2.5, 1.7), { steps: 55, every: 5, len: 2.2 }),
];

function tilt(event: React.PointerEvent<HTMLButtonElement>) {
  if (!event.isPrimary) return;
  const mouse = event.pointerType === 'mouse';
  if (!mouse && event.type === 'pointerdown') event.currentTarget.setAttribute('data-held', '');
  if (reducedMotion()) return;
  if (mouse && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (!mouse && !event.buttons && event.type !== 'pointerdown') return;

  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const x = 2 * (event.clientX - rect.left) / rect.width - 1;
  const y = 2 * (event.clientY - rect.top) / rect.height - 1;
  const scale = 6 / Math.max(1, Math.hypot(x, y));
  button.style.setProperty('--gothic-cover-y', `${x * scale}deg`);
  button.style.setProperty('--gothic-cover-x', `${-y * scale}deg`);
}

function resetTilt(event: React.PointerEvent<HTMLButtonElement>) {
  event.currentTarget.removeAttribute('data-held');
  event.currentTarget.style.removeProperty('--gothic-cover-x');
  event.currentTarget.style.removeProperty('--gothic-cover-y');
}

export function GothicBookCover({ coupleNames, pageCount, onOpen }: {
  coupleNames: [string, string];
  pageCount: number;
  onOpen(): void;
}) {
  return (
    <button type="button" className="gothic-cover" aria-label="Mở sách từ bìa" onClick={onOpen}
      onPointerMove={tilt} onPointerDown={tilt} onPointerLeave={resetTilt} onPointerCancel={resetTilt} onLostPointerCapture={resetTilt}
      onPointerUp={(event) => { if (event.pointerType !== 'mouse') resetTilt(event); }}>
      <span className="gothic-cover-tilt">
        <span className="gothic-cover-ornament" aria-hidden="true">
          <svg viewBox="0 0 100 14"><path d={filigree[0]} /></svg>
          <Rose state="open" stem={false} />
        </span>
        <span className="gothic-cover-title">
          <span>{coupleNames[0]}</span><span>&amp;</span><span>{coupleNames[1]}</span>
        </span>
        <span className="gothic-cover-count">{pageCount} trang kỷ niệm</span>
        <span className="gothic-cover-ornament" aria-hidden="true">
          <svg viewBox="0 0 100 14"><path d={filigree[1]} /></svg>
          <Rose state="bud" stem={false} />
        </span>
        <span className="gothic-cover-sheen" aria-hidden="true" />
      </span>
    </button>
  );
}
