'use client';

import React, { useState } from 'react';
import {
  CreateDateInput,
  CreateDateStageInput,
  DatePlan,
  DateVisibility,
  INTIMACY_LABELS,
  IntimacyLevel,
  STAGE_VIBE_LABELS,
  StageVibe,
} from '@/types/domain';
import { validateDatePayload } from '@/lib/validation';

interface CreateDateModalProps {
  initialDate?: DatePlan | null;
  onClose: () => void;
  onSave: (payload: CreateDateInput, editingId?: string) => Promise<void>;
}

export function CreateDateModal({
  initialDate,
  onClose,
  onSave,
}: CreateDateModalProps) {
  const [title, setTitle] = useState(initialDate?.title || '');
  const [visibility, setVisibility] = useState<DateVisibility>(
    initialDate?.visibility || 'public'
  );
  const [revealAt, setRevealAt] = useState(
    initialDate?.revealAt ? initialDate.revealAt.slice(0, 16) : '2026-11-15T12:00'
  );
  const [vibe, setVibe] = useState<IntimacyLevel>(initialDate?.vibe || 'serious');
  const [stages, setStages] = useState<
    Array<CreateDateStageInput & { todoInput?: string }>
  >(
    initialDate && initialDate.stages.length > 0
      ? initialDate.stages.map((s) => ({
          startAt: s.startAt.slice(0, 16),
          endAt: s.endAt.slice(0, 16),
          title: s.title,
          vibe: s.vibe,
          locationName: s.locationName,
          mapUrl: s.mapUrl || '',
          dresscode: s.dresscode || '',
          description: s.description || '',
          todos: s.todos || [],
          todoInput: (s.todos || []).map((t) => t.text).join(', '),
        }))
      : [
          {
            startAt: '2026-11-15T18:00',
            endAt: '2026-11-15T20:00',
            title: 'Ăn tối ấm cúng',
            vibe: 'food',
            locationName: 'Nhà hàng Quận 1',
            mapUrl: '',
            dresscode: 'Smart Casual',
            description: '',
            todos: [],
            todoInput: 'Đặt bàn trước, Mang máy ảnh',
          },
        ]
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  function toIsoWithVnOffset(localVal: string): string {
    if (!localVal) return '';
    if (localVal.includes('+') || localVal.endsWith('Z')) return localVal;
    return `${localVal}:00+07:00`;
  }

  function handleAddStage() {
    setStages((prev) => [
      ...prev,
      {
        startAt: '2026-11-15T20:15',
        endAt: '2026-11-15T22:00',
        title: 'Dạo phố & Cocktail',
        vibe: 'chill',
        locationName: 'Rooftop Lounge',
        mapUrl: '',
        dresscode: '',
        description: '',
        todos: [],
        todoInput: '',
      },
    ]);
  }

  function handleRemoveStage(idx: number) {
    if (stages.length <= 1) return;
    setStages((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload: CreateDateInput = {
      title,
      visibility,
      revealAt: visibility === 'secret' ? toIsoWithVnOffset(revealAt) : null,
      vibe,
      stages: stages.map((s, idx) => ({
        startAt: toIsoWithVnOffset(s.startAt),
        endAt: toIsoWithVnOffset(s.endAt),
        title: s.title,
        vibe: s.vibe,
        locationName: s.locationName,
        mapUrl: s.mapUrl,
        dresscode: s.dresscode,
        description: s.description,
        todos: (s.todoInput || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((text, tIdx) => ({
            id: `todo-${idx}-${tIdx}`,
            text,
            doneByA: false,
            doneByB: false,
          })),
      })),
    };

    const check = validateDatePayload(payload);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors([]);
    setSubmitting(true);
    try {
      await onSave(payload, initialDate?.id);
      onClose();
    } catch (err) {
      setErrors([(err as Error).message || 'Lỗi khi lưu lịch hẹn']);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true">
      <div className="sheet-modal">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
          }}
        >
          <h2 className="display-title" style={{ fontSize: '1.8rem' }}>
            {initialDate ? '✏️ Chỉnh sửa lịch hẹn' : '✨ Tạo Lịch Hẹn Mới'}
          </h2>
          <button type="button" onClick={onClose} className="tactile-btn ghost">
            ✕ Đóng
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
              1. Tên buổi hẹn
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Chuyến vi vu cuối tuần, Date kỷ niệm tháng 11..."
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 14,
                border: '2px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--ink)',
                fontWeight: 700,
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
                2. Chế độ hiển thị
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as DateVisibility)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 14,
                  border: '2px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--ink)',
                  fontWeight: 700,
                }}
              >
                <option value="public">☀️ Công khai (Public)</option>
                <option value="secret">🔒 Bí mật (Secret - Khóa tới giờ G)</option>
              </select>
            </div>

            <div>
              <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
                3. Mức độ thân thiết (Vibe)
              </label>
              <select
                value={vibe}
                onChange={(e) => setVibe(e.target.value as IntimacyLevel)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 14,
                  border: '2px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--ink)',
                  fontWeight: 700,
                }}
              >
                {(Object.keys(INTIMACY_LABELS) as IntimacyLevel[]).map((k) => (
                  <option key={k} value={k}>
                    {INTIMACY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {visibility === 'secret' && (
            <div
              style={{
                padding: 12,
                borderRadius: 16,
                background: 'rgba(127, 91, 253, 0.12)',
                border: '2px dashed var(--violet)',
              }}
            >
              <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
                🔑 Thời điểm mở khóa bí mật (phải trước hoặc bằng chặng 1)
              </label>
              <input
                type="datetime-local"
                value={revealAt}
                onChange={(e) => setRevealAt(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 12,
                  border: '2px solid var(--border)',
                  background: 'var(--card)',
                  color: 'var(--ink)',
                  fontWeight: 700,
                }}
              />
            </div>
          )}

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <span style={{ fontWeight: 800 }}>4. Danh sách các chặng Timeline</span>
              <button type="button" onClick={handleAddStage} className="tactile-btn ghost">
                ＋ Thêm chặng
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {stages.map((st, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: 14,
                    borderRadius: 18,
                    border: '2px solid var(--border)',
                    background: 'var(--bg)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>Chặng #{idx + 1}</strong>
                    {stages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveStage(idx)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--hot)',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        Xóa chặng
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input
                      type="datetime-local"
                      value={st.startAt}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, startAt: val } : item))
                        );
                      }}
                      style={{
                        padding: 8,
                        borderRadius: 10,
                        border: '1.5px solid var(--border)',
                      }}
                    />
                    <input
                      type="datetime-local"
                      value={st.endAt}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, endAt: val } : item))
                        );
                      }}
                      style={{
                        padding: 8,
                        borderRadius: 10,
                        border: '1.5px solid var(--border)',
                      }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                    <input
                      type="text"
                      placeholder="Tiêu đề chặng (VD: Ăn tối nến)"
                      value={st.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: val } : item))
                        );
                      }}
                      style={{
                        padding: 8,
                        borderRadius: 10,
                        border: '1.5px solid var(--border)',
                      }}
                    />
                    <select
                      value={st.vibe}
                      onChange={(e) => {
                        const val = e.target.value as StageVibe;
                        setStages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, vibe: val } : item))
                        );
                      }}
                      style={{
                        padding: 8,
                        borderRadius: 10,
                        border: '1.5px solid var(--border)',
                      }}
                    >
                      {(Object.keys(STAGE_VIBE_LABELS) as StageVibe[]).map((v) => (
                        <option key={v} value={v}>
                          {STAGE_VIBE_LABELS[v].icon} {STAGE_VIBE_LABELS[v].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input
                      type="text"
                      placeholder="Địa điểm"
                      value={st.locationName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStages((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, locationName: val } : item
                          )
                        );
                      }}
                      style={{
                        padding: 8,
                        borderRadius: 10,
                        border: '1.5px solid var(--border)',
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Dresscode (VD: Trắng/Be)"
                      value={st.dresscode || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStages((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, dresscode: val } : item
                          )
                        );
                      }}
                      style={{
                        padding: 8,
                        borderRadius: 10,
                        border: '1.5px solid var(--border)',
                      }}
                    />
                  </div>

                  <input
                    type="text"
                    placeholder="Việc cần làm (cách nhau bằng dấu phẩy)"
                    value={st.todoInput || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStages((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, todoInput: val } : item))
                      );
                    }}
                    style={{
                      padding: 8,
                      borderRadius: 10,
                      border: '1.5px solid var(--border)',
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          {errors.length > 0 && (
            <div className="lbnote" style={{ color: 'var(--hot)', fontWeight: 700 }}>
              {errors.map((err, i) => (
                <div key={i}>• {err}</div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="tactile-btn hot"
            style={{ width: '100%', padding: '14px', fontSize: '1.05rem' }}
          >
            {submitting
              ? 'Đang lưu & gửi thông báo email...'
              : initialDate
              ? '💾 Lưu thay đổi lịch hẹn'
              : '🚀 Khởi tạo lịch hẹn & Gửi thông báo'}
          </button>
        </form>
      </div>
    </div>
  );
}
