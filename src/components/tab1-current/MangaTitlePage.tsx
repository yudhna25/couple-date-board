import React from 'react';
import { CoupleArt, type CoupleArtKey } from '@/components/CoupleArt';
import { InkBalloon } from '@/components/manga/InkBalloon';
import { Kakimoji } from '@/components/manga/Kakimoji';
import { MangaInk } from '@/components/manga/MangaInk';
import { getFirstStageStartMs, type ResolvedDateState } from '@/lib/time';
import { INTIMACY_LABELS, type DatePlan, type PartnerId, type PartnerProfile } from '@/types/domain';

export type CoverPartners = Record<PartnerId, Pick<PartnerProfile, 'displayName'>>;

export function mangaChapters(dates: DatePlan[] = []) {
  const chronology = dates.filter((date) => !date.deletedAt)
    .map((date) => ({ id: date.id, start: getFirstStageStartMs(date) }));
  if (chronology.some(({ start }) => !Number.isFinite(start))) return new Map<string, number>();
  chronology.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  return new Map(chronology.map(({ id }, index) => [id, index + 1]));
}

export function MangaSplashPaper() {
  return (
    <div className="manga-splash-paper" aria-hidden="true">
      <MangaInk kind="focus" seed={11} options={{ cx: 0.5, cy: 0.32, rx: 0.44, ry: 0.25, n: 470, wmin: 0.2, wmax: 4.4 }} />
      <MangaInk kind="tone" seed={3} options={{ pitch: 4.4, gradient: 'bottom', from: 0.72, value: 0.5 }} />
    </div>
  );
}

export function MangaSplashArt({ art, partners }: { art: CoupleArtKey; partners?: CoverPartners }) {
  return (
    <div className="manga-portrait">
      <div className="manga-portrait-scene">
        <CoupleArt art={art} decorative />
        <InkBalloon kind="round" className="manga-vertical-balloon" seed={44} options={{ tail: [74, 105] }}>
          <span aria-hidden="true" lang="ja">「はやく行こ！」</span>
        </InkBalloon>
        <Kakimoji name="kyun" rotate={-11} color="var(--hot)" className="manga-kyun" />
        <Kakimoji name="gogogo" rotate={5} className="manga-gogogo" />
        <MangaInk kind="sparkles" className="manga-sparkles-left" options={{ points: [[11, 19, 13], [48, 8, 6]] }} />
        <MangaInk kind="sparkles" className="manga-sparkles-right" options={{ points: [[21, 12, 11], [36, 51, 7]] }} />
        {partners && (
          <div className="manga-character-labels">
            <div>
              <b>{partners.partner_b.displayName}</b>
              nữ chính<span aria-hidden="true" lang="ja"> · ヒロイン</span>
            </div>
            <div>
              <b>{partners.partner_a.displayName}</b>
              nam chính<span aria-hidden="true" lang="ja"> · ヒーロー</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function MangaChapter({ chapter }: { chapter: number }) {
  return (
    <>
      <span className="visually-hidden">Chương {chapter}</span>
      <span aria-hidden="true" lang="ja">{`第${chapter}話`}</span>
    </>
  );
}

const MANGA_STAMPS = {
  before: ['予告', 'Sắp tới'],
  during: ['連載中', 'Đang diễn ra'],
  gap: ['連載中', 'Đang diễn ra'],
  after: ['完', 'Đã xong'],
  secret: ['秘', 'Bí mật'],
} as const;

export function MangaBoardFace({ date, resolved, chapter, partners, children }: {
  date: DatePlan;
  resolved: ResolvedDateState;
  chapter?: number;
  partners?: CoverPartners;
  children?: React.ReactNode;
}) {
  const locked = resolved.isSecretLocked;
  const [stamp, status] = MANGA_STAMPS[locked ? 'secret' : resolved.phase];
  const kind = !locked && date.vibe ? INTIMACY_LABELS[date.vibe] : null;
  return (
    <>
      <MangaInk kind="board" seed={1} options={{ dark: locked }} />
      <InkBalloon kind="burst" className="manga-stamp" seed={5} options={{ n: 22, inner: 0.82, fill: 'var(--hot)' }}>
        <b>{status}</b>
        <span aria-hidden="true" lang="ja">{stamp}</span>
      </InkBalloon>
      <div className="manga-face-copy">
        {(chapter || kind) && (
          <div className="manga-chapter-caption">
            {chapter && <strong><MangaChapter chapter={chapter} /></strong>}
            {kind && <span>{kind}</span>}
          </div>
        )}
        <h2 className="manga-board-title">{locked ? 'Lịch hẹn bí mật' : date.title}</h2>
        {partners && (
          <p className="manga-credit"><span aria-hidden="true" lang="ja">作</span>{`・${partners.partner_a.displayName} × ${partners.partner_b.displayName}`}</p>
        )}
        {children}
      </div>
    </>
  );
}
