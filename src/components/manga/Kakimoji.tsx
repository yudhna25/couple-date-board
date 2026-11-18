import React, { type CSSProperties } from 'react';
import styles from './manga.module.css';

export const KAKIMOJI_ASSETS = {
  yura: [820, 472],
  ima: [820, 432],
  tatata: [816, 496],
  mogumogu: [820, 386],
  howa: [820, 339],
  don: [816, 550],
  kyun: [820, 408],
  gogogo: [820, 820],
  puran: [820, 354],
  dokidoki: [817, 909],
  wakuwaku: [820, 307],
  exq: [820, 770],
} as const;

export type KakimojiName = keyof typeof KAKIMOJI_ASSETS;

type KakimojiProps = {
  name: KakimojiName;
  color?: CSSProperties['color'];
  /** Degrees clockwise. */
  rotate?: number;
  className?: string;
  style?: CSSProperties;
};

/** Hand lettering uses the source alpha as a mask so the ink can follow the theme. */
export function Kakimoji({ name, color, rotate = 0, className, style }: KakimojiProps) {
  const [w, h] = KAKIMOJI_ASSETS[name];
  const mask = `url("/worlds/anime/sfx/${name}.webp")`;
  return (
    <span aria-hidden="true" className={[styles.lettering, className].filter(Boolean).join(' ')}
      style={{ color, transform: `rotate(${rotate}deg)`, aspectRatio: `${w} / ${h}`, ...style }}>
      <span className={styles.mask} style={{ maskImage: mask, backgroundColor: 'currentColor' }} />
    </span>
  );
}
