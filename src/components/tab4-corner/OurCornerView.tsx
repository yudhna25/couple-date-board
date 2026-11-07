'use client';

import React, { useRef, useState } from 'react';
import { CoupleArt } from '@/components/CoupleArt';
import { PartnerAvatar } from '@/components/PartnerAvatar';
import { ProfileSheet } from '@/components/tab4-corner/ProfileSheet';
import { burstHearts, flyHearts } from '@/lib/hearts';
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
  onSaveProfile: (partnerId: PartnerId, patch: Partial<PartnerProfile>) => Promise<void>;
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
  onSaveProfile,
}: OurCornerViewProps) {
  const [boingPartner, setBoingPartner] = useState<PartnerId | null>(null);
  const [editingOwn, setEditingOwn] = useState(false);
  const [nickDraft, setNickDraft] = useState<Record<PartnerId, string>>({ partner_a: '', partner_b: '' });
  const [hugging, setHugging] = useState(false);
  const avatarRefs = useRef<Record<PartnerId, HTMLSpanElement | null>>({ partner_a: null, partner_b: null });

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
  const other: PartnerId = viewerId === 'partner_a' ? 'partner_b' : 'partner_a';

  function triggerBuddyBoing(pid: PartnerId) {
    setBoingPartner(pid);
    setTimeout(() => setBoingPartner((cur) => (cur === pid ? null : cur)), 650);
  }

  async function sendHug() {
    const from = avatarRefs.current[viewerId];
    const to = avatarRefs.current[other];
    if (!from || !to || hugging) return;
    setHugging(true);
    await flyHearts(from, to, 10);
    triggerBuddyBoing(other);
    setHugging(false);
  }

  async function addNick(pid: PartnerId) {
    const n = nickDraft[pid].trim();
    const list = partners[pid].nicknames || [];
    if (!n || list.includes(n)) return;
    await onSaveProfile(pid, { nicknames: [...list, n] });
    setNickDraft((d) => ({ ...d, [pid]: '' }));
  }

  return (
    <section aria-labelledby="corner-heading">
      <div className="page-head">
        <h2 id="corner-heading" className="display-title page-title">
          Góc đôi mình
        </h2>
        <p className="page-lead">Chạm vào người kia để họ nhún nhảy. Thêm biệt danh cho nhau, hoặc gửi một cái ôm.</p>
      </div>

      <div className="buddy-grid">
        {(['partner_a', 'partner_b'] as PartnerId[]).map((pid) => {
          const p = partners[pid];
          const isMe = pid === viewerId;
          const fullArt = p.gender === 'female' ? 'girl' : p.gender === 'male' ? 'boy' : null;
          return (
            <article key={pid} className={`bcard buddy ${boingPartner === pid ? 'boing' : ''}`}>
              {fullArt && !p.avatarUrl && (
                <CoupleArt art={fullArt} decorative className="buddy-mascot" />
              )}
              <button
                type="button"
                className="buddy-face"
                onClick={(e) => {
                  triggerBuddyBoing(pid);
                  burstHearts(e.clientX || e.currentTarget.getBoundingClientRect().left + 48, e.clientY || e.currentTarget.getBoundingClientRect().top + 48, 8);
                }}
                aria-label={`Chọc ${p.displayName}`}
              >
                <PartnerAvatar partner={p} size={96} ref={(el) => { avatarRefs.current[pid] = el; }} />
              </button>
              <h3 className="display-title buddy-name">
                {p.displayName}
                {isMe && <span className="buddy-me">bạn</span>}
              </h3>

              {(p.nicknames || []).length > 0 && (
                <ul className="nick-list centered" aria-label={`Biệt danh của ${p.displayName}`}>
                  {(p.nicknames || []).map((n) => (
                    <li key={n} className="nick-chip">
                      {n}
                    </li>
                  ))}
                </ul>
              )}

              {p.catchphrase && <div className="bbub">“{p.catchphrase}”</div>}

              <div className="buddy-actions">
                {isMe ? (
                  <button type="button" className="tactile-btn ghost" onClick={() => setEditingOwn(true)}>
                    Sửa hồ sơ
                  </button>
                ) : (
                  <>
                    <button type="button" className="tactile-btn hot" onClick={sendHug} disabled={hugging}>
                      {hugging ? 'Đang gửi…' : 'Gửi một cái ôm'}
                    </button>
                    <form
                      className="todo-add nick-add"
                      onSubmit={(e) => {
                        e.preventDefault();
                        addNick(pid);
                      }}
                    >
                      <label htmlFor={`nick-${pid}`} className="visually-hidden">
                        Thêm biệt danh cho {p.displayName}
                      </label>
                      <input
                        id={`nick-${pid}`}
                        className="text-input"
                        maxLength={24}
                        placeholder={`Biệt danh mới cho ${p.displayName}`}
                        value={nickDraft[pid]}
                        onChange={(e) => setNickDraft((d) => ({ ...d, [pid]: e.target.value }))}
                      />
                      <button type="submit" className="tactile-btn ghost">
                        Thêm
                      </button>
                    </form>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {editingOwn && (
        <ProfileSheet
          profile={partners[viewerId]}
          onClose={() => setEditingOwn(false)}
          onSave={(patch) => onSaveProfile(viewerId, patch)}
        />
      )}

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
