'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { deleteChapter, GothicChapters } from '@/components/gothic/GothicChapters';
import { MangaInk } from '@/components/manga/MangaInk';
import { ConfirmSheet } from '@/components/Sheet';
import { MangaChapter, mangaChapters } from '@/components/tab1-current/MangaTitlePage';
import {
  formatTocDayLabel,
  formatTocMetaLine,
  pickTocThumbnail,
  tocStatusBadge,
} from '@/lib/manga-toc';
import { canMutateDate } from '@/lib/secret-guard';
import { formatVnDateTime, resolveDateState } from '@/lib/time';
import {
  DatePlan,
  INTIMACY_LABELS,
  PartnerId,
  PartnerProfile,
  TrashedDate,
} from '@/types/domain';
import manifest from '@/worlds/anime/panels.manifest.json';
import './history-manga.css';

export interface CreatedDatesQueueProps {
  dates: DatePlan[];
  viewerId: PartnerId;
  partners: Record<PartnerId, PartnerProfile>;
  nowMs: number;
  onEditDate: (date: DatePlan) => void;
  onDeleteDate: (dateId: string) => Promise<void> | void;
  trash?: TrashedDate[];
}

export function CreatedDatesQueue({
  dates,
  viewerId,
  partners,
  nowMs,
  onEditDate,
  onDeleteDate,
  trash,
}: CreatedDatesQueueProps) {
  const artStyle = useArtStyle();
  const anime = artStyle === 'anime';
  const gothic = artStyle === 'gothic';
  const chapterList = useRef<HTMLOListElement>(null);
  const [confirmTarget, setConfirmTarget] = useState<DatePlan | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Tab 2 shows all non-archived dates sorted by createdAt descending
  const upcomingQueue = [...dates]
    .filter((d) => d.status !== 'archived')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const chapters = useMemo(() => (anime ? mangaChapters(dates) : undefined), [anime, dates]);

  const confirmDialog = confirmTarget && (
    <ConfirmSheet
      title="Xóa lịch hẹn này?"
      body={
        <>
          <p>
            <strong>{confirmTarget.title}</strong> cùng {confirmTarget.stages.length} chặng và danh sách việc cần
            làm sẽ bị xóa khỏi bảng của cả hai bạn.
          </p>
          <p className="confirm-note">Lỡ tay thì vẫn có 5 phút để bấm Hoàn tác.</p>
        </>
      }
      confirmLabel="Xóa lịch hẹn"
      busy={deleting}
      onCancel={() => setConfirmTarget(null)}
      onConfirm={async () => {
        setDeleting(true);
        try {
          if (gothic) {
            await deleteChapter(chapterList.current, confirmTarget.id, onDeleteDate);
          } else {
            await onDeleteDate(confirmTarget.id);
          }
        } catch (error) {
          if (!gothic) throw error; // The app already displays a toast for a failed delete.
        } finally {
          setDeleting(false);
          setConfirmTarget(null);
        }
      }}
    />
  );

  if (gothic) {
    return (
      <>
        <GothicChapters dates={upcomingQueue} viewerId={viewerId} partners={partners} nowMs={nowMs}
          onEditDate={onEditDate} onRequestDelete={setConfirmTarget} trash={trash} listRef={chapterList} />
        {confirmDialog}
      </>
    );
  }

  if (anime) {
    return (
      <section aria-label="Lịch sử cuộc hẹn đã tạo" className="manga-toc">
        <div className="manga-toc-head">
          <div>
            <h2>
              Mục lục <br />
              các chương
            </h2>
            <p>
              Mới tạo nằm trên cùng. Lịch bí mật chỉ người lên kế hoạch được xem và sửa trước giờ mở khóa.
            </p>
          </div>
          <div className="manga-toc-vjp" aria-hidden="true" lang="ja">
            目次<small>もくじ</small>
          </div>
        </div>

        {upcomingQueue.length === 0 ? (
          <div className="manga-toc-empty">Chưa có lịch hẹn sắp tới nào trong hàng chờ.</div>
        ) : (
          <div className="manga-toc-list">
            {upcomingQueue.map((date, idx) => {
              const state = resolveDateState(date, viewerId, nowMs);
              const locked = state.isSecretLocked || Boolean(date.isLockedSecret);
              const mutable = canMutateDate(date, viewerId, nowMs);
              const creatorName = partners[date.creatorId]?.displayName || date.creatorId;
              const chapter = chapters?.get(date.id);
              const thumb = pickTocThumbnail(date, locked, manifest);
              const badge = tocStatusBadge(date, state, nowMs);
              const finished = !locked && badge.tone === 'done';

              return (
                <article key={date.id} className="manga-toc-row">
                  <div className="manga-toc-thumb-wrap">
                    <div className={`manga-toc-thumb${locked ? ' is-secret' : ''}`}>
                      {locked ? (
                        <>
                          <div className="manga-toc-secret-fx" aria-hidden="true">
                            <MangaInk
                              kind="focus"
                              seed={3 + idx}
                              options={{ cx: 0.5, cy: 0.5, rx: 0.25, ry: 0.3, n: 160, wmin: 0.8, wmax: 3, jit: 0.4 }}
                            />
                          </div>
                          <span className="manga-toc-hanko-secret" lang="ja" aria-hidden="true">
                            秘
                          </span>
                        </>
                      ) : thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb.src}
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          decoding="async"
                          style={{ objectPosition: `${thumb.focus.map((v) => `${Number((v * 100).toFixed(1))}%`).join(' ')}` }}
                        />
                      ) : (
                        <MangaInk kind="tone" seed={idx + 1} options={{ value: 0.14, gradient: 'seeded-edge' }} />
                      )}
                    </div>
                    {finished && (
                      <>
                        <span className="manga-toc-seal" lang="ja" aria-hidden="true">
                          完
                        </span>
                        <span className="visually-hidden">Đã xong</span>
                      </>
                    )}
                  </div>

                  <div className="manga-toc-body">
                    <div className="manga-toc-tags">
                      {chapter && (
                        <span className="manga-toc-chap">
                          <MangaChapter chapter={chapter} />
                        </span>
                      )}
                      {!locked && date.vibe && (
                        <span className="manga-toc-chip">{INTIMACY_LABELS[date.vibe]}</span>
                      )}
                      <span className="manga-toc-chip">
                        {date.visibility === 'secret' ? 'Bí mật' : 'Công khai'}
                      </span>
                    </div>

                    <div className="manga-toc-title">
                      <h3>{locked ? 'Lịch hẹn bí mật' : date.title}</h3>
                      <span className="manga-toc-leader" aria-hidden="true" />
                      <span className="manga-toc-pg" aria-label={locked ? 'Chưa mở khóa' : undefined}>
                        {formatTocDayLabel(date, locked)}
                      </span>
                    </div>

                    <p className="manga-toc-meta">
                      {formatTocMetaLine(date, state, creatorName, nowMs)}
                    </p>

                    <div className="manga-toc-acts">
                      {mutable ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditDate(date)}
                            className="tactile-btn ghost manga-ink-btn"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmTarget(date)}
                            className="tactile-btn ghost danger-text manga-ink-btn"
                          >
                            Xóa
                          </button>
                          {!finished && (
                            <span className="manga-toc-chip is-on">
                              <span aria-hidden="true" lang="ja">
                                {badge.jp}
                              </span>{' '}
                              {badge.label}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="manga-toc-chip is-on">
                          <span aria-hidden="true" lang="ja">
                            {badge.jp}
                          </span>{' '}
                          {badge.label}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="manga-nombre manga-toc-nombre" aria-hidden="true">
          i
        </div>

        {confirmDialog}
      </section>
    );
  }

  return (
    <section aria-label="Lịch sử cuộc hẹn đã tạo">
      <div style={{ marginBottom: 18 }}>
        <h2 className="display-title" style={{ fontSize: '2rem' }}>
          Lịch hẹn đã tạo
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Mới tạo nằm trên cùng. Lịch bí mật chỉ người lên kế hoạch được xem và sửa trước giờ mở khóa.
        </p>
      </div>

      {upcomingQueue.length === 0 ? (
        <div className="tactile-card" style={{ textAlign: 'center', padding: 32 }}>
          Chưa có lịch hẹn sắp tới nào trong hàng chờ.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {upcomingQueue.map((date) => {
            const state = resolveDateState(date, viewerId, nowMs);
            const mutable = canMutateDate(date, viewerId, nowMs);
            const creator = partners[date.creatorId];

            return (
              <div key={date.id} className="tactile-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          background: date.visibility === 'secret' ? '#221429' : 'var(--sun)',
                          color: date.visibility === 'secret' ? '#FFD366' : '#221429',
                          border: '1.5px solid #221429',
                        }}
                      >
                        {date.visibility === 'secret' ? 'Bí mật' : 'Công khai'}
                      </span>
                      {!state.isSecretLocked && date.vibe && (
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: 999,
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            background: 'var(--bg)',
                            border: '1.5px solid var(--border)',
                          }}
                        >
                          {INTIMACY_LABELS[date.vibe]}
                        </span>
                      )}
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted)', fontWeight: 700 }}>
                        Tạo bởi {creator?.displayName || date.creatorId} lúc {formatVnDateTime(date.createdAt)}
                      </span>
                    </div>

                    <h3 className="display-title" style={{ fontSize: '1.5rem' }}>
                      {state.isSecretLocked ? 'Lịch hẹn bí mật' : date.title}
                    </h3>

                    {state.isSecretLocked ? (
                      <p style={{ fontSize: '0.88rem', color: 'var(--muted)', marginTop: 4 }}>
                        Mở khóa lúc <strong>{formatVnDateTime(date.revealAt!)}</strong>
                      </p>
                    ) : (
                      <p style={{ fontSize: '0.88rem', color: 'var(--muted)', marginTop: 4 }}>
                        Số chặng: <strong>{date.stages.length} chặng</strong>
                        {date.stages[0] && ` · Bắt đầu: ${formatVnDateTime(date.stages[0].startAt)}`}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {mutable ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditDate(date)}
                          className="tactile-btn ghost"
                          style={{ padding: '7px 14px', fontSize: '0.84rem' }}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(date)}
                          className="tactile-btn ghost danger-text"
                          style={{ padding: '7px 14px', fontSize: '0.84rem' }}
                        >
                          Xóa
                        </button>
                      </>
                    ) : (
                      <span
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 800,
                          padding: '8px 12px',
                          borderRadius: 12,
                          background: 'var(--bg)',
                          border: '1.5px dashed var(--border)',
                        }}
                      >
                        Chỉ người lên kế hoạch được sửa
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmDialog}
    </section>
  );
}
