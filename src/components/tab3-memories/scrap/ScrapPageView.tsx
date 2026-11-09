'use client';

import React from 'react';
import { COUPLE_ART, CoupleArt, CoupleArtKey } from '@/components/CoupleArt';
import { Doodle } from './Doodle';
import { ScrapItem, ScrapPage } from '@/types/domain';

interface ScrapPageViewProps {
  page: ScrapPage;
  /** Edit mode wiring; omitted for read-only renders (thumbnails, the flip book). */
  selectedId?: string | null;
  onItemPointerDown?: (item: ScrapItem, e: React.PointerEvent<HTMLDivElement>) => void;
  renderHandles?: (item: ScrapItem) => React.ReactNode;
  className?: string;
  pageNumber?: number;
}

/**
 * One scrapbook page. Everything is placed in % of the page and text is sized in container
 * units, so the same page looks identical as a thumbnail, in the editor and in the book.
 */
export function ScrapPageView({ page, selectedId, onItemPointerDown, renderHandles, className, pageNumber }: ScrapPageViewProps) {
  const items = [...page.items].sort((a, b) => a.z - b.z);
  return (
    <div className={`scrap-page paper-${page.paper} ${className || ''}`}>
      {items.map((it) => (
        <div
          key={it.id}
          className={`scrap-item kind-${it.kind} ${selectedId === it.id ? 'is-selected' : ''}`}
          style={{
            left: `${it.x}%`,
            top: `${it.y}%`,
            width: `${it.w}%`,
            transform: `translate(-50%, -50%) rotate(${it.rot}deg)`,
            zIndex: it.z,
            ['--w' as string]: it.w,
            color: it.kind === 'text' ? it.color || undefined : undefined,
          }}
          onPointerDown={onItemPointerDown ? (e) => onItemPointerDown(it, e) : undefined}
        >
          <ScrapItemBody item={it} />
          {selectedId === it.id && renderHandles?.(it)}
        </div>
      ))}
      {pageNumber !== undefined && <span className="scrap-folio">{pageNumber}</span>}
    </div>
  );
}

function ScrapItemBody({ item }: { item: ScrapItem }) {
  switch (item.kind) {
    case 'photo':
      return (
        <span className="scrap-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.src} alt="" draggable={false} />
        </span>
      );
    case 'sticker': {
      const art = COUPLE_ART[item.src as CoupleArtKey];
      if (!art) return null;
      // eslint-disable-next-line @next/next/no-img-element
      return <CoupleArt className="scrap-sticker" art={item.src as CoupleArtKey} decorative />;
    }
    case 'doodle':
      return (
        <span className="scrap-doodle">
          <Doodle name={item.src || 'heart'} color={item.color} />
        </span>
      );
    default:
      return <p className={`scrap-text font-${item.font || 'hand'}`}>{item.text}</p>;
  }
}
