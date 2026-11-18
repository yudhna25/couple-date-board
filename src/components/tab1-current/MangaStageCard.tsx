import React from 'react';
import { CoupleArt } from '@/components/CoupleArt';
import { InkBalloon } from '@/components/manga/InkBalloon';
import { Kakimoji } from '@/components/manga/Kakimoji';
import { MangaInk } from '@/components/manga/MangaInk';
import { formatVnTime } from '@/lib/time';
import { kakimojiForVibe, poseForVibe, type TimelinePanel, type timelinePanelState } from '@/lib/timeline-panels';
import { STAGE_VIBE_LABELS } from '@/types/domain';
import { StageTodos, type StageCardProps } from './StageCard';

const STATUS = { past: 'Đã xong', live: 'Đang diễn ra', upcoming: 'Sắp tới' };

export function MangaStageCard({
  stage, index, nowMs, panel, spreadPanel, state, ...todoProps
}: StageCardProps & { panel: TimelinePanel; spreadPanel?: TimelinePanel; state: ReturnType<typeof timelinePanelState> }) {
  const live = state === 'live';
  const past = state === 'past';
  const endMs = Date.parse(stage.endAt);
  const remainingMs = live ? endMs - nowMs : 0;
  const remainingPct = live ? Math.round(remainingMs / (endMs - Date.parse(stage.startAt)) * 100) : 0;
  const minutes = Math.ceil(remainingMs / 60_000);
  const hours = Math.floor(minutes / 60);
  const timeLeft = [hours && `${hours} giờ`, minutes % 60 && `${minutes % 60} phút`].filter(Boolean).join(' ');
  return (
    <article className="manga-panel" data-panel={panel} data-spread-panel={spreadPanel} data-state={state}>
      <div className="manga-panel-paper" aria-hidden="true">
        {past && <MangaInk className="manga-panel-tone" kind="tone" seed={index + 7} options={{ value: 0.42, gradient: 'seeded-edge' }} />}
        {live && <MangaInk className="manga-panel-focus" kind="focus" seed={index + 21}
          options={{ cx: 0.62, cy: 0.3, rx: 0.33, ry: 0.24, n: 250, wmin: 0.6, wmax: 3.6 }} />}
      </div>
      <div className="manga-panel-rule" aria-hidden="true" />
      {past && <span className="manga-panel-hanko" lang="ja" aria-hidden="true">済</span>}
      <div className="manga-panel-scene" aria-hidden="true">
        <CoupleArt art={poseForVibe(stage.vibe)} decorative loading="lazy" className="manga-panel-pose" />
        <Kakimoji name={kakimojiForVibe(stage.vibe)} className="manga-panel-vibe" rotate={-8} />
        {live && (
          <div className="manga-panel-flash">
            <MangaInk kind="uni" seed={index + 6} options={{ n: 170 }} />
            <Kakimoji name="ima" color="var(--hot)" rotate={-7} />
          </div>
        )}
      </div>
      <div className="manga-panel-copy">
        <div className="manga-panel-caption">
          <span className="visually-hidden">{STATUS[state]} · {(STAGE_VIBE_LABELS[stage.vibe] ?? STAGE_VIBE_LABELS.main).label}</span>
          <p className="manga-panel-time">
            {formatVnTime(stage.startAt)} – {formatVnTime(stage.endAt)}
            {live && <> · còn {timeLeft}</>}
          </p>
          <h3>{stage.title}</h3>
          {stage.locationName && <p>@ {stage.locationName}</p>}
          {stage.dresscode && <p>Dresscode: {stage.dresscode}</p>}
          {stage.mapUrl && (
            <a className="manga-panel-map" href={stage.mapUrl} target="_blank" rel="noreferrer">Mở bản đồ</a>
          )}
          {live && <div className="manga-ruler" aria-hidden="true"><div style={{ width: `${remainingPct}%` }} /></div>}
        </div>
        {stage.description && (
          <InkBalloon kind="round" seed={index + 31} className="manga-panel-note"
            options={{ tail: live ? [150, -14] : [26, -9], curveHeight: 52 }}>
            <p>{stage.description}</p>
          </InkBalloon>
        )}
        <StageTodos stage={stage} {...todoProps} inkSeed={index + 12} />
      </div>
    </article>
  );
}
