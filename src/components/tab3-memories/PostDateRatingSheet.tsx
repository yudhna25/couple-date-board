'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { Rose } from '@/components/gothic/Rose';
import { buzz, petalBurst, reducedMotion } from '@/components/gothic/motion';
import { hasRun } from '@/components/gothic/once';
import { gothicSound } from '@/components/gothic/sound';
import { ratedMoment, type GothicMoment } from '@/lib/gothic-moments';
import { ScrapPageView } from './scrap/ScrapPageView';
import { CoupleArt, CoupleArtKey } from '@/components/CoupleArt';
import { DatePlan, DateRating, PartnerId, ScrapPage } from '@/types/domain';
import { validateRatingInput } from '@/lib/ratings';
import { burstHearts } from '@/lib/hearts';
import { requestMutation as fetch } from '@/lib/request';

interface PostDateRatingSheetProps {
  date: DatePlan;
  partnerId: PartnerId;
  threshold: number;
  /** This partner's earlier rating, so re-opening the sheet edits it instead of silently replacing it. */
  existing?: DateRating | null;
  onClose: () => void;
  onSubmitted: (showConfirmation?: boolean) => Promise<void>;
  pressPage?: ScrapPage;
  onGothicRated?: (moment: GothicMoment) => void;
}

function moodFor(score: number, threshold: number): { art: CoupleArtKey; line: string } {
  if (score < threshold) return { art: 'sulk', line: 'Hơi hụt hẫng một chút' };
  if (score < 8) return { art: 'shy', line: 'Vui, nhưng còn có thể tuyệt hơn' };
  if (score < 9.5) return { art: 'hug', line: 'Một buổi hẹn thật đáng nhớ' };
  return { art: 'love', line: 'Hoàn hảo, muốn đi lại ngay' };
}

