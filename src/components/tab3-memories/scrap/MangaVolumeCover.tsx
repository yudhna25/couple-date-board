'use client';

import React from 'react';
import { CoupleArt } from '@/components/CoupleArt';
import { MangaInk } from '@/components/manga/MangaInk';
import type { VolumeObi } from '@/lib/manga-volume';

interface MangaVolumeCoverProps {
  coupleNames: [string, string];
  pageCount: number;
  obi?: VolumeObi | null;
}

/** Printed 単行本 cover shared by the Scrapbook shelf card and the open BookViewer front cover. */
export function MangaVolumeCover({ coupleNames, pageCount, obi }: MangaVolumeCoverProps) {
  return (
    <>
      <MangaInk
        kind="focus"
        seed={8}
        options={{ cx: 0.5, cy: 0.55, rx: 0.42, ry: 0.3, n: 220, wmin: 1, wmax: 4, jit: 0.4 }}
      />
      <CoupleArt art="hug" decorative className="manga-vol-art" style={{ objectFit: 'cover' }} />
      <span className="manga-vol-logo" aria-hidden="true">
        Date<span>♥</span>Board
      </span>
      <span className="manga-vol-auth">
        <span className="visually-hidden">Tác giả: </span>
        <span aria-hidden="true" lang="ja">作・</span>
        {coupleNames[0]} × {coupleNames[1]}
      </span>
      <span className="manga-vol-num">
        <span className="visually-hidden">Tập {obi?.volumeNumber ?? 1} · {pageCount} trang kỷ niệm</span>
        <span aria-hidden="true">{obi?.volumeNumber ?? 1}</span>
      </span>
      <div className="manga-vol-obi">
        {obi ? (
          <>
            <b>“{obi.quote}”</b>
            <small>{obi.caption}</small>
            <i aria-hidden="true" lang="ja">{obi.jpLabel}</i>
          </>
        ) : (
          <>
            <b>{coupleNames[0]} × {coupleNames[1]}</b>
            <small>{pageCount} trang kỷ niệm</small>
            <i aria-hidden="true" lang="ja">{`全${pageCount}話収録`}</i>
          </>
        )}
      </div>
    </>
  );
}
