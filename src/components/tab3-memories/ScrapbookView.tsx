'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { GothicBookCover } from '@/components/gothic/GothicBookCover';
import { CoupleArt } from '@/components/CoupleArt';
import { Sheet } from '@/components/Sheet';
import { MangaChapter, mangaChapters } from '@/components/tab1-current/MangaTitlePage';
import { burstHearts } from '@/lib/hearts';
import { buildVolumeObi, findRateableDatesForScrapbook } from '@/lib/manga-volume';
import { summarizeDateRatings } from '@/lib/ratings';
import { defaultScrapPage, scrapbookDates } from '@/lib/scrapbook';
import { formatStageDuration, formatVnDateTime } from '@/lib/time';
import { DateEventLog, DatePlan, DateRating, PartnerId, PartnerProfile, ScrapPage } from '@/types/domain';
import { BookViewer } from './scrap/BookViewer';
import { MangaVolumeCover } from './scrap/MangaVolumeCover';
import { ScrapEditor } from './scrap/ScrapEditor';
import { ScrapPageView } from './scrap/ScrapPageView';
import './scrapbook-manga.css';

interface ScrapbookViewProps {
  dates: DatePlan[];
  ratings: DateRating[];
  eventLogs: DateEventLog[];
  partners: Record<PartnerId, PartnerProfile>;
  viewerId: PartnerId;
  threshold: number;
  scrapbook: Record<string, ScrapPage>;
  nowMs?: number;
  onRateDateClick: (date: DatePlan) => void;
  onSavePage: (dateId: string, page: ScrapPage) => Promise<void>;
  onDeleteDate: (dateId: string) => Promise<void>;
  onCreateDateClick?: () => void;
}

