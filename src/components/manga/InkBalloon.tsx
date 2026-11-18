import React, { type CSSProperties, type ReactNode } from 'react';
import { MangaInk, type MangaInkProps } from './MangaInk';
import styles from './manga.module.css';

type BalloonEffect = Extract<MangaInkProps, { kind: 'round' | 'cloud' | 'burst' }>;
type InkBalloonProps = BalloonEffect & { children: ReactNode };

/** Its contents determine the box size and stay readable over the decorative outline. */
export function InkBalloon({ children, className, style, ...effect }: InkBalloonProps) {
  return (
    <div className={[styles.balloon, className].filter(Boolean).join(' ')} style={style}>
      <MangaInk {...effect} />
      <div className={styles.balloonContent}>{children}</div>
    </div>
  );
}
