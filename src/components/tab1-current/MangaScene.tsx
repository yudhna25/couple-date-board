import React, { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { InkBalloon } from '@/components/manga/InkBalloon';
import { Kakimoji, type KakimojiName } from '@/components/manga/Kakimoji';
import { MangaInk } from '@/components/manga/MangaInk';
import { MangaPhoto } from '@/components/manga/MangaPhoto';
import { formatVnTime } from '@/lib/time';
import { CAPTION_OPENER_POSITION, DIAGONAL_CUT, PHONE_DIAGONAL_CUT, mangaStageProgress, mangaStageTimes, sceneLetteringRect, type CutEdge } from '@/lib/manga-scene-layout';
import { kakimojiForVibe } from '@/lib/timeline-panels';
import { scheduleLayout, type LayoutJob } from '@/lib/layout-batch';
import type { Panel, Scene, Slot } from '@/lib/manga-storyboard';
import { STAGE_VIBE_LABELS } from '@/types/domain';
import { StageTodos, type StageCardProps } from './StageCard';

const STATUS = { past: 'Đã xong', live: 'Đang diễn ra', upcoming: 'Sắp tới' };

function ScenePanel({ panel, lettering, seed, cutEdge, captionOpener, phone, letteringBeside }: {
  panel: Panel;
  lettering: Partial<Record<Slot, ReactNode>>;
  seed: number;
  cutEdge?: CutEdge;
  captionOpener: boolean;
  phone: boolean;
  letteringBeside: boolean;
}) {
  const { image, photo, shot, slots } = panel;
  const position = image && (captionOpener ? CAPTION_OPENER_POSITION : image.focus);
  const container = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const art = media.current;
    const boxes = container.current?.querySelectorAll<HTMLDivElement>('[data-slot]');
    if (!art || !boxes?.length || typeof ResizeObserver === 'undefined') return;

    // Phased so every panel on the page measures, then writes, in one shared pass (no per-panel forced layouts).
    let artBox = { width: 0, height: 0, offsetLeft: 0, offsetTop: 0 };
    let overlays: { box: HTMLDivElement; height: number }[] = [];
    let overflowing: HTMLDivElement[] = [];
    const job: LayoutJob = {
      read() {
        const { width, height } = art.getBoundingClientRect();
        artBox = { width, height, offsetLeft: art.offsetLeft, offsetTop: art.offsetTop };
      },
      write() {
        overlays = [];
        for (const box of boxes) {
          const slot = box.dataset.slot as Slot;
          const rect = sceneLetteringRect(slots[slot] ?? null, artBox, image, cutEdge, slot, captionOpener);
          if (!rect) {
            box.removeAttribute('data-over-art');
            continue;
          }
          box.style.setProperty('--slot-width', `${rect.width}px`);
          box.style.setProperty('--slot-height', `${rect.height}px`);
          box.style.setProperty('--slot-left', `${artBox.offsetLeft + rect.x}px`);
          box.style.setProperty('--slot-top', `${artBox.offsetTop + rect.y}px`);
          box.toggleAttribute('data-over-art', true);
          overlays.push({ box, height: rect.height });
        }
      },
      verify() {
        overflowing = overlays.filter(({ box, height }) =>
          box.getBoundingClientRect().height > height || box.scrollWidth > box.clientWidth).map(({ box }) => box);
      },
      settle() {
        overflowing.forEach((box) => box.removeAttribute('data-over-art'));
      },
    };

    const cancel = scheduleLayout(job, 'now');
    const observer = new ResizeObserver(() => { scheduleLayout(job); });
    observer.observe(art);
    boxes.forEach((box) => observer.observe(box));
    return () => {
      observer.disconnect();
      cancel();
    };
  }, [image, cutEdge, slots, captionOpener, letteringBeside]);

  const box = (slot: Slot) => (
    <div key={slot} className="manga-scene-lettering" data-slot={slot}>{lettering[slot]}</div>
  );
  const keys = Object.keys(slots) as Slot[];
  const boxes = keys.map(box);
  // Phones: the caption stays with its panel and every other word goes on the lettering panel below.
  const rest = keys.filter((slot) => slot !== 'caption');
  const phoneLettering = (
    <>
      {'caption' in slots && box('caption')}
      {rest.length > 0 && <div className="manga-phone-lettering-panel">{rest.map(box)}</div>}
    </>
  );
  // A phone panel with no art left is lettering only: no empty tone frame holds its place.
  const drawn = Boolean(image || photo);
  const frame = (
    <div className="manga-scene-panel" data-shot={shot} data-cut-edge={cutEdge}
      data-caption-opener={captionOpener || undefined} ref={container}>
      {(drawn || !phone) && <div className="manga-scene-frame">
        <div className="manga-scene-media" ref={media} role={photo ? 'img' : undefined} aria-label={photo ? 'Ảnh kỷ niệm' : undefined}>
          {photo ? <MangaPhoto key={photo} src={photo} /> : image ? (
            // eslint-disable-next-line @next/next/no-img-element -- The manifest's source dimensions define the crop and slots.
            <img src={`/worlds/anime/panels/${image.src}`} alt="" loading="lazy" decoding="async"
              width={image.w} height={image.h} style={{ objectPosition: position?.map((value) => `${value * 100}%`).join(' ') }} />
          ) : (
            <MangaInk className="manga-scene-tone" kind="tone" seed={seed} options={{ value: 0.09, gradient: 'seeded-edge' }} />
          )}
        </div>
      </div>}
      {!letteringBeside && (phone ? phoneLettering : boxes)}
    </div>
  );
  return letteringBeside ? (
    <>{frame}<div className="manga-phone-lettering-panel" data-beside>{boxes}</div></>
  ) : frame;
}

