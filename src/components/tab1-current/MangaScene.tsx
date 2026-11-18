import React, { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { InkBalloon } from '@/components/manga/InkBalloon';
import { Kakimoji } from '@/components/manga/Kakimoji';
import { MangaInk } from '@/components/manga/MangaInk';
import { MangaPhoto } from '@/components/manga/MangaPhoto';
import { formatVnTime } from '@/lib/time';
import { DIAGONAL_CUT, sceneLetteringRect, type CutEdge } from '@/lib/manga-scene-layout';
import { kakimojiForVibe } from '@/lib/timeline-panels';
import type { Panel, Scene, Slot } from '@/lib/manga-storyboard';
import { STAGE_VIBE_LABELS } from '@/types/domain';
import { StageTodos, type StageCardProps } from './StageCard';

const STATUS = { past: 'Đã xong', live: 'Đang diễn ra', upcoming: 'Sắp tới' };

function ScenePanel({ panel, lettering, seed, cutEdge }: {
  panel: Panel;
  lettering: Partial<Record<Slot, ReactNode>>;
  seed: number;
  cutEdge?: CutEdge;
}) {
  const { image, photo, shot, slots } = panel;
  const container = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  // A new director result can describe the same layout on every clock tick.
  const slotGeometry = JSON.stringify(slots);

  useLayoutEffect(() => {
    const art = media.current;
    const boxes = container.current?.querySelectorAll<HTMLDivElement>('[data-slot]');
    if (!art || !boxes?.length || typeof ResizeObserver === 'undefined') return;

    const fit = () => {
      const { width, height } = art.getBoundingClientRect();
      for (const box of boxes) {
        const slot = box.dataset.slot as Slot;
        const rect = sceneLetteringRect(slots[slot] ?? null, { width, height }, image, cutEdge);
        if (!rect || rect.width < (slot === 'kakimoji' ? 36 : 96)) {
          box.removeAttribute('data-over-art');
          continue;
        }
        box.style.setProperty('--slot-width', `${rect.width}px`);
        box.style.setProperty('--slot-height', `${rect.height}px`);
        box.style.setProperty('--slot-left', `${art.offsetLeft + rect.x}px`);
        box.style.setProperty('--slot-top', `${art.offsetTop + rect.y}px`);
        box.toggleAttribute('data-over-art', true);
        if (box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth) {
          box.removeAttribute('data-over-art');
        }
      }
    };

    let pending = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(fit);
    });
    observer.observe(art);
    boxes.forEach((box) => observer.observe(box));
    fit();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(pending);
    };
  }, [image, cutEdge, slotGeometry]);

  return (
    <div className="manga-scene-panel" data-shot={shot} data-cut-edge={cutEdge} ref={container}>
      <div className="manga-scene-frame">
        <div className="manga-scene-media" ref={media} role={photo ? 'img' : undefined} aria-label={photo ? 'Ảnh kỷ niệm' : undefined}>
          {photo ? <MangaPhoto key={photo} src={photo} /> : image ? (
            // eslint-disable-next-line @next/next/no-img-element -- The manifest's source dimensions define the crop and slots.
            <img src={`/worlds/anime/panels/${image.src}`} alt="" loading="lazy" decoding="async"
              width={image.w} height={image.h} style={{ objectPosition: `${image.focus[0] * 100}% ${image.focus[1] * 100}%` }} />
          ) : (
            <MangaInk className="manga-scene-tone" kind="tone" seed={seed} options={{ value: 0.09, gradient: 'seeded-edge' }} />
          )}
        </div>
      </div>
      {(Object.keys(slots) as Slot[]).map((slot) => (
        <div key={slot} className="manga-scene-lettering" data-slot={slot}>{lettering[slot]}</div>
      ))}
    </div>
  );
}

export function MangaScene({ scene, stage, index, nowMs, ...todoProps }: StageCardProps & { scene: Scene }) {
  const { state, rows } = scene;
  const live = state === 'live';
  const endMs = Date.parse(stage.endAt);
  const remainingMs = live ? endMs - nowMs : 0;
  const remainingPct = live ? Math.round(remainingMs / (endMs - Date.parse(stage.startAt)) * 100) : 0;
  const minutes = Math.ceil(remainingMs / 60_000);
  const hours = Math.floor(minutes / 60);
  const timeLeft = [hours && `${hours} giờ`, minutes % 60 && `${minutes % 60} phút`].filter(Boolean).join(' ');
  const caption = (
    <div className="manga-panel-caption">
      <span className="visually-hidden">{STATUS[state]} · {(STAGE_VIBE_LABELS[stage.vibe] ?? STAGE_VIBE_LABELS.main).label}</span>
      <p className="manga-panel-time">
        <span aria-hidden="true" className="manga-scene-number">{index + 1}</span>
        {formatVnTime(stage.startAt)} – {formatVnTime(stage.endAt)}
        {live && <> · còn {timeLeft}</>}
      </p>
      <h3>{stage.title}</h3>
      {stage.locationName && <p>@ {stage.locationName}</p>}
      {stage.dresscode && <p>Dresscode: {stage.dresscode}</p>}
      {stage.mapUrl && <a className="manga-panel-map" href={stage.mapUrl} target="_blank" rel="noreferrer">Mở bản đồ</a>}
      {live && <div className="manga-ruler" aria-hidden="true"><div style={{ width: `${remainingPct}%` }} /></div>}
    </div>
  );
  return (
    <article className="manga-scene" data-state={state} style={{ '--scene-cut': `${DIAGONAL_CUT}px` } as CSSProperties}>
      {state === 'past' && (
        <div className="manga-scene-stamp" aria-hidden="true">
          <span className="manga-panel-hanko" lang="ja" aria-hidden="true">済</span>
        </div>
      )}
      {rows.map((row, rowIndex) => {
        const payoff = live && rowIndex === rows.length - 1 && row.split === 'full';
        const bleed = payoff && row.panels.some((panel) => panel.shot === 'tall' && panel.image);
        return (
          <div key={rowIndex} className="manga-scene-row" data-split={row.split} data-gutter={row.gutter}
            data-bleed={bleed || undefined}>
            {row.panels.map((panel, panelIndex) => {
              const seed = index * 7 + rowIndex * 3 + panelIndex;
              return (
                <ScenePanel key={panelIndex} panel={panel} seed={seed}
                  cutEdge={row.gutter === 'diagonal' ? (panelIndex === 0 ? 'right' : 'left') : undefined}
                  lettering={{
                    caption,
                    kakimoji: payoff ? (
                      <div className="manga-panel-flash" aria-hidden="true">
                        <MangaInk kind="uni" seed={seed} options={{ n: 170 }} />
                        <Kakimoji name="ima" color="var(--hot)" />
                      </div>
                    ) : <Kakimoji name={kakimojiForVibe(stage.vibe)} className="manga-panel-vibe" />,
                    balloon: panel.slots.balloon === null ? (
                      <p className="manga-scene-narration">{stage.description}</p>
                    ) : (
                      <InkBalloon kind="round" seed={seed} className="manga-panel-note" options={{ tail: [22, -6], curveHeight: 46 }}>
                        <p>{stage.description}</p>
                      </InkBalloon>
                    ),
                    cloud: <StageTodos stage={stage} {...todoProps} inkSeed={seed} />,
                  }} />
              );
            })}
          </div>
        );
      })}
    </article>
  );
}
