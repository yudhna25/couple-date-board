'use client';

import React, { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  boardFx, burstPath, cloudBalloon, dotTone, flowLines, focusLines, roundBalloonPath,
  sparkles, swingArcs, uniFlash, type BalloonOptions, type BoardPosition, type BurstOptions,
  type FlowOptions, type FocusOptions, type SparkleOptions, type ToneOptions, type UniOptions,
} from '@/lib/manga-ink';
import styles from './manga.module.css';

type InkOptions = {
  focus: FocusOptions;
  flow: FlowOptions;
  uni: UniOptions;
  tone: ToneOptions;
  burst: BurstOptions & { fill?: string };
  round: BalloonOptions;
  cloud: BalloonOptions;
  swing: BoardPosition;
  sparkles: SparkleOptions;
};
type InkEffect = {
  [Kind in keyof InkOptions]: { kind: Kind; options?: Omit<InkOptions[Kind], 'seed'> }
}[keyof InkOptions] | { kind: 'board'; options?: { dark?: boolean } };

export type MangaInkProps = InkEffect & { seed?: number; className?: string; style?: CSSProperties };

const ink = 'var(--ink)';
const paper = 'var(--bg)';

function dots(paths: ReturnType<typeof dotTone>) {
  return paths.map(({ d, radius }) => (
    <path key={radius} d={d} fill="none" stroke={ink} strokeWidth={radius * 2} strokeLinecap="round" />
  ));
}

function draw(w: number, h: number, { kind, options, seed }: MangaInkProps) {
  switch (kind) {
    case 'focus':
      return <path d={focusLines(w, h, { ...options, seed })} fill={ink} />;
    case 'flow':
      return <path d={flowLines(w, h, { ...options, seed })} fill={ink} opacity={0.85} />;
    case 'uni': {
      const { core, rays } = uniFlash(w, h, { ...options, seed });
      return <>{core && <circle {...core} fill={paper} />}<path d={rays} fill={ink} /></>;
    }
    case 'tone':
      return dots(dotTone(w, h, { ...options, seed }));
    case 'burst':
      return <path d={burstPath(w, h, { ...options, seed })} fill={options?.fill ?? paper} stroke={ink} strokeWidth={2.2} strokeLinejoin="round" />;
    case 'round':
      return <path d={roundBalloonPath(w, h, { ...options, seed })} fill={paper} stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />;
    case 'cloud': {
      const { d, bubbles } = cloudBalloon(w, h, { ...options, seed });
      return (
        <g fill={paper} stroke={ink} strokeLinejoin="round">
          <path d={d} strokeWidth={1.6} />
          {bubbles.map((bubble) => <circle key={bubble.r} {...bubble} strokeWidth={1.4} />)}
        </g>
      );
    }
    case 'swing':
      return <path d={swingArcs(w, h, options)} fill="none" stroke={ink} strokeWidth={2.3} strokeLinecap="round" />;
    case 'sparkles':
      return <path d={sparkles(w, h, { ...options, seed })} fill={paper} stroke={ink} strokeWidth={1.3} strokeLinejoin="round" />;
    case 'board': {
      const { shadow, thickness, inset, grommets } = boardFx(w, h, { seed });
      const surface = options?.dark ? ink : paper;
      const line = options?.dark ? paper : ink;
      return (
        <>
          <svg x={shadow.x} y={shadow.y} width={w} height={h} overflow="hidden">{dots(shadow.dots)}</svg>
          <path d={thickness} fill={ink} />
          <rect width={w} height={h} fill={surface} stroke={ink} strokeWidth={2.6} />
          <rect x={inset} y={inset} width={w - 2 * inset} height={h - 2 * inset} fill="none" stroke={line} strokeWidth={0.9} />
          {grommets.map(([x, y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r={8.5} fill={surface} stroke={line} strokeWidth={2.4} />
              <circle cx={x} cy={y} r={3.6} fill={line} />
            </g>
          ))}
        </>
      );
    }
  }
}

/** Decorative overlay for a positioned box. Options are numeric geometry and CSS colors. */
export function MangaInk(props: MangaInkProps) {
  const { kind, seed, options, className, style } = props;
  const box = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = (width: number, height: number) => {
      setSize((prev) => prev.width === width && prev.height === height ? prev : { width, height });
    };
    if (typeof ResizeObserver === 'undefined') {
      measure(element.clientWidth, element.clientHeight);
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) measure(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // A parent may recreate an inline options object while updating only opacity.
  const optionsKey = JSON.stringify(options);
  const art = useMemo(() => width > 0 && height > 0 ? draw(width, height, props) : null,
    [width, height, kind, seed, optionsKey]);
  const fillsBox = kind === 'focus' || kind === 'flow' || kind === 'uni' || kind === 'tone';
  const classes = [styles.ink, kind === 'swing' && styles.swing, className].filter(Boolean).join(' ');
  return (
    <div ref={box} className={classes} style={style} aria-hidden={true}>
      <svg className={styles.canvas} aria-hidden={true} focusable="false"
        viewBox={art === null ? undefined : `0 0 ${width} ${height}`} overflow={fillsBox ? 'hidden' : 'visible'}>
        {art}
      </svg>
    </div>
  );
}
