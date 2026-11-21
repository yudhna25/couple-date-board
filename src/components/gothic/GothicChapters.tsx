'use client';

import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import type { CreatedDatesQueueProps } from '@/components/tab2-history/CreatedDatesQueue';
import { chapterLore, toRoman } from '@/lib/gothic-lore';
import { canMutateDate } from '@/lib/secret-guard';
import { formatVnDateTime, getFirstStageStartMs, resolveDateState } from '@/lib/time';
import type { DatePlan } from '@/types/domain';
import { Rose } from './Rose';
import { bloom, buzz, drawOut, EASE_OUT, reducedMotion, revive, wither } from './motion';
import { hasRun, markRun } from './once';
import { gothicSound } from './sound';
import { coil, thornPath } from './thorns';

const knot = thornPath(coil(20, 18, 18, 2.6, 7), { steps: 90, every: 6, len: 2.8 });
const oath = 'Gai giữ lời hứa thay bạn.';

export async function deleteChapter(
  list: HTMLOListElement | null, id: string, remove: CreatedDatesQueueProps['onDeleteDate'],
) {
  const row = Array.from(list?.children ?? []).find((el) => el.getAttribute('data-date-id') === id);
  const rose = row?.querySelector<SVGSVGElement>('.gothic-chapter-rose');
  if (!row || !rose || typeof row.animate !== 'function' || reducedMotion()) return remove(id);

  const effects = gsap.context(() => {
    void wither(rose); // spec §7.4: the rose withers and the row fades in 450 ms
  });
  const fade = row.animate({ opacity: [1, 0] }, { duration: 450, easing: EASE_OUT, fill: 'forwards' });
  try {
    await fade.finished;
    await remove(id);
  } finally {
    fade.cancel();
    effects.revert();
  }
}

type Props = Omit<CreatedDatesQueueProps, 'onDeleteDate'> & {
  onRequestDelete: (date: DatePlan) => void;
  listRef: React.RefObject<HTMLOListElement | null>;
};

export function GothicChapters({ dates, viewerId, partners, nowMs, onEditDate, onRequestDelete, trash, listRef }: Props) {
  const previousTrash = useRef(trash);
  useLayoutEffect(() => {
    const before = previousTrash.current;
    previousTrash.current = trash;
    if (!listRef.current || !before?.length || before === trash) return;
    const remaining = new Set(trash?.map(({ id }) => id));
    const restored = new Set(before.filter(({ id }) => !remaining.has(id)).map(({ id }) => id));
    for (const row of Array.from(listRef.current.children)) {
      if (!restored.has(row.getAttribute('data-date-id') ?? '')) continue;
      const rose = row.querySelector<SVGSVGElement>('.gothic-chapter-rose');
      if (rose && !row.hasAttribute('data-unwrapping') && rose.dataset.state !== 'black') void revive(rose);
    }
  }, [trash, listRef]);

  return (
    <section aria-label="Lịch sử cuộc hẹn đã tạo" className="gothic-calendar">
      <header className="gothic-calendar-head">
        <h2>Lịch hẹn đã tạo</h2>
        <p>Mới tạo nằm trên cùng.</p>
      </header>
      {dates.length ? (
        <ol className="gothic-chapters" ref={listRef}>
          {dates.map((date, index) => <Chapter key={date.id} {...{
            date, index, viewerId, nowMs, onEditDate, onRequestDelete,
            creator: partners[date.creatorId]?.displayName || date.creatorId,
          }} />)}
        </ol>
      ) : <p className="gothic-calendar-empty">Chưa có lịch hẹn sắp tới nào trong hàng chờ.</p>}
    </section>
  );
}

type ChapterProps = Pick<Props, 'viewerId' | 'nowMs' | 'onEditDate' | 'onRequestDelete'> & {
  date: DatePlan;
  index: number;
  creator: string;
};

function holdChapter(event: React.PointerEvent<HTMLLIElement>) {
  if (event.isPrimary && event.pointerType !== 'mouse') {
    event.currentTarget.toggleAttribute('data-held', event.type === 'pointerdown');
  }
}

