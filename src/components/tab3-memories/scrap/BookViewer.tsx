'use client';

import { Icon } from '@/components/Icon';
import { Portal } from '@/components/Portal';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { worldMotion } from '@/worlds/motion';
import { CoupleArt } from '@/components/CoupleArt';
import type { VolumeObi } from '@/lib/manga-volume';
import { ScrapPage } from '@/types/domain';
import { MangaVolumeCover } from './MangaVolumeCover';
import { ScrapPageView } from './ScrapPageView';
import '../scrapbook-manga.css';

export interface BookPage {
  id: string;
  title: string;
  page: ScrapPage;
}

interface BookViewerProps {
  pages: BookPage[];
  coupleNames: [string, string];
  /** Open straight to this page (0-based among pages); undefined shows the cover. */
  startPage?: number;
  obi?: VolumeObi | null;
  onClose: () => void;
}

/**
 * The whole scrapbook as a book. Each leaf is a two-sided card that rotates around the spine with
 * GSAP; flipped leaves stack on the left, so desktop reads as an open spread and phones as one page.
 */
export function BookViewer({ pages, coupleNames, startPage, obi, onClose }: BookViewerProps) {
  const artStyle = useArtStyle();
  const anime = artStyle === 'anime';
  const leaves = pages.length + 2; // cover + pages + back cover
  const [cur, setCur] = useState(startPage === undefined ? 0 : startPage + 1);
  const [size, setSize] = useState({ w: 360, h: 480, spread: false });
  const leafRefs = useRef<Array<HTMLDivElement | null>>([]);
  const bookRef = useRef<HTMLDivElement | null>(null);
  const busy = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const reduced = useRef(false);

  // Fit a 3:4 page (or a two-page spread on wide screens) inside the viewport.
  useLayoutEffect(() => {
    const fit = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const spread = vw >= 760;
      const maxH = vh - 150;
      let w = Math.min(maxH * 0.75, spread ? (vw - 64) / 2 : vw - 32);
      w = Math.max(220, Math.floor(w));
      setSize({ w, h: Math.round(w / 0.75), spread });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const zFor = useCallback(
    (i: number, flippedCount: number) => (i < flippedCount ? i + 1 : leaves - i + leaves),
    [leaves]
  );

  // Place leaves for the starting page, then play the opening.
  useLayoutEffect(() => {
    reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    leafRefs.current.forEach((el, i) => {
      if (!el) return;
      gsap.set(el, {
        rotationY: i < cur ? -180 : 0,
        zIndex: zFor(i, cur),
        transformOrigin: 'left center',
        autoAlpha: i < cur && window.innerWidth < 760 ? 0 : 1,
      });
    });
    let intro: gsap.core.Tween | null = null;
    if (!reduced.current && bookRef.current) {
      // fromTo with explicit end values: safe if the effect runs twice (React dev re-mounts).
      intro = gsap.fromTo(
        bookRef.current,
        { y: 40, scale: 0.9, autoAlpha: 0 },
        { y: 0, scale: 1, autoAlpha: 1, duration: 0.6, ease: artStyle === 'illustration' ? 'back.out(1.5)' : worldMotion(artStyle, reduced.current).popEase }
      );
    }
    return () => {
      intro?.kill();
      if (bookRef.current) gsap.set(bookRef.current, { clearProps: 'all' });
    };
    // Only on open; later moves animate individually.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flip = useCallback(
    (dir: 1 | -1) => {
      if (busy.current) return;
      const target = cur + dir;
      if (target < 0 || target > leaves - 1) return;
      const idx = dir === 1 ? cur : cur - 1;
      const leaf = leafRefs.current[idx];
      if (!leaf) return;
      busy.current = true;
      const shade = leaf.querySelectorAll('.leaf-shade');
      const d = reduced.current ? 0 : 0.95;
      gsap
        .timeline({
          onComplete: () => {
            busy.current = false;
            leafRefs.current.forEach((el, i) => el && gsap.set(el, { zIndex: zFor(i, target) }));
            if (!size.spread && dir === 1) gsap.set(leaf, { autoAlpha: 0 });
          },
        })
        .set(leaf, { zIndex: leaves * 3, autoAlpha: 1 })
        .to(leaf, { rotationY: dir === 1 ? -180 : 0, duration: d, ease: artStyle === 'illustration' && !reduced.current ? 'power2.inOut' : worldMotion(artStyle, reduced.current).ease }, 0)
        .fromTo(shade, { opacity: 0 }, { opacity: 0.28, duration: d / 2, ease: artStyle === 'illustration' && !reduced.current ? 'power1.in' : worldMotion(artStyle, reduced.current).ease, yoyo: true, repeat: 1 }, 0)
        .to(leaf, { z: 40, duration: d / 2, ease: artStyle === 'illustration' && !reduced.current ? 'power1.out' : worldMotion(artStyle, reduced.current).ease, yoyo: true, repeat: 1 }, 0);
      setCur(target);
    },
    [cur, leaves, zFor, size.spread, artStyle]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') flip(1);
      else if (e.key === 'ArrowLeft') flip(-1);
      else if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [flip, onClose]);

  const label =
    cur === 0 ? 'Bìa' : cur > pages.length ? 'Hết sách' : `Trang ${cur} / ${pages.length}`;

  return (
    <Portal>
    <div className="book-viewer" role="dialog" aria-modal="true" aria-label="Xem cả quyển scrapbook">
      <header className="book-bar">
        <span className="book-count tabular-nums" aria-live="polite">
          {label}
        </span>
        <button type="button" className="sheet-close" onClick={onClose} aria-label="Đóng sách">
          <Icon name="close" size={18} />
        </button>
      </header>

      <div
        className={`book-stage ${size.spread ? 'is-spread' : 'is-single'}`}
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) flip(dx < 0 ? 1 : -1);
        }}
      >
        <div
          ref={bookRef}
          className="book"
          style={{ width: size.spread ? size.w * 2 : size.w, height: size.h, ['--pw' as string]: `${size.w}px` }}
        >
          {size.spread && <div className="book-left-base" />}
          {Array.from({ length: leaves }, (_, i) => (
            <div
              key={i}
              ref={(el) => {
                leafRefs.current[i] = el;
              }}
              className="leaf"
              style={{ width: size.w, height: size.h }}
            >
              <div className="leaf-face front">
                {i === 0 ? (
                  anime ? (
                    <div className="book-cover is-manga-cover">
                      <MangaVolumeCover coupleNames={coupleNames} pageCount={pages.length} obi={obi} />
                    </div>
                  ) : (
                    <div className="book-cover">
                      <span className="book-cover-kicker display-title">Scrapbook</span>
                      <h3 className="display-title book-cover-title">
                        {coupleNames[0]} &amp; {coupleNames[1]}
                      </h3>
                      <CoupleArt art="hug" decorative className="book-cover-art" />
                      <span className="book-cover-meta">{pages.length} trang kỷ niệm</span>
                    </div>
                  )
                ) : i === leaves - 1 ? (
                  <div className="book-end">
                    <CoupleArt art="love" decorative className="book-end-art" />
                    <p className="display-title">Còn nhiều trang nữa đang chờ hai đứa viết tiếp.</p>
                  </div>
                ) : (
                  <ScrapPageView page={pages[i - 1].page} pageNumber={i} />
                )}
                <span className="leaf-shade" />
              </div>
              <div className={`leaf-face back ${i > 0 && i < leaves - 1 ? `paper-${pages[i - 1].page.paper}` : 'is-inside-cover'}`}>
                <span className="leaf-back-mark" aria-hidden="true">
                  ♥
                </span>
                <span className="leaf-shade" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <nav className="book-nav" aria-label="Lật trang">
        <button type="button" className="tactile-btn ghost" onClick={() => flip(-1)} disabled={cur === 0}>
          Trang trước
        </button>
        <button type="button" className="tactile-btn" onClick={() => flip(1)} disabled={cur >= leaves - 1}>
          Lật tiếp
        </button>
      </nav>
    </div>
    </Portal>
  );
}
