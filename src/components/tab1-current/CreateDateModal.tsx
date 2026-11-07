'use client';

import React, { useId, useRef, useState } from 'react';
import { Sheet } from '@/components/Sheet';
import {
  CreateDateInput,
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

interface StageDraft {
  key: string;
  startAt: string;
  endAt: string;
  title: string;
  vibe: StageVibe;
  locationName: string;
  mapUrl: string;
  dresscode: string;
  description: string;
  todos: string[];
  todoDraft: string;
}

type FieldErrors = Record<string, string>;

const VN_OFFSET_MS = 7 * 3600 * 1000;

/** 'YYYY-MM-DDTHH:mm' in Vietnam time for a UTC instant. */
function toVnLocal(ms: number): string {
  return new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 16);
}

function vnLocalToMs(local: string): number {
  return Date.parse(`${local}:00+07:00`);
}

/** Next Saturday 18:00 Vietnam time: a sensible first guess that is never fake content. */
function nextSaturdayEvening(): number {
  const nowVn = new Date(Date.now() + VN_OFFSET_MS);
  const day = nowVn.getUTCDay();
  const add = ((6 - day + 7) % 7) || 7;
  const target = Date.UTC(nowVn.getUTCFullYear(), nowVn.getUTCMonth(), nowVn.getUTCDate() + add, 18, 0);
  return target - VN_OFFSET_MS;
}

let stageSeq = 0;
function blankStage(startMs: number, minutes = 120): StageDraft {
  stageSeq += 1;
  return {
    key: `s${stageSeq}`,
    startAt: toVnLocal(startMs),
    endAt: toVnLocal(startMs + minutes * 60000),
    title: '',
    vibe: 'main',
    locationName: '',
    mapUrl: '',
    dresscode: '',
    description: '',
    todos: [],
    todoDraft: '',
  };
}

function isoToVnLocal(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? '' : toVnLocal(ms);
}

const VISIBILITY_CHOICES: Array<{ value: DateVisibility; title: string; note: string }> = [
  { value: 'public', title: 'Công khai', note: 'Người ấy thấy kế hoạch ngay và cùng đếm ngược.' },
  { value: 'secret', title: 'Bí mật', note: 'Người ấy chỉ thấy đồng hồ đếm ngược tới giờ mở khóa.' },
];