function Chapter({ date, index, viewerId, nowMs, creator, onEditDate, onRequestDelete }: ChapterProps) {
  const row = useRef<HTMLLIElement>(null);
  const state = resolveDateState(date, viewerId, nowMs);
  const secret = date.visibility === 'secret';
  // The server refetch supplies the real title when a previously redacted date opens.
  const locked = state.isSecretLocked || (viewerId !== date.creatorId && !!date.isLockedSecret);
  const revealed = secret && !locked && !!date.revealAt && nowMs >= Date.parse(date.revealAt);
  const roseState = locked ? 'black' : revealed || state.phase === 'after' ? 'open' : 'bud';
  const dateMs = getFirstStageStartMs(date);
  const when = Number.isFinite(dateMs) ? formatVnDateTime(new Date(dateMs).toISOString()) : '';

  useLayoutEffect(() => {
    if (!revealed || !row.current) return;
    const key = 'unwrap:' + date.id;
    if (hasRun(key)) return;
    const el = row.current;
    const rose = el.querySelector<SVGSVGElement>('.gothic-chapter-rose')!;
    const coilPath = el.querySelector<SVGPathElement>('.gothic-chapter-coil path')!;
    let effects: gsap.Context | undefined;
    let end: ReturnType<typeof setTimeout> | undefined;
    const motion = !reducedMotion();
    if (motion) {
      el.dataset.unwrapping = '';
      rose.dataset.state = 'black';
    }
    // Wait until the effect survives Strict Mode's first cleanup before consuming the moment.
    const frame = requestAnimationFrame(() => {
      if (hasRun(key)) {
        finish();
        return;
      }
      markRun(key);
      gothicSound.play('reveal');
      buzz(12);
      if (!motion) return;
      effects = gsap.context(() => {
        void drawOut(coilPath);
        void bloom(rose);
      });
      end = setTimeout(finish, 1200);
    });
    function finish() {
      delete el.dataset.unwrapping;
      if (rose.dataset.state === 'black' && !el.hasAttribute('data-locked')) rose.dataset.state = 'open';
      effects?.revert();
    }
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(end);
      finish();
    };
  }, [date.id, revealed]);

  return (
    <li ref={row} className="gothic-chapter" data-date-id={date.id} data-locked={locked || undefined}
      onPointerDown={holdChapter} onPointerUp={holdChapter} onPointerCancel={holdChapter}
      onPointerLeave={holdChapter} onLostPointerCapture={holdChapter}
      style={index < 6 ? { animationDelay: `${index * 40}ms` } : undefined}>
      <div className="gothic-chapter-mark" aria-hidden="true">
        <Rose state={roseState} className="gothic-chapter-rose" />
        {secret && <svg className="gothic-chapter-coil" viewBox="0 0 40 44"><path d={knot} /></svg>}
      </div>
      <div className="gothic-chapter-copy">
        <span className="gothic-chapter-number">Chương {toRoman(index + 1) || index + 1}</span>
        <h3>{locked ? 'Lịch hẹn bí mật' : date.title}</h3>
        {locked ? (
          <p>Mở khóa lúc {formatVnDateTime(date.revealAt!)}</p>
        ) : (
          <p>{when && `${when} · `}{date.stages.length} chặng</p>
        )}
        <p className="gothic-chapter-lore">{locked ? oath : chapterLore(date)}</p>
        <p className="gothic-chapter-byline">{secret ? 'Bí mật' : 'Công khai'} · Tạo bởi {creator}</p>
        {canMutateDate(date, viewerId, nowMs) && !locked && (
          <div className="gothic-chapter-actions">
            <button type="button" className="tactile-btn ghost" onClick={() => onEditDate(date)}>Sửa</button>
            <button type="button" className="tactile-btn ghost danger-text" onClick={() => onRequestDelete(date)}>Xóa</button>
          </div>
        )}
      </div>
    </li>
  );
}
