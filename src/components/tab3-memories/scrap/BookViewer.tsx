'use client';

import { Icon } from '@/components/Icon';
import { Portal } from '@/components/Portal';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { worldMotion } from '@/worlds/motion';
import { CoupleArt } from '@/components/CoupleArt';
import { GothicBookCover } from '@/components/gothic/GothicBookCover';
import { Rose } from '@/components/gothic/Rose';
import { gothicEase, reducedMotion } from '@/components/gothic/motion';
import { gothicSound } from '@/components/gothic/sound';
import { burstHearts } from '@/lib/hearts';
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
  openOnMount?: boolean;
  onClose: () => void;
}

/**
 * The whole scrapbook as a book. Each leaf is a two-sided card that rotates around the spine with
 * GSAP; flipped leaves stack on the left, so desktop reads as an open spread and phones as one page.
 */
export function BookViewer({ pages, coupleNames, startPage, obi, openOnMount, onClose }: BookViewerProps) {
  const artStyle = useArtStyle();
  const anime = artStyle === 'anime';
  const gothic = artStyle === 'gothic';
  const leaves = pages.length + 2; // cover + pages + back cover
  const [cur, setCur] = useState(startPage === undefined ? 0 : startPage + 1);
  const [size, setSize] = useState({ w: 360, h: 480, spread: false });
  const leafRefs = useRef<Array<HTMLDivElement | null>>([]);
  const bookRef = useRef<HTMLDivElement | null>(null);
  const busy = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const reduced = useRef(false);
  const turning = useRef<gsap.core.Timeline | null>(null);
  const lastTap = useRef<{ x: number; y: number; at: number } | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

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
    reduced.current = gothic ? reducedMotion() : window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    const opener = gothic ? document.activeElement as HTMLElement | null : null;
    const openingSound = gothic && startPage !== undefined
      ? requestAnimationFrame(() => gothicSound.play('bookOpen')) : undefined;
    if (gothic) {
      closeButton.current?.focus({ preventScroll: true });
      if (!reduced.current && startPage !== undefined) {
        const shade = leafRefs.current[cur]?.querySelector('.leaf-face.front .leaf-shade');
        if (shade) intro = gsap.fromTo(shade, { opacity: .85 }, { opacity: 0, duration: .35, ease: gothicEase() });
      }
    } else if (!reduced.current && bookRef.current) {
      // fromTo with explicit end values: safe if the effect runs twice (React dev re-mounts).
      intro = gsap.fromTo(
        bookRef.current,
        { y: 40, scale: 0.9, autoAlpha: 0 },
        { y: 0, scale: 1, autoAlpha: 1, duration: 0.6, ease: artStyle === 'illustration' ? 'back.out(1.5)' : worldMotion(artStyle, reduced.current).popEase }
      );
    }
    return () => {
      intro?.kill();
      turning.current?.kill();
      if (openingSound !== undefined) cancelAnimationFrame(openingSound);
      opener?.focus({ preventScroll: true });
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
      if (gothic) {
        gothicSound.play(cur === 0 ? 'bookOpen' : 'page');
        if (cur === 0 && leaf.contains(document.activeElement)) {
          (target < leaves - 1 ? nextButton.current : closeButton.current)?.focus({ preventScroll: true });
        }
        if (reducedMotion()) {
          gsap.set(leaf, { rotationY: dir === 1 ? -180 : 0, autoAlpha: dir === 1 && !size.spread ? 0 : 1 });
          leafRefs.current.forEach((el, i) => el && gsap.set(el, { zIndex: zFor(i, target) }));
          setCur(target);
          return;
        }
        leaf.dataset.gothicTurning = '';
      }
      busy.current = true;
      const shade = leaf.querySelectorAll('.leaf-shade');
      // Gothic keeps the approved mock's heavy book: the cover opens in 1.1 s, a page turns in 0.8 s.
      // (The 350 ms cap covers daily actions such as tabs, ticks and sheets, not turning a page.)
      const d = gothic ? (cur === 0 ? 1.1 : 0.8) : reduced.current ? 0 : 0.95;
      const ease = gothic ? gothicEase() : worldMotion(artStyle, reduced.current).ease;
      const flipLeaf = gsap
        .timeline({
          onComplete: () => {
            busy.current = false;
            if (gothic) delete leaf.dataset.gothicTurning;
            leafRefs.current.forEach((el, i) => el && gsap.set(el, { zIndex: zFor(i, target) }));
            if (!size.spread && dir === 1) gsap.set(leaf, { autoAlpha: 0 });
          },
        })
        .set(leaf, { zIndex: leaves * 3, autoAlpha: 1 })
        .to(leaf, { rotationY: dir === 1 ? -180 : 0, duration: d, ease: artStyle === 'illustration' && !reduced.current ? 'power2.inOut' : ease }, 0)
        .fromTo(shade, { opacity: 0 }, { opacity: gothic ? 0.85 : 0.28, duration: d / 2, ease: artStyle === 'illustration' && !reduced.current ? 'power1.in' : ease, yoyo: true, repeat: 1 }, 0)
        .to(leaf, { z: gothic ? 16 : 40, duration: d / 2, ease: artStyle === 'illustration' && !reduced.current ? 'power1.out' : ease, yoyo: true, repeat: 1 }, 0);
      if (gothic) {
        turning.current = flipLeaf;
        const firstPageShade = cur === 0 ? leafRefs.current[1]?.querySelector('.leaf-face.front .leaf-shade') : null;
        if (firstPageShade) flipLeaf.fromTo(firstPageShade, { opacity: .9 }, { opacity: 0, duration: .29, ease }, .06);
      }
      setCur(target);
    },
    [cur, leaves, zFor, size.spread, artStyle, gothic]
  );

  const openFromCover = useRef(flip);
  openFromCover.current = flip;
  useEffect(() => {
    if (!gothic || !openOnMount || startPage !== undefined) return;
    const frame = requestAnimationFrame(() => openFromCover.current(1));
    return () => cancelAnimationFrame(frame);
  }, [gothic, openOnMount, startPage]);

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
        <button type="button" className="sheet-close" ref={gothic ? closeButton : undefined} onClick={onClose} aria-label="Đóng sách">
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
          const dy = e.clientY - s.y;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
            lastTap.current = null;
            flip(dx < 0 ? 1 : -1);
          } else if (gothic && e.isPrimary && e.button === 0 && Math.hypot(dx, dy) < 14
              && e.target instanceof Element && e.target.closest('.scrap-page')) {
            const now = performance.now();
            const last = lastTap.current;
            if (last && now - last.at < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
              gothicSound.play('dbl');
              void burstHearts(e.clientX, e.clientY, 14);
              lastTap.current = null;
            } else {
              lastTap.current = { x: e.clientX, y: e.clientY, at: now };
            }
          }
        }}
        onPointerCancel={gothic ? () => { swipe.current = null; lastTap.current = null; } : undefined}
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
                  gothic ? (
                    <div className="gothic-leaf-cover" inert={cur !== 0}>
                      <GothicBookCover coupleNames={coupleNames} pageCount={pages.length} onOpen={() => flip(1)} />
                    </div>
                  ) : anime ? (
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
                    {gothic ? <Rose state="open" className="gothic-book-end-rose" /> : (
                      <CoupleArt art="love" decorative className="book-end-art" />
                    )}
                    <p className="display-title">Còn nhiều trang nữa đang chờ hai đứa viết tiếp.</p>
                  </div>
                ) : (
                  <ScrapPageView page={pages[i - 1].page} pageNumber={i} />
                )}
                <span className="leaf-shade" />
              </div>
              <div className={`leaf-face back ${i > 0 && i < leaves - 1 ? `paper-${pages[i - 1].page.paper}` : 'is-inside-cover'}`}>
                {gothic ? <Rose state="bud" stem={false} className="gothic-book-back-rose" /> : (
                  <span className="leaf-back-mark" aria-hidden="true">
                    ♥
                  </span>
                )}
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
        <button type="button" className={gothic ? 'tactile-btn ghost' : 'tactile-btn'} ref={gothic ? nextButton : undefined} onClick={() => flip(1)} disabled={cur >= leaves - 1}>
          Lật tiếp
        </button>
      </nav>
    </div>
    </Portal>
  );
}