export function MangaScene({ scene, nextState, stage, index, nowMs, lettering: vibeLettering, ...todoProps }: StageCardProps & {
  scene: Scene;
  nextState?: Scene['state'];
  lettering?: KakimojiName;
}) {
  const { state, rows } = scene;
  const phone = rows[0]?.split.startsWith('phone-');
  const times = mangaStageTimes(stage);
  const live = state === 'live' && times !== null && Number.isFinite(nowMs);
  const duration = times ? times.endMs - times.startMs : 0;
  const remainingMs = live ? Math.min(duration, Math.max(0, times.endMs - nowMs)) : 0;
  const remainingPct = live ? Math.round(remainingMs / duration * 100) : 0;
  const railPct = state === 'past' ? 100 : live ? mangaStageProgress(times, nowMs) * 100 : 0;
  const minutes = Math.ceil(remainingMs / 60_000);
  const hours = Math.floor(minutes / 60);
  const timeLeft = [hours && `${hours} giờ`, minutes % 60 && `${minutes % 60} phút`].filter(Boolean).join(' ');
  const caption = (
    <div className="manga-panel-caption">
      <span className="visually-hidden">{STATUS[state]} · {(STAGE_VIBE_LABELS[stage.vibe] ?? STAGE_VIBE_LABELS.main).label}</span>
      <p className="manga-panel-time">
        <span aria-hidden="true" className="manga-scene-number">{index + 1}</span>
        {times ? `${formatVnTime(stage.startAt)} – ${formatVnTime(stage.endAt)}` : 'Chưa rõ giờ'}
        {remainingMs > 0 && <> · còn {timeLeft}</>}
      </p>
      <h3>{stage.title}</h3>
      {stage.locationName && <p>@ {stage.locationName}</p>}
      {stage.dresscode && <p>Dresscode: {stage.dresscode}</p>}
      {stage.mapUrl && <a className="manga-panel-map" href={stage.mapUrl} target="_blank" rel="noreferrer">Mở bản đồ</a>}
      {live && <div className="manga-ruler" aria-hidden="true"><div style={{ width: `${remainingPct}%` }} /></div>}
    </div>
  );
  return (
    <article className="manga-scene" data-state={state} data-phone={phone || undefined}
      style={{ '--scene-cut': `${phone ? PHONE_DIAGONAL_CUT : DIAGONAL_CUT}px` } as CSSProperties}>
      <div className="manga-scene-rail" aria-hidden="true" data-next-state={nextState}
        style={{ '--rail-progress': `${railPct}%` } as CSSProperties}>
        {state !== 'upcoming' && <span className="manga-rail-ink" />}
        <span className="manga-rail-node" lang={state === 'past' ? 'ja' : undefined}>
          {state === 'past' ? '済' : index + 1}
        </span>
        {state === 'live' && <Kakimoji name="ima" rotate={-12} className="manga-rail-ima" />}
      </div>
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
              const opener = panelIndex === 0;
              const cutEdge = row.gutter === 'diagonal'
                ? phone ? (opener ? 'bottom' : 'top') : (opener ? 'right' : 'left')
                : undefined;
              return (
                <ScenePanel key={panelIndex} panel={panel} seed={seed}
                  captionOpener={opener && row.captionOpener === true && Boolean(panel.image)}
                  phone={Boolean(phone)} cutEdge={cutEdge} letteringBeside={row.split === 'phone-two-up' && !opener}
                  lettering={{
                    caption,
                    kakimoji: payoff ? (
                      <div className="manga-panel-flash" aria-hidden="true">
                        <MangaInk kind="uni" seed={seed} options={{ n: 170 }} />
                        <Kakimoji name="ima" color="var(--hot)" />
                      </div>
                    ) : <Kakimoji name={vibeLettering ?? kakimojiForVibe(stage.vibe)} className="manga-panel-vibe" />,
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
