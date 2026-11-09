'use client';

import React, { useEffect, useState } from 'react';
import {
  DateEventLog,
  DatePlan,
  EventFlavor,
  INTIMACY_LABELS,
  RandomEventCard,
} from '@/types/domain';
import { fileToDataUrl } from '@/lib/image';
import { requestMutation as fetch } from '@/lib/request';

const FLAVOR_LABELS: Record<EventFlavor, string> = {
  pick: 'Chọn 1 trong 2',
  who: 'Ai dễ… hơn?',
  quick: 'Hỏi nhanh đáp gọn',
  game: 'Mini game',
  secret: 'Nhiệm vụ bí mật',
};

function cardLabel(card: RandomEventCard): string {
  if (card.flavor) return FLAVOR_LABELS[card.flavor];
  if (card.type === 'selfie') return 'Thử thách selfie';
  if (card.type === 'question') return 'Câu hỏi kết nối';
  return 'Thử thách nhỏ';
}

/** Cards already shown on this device for this date, so a reload doesn't bring repeats back. */
function seenKey(dateId: string) {
  return `cdb-seen-cards:${dateId}`;
}
function readSeen(dateId: string): string[] {
  try {
    const raw = localStorage.getItem(seenKey(dateId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function writeSeen(dateId: string, ids: string[]) {
  try {
    localStorage.setItem(seenKey(dateId), JSON.stringify(ids.slice(-500)));
  } catch {
    /* private mode: repeats are fine */
  }
}

interface RandomEventBannerProps {
  date: DatePlan;
  logsForDate: DateEventLog[];
  onEventCompleted: (log: DateEventLog) => void;
}

export function RandomEventBanner({
  date,
  logsForDate,
  onEventCompleted,
}: RandomEventBannerProps) {
  const [activeCard, setActiveCard] = useState<RandomEventCard | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [mediaDataUrl, setMediaDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [deck, setDeck] = useState<{ remaining: number; total: number } | null>(null);

  useEffect(() => {
    setSeenIds(readSeen(date.id));
  }, [date.id]);

  async function handleDrawCard() {
    setLoading(true);
    try {
      const res = await fetch(`/api/dates/${date.id}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'draw',
          seenIds,
          lastType: activeCard?.type,
          currentId: activeCard?.id,
        }),
      });
      const data = await res.json();
      if (data.card) {
        const card: RandomEventCard = data.card;
        setActiveCard(card);
        setAnswerText('');
        setMediaDataUrl(null);
        // Once the whole deck has been seen, start a fresh round instead of growing the list forever.
        const next = data.remaining === 0 ? [card.id] : [...seenIds.filter((x) => x !== card.id), card.id];
        setSeenIds(next);
        writeSeen(date.id, next);
        if (typeof data.total === 'number') setDeck({ remaining: data.remaining, total: data.total });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      // A phone photo is several MB; shrink it first so saving and reloading stay quick.
      setMediaDataUrl(await fileToDataUrl(file, { maxSide: 1280, quality: 0.8 }));
    } catch {
      setMediaDataUrl(null);
    }
  }

  async function handleCompleteChallenge() {
    if (!activeCard) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/dates/${date.id}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete',
          eventId: activeCard.id,
          type: activeCard.type,
          promptText: activeCard.promptText,
          answerText:
            activeCard.type === 'challenge'
              ? 'Đã hoàn thành thử thách! (+1 Kỷ niệm)'
              : answerText.trim(),
          mediaUrl: mediaDataUrl || undefined,
        }),
      });
      const data = await res.json();
      if (data.log) {
        onEventCompleted(data.log);
        setActiveCard(null);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="tactile-card"
      style={{
        background: 'var(--card)',
        borderColor: 'var(--violet)',
        marginBottom: 20,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <span
            style={{
              display: 'inline-block',
              padding: '3px 10px',
              borderRadius: 'var(--world-radius-99px)',
              background: 'var(--ink)',
              color: 'var(--bg)',
              fontSize: '0.75rem',
              fontWeight: 800,
              marginBottom: 4,
            }}
          >
            Thẻ thử thách · {date.vibe ? INTIMACY_LABELS[date.vibe] : 'Đôi mình'}
          </span>
          <h3 className="display-title" style={{ fontSize: '1.45rem' }}>
            Rút một thẻ cho vui ({logsForDate.length} đã lưu)
          </h3>
          {deck && (
            <p className="deck-note">
              {deck.remaining > 0
                ? `Còn ${deck.remaining}/${deck.total} thẻ chưa rút`
                : `Đã rút hết ${deck.total} thẻ, lượt sau bắt đầu vòng mới`}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleDrawCard}
          disabled={loading}
          className="tactile-btn"
        >
          {activeCard ? 'Đổi thẻ khác' : 'Rút thẻ'}
        </button>
      </div>

      {activeCard && (
        <div className="event-card"
          style={{
            marginTop: 14,
            padding: 16,
            borderRadius: 'var(--world-radius-18px)',
            background: 'var(--bg)',
            border: '2.5px solid var(--border)',
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--violet)', marginBottom: 4 }}>
            {cardLabel(activeCard)}
          </div>
          <p style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 12 }}>
            “{activeCard.promptText}”
          </p>

          {activeCard.type === 'selfie' && (
            <div style={{ marginBottom: 12 }}>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                style={{ marginBottom: 8 }}
              />
              {mediaDataUrl && (
                <img
                  src={mediaDataUrl}
                  alt="Selfie kỷ niệm"
                  style={{
                    display: 'block',
                    maxWidth: 200,
                    borderRadius: 14,
                    border: '2px solid #221429',
                    marginTop: 6,
                  }}
                />
              )}
              <input
                type="text"
                placeholder="Ghi chú ngắn cho bức ảnh (tùy chọn)..."
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--world-radius-12px)',
                  border: '1.5px solid var(--border)',
                  marginTop: 8,
                }}
              />
            </div>
          )}

          {activeCard.type === 'question' && (
            <textarea
              rows={2}
              placeholder="Nhập câu trả lời của hai bạn để lưu vào Kho kỷ niệm..."
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 'var(--world-radius-12px)',
                border: '2px solid var(--border)',
                marginBottom: 10,
                fontFamily: 'inherit',
              }}
            />
          )}

          <button
            type="button"
            onClick={handleCompleteChallenge}
            disabled={loading || (activeCard.type === 'question' && !answerText.trim())}
            className="tactile-btn hot"
          >
            Xong, đã lưu vào kỷ niệm
          </button>
        </div>
      )}
    </div>
  );
}