export function PostDateRatingSheet({
  date,
  partnerId,
  threshold,
  existing,
  onClose,
  onSubmitted,
  pressPage,
  onGothicRated,
}: PostDateRatingSheetProps) {
  const gothic = useArtStyle() === 'gothic';
  const [pressing, setPressing] = useState<GothicMoment | null>(null);
  const uid = useId();
  const reasonRef = useRef<HTMLTextAreaElement | null>(null);
  const [score, setScore] = useState<number>(existing?.score ?? 8);
  const [comment, setComment] = useState<string>(existing?.comment ?? '');
  const [lowScoreReason, setLowScoreReason] = useState<string>(existing?.lowScoreReason ?? '');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isLowScore = score < threshold;
  const mood = moodFor(score, threshold);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const check = validateRatingInput({ score, comment, lowScoreReason }, threshold);
    if (!check.valid) {
      setReasonError('Viết đôi dòng cho người ấy nhé, để lần sau hai bạn cùng làm tốt hơn.');
      reasonRef.current?.focus();
      return;
    }
    setReasonError(null);
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/dates/${date.id}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score,
          comment,
          lowScoreReason: isLowScore ? lowScoreReason.trim() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Chưa lưu được điểm. Thử lại nhé.');
        return;
      }
      if (gothic && pressPage && onGothicRated) {
        const moment = ratedMoment(date, Date.now(), partnerId);
        if (!hasRun(moment.key)) {
          await onSubmitted(false);
          setPressing(moment);
          return;
        }
      }
      await onSubmitted();
      if (!gothic && score >= 9) burstHearts(window.innerWidth / 2, window.innerHeight * 0.45, 22);
      onClose();
    } catch {
      setError('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  if (pressing && pressPage) {
    return (
      <Sheet title="Ép hoa vào trang sách" maxWidth={540}>
        <PressedRose page={pressPage} done={() => {
          onGothicRated?.(pressing);
          onClose();
        }} />
      </Sheet>
    );
  }

  return (
    <Sheet title={existing ? 'Sửa điểm buổi hẹn' : 'Buổi hẹn hôm nay thế nào?'} onClose={onClose} maxWidth={540}>
      <form onSubmit={handleSubmit} noValidate className="date-form">
        <div className="score-stage">
          <CoupleArt key={mood.art} art={mood.art} decorative className="score-art" />
          <div className="score-readout">
            <span className="score-date">{date.title}</span>
            <output htmlFor={`${uid}-score`} className="score-num tabular-nums" aria-live="polite">
              {score.toFixed(1)}
              <span className="score-of">/10</span>
            </output>
            <span className="score-mood">{mood.line}</span>
          </div>
          <label htmlFor={`${uid}-score`} className="visually-hidden">
            Điểm cho buổi hẹn, từ 1 đến 10
          </label>
          <input
            id={`${uid}-score`}
            type="range"
            min={1}
            max={10}
            step={0.5}
            value={score}
            onChange={(e) => setScore(Number(e.target.value))}
            className="score-range"
            style={{ '--fill': `${((score - 1) / 9) * 100}%` } as React.CSSProperties}
            aria-valuetext={`${score.toFixed(1)} trên 10`}
          />
          <div className="score-scale" aria-hidden="true">
            <span>1</span>
            <span>5</span>
            <span>10</span>
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor={`${uid}-comment`}>
            Khoảnh khắc bạn thích nhất
          </label>
          <textarea
            id={`${uid}-comment`}
            className="text-input"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Ví dụ: lúc hai đứa cười như điên ở quán kem"
          />
        </div>

        {isLowScore && (
          <div className="letter">
            <label className="letter-title" htmlFor={`${uid}-reason`}>
              Điều mình mong lần sau
            </label>
            <p className="letter-note">
              Dưới {threshold.toFixed(1)} điểm thì viết đôi dòng thật lòng nhé. Cả hai sẽ cùng đọc trong Kho kỷ niệm, và có thể
              đánh dấu “đã nói chuyện” khi xong.
            </p>
            <textarea
              id={`${uid}-reason`}
              ref={reasonRef}
              className="text-input letter-input"
              rows={3}
              value={lowScoreReason}
              onChange={(e) => {
                setLowScoreReason(e.target.value);
                if (reasonError) setReasonError(null);
              }}
              placeholder="Ví dụ: Lần sau mình đặt bàn trước để khỏi đứng chờ nhé"
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={reasonError ? `${uid}-reason-err` : undefined}
            />
            {reasonError && (
              <p id={`${uid}-reason-err`} className="field-error">
                {reasonError}
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="form-alert" role="alert">
            {error}
          </div>
        )}

        <div className="form-submit">
          <button type="submit" disabled={submitting} className="tactile-btn hot">
            {submitting ? 'Đang lưu…' : existing ? 'Lưu điểm mới' : 'Lưu điểm vào kho kỷ niệm'}
          </button>
          <p className="field-hint">Buổi hẹn vào Kho kỷ niệm khi cả hai đã chấm điểm.</p>
        </div>
      </form>
    </Sheet>
  );
}

function PressedRose({ page, done }: { page: ScrapPage; done(): void }) {
  const rose = useRef<HTMLSpanElement>(null);
  const finish = useRef(done);
  finish.current = done;

  useEffect(() => {
    const still = reducedMotion();
    const contact = window.setTimeout(() => {
      gothicSound.play('press');
      const bounds = rose.current?.getBoundingClientRect();
      if (!still && bounds) {
        void petalBurst(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, { n: 6, heart: false, power: .5 });
        buzz(14);
      }
    }, still ? 0 : 800);
    const end = window.setTimeout(() => finish.current(), still ? 150 : 1120);
    return () => { clearTimeout(contact); clearTimeout(end); };
  }, []);

  return (
    <div className="gothic-press-page" aria-hidden="true">
      <ScrapPageView page={page} />
      <span className="gothic-press-rose" ref={rose}><Rose state="open" /></span>
    </div>
  );
}