export function CreateDateModal({ initialDate, onClose, onSave }: CreateDateModalProps) {
  const uid = useId();
  const formRef = useRef<HTMLFormElement | null>(null);
  const [title, setTitle] = useState(initialDate?.title || '');
  const [visibility, setVisibility] = useState<DateVisibility>(initialDate?.visibility || 'public');
  const [vibe, setVibe] = useState<IntimacyLevel>(initialDate?.vibe || 'serious');
  const [stages, setStages] = useState<StageDraft[]>(() =>
    initialDate && initialDate.stages.length > 0
      ? initialDate.stages.map((s) => {
          stageSeq += 1;
          return {
            key: `s${stageSeq}`,
            startAt: isoToVnLocal(s.startAt),
            endAt: isoToVnLocal(s.endAt),
            title: s.title,
            vibe: s.vibe,
            locationName: s.locationName,
            mapUrl: s.mapUrl || '',
            dresscode: s.dresscode || '',
            description: s.description || '',
            todos: (s.todos || []).map((t) => t.text),
            todoDraft: '',
          };
        })
      : [blankStage(nextSaturdayEvening())]
  );
  const [revealAt, setRevealAt] = useState(() =>
    initialDate?.revealAt ? isoToVnLocal(initialDate.revealAt) : ''
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const fid = (name: string) => `${uid}-${name}`;

  function patchStage(idx: number, patch: Partial<StageDraft>) {
    setStages((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }

  function addStage() {
    setStages((prev) => {
      const last = prev[prev.length - 1];
      const lastEnd = last ? vnLocalToMs(last.endAt) : NaN;
      const start = Number.isNaN(lastEnd) ? nextSaturdayEvening() : lastEnd + 15 * 60000;
      return [...prev, blankStage(start, 90)];
    });
  }

  function moveStage(idx: number, dir: -1 | 1) {
    setStages((prev) => {
      const next = [...prev];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
  }

  function addTodo(idx: number) {
    const text = stages[idx].todoDraft.trim();
    if (!text) return;
    patchStage(idx, { todos: [...stages[idx].todos, text], todoDraft: '' });
  }

  function chooseVisibility(v: DateVisibility) {
    setVisibility(v);
    if (v === 'secret' && !revealAt && stages[0]) {
      // Default unlock: the morning of the date, so the surprise lands with a few hours of anticipation.
      const startMs = vnLocalToMs(stages[0].startAt);
      if (!Number.isNaN(startMs)) {
        const morning = new Date(startMs + VN_OFFSET_MS);
        morning.setUTCHours(8, 0, 0, 0);
        const ms = Math.min(morning.getTime() - VN_OFFSET_MS, startMs - 3600000);
        setRevealAt(toVnLocal(ms));
      }
    }
  }

  function collectFieldErrors(): FieldErrors {
    const errs: FieldErrors = {};
    if (!title.trim()) errs.title = 'Đặt cho buổi hẹn một cái tên nhé.';
    if (visibility === 'secret') {
      const r = vnLocalToMs(revealAt);
      const first = stages[0] ? vnLocalToMs(stages[0].startAt) : NaN;
      if (Number.isNaN(r)) errs.revealAt = 'Chọn giờ mở khóa cho lịch bí mật.';
      else if (!Number.isNaN(first) && r > first) errs.revealAt = 'Giờ mở khóa phải trước khi chặng đầu bắt đầu.';
    }
    stages.forEach((s, i) => {
      if (!s.title.trim()) errs[`s${i}-title`] = 'Chặng này làm gì?';
      if (!s.locationName.trim()) errs[`s${i}-loc`] = 'Hai bạn sẽ ở đâu?';
      const a = vnLocalToMs(s.startAt);
      const b = vnLocalToMs(s.endAt);
      if (Number.isNaN(a) || Number.isNaN(b)) errs[`s${i}-time`] = 'Chọn giờ bắt đầu và kết thúc.';
      else if (b <= a) errs[`s${i}-time`] = 'Giờ kết thúc phải sau giờ bắt đầu.';
    });
    return errs;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = collectFieldErrors();
    const payload: CreateDateInput = {
      title: title.trim(),
      visibility,
      revealAt: visibility === 'secret' ? `${revealAt}:00+07:00` : null,
      vibe,
      stages: stages.map((s, idx) => ({
        startAt: `${s.startAt}:00+07:00`,
        endAt: `${s.endAt}:00+07:00`,
        title: s.title.trim(),
        vibe: s.vibe,
        locationName: s.locationName.trim(),
        mapUrl: s.mapUrl.trim(),
        dresscode: s.dresscode.trim(),
        description: s.description.trim(),
        todos: [...s.todos, ...(s.todoDraft.trim() ? [s.todoDraft.trim()] : [])].map((text, tIdx) => ({
          id: `todo-${idx}-${tIdx}`,
          text,
          doneByA: false,
          doneByB: false,
        })),
      })),
    };
    // Cross-stage rules (overlaps, ordering) come from the shared validator the server also runs.
    const shared = Object.keys(errs).length === 0 ? validateDatePayload(payload) : { valid: true, errors: [] };

    setFieldErrors(errs);
    setFormErrors(shared.valid ? [] : shared.errors);
    if (Object.keys(errs).length > 0 || !shared.valid) {
      setTimeout(() => {
        const firstBad =
          formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ||
          formRef.current?.querySelector<HTMLElement>('.form-alert');
        firstBad?.focus();
        firstBad?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 0);
      return;
    }

    setSubmitting(true);
    try {
      await onSave(payload, initialDate?.id);
      onClose();
    } catch (err) {
      setFormErrors([(err as Error).message || 'Chưa lưu được lịch hẹn. Thử lại sau ít phút nhé.']);
    } finally {
      setSubmitting(false);
    }
  }

  const err = (key: string) =>
    fieldErrors[key] ? (
      <p id={fid(`${key}-err`)} className="field-error">
        {fieldErrors[key]}
      </p>
    ) : null;
  const invalid = (key: string) =>
    fieldErrors[key] ? { 'aria-invalid': true as const, 'aria-describedby': fid(`${key}-err`) } : {};

  return (
    <Sheet title={initialDate ? 'Sửa lịch hẹn' : 'Tạo lịch hẹn mới'} onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate className="date-form">
        {formErrors.length > 0 && (
          <div className="form-alert" role="alert" tabIndex={-1}>
            {formErrors.map((m) => (
              <p key={m}>{m}</p>
            ))}
          </div>
        )}

        <fieldset className="field">
          <legend className="field-label">Kiểu lịch</legend>
          <div className="choice-cards">
            {VISIBILITY_CHOICES.map((c) => (
              <label key={c.value} className={`choice-card is-${c.value} ${visibility === c.value ? 'is-on' : ''}`}>
                <input
                  type="radio"
                  name={fid('visibility')}
                  value={c.value}
                  checked={visibility === c.value}
                  onChange={() => chooseVisibility(c.value)}
                  className="visually-hidden"
                />
                <span className="mini-sign" aria-hidden="true">
                  <span className="mini-eye" />
                  <span className="mini-eye r" />
                  {c.value === 'secret' ? (
                    <svg viewBox="0 0 24 24" width="22" height="22">
                      <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
                      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
                    </svg>
                  ) : (
                    <span className="mini-digits">06:11</span>
                  )}
                </span>
                <span className="choice-title">{c.title}</span>
                <span className="choice-note">{c.note}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {visibility === 'secret' && (
          <div className="field reveal-field">
            <label className="field-label" htmlFor={fid('revealAt')}>
              Mở khóa lúc
            </label>
            <input
              id={fid('revealAt')}
              type="datetime-local"
              className="text-input"
              value={revealAt}
              onChange={(e) => setRevealAt(e.target.value)}
              {...invalid('revealAt')}
            />
            {err('revealAt') || <p className="field-hint">Giờ Việt Nam. Trước giờ này, người ấy không thấy địa điểm hay các chặng.</p>}
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor={fid('title')}>
            Tên buổi hẹn
          </label>
          <input
            id={fid('title')}
            type="text"
            className="text-input"
            value={title}
            maxLength={80}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Kỷ niệm 2 năm, Chuyến Đà Lạt cuối tuần"
            {...invalid('title')}
          />
          {err('title')}
        </div>

        <fieldset className="field">
          <legend className="field-label">Không khí buổi hẹn</legend>
          <p className="field-hint">Thẻ thử thách ngẫu nhiên trong lúc hẹn sẽ hợp với không khí này.</p>
          <div className="chip-group">
            {(Object.keys(INTIMACY_LABELS) as IntimacyLevel[]).map((k) => (
              <label key={k} className={`chip ${vibe === k ? 'is-on' : ''}`}>
                <input
                  type="radio"
                  name={fid('vibe')}
                  value={k}
                  checked={vibe === k}
                  onChange={() => setVibe(k)}
                  className="visually-hidden"
                />
                {INTIMACY_LABELS[k]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <div className="stages-head">
            <h3 className="field-label">Lịch trình</h3>
            <span className="field-hint">{stages.length} chặng</span>
          </div>

          <ol className="stage-list">
            {stages.map((st, idx) => (
              <li key={st.key} className="stage-card">
                <div className="stage-card-head">
                  <span className="stage-num" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <span className="stage-card-title">{st.title.trim() || `Chặng ${idx + 1}`}</span>
                  <div className="stage-tools">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => moveStage(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Đưa chặng ${idx + 1} lên trước`}
                    >
                      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                        <path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => moveStage(idx, 1)}
                      disabled={idx === stages.length - 1}
                      aria-label={`Đưa chặng ${idx + 1} xuống sau`}
                    >
                      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                        <path d="M6 10l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    {stages.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn danger-text"
                        onClick={() => setStages((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Bỏ chặng ${idx + 1}`}
                      >
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label className="field-label sm" htmlFor={fid(`s${idx}-start`)}>
                      Bắt đầu
                    </label>
                    <input
                      id={fid(`s${idx}-start`)}
                      type="datetime-local"
                      className="text-input"
                      value={st.startAt}
                      onChange={(e) => patchStage(idx, { startAt: e.target.value })}
                      {...invalid(`s${idx}-time`)}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label sm" htmlFor={fid(`s${idx}-end`)}>
                      Kết thúc
                    </label>
                    <input
                      id={fid(`s${idx}-end`)}
                      type="datetime-local"
                      className="text-input"
                      value={st.endAt}
                      onChange={(e) => patchStage(idx, { endAt: e.target.value })}
                      {...invalid(`s${idx}-time`)}
                    />
                  </div>
                </div>
                {err(`s${idx}-time`)}

                <div className="field">
                  <label className="field-label sm" htmlFor={fid(`s${idx}-title`)}>
                    Làm gì
                  </label>
                  <input
                    id={fid(`s${idx}-title`)}
                    type="text"
                    className="text-input"
                    value={st.title}
                    placeholder="Ví dụ: Ăn tối, Xem phim, Dạo hồ"
                    onChange={(e) => patchStage(idx, { title: e.target.value })}
                    {...invalid(`s${idx}-title`)}
                  />
                  {err(`s${idx}-title`)}
                </div>

                <fieldset className="field">
                  <legend className="field-label sm">Loại chặng</legend>
                  <div className="chip-group small">
                    {(Object.keys(STAGE_VIBE_LABELS) as StageVibe[]).map((v) => (
                      <label key={v} className={`chip ${st.vibe === v ? 'is-on' : ''}`}>
                        <input
                          type="radio"
                          name={fid(`s${idx}-vibe`)}
                          value={v}
                          checked={st.vibe === v}
                          onChange={() => patchStage(idx, { vibe: v })}
                          className="visually-hidden"
                        />
                        <span className="chip-dot" style={{ background: STAGE_VIBE_LABELS[v].color }} aria-hidden="true" />
                        {STAGE_VIBE_LABELS[v].label}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="field">
                  <label className="field-label sm" htmlFor={fid(`s${idx}-loc`)}>
                    Ở đâu
                  </label>
                  <input
                    id={fid(`s${idx}-loc`)}
                    type="text"
                    className="text-input"
                    value={st.locationName}
                    placeholder="Tên quán hoặc địa chỉ"
                    onChange={(e) => patchStage(idx, { locationName: e.target.value })}
                    {...invalid(`s${idx}-loc`)}
                  />
                  {err(`s${idx}-loc`)}
                </div>

                <div className="field">
                  <span className="field-label sm" id={fid(`s${idx}-todo-label`)}>
                    Việc cần chuẩn bị
                  </span>
                  {st.todos.length > 0 && (
                    <ul className="todo-edit-list" aria-labelledby={fid(`s${idx}-todo-label`)}>
                      {st.todos.map((t, ti) => (
                        <li key={`${t}-${ti}`}>
                          <span>{t}</span>
                          <button
                            type="button"
                            className="icon-btn small"
                            aria-label={`Bỏ việc: ${t}`}
                            onClick={() => patchStage(idx, { todos: st.todos.filter((_, k) => k !== ti) })}
                          >
                            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                            </svg>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="todo-add">
                    <input
                      type="text"
                      className="text-input"
                      value={st.todoDraft}
                      placeholder="Ví dụ: Đặt bàn trước"
                      aria-labelledby={fid(`s${idx}-todo-label`)}
                      onChange={(e) => patchStage(idx, { todoDraft: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTodo(idx);
                        }
                      }}
                    />
                    <button type="button" className="tactile-btn ghost" onClick={() => addTodo(idx)}>
                      Thêm
                    </button>
                  </div>
                </div>

                <details className="stage-more" open={Boolean(st.mapUrl || st.dresscode || st.description)}>
                  <summary>Thêm chi tiết: bản đồ, dresscode, ghi chú</summary>
                  <div className="field">
                    <label className="field-label sm" htmlFor={fid(`s${idx}-map`)}>
                      Link bản đồ
                    </label>
                    <input
                      id={fid(`s${idx}-map`)}
                      type="url"
                      inputMode="url"
                      className="text-input"
                      value={st.mapUrl}
                      placeholder="https://maps.app.goo.gl/…"
                      onChange={(e) => patchStage(idx, { mapUrl: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label sm" htmlFor={fid(`s${idx}-dress`)}>
                      Dresscode
                    </label>
                    <input
                      id={fid(`s${idx}-dress`)}
                      type="text"
                      className="text-input"
                      value={st.dresscode}
                      placeholder="Ví dụ: Tông trắng be"
                      onChange={(e) => patchStage(idx, { dresscode: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label sm" htmlFor={fid(`s${idx}-desc`)}>
                      Ghi chú
                    </label>
                    <textarea
                      id={fid(`s${idx}-desc`)}
                      className="text-input"
                      rows={2}
                      value={st.description}
                      onChange={(e) => patchStage(idx, { description: e.target.value })}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ol>

          <button type="button" onClick={addStage} className="tactile-btn ghost add-stage">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            Thêm chặng tiếp theo
          </button>
        </div>

        <div className="form-submit">
          <button type="submit" disabled={submitting} className="tactile-btn hot">
            {submitting ? 'Đang treo bảng…' : initialDate ? 'Lưu thay đổi' : 'Treo lịch hẹn lên bảng'}
          </button>
          <p className="field-hint">
            {visibility === 'secret'
              ? 'Trên bảng của người ấy chỉ hiện đồng hồ đếm ngược tới giờ mở khóa.'
              : 'Người ấy sẽ thấy lịch trình trên bảng ngay sau khi lưu.'}
          </p>
        </div>
      </form>
    </Sheet>
  );
}