export function ScrapbookView({
  dates,
  ratings,
  eventLogs,
  partners,
  viewerId,
  threshold,
  scrapbook,
  nowMs,
  onRateDateClick,
  onSavePage,
  onDeleteDate,
  onCreateDateClick,
}: ScrapbookViewProps) {
  const artStyle = useArtStyle();
  const anime = artStyle === 'anime';
  const gothic = artStyle === 'gothic';
  const [bookAt, setBookAt] = useState<number | null | undefined>(null); // null closed, undefined = cover
  const [editing, setEditing] = useState<DatePlan | null>(null);
  const [journal, setJournal] = useState<DatePlan | null>(null);
  const [deleting, setDeleting] = useState<DatePlan | null>(null);
  const [addingPage, setAddingPage] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteInFlight = useRef(false);

  const memoryDates = scrapbookDates(dates);
  const pages = useMemo(
    () =>
      memoryDates.map((d) => {
        const fallback = defaultScrapPage(d, eventLogs, ratings, threshold);
        return { date: d, fallback, page: scrapbook[d.id] || fallback, custom: Boolean(scrapbook[d.id]) };
      }),
    [memoryDates, eventLogs, ratings, threshold, scrapbook]
  );
  const names: [string, string] = [partners.partner_a.displayName, partners.partner_b.displayName];

  const chapters = useMemo(() => (anime ? mangaChapters(dates) : undefined), [anime, dates]);
  const obi = useMemo(
    () => (anime ? buildVolumeObi(pages[pages.length - 1], pages.length, ratings, eventLogs, threshold) : null),
    [anime, pages, ratings, eventLogs, threshold]
  );
  const effectiveNowMs = nowMs ?? Date.now();
  const rateableDates = useMemo(
    () => (anime && addingPage ? findRateableDatesForScrapbook(dates, viewerId, effectiveNowMs) : []),
    [anime, addingPage, dates, viewerId, effectiveNowMs]
  );

  async function deleteMemory() {
    if (!deleting || deleteInFlight.current) return;
    const dateId = deleting.id;
    deleteInFlight.current = true;
    setDeletePending(true);
    setDeleteError(null);
    try {
      await onDeleteDate(dateId);
      setDeleting(null);
      setBookAt(null);
      setEditing((current) => current?.id === dateId ? null : current);
      setJournal((current) => current?.id === dateId ? null : current);
    } catch (error) {
      setDeleteError(error instanceof Error && error.message ? error.message : 'Chưa xóa được kỷ niệm. Thử lại nhé.');
    } finally {
      deleteInFlight.current = false;
      setDeletePending(false);
    }
  }

  const sharedSheets = (
    <>
      {deleting && (
        <Sheet
          title="Xóa kỷ niệm này?"
          onClose={deletePending ? undefined : () => setDeleting(null)}
          maxWidth={440}
          className="couple-details-sheet memory-delete-sheet"
        >
          <div className="confirm-body">
            <p>
              Xóa toàn bộ buổi hẹn <strong>“{deleting.title}”</strong>, gồm ảnh, thử thách, điểm đánh giá và trang trí.
            </p>
            <p className="field-hint">Cả hai có thể lấy lại nguyên vẹn bằng nút Hoàn tác trong 5 phút.</p>
          </div>
          {deleteError && <p className="form-error couple-details-error" role="alert">{deleteError}</p>}
          <div className="sheet-actions" aria-busy={deletePending}>
            <button type="button" className="tactile-btn ghost" data-autofocus disabled={deletePending} onClick={() => setDeleting(null)}>
              Giữ kỷ niệm
            </button>
            <button type="button" className="tactile-btn danger" disabled={deletePending} onClick={deleteMemory}>
              {deletePending ? 'Đang xóa…' : 'Xóa kỷ niệm'}
            </button>
          </div>
        </Sheet>
      )}

      {bookAt !== null && (
        <BookViewer
          pages={pages.map((p) => ({ id: p.date.id, title: p.date.title, page: p.page }))}
          coupleNames={names}
          startPage={bookAt}
          openOnMount={gothic && bookAt === undefined}
          obi={anime ? obi : undefined}
          onClose={() => setBookAt(null)}
        />
      )}

      {editing &&
        (() => {
          const p = pages.find((x) => x.date.id === editing.id);
          if (!p) return null;
          return (
            <ScrapEditor
              title={editing.title}
              initial={p.page}
              fallback={p.fallback}
              onCancel={() => setEditing(null)}
              onSave={async (page) => {
                await onSavePage(editing.id, page);
                setEditing(null);
              }}
            />
          );
        })()}

      {journal && (
        <Sheet title={`Nhật ký: ${journal.title}`} onClose={() => setJournal(null)}>
          <div className="journal">
            <h3 className="field-label">Các chặng đã đi qua</h3>
            <ol className="journal-list">
              {journal.stages.map((st) => (
                <li key={st.id}>
                  <strong>{st.title}</strong> · {st.locationName} ({formatStageDuration(st.startAt, st.endAt)})
                </li>
              ))}
            </ol>

            {eventLogs.some((l) => l.dateId === journal.id) && (
              <>
                <h3 className="field-label">Khoảnh khắc và câu trả lời</h3>
                <ul className="journal-list">
                  {eventLogs
                    .filter((l) => l.dateId === journal.id)
                    .map((log) => (
                      <li key={log.id}>
                        <span className="journal-prompt">{log.promptText}</span>
                        {log.answerText && <p>{log.answerText}</p>}
                        {log.mediaUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={log.mediaUrl} alt="Ảnh kỷ niệm" className="journal-photo" />
                        )}
                      </li>
                    ))}
                </ul>
              </>
            )}

            <h3 className="field-label">Cảm nhận của hai người</h3>
            <ul className="journal-list">
              {ratings
                .filter((r) => r.dateId === journal.id)
                .map((r) => (
                  <li key={r.id}>
                    <strong>
                      {partners[r.partnerId].displayName} · {r.score.toFixed(1)}/10
                    </strong>
                    <p>{r.comment || 'Không có lời nhắn thêm.'}</p>
                    {r.lowScoreReason && (
                      <div className="letter compact">
                        <div className="letter-from">Mong lần sau</div>
                        <p className="letter-body">“{r.lowScoreReason}”</p>
                      </div>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        </Sheet>
      )}
    </>
  );

  if (gothic) return renderShelf(true);

  if (anime) {
    return (
      <section aria-labelledby="scrap-heading" className="couple-details scrapbook-details manga-scrapbook">
        <div className="page-head scrap-head manga-head">
          <div>
            <h2 id="scrap-heading" className="display-title page-title">
              Tuyển tập <br />
              kỷ niệm
            </h2>
            <p className="page-lead">Mỗi buổi hẹn là một chương. Gom lại thành tập, mở ra đọc lại bất cứ lúc nào.</p>
          </div>
          <span className="manga-vjp" aria-hidden="true" lang="ja">
            単行本
          </span>
        </div>

        {pages.length === 0 ? (
          <div className="manga-scrap-empty">
            <CoupleArt art="selfie" decorative className="scrap-empty-art" />
            <h3 className="display-title">Quyển sách còn trống</h3>
            <p className="field-hint">Sau mỗi buổi hẹn, chấm điểm xong là trang mới tự xuất hiện ở đây.</p>
            <button type="button" className="tactile-btn ghost manga-ink-btn" onClick={() => setAddingPage(true)}>
              Thêm trang
            </button>
          </div>
        ) : (
          <>
            <div className="manga-vol-wrap">
              <div className="manga-vol">
                <div className="manga-vol-spine" aria-hidden="true" />
                <button
                  type="button"
                  className="manga-vol-cover"
                  onClick={() => setBookAt(undefined)}
                  aria-label="Mở sách từ bìa"
                >
                  <MangaVolumeCover coupleNames={names} pageCount={pages.length} obi={obi} />
                </button>
              </div>
              <div className="manga-vol-actions">
                <button
                  type="button"
                  className="tactile-btn hot manga-ink-btn is-ink"
                  onClick={() => setBookAt(undefined)}
                >
                  Đọc cả tập
                </button>
                <button
                  type="button"
                  className="tactile-btn ghost manga-ink-btn"
                  onClick={() => setAddingPage(true)}
                >
                  Thêm trang
                </button>
              </div>
            </div>

            <div className="manga-scrap-pages">
              {pages.map(({ date, page, custom }, i) => {
                const summary = summarizeDateRatings(ratings.filter((r) => r.dateId === date.id), threshold);
                const mine = ratings.find((r) => r.dateId === date.id && r.partnerId === viewerId);
                const chapter = chapters?.get(date.id);

                return (
                  <article key={date.id} className="scrap-card manga-scrap-page">
                    <header className="manga-scrap-page-head">
                      <h3 className="scrap-card-title">{date.title}</h3>
                      <p className="manga-scrap-when">
                        {date.stages[0] ? formatVnDateTime(date.stages[0].startAt) : ''}
                        {chapter ? (
                          <>
                            {date.stages[0] ? ' · ' : ''}
                            <MangaChapter chapter={chapter} />
                          </>
                        ) : null}
                        {custom ? '' : ' · bố cục gợi ý'}
                      </p>
                    </header>

                    <button
                      type="button"
                      className="scrap-thumb"
                      onClick={() => setBookAt(i)}
                      onDoubleClick={(e) => burstHearts(e.clientX, e.clientY)}
                      aria-label={`Mở sách ở trang ${date.title}`}
                    >
                      <ScrapPageView page={page} pageNumber={i + 1} />
                    </button>

                    <div className="manga-scrap-score">
                      <span>Điểm của hai đứa</span>
                      <b className={summary.averageScore !== null ? 'is-num' : 'is-pending'}>
                        {summary.averageScore !== null
                          ? `${summary.averageScore.toFixed(1)}/10`
                          : 'Chờ đủ 2 người chấm'}
                      </b>
                    </div>

                    <div className="scrap-card-actions">
                      <button type="button" className="tactile-btn manga-ink-btn" onClick={() => setEditing(date)}>
                        Trang trí
                      </button>
                      <button type="button" className="tactile-btn ghost manga-ink-btn" onClick={() => setJournal(date)}>
                        Nhật ký
                      </button>
                      <button type="button" className="tactile-btn ghost manga-ink-btn" onClick={() => onRateDateClick(date)}>
                        {mine ? 'Sửa điểm' : 'Chấm điểm'}
                      </button>
                      <button
                        type="button"
                        className="tactile-btn ghost danger-text memory-delete manga-ink-btn"
                        disabled={deletePending}
                        aria-label={`Xóa kỷ niệm ${date.title}`}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleting(date);
                        }}
                      >
                        Xóa kỷ niệm
                      </button>
                    </div>

                    <span className="manga-scrap-folio" aria-hidden="true">
                      {i + 1}
                    </span>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {addingPage && (
          <Sheet
            title="Thêm trang kỷ niệm"
            onClose={() => setAddingPage(false)}
            maxWidth={460}
            className="couple-details-sheet manga-add-page-sheet"
          >
            <p className="manga-add-page-note">
              Sau mỗi buổi hẹn kết thúc, hai bạn chấm điểm xong là một trang mới sẽ tự động vào tuyển tập.
            </p>
            {rateableDates.length > 0 && (
              <div className="manga-add-page-list">
                {rateableDates.map((d) => (
                  <div key={d.id} className="manga-add-page-row">
                    <div>
                      <strong>{d.title}</strong>
                      {d.stages[0] && <p className="field-hint">{formatVnDateTime(d.stages[0].startAt)}</p>}
                    </div>
                    <button
                      type="button"
                      className="tactile-btn manga-ink-btn is-ink"
                      onClick={() => {
                        setAddingPage(false);
                        onRateDateClick(d);
                      }}
                    >
                      Chấm điểm
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="sheet-actions">
              <button type="button" className="tactile-btn ghost manga-ink-btn" onClick={() => setAddingPage(false)}>
                Đóng
              </button>
              {onCreateDateClick && (
                <button
                  type="button"
                  className="tactile-btn manga-ink-btn is-ink"
                  onClick={() => {
                    setAddingPage(false);
                    onCreateDateClick();
                  }}
                >
                  Tạo lịch hẹn mới
                </button>
              )}
            </div>
          </Sheet>
        )}

        {sharedSheets}
      </section>
    );
  }

  return renderShelf(false);

  function renderShelf(gothicShelf: boolean) {
    return (
    <section aria-labelledby="scrap-heading" className={`couple-details scrapbook-details${gothicShelf ? ' gothic-scrapbook' : ''}`}>
      <div className="page-head scrap-head">
        <div>
          <h2 id="scrap-heading" className="display-title page-title">
            Scrapbook kỷ niệm
          </h2>
          <p className="page-lead">Mỗi buổi hẹn là một trang. Trang trí theo ý hai đứa, rồi mở cả quyển ra lật xem.</p>
        </div>
        {pages.length > 0 && (
          <button type="button" className="tactile-btn hot" onClick={() => setBookAt(undefined)}>
            Xem cả quyển
          </button>
        )}
      </div>

      {pages.length === 0 ? (
        <div className="tactile-card scrap-empty">
          <CoupleArt art="selfie" decorative className="scrap-empty-art" />
          <h3 className="display-title">Quyển sách còn trống</h3>
          <p className="field-hint">Sau mỗi buổi hẹn, chấm điểm xong là trang mới tự xuất hiện ở đây.</p>
        </div>
      ) : (
        <div className="scrap-shelf">
          {gothicShelf ? <GothicBookCover coupleNames={names} pageCount={pages.length} onOpen={() => setBookAt(undefined)} /> : (
          <button type="button" className="scrap-cover-card" onClick={() => setBookAt(undefined)} aria-label="Mở sách từ bìa">
            <span className="scrap-cover-spine" aria-hidden="true" />
            <span className="display-title scrap-cover-title">
              {names[0]} &amp; {names[1]}
            </span>
            <CoupleArt art="hug" decorative className="scrap-cover-art" />
            <span className="scrap-cover-meta">{pages.length} trang</span>
          </button>
          )}

          {pages.map(({ date, page, custom }, i) => {
            const summary = summarizeDateRatings(ratings.filter((r) => r.dateId === date.id), threshold);
            const mine = ratings.find((r) => r.dateId === date.id && r.partnerId === viewerId);
            return (
              <article key={date.id} className="scrap-card" style={{ ['--tilt' as string]: `${i % 2 ? 1.6 : -1.4}deg` }}>
                <button
                  type="button"
                  className="scrap-thumb"
                  onClick={() => setBookAt(i)}
                  onDoubleClick={(e) => burstHearts(e.clientX, e.clientY)}
                  aria-label={`Mở sách ở trang ${date.title}`}
                >
                  <ScrapPageView page={page} pageNumber={i + 1} />
                </button>
                <div className="scrap-card-meta">
                  <h3 className="scrap-card-title">{date.title}</h3>
                  <p className="field-hint">
                    {date.stages[0] ? formatVnDateTime(date.stages[0].startAt) : ''}
                    {summary.averageScore !== null ? ` · ${summary.averageScore.toFixed(1)}/10` : ' · chờ đủ 2 người chấm'}
                    {custom ? '' : ' · bố cục gợi ý'}
                  </p>
                </div>
                <div className="scrap-card-actions">
                  <button type="button" className="tactile-btn" onClick={() => setEditing(date)}>
                    Trang trí
                  </button>
                  <button type="button" className="tactile-btn ghost" onClick={() => setJournal(date)}>
                    Nhật ký
                  </button>
                  <button type="button" className="tactile-btn ghost" onClick={() => onRateDateClick(date)}>
                    {mine ? 'Sửa điểm' : 'Chấm điểm'}
                  </button>
                  <button
                    type="button"
                    className="tactile-btn ghost danger-text memory-delete"
                    disabled={deletePending}
                    aria-label={`Xóa kỷ niệm ${date.title}`}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleting(date);
                    }}
                  >
                    Xóa kỷ niệm
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {sharedSheets}
    </section>
    );
  }
}
