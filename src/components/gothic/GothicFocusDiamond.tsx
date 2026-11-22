'use client';

import React, { useEffect, useRef } from 'react';
import { useArtStyle } from '@/components/ArtWorldProvider';

export interface DiamondPos {
  visible: boolean;
  x: number;
  y: number;
}

export function resolveFocusRingTarget(el: Element): Element {
  if (el.tagName === 'INPUT') {
    const next = el.nextElementSibling;
    if (next && next.classList?.contains('gothic-tick')) return next;
    const isHidden = el.classList?.contains('visually-hidden') || (() => {
      const r = el.getBoundingClientRect?.();
      return !!r && r.width <= 2 && r.height <= 2;
    })();
    if (isHidden) {
      const label = el.closest?.('label');
      if (label) return label;
    }
  }
  return el;
}

export function computeFocusDiamondPos(
  rect: Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>,
  outline: { outlineWidth: number; outlineOffset: number },
  viewport: { vw: number; vh: number },
): DiamondPos {
  if (rect.width < 2 || rect.height < 2) return { visible: false, x: 0, y: 0 };
  if (rect.bottom <= 0 || rect.top >= viewport.vh || rect.right <= 0 || rect.left >= viewport.vw) {
    return { visible: false, x: 0, y: 0 };
  }
  const width = Number.isFinite(outline.outlineWidth) && outline.outlineWidth > 0 ? outline.outlineWidth : 2;
  const offset = Number.isFinite(outline.outlineOffset) ? outline.outlineOffset : 0;
  const rawX = rect.left - offset - width / 2;
  const rawY = rect.top - offset - width / 2;
  const x = Math.round(Math.max(5, Math.min(viewport.vw - 5, rawX)));
  const y = Math.round(Math.max(5, Math.min(viewport.vh - 5, rawY)));
  return { visible: true, x, y };
}

function isClippedOutByScrollParent(target: Element, x: number, y: number): boolean {
  let parent = target.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const cs = getComputedStyle(parent);
    if (/(auto|scroll|hidden|clip)/.test(cs.overflowY) || /(auto|scroll|hidden|clip)/.test(cs.overflowX)) {
      const pr = parent.getBoundingClientRect();
      if (y < pr.top - 6 || y > pr.bottom + 6 || x < pr.left - 6 || x > pr.right + 6) return true;
    }
    parent = parent.parentElement;
  }
  return false;
}

function matchesFocusVisible(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return false;
  }
}

export function GothicFocusDiamond() {
  const gothic = useArtStyle() === 'gothic';
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!gothic) return;
    const dot = ref.current;
    if (!dot) return;

    let rafId = 0;

    const hide = () => {
      dot.hidden = true;
    };

    const sync = (candidate?: Element | null) => {
      if (document.documentElement.dataset.artStyle !== 'gothic') {
        hide();
        return;
      }
      const active = candidate ?? document.activeElement;
      if (!active || active === document.body || active === document.documentElement) {
        hide();
        return;
      }
      if (!matchesFocusVisible(active)) {
        hide();
        return;
      }
      const target = resolveFocusRingTarget(active);
      const rect = target.getBoundingClientRect();
      const cs = getComputedStyle(target);
      const pos = computeFocusDiamondPos(
        rect,
        {
          outlineWidth: parseFloat(cs.outlineWidth) || 2,
          outlineOffset: parseFloat(cs.outlineOffset) || 0,
        },
        { vw: window.innerWidth, vh: window.innerHeight },
      );
      if (!pos.visible || isClippedOutByScrollParent(target, pos.x, pos.y)) {
        hide();
        return;
      }
      dot.style.left = `${pos.x}px`;
      dot.style.top = `${pos.y}px`;
      dot.hidden = false;
    };

    const scheduleSync = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        sync();
      });
    };

    const onFocusIn = (e: FocusEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      sync(el);
      // Reposition after any smooth/instant scrollIntoView settles on the next frame.
      scheduleSync();
    };
    const onFocusOut = () => {
      hide();
    };
    const onScrollOrResize = () => {
      if (!dot.hidden || document.activeElement !== document.body) {
        scheduleSync();
      }
    };
    const onPointerDown = () => {
      scheduleSync();
    };

    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    document.addEventListener('pointerdown', onPointerDown, true);
    sync();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      document.removeEventListener('pointerdown', onPointerDown, true);
      hide();
    };
  }, [gothic]);

  if (!gothic) return null;
  return <span ref={ref} className="gothic-focus-diamond" aria-hidden="true" hidden />;
}
