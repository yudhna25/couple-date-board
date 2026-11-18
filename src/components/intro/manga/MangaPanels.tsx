import React from 'react';
import { MANGA_SCRIPT } from './script';

export interface MangaPanelRefs {
  root: React.MutableRefObject<HTMLDivElement | null>;
  panels: React.MutableRefObject<(HTMLDivElement | null)[]>;
  arts: React.MutableRefObject<(HTMLImageElement | null)[]>;
  borders: React.MutableRefObject<(SVGRectElement | null)[]>;
  lines: React.MutableRefObject<(HTMLSpanElement | null)[][]>;
}

/** Panel art for the anime intro: one drawing per panel, Minthư & Jue in manga ink. */
export const mangaPanelSrc = (panel: number) => `/chars/worlds/anime/intro/panel-${panel}.webp`;

/**
 * The anime intro's page: four panels, each a frame that draws itself, its art, and its SFX/dialogue.
 * A plain function (not a component) so the intro owns every ref and positions panels from its stage.
 * Text is decorative Japanese: hidden from screen readers like the rest of the intro artwork.
 */
export function mangaPanels(refs: MangaPanelRefs): React.JSX.Element {
  return (
    <div ref={refs.root} className="intro-manga" aria-hidden="true">
      {MANGA_SCRIPT.map((entry, i) => (
        <div
          key={entry.panel}
          ref={(el) => { refs.panels.current[i] = el; }}
          className={`manga-panel manga-panel-${entry.panel}`}
        >
          <img
            ref={(el) => { refs.arts.current[i] = el; }}
            className={`manga-panel-art manga-panel-art-${entry.panel}`}
            src={mangaPanelSrc(entry.panel)}
            style={{ objectPosition: `${entry.position[0] * 100}% ${entry.position[1] * 100}%` }}
            alt=""
            draggable={false}
            decoding="async"
          />
          {/* Real-pixel units (no viewBox stretch): the intro sizes the rect to its panel, so the
              stroke dash spans the whole frame. */}
          <svg className="manga-panel-frame">
            <rect
              ref={(el) => { refs.borders.current[i] = el; }}
              className={`manga-panel-border manga-panel-border-${entry.panel}`}
              x="1.5" y="1.5" pathLength={1}
            />
          </svg>
          {entry.sfx.map((line, j) => (
            <span
              key={line.text}
              ref={(el) => { (refs.lines.current[i] ??= [])[j] = el; }}
              className={`manga-${line.kind} manga-${line.kind}-${entry.panel}-${j}${line.tone === 'hot' ? ' is-hot' : ''}`}
              aria-hidden="true"
            >
              {line.text}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
