'use client';

import React, { useState } from 'react';
import {
  DateEventLog,
  DatePlan,
  INTIMACY_LABELS,
  RandomEventCard,
} from '@/types/domain';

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

  async function handleDrawCard() {
    setLoading(true);
    try {
      const res = await fetch(`/api/dates/${date.id}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'draw' }),
      });
      const data = await res.json();
      if (data.card) {
        setActiveCard(data.card);
        setAnswerText('');
        setMediaDataUrl(null);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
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
              borderRadius: 999,
              background: 'var(--violet)',
              color: '#fff',
              fontSize: '0.75rem',
              fontWeight: 800,
              marginBottom: 4,
            }}
          >
            ✨ SỰ KIỆN NGẪU NHIÊN TRONG LÚC HẸN ({date.vibe ? INTIMACY_LABELS[date.vibe] : 'Couple'})
          </span>
          <h3 className="display-title" style={{ fontSize: '1.45rem' }}>
            Khuấy động không khí & Lưu khoảnh khắc ({logsForDate.length} kỷ niệm đã lưu)
          </h3>
        </div>

        <button
          type="button"
          onClick={handleDrawCard}
          disabled={loading}
          className="tactile-btn"
        >
          🎲 Rút thẻ tương tác ngẫu nhiên
        </button>
      </div>

      {activeCard && (
        <div
          style={{
            marginTop: 14,
            padding: 16,
            borderRadius: 18,
            background: 'var(--bg)',
            border: '2.5px solid var(--border)',
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--violet)', marginBottom: 4 }}>
            {activeCard.type === 'selfie'
              ? '📸 THỬ THÁCH CÙNG SELFIE'
              : activeCard.type === 'question'
              ? '💬 CÂU HỎI KẾT NỐI ĐÔI MÌNH'
              : '🔥 THỬ THÁCH TƯƠNG TÁC NHỎ'}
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
                  borderRadius: 12,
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
                borderRadius: 12,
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
            ✅ Đã hoàn thành thử thách! (+1 Kỷ niệm)
          </button>
        </div>
      )}
    </div>
  );
}
