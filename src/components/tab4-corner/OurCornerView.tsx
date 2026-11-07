'use client';

import React, { useState } from 'react';
import { computeCoupleStats } from '@/lib/ratings';
import {
  DatePlan,
  DateRating,
  INTIMACY_LABELS,
  PartnerId,
  PartnerProfile,
} from '@/types/domain';

interface OurCornerViewProps {
  partners: Record<PartnerId, PartnerProfile>;
  dates: DatePlan[];
  ratings: DateRating[];
  relationshipStartIso: string;
  nowMs: number;
  threshold: number;
  viewerId: PartnerId;
  onChangeThreshold: (value: number) => Promise<void>;
  onResolveNote: (dateId: string, ratingId: string) => Promise<void>;
  onUpdateCatchphrase: (partnerId: PartnerId, newCatchphrase: string) => Promise<void>;
}

export function OurCornerView({
  partners,
  dates,
  ratings,
  relationshipStartIso,
  nowMs,
  threshold,
  viewerId,
  onChangeThreshold,
  onResolveNote,
  onUpdateCatchphrase,
}: OurCornerViewProps) {
  const [boingPartner, setBoingPartner] = useState<PartnerId | null>(null);
  const [editingPartner, setEditingPartner] = useState<PartnerId | null>(null);
  const [draftPhrase, setDraftPhrase] = useState('');

  const archivedDates = dates.filter(
    (d) => d.status === 'archived' || d.status === 'pending_rating'
  );
  const stats = computeCoupleStats(
    archivedDates,
    ratings,
    relationshipStartIso,
    nowMs,
    threshold
  );

  function triggerBuddyBoing(pid: PartnerId) {
    setBoingPartner(pid);
    setTimeout(() => setBoingPartner((cur) => (cur === pid ? null : cur)), 650);
  }

  return (
    <section aria-label="Góc đôi mình">
      <div style={{ marginBottom: 18 }}>
        <h2 className="display-title" style={{ fontSize: '2rem' }}>
          Góc đôi mình
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Chạm vào thẻ của mỗi người để nghe câu cửa miệng.
        </p>
      </div>

      {/* 2 Interactive Buddy Cards (.bcard & .bbub) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 18,
          marginBottom: 24,
        }}
      >
        {(['partner_a', 'partner_b'] as PartnerId[]).map((pid) => {
          const p = partners[pid];
          const isBoing = boingPartner === pid;
          return (
            <div
              key={pid}
              onClick={() => triggerBuddyBoing(pid)}
              className={`bcard ${isBoing ? 'boing' : ''}`}
            >
              <div
                style={{
                  width: 84,
                  height: 84,
                  margin: '0 auto 10px',
                  borderRadius: '50%',
                  background: pid === 'partner_a' ? 'var(--sun)' : 'var(--violet)',
                  border: '3px solid #221429',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2.8rem',
                  boxShadow: 'var(--shadow-sm)',
                  transform: isBoing ? 'rotate(8deg) scale(1.08)' : 'none',
                  transition: 'transform 0.25s ease',
                }}
              >
                <span className={`partner-mono ${pid === 'partner_b' ? 'is-b' : ''}`} aria-hidden="true">{p.displayName.trim().charAt(0).toUpperCase()}</span>
              </div>

              <h3 className="display-title" style={{ fontSize: '1.6rem' }}>
                {p.displayName}
              </h3>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 700 }}>
                {p.email}
              </div>

              <div className="bbub">“{p.catchphrase}”</div>

              <div
                style={{ marginTop: 10 }}
                onClick={(e) => e.stopPropagation()}
              >
                {editingPartner === pid ? (
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <input
                      type="text"
                      value={draftPhrase}
                      onChange={(e) => setDraftPhrase(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '6px 10px',
                        borderRadius: 10,
                        border: '1.5px solid var(--border)',
                      }}
                    />
                    <button
                      type="button"
                      className="tactile-btn hot"
                      style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                      onClick={async () => {
                        if (draftPhrase.trim()) {
                          await onUpdateCatchphrase(pid, draftPhrase.trim());
                        }
                        setEditingPartner(null);
                      }}
                    >
                      Lưu
                    </button>
                  </div>
                ) : pid === viewerId ? (
                  <button
                    type="button"
                    className="tactile-btn ghost"
                    style={{ padding: '5px 12px', fontSize: '0.78rem', marginTop: 6 }}
                    onClick={() => {
                      setEditingPartner(pid);
                      setDraftPhrase(p.catchphrase);
                    }}
                  >
                    Đổi câu cửa miệng
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Love Statistics Dashboard */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
          marginBottom: 24,
        }}
      >
        <div className="tactile-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--muted)' }}>
            SỐ NGÀY BÊN NHAU
          </div>
          <div className="display-title tabular-nums" style={{ fontSize: '2.4rem', color: 'var(--hot)' }}>
            {stats.daysTogether} ngày
          </div>
        </div>

        <div className="tactile-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--muted)' }}>
            BUỔI HẸN HOÀN THÀNH
          </div>
          <div className="display-title tabular-nums" style={{ fontSize: '2.4rem' }}>
            {stats.completedDatesCount} buổi
          </div>
        </div>

        <div className="tactile-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--muted)' }}>
            ĐIỂM HẠNH PHÚC TRUNG BÌNH
          </div>
          <div className="display-title tabular-nums" style={{ fontSize: '2.4rem', color: 'var(--earth)' }}>
            {stats.overallHappinessAvg !== null ? `${stats.overallHappinessAvg}/10` : '—'}
          </div>
        </div>

        <div className="tactile-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--muted)' }}>
            VIBE YÊU THÍCH NHẤT
          </div>
          <div className="display-title" style={{ fontSize: '1.65rem', marginTop: 6 }}>
            {stats.favoriteVibe ? INTIMACY_LABELS[stats.favoriteVibe] : 'Đa dạng'}
          </div>
        </div>
      </div>

      {/* Recent Low-Score Notes Reminder */}
      <div className="tactile-card">
        <h3 className="display-title" style={{ fontSize: '1.5rem', marginBottom: 4 }}>
          Lời nhắn cho lần sau
        </h3>
        <p className="field-hint" style={{ marginBottom: 12 }}>
          Những điều hai bạn muốn làm tốt hơn. Nói chuyện xong thì cất đi nhé.
        </p>
        <div className="threshold-rule">
          <label htmlFor="threshold-select" className="field-label sm">
            Viết lời nhắn khi chấm dưới
          </label>
          <select
            id="threshold-select"
            className="text-input threshold-select"
            value={threshold}
            onChange={(e) => onChangeThreshold(Number(e.target.value))}
          >
            {[4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8].map((v) => (
              <option key={v} value={v}>
                {v.toFixed(1)} điểm
              </option>
            ))}
          </select>
        </div>
        {stats.recentLowScoreNotes.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontWeight: 600 }}>
            Không còn lời nhắn nào đang chờ. Hai bạn đang làm rất tốt.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {stats.recentLowScoreNotes.map((note) => (
              <div key={note.ratingId} className="letter">
                <div className="letter-from">
                  {note.partnerId === viewerId ? 'Bạn viết' : `${partners[note.partnerId].displayName} viết`} ·{' '}
                  {note.dateTitle}
                </div>
                <p className="letter-body">“{note.reason}”</p>
                <button
                  type="button"
                  className="tactile-btn ghost letter-done"
                  onClick={() => onResolveNote(note.dateId, note.ratingId)}
                >
                  Đã nói chuyện rồi
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
