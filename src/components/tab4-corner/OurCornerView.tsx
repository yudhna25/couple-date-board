'use client';

import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { CoupleArt } from '@/components/CoupleArt';
import { Icon } from '@/components/Icon';
import { PartnerAvatar } from '@/components/PartnerAvatar';
import { Sheet } from '@/components/Sheet';
import { RoseRule } from '@/components/gothic/RoseRule';
import { buzz, petalBurst, reducedMotion, vineBetween } from '@/components/gothic/motion';
import { gothicSound } from '@/components/gothic/sound';
import { InkBalloon } from '@/components/manga/InkBalloon';
import { Kakimoji } from '@/components/manga/Kakimoji';
import { MangaInk } from '@/components/manga/MangaInk';
import { ProfileSheet } from '@/components/tab4-corner/ProfileSheet';
import { burstHearts, flyHearts } from '@/lib/hearts';
import { computeCoupleStats } from '@/lib/ratings';
import { daysTogether, validateRelationshipDate } from '@/lib/relationship';
import {
  DatePlan,
  DateRating,
  INTIMACY_LABELS,
  PartnerId,
  PartnerProfile,
} from '@/types/domain';
import panels from '@/worlds/anime/panels.manifest.json';
import './our-corner-manga.css';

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
  onSaveRelationship: (startDate: string) => Promise<void>;
  onInteraction: (kind: 'hug' | 'poke', targetId: PartnerId) => Promise<void>;
}

const GMT7_MS = 7 * 60 * 60 * 1000;
const INTERACTION_COOLDOWN_MS = 5_000;
const CAST_ROLES = {
  partner_a: ['nam chính', ' · ヒーロー'],
  partner_b: ['nữ chính', ' · ヒロイン'],
} as const;
const afterwordPanel = panels.sets.find(({ id }) => id === 'emotion')
  ?.shots.close.find(({ src }) => src === 'emotion/close-sulk.webp');

function calendarInput(value: string, nowMs: number): string {
  if (validateRelationshipDate(value, nowMs).ok) return value;
  if (daysTogether(value, nowMs) === 0) return '';
  return new Date(Date.parse(value) + GMT7_MS).toISOString().slice(0, 10);
}

function LetterCount({ value, suffix = '', label }: { value: number | null; suffix?: string; label: string }) {
  const number = useRef<HTMLElement>(null);
  const final = value === null ? '—' : `${value}${suffix}`;

  useEffect(() => {
    const el = number.current;
    if (!el || value === null || value === 0 || reducedMotion()) return;
    const progress = { value: 0 };
    const precision = Number.isInteger(value) ? 0 : 2;
    let lastText = `0${suffix}`;
    let lastWriteAt = 0;
    el.textContent = lastText;
    const tween = gsap.to(progress, {
      value, duration: 0.7, ease: 'power2.out',
      onUpdate: () => {
        const now = typeof performance !== 'undefined' ? performance.now() : 0;
        if (now - lastWriteAt < 75) return;
        const next = `${progress.value.toFixed(precision)}${suffix}`;
        if (next !== lastText) {
          lastText = next;
          lastWriteAt = now;
          el.textContent = next;
        }
      },
      onComplete: () => {
        if (lastText !== final) {
          lastText = final;
          el.textContent = final;
        }
      },
    });
    return () => { tween.kill(); el.textContent = final; };
  }, [final, suffix, value]);

  return (
    <div>
      <b aria-hidden="true" ref={number} key={final}>{final}</b>
      <span className="visually-hidden">{final}</span>
      <small>{label}</small>
    </div>
  );
}

function LetterHeart() {
  const heart = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = heart.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return <span className="gothic-beat" data-visible={visible} ref={heart}><Icon name="heart" size={30} /></span>;
}

function RelationshipSheet({ start, nowMs, onSave, onClose, onSaved }: {
  start: string;
  nowMs: number;
  onSave: (startDate: string) => Promise<void>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(() => calendarInput(start, nowMs));
  const [saving, setSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const validation = validateRelationshipDate(draft, nowMs);
  const validationError = !validation.ok && (attempted || draft !== '') ? validation.error : null;
  const today = new Date(nowMs + GMT7_MS).toISOString().slice(0, 10);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    setAttempted(true);
    if (!validation.ok) return;
    inFlight.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave(validation.startDate);
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : 'Chưa lưu được ngày bắt đầu. Thử lại nhé.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <Sheet title="Ngày bắt đầu của hai đứa" onClose={saving ? undefined : onClose} maxWidth={460} className="couple-details-sheet relationship-sheet">
      <form className="date-form relationship-form" onSubmit={submit} noValidate aria-busy={saving}>
        <div className="field">
          <label className="field-label" htmlFor="relationship-start">Ngày bắt đầu</label>
          <input
            id="relationship-start"
            className="text-input"
            type="date"
            min="0001-01-01"
            max={today}
            value={draft}
            required
            disabled={saving}
            data-autofocus
            aria-invalid={validationError ? true : undefined}
            aria-describedby={`relationship-date-hint${validationError ? ' relationship-date-error' : ''}`}
            onChange={(event) => {
              setDraft(event.target.value);
              setAttempted(true);
              setError(null);
            }}
          />
          <p id="relationship-date-hint" className="field-hint">Tính theo ngày lịch GMT+7. Ngày bắt đầu là ngày thứ 1.</p>
          {validationError && <p id="relationship-date-error" className="form-error" role="alert">{validationError}</p>}
        </div>
        <div className="relationship-preview" role="status" aria-live="polite" aria-atomic="true">
          <span>Số ngày bên nhau đến hôm nay</span>
          <strong className="display-title tabular-nums">{validation.ok ? `${daysTogether(validation.startDate, nowMs)} ngày` : '—'}</strong>
        </div>
        {error && <p className="form-error couple-details-error" role="alert">{error}</p>}
        <div className="sheet-actions">
          <button type="button" className="tactile-btn ghost" disabled={saving} onClick={onClose}>Để sau</button>
          <button type="submit" className="tactile-btn hot" disabled={saving || !validation.ok}>
            {saving ? 'Đang lưu…' : 'Lưu ngày bắt đầu'}
          </button>
        </div>
      </form>
    </Sheet>
  );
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
  onSaveRelationship,
  onInteraction,
}: OurCornerViewProps) {
  const style = useArtStyle();
  const manga = style === 'anime';
  const gothic = style === 'gothic';
  const [boingPartner, setBoingPartner] = useState<PartnerId | null>(null);
  const [editingOwn, setEditingOwn] = useState(false);
  const [nickDraft, setNickDraft] = useState<Record<PartnerId, string>>({ partner_a: '', partner_b: '' });
  const [editingRelationship, setEditingRelationship] = useState(false);
  const [relationshipSaved, setRelationshipSaved] = useState(false);
  const [interactionPending, setInteractionPending] = useState<'hug' | 'poke' | null>(null);
  const [interactionError, setInteractionError] = useState<string | null>(null);
  const [interactionMessage, setInteractionMessage] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [interactionClock, setInteractionClock] = useState(0);
  const [savingAction, setSavingAction] = useState<string | null>(null);
  const [cornerError, setCornerError] = useState<string | null>(null);
  const interactionInFlight = useRef(false);
  const interactionDeadline = useRef(0);
  const actionInFlight = useRef(false);
  const boingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const avatarRefs = useRef<Record<PartnerId, HTMLSpanElement | null>>({ partner_a: null, partner_b: null });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (boingTimer.current) clearTimeout(boingTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!cooldownUntil) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setInteractionClock(time);
      if (time >= cooldownUntil) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [cooldownUntil]);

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
  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntil - interactionClock) / 1000));
  const interactionDisabled = interactionPending !== null || cooldownSeconds > 0;
  const completedDates = `${stats.completedDatesCount} buổi`;
  const happiness = stats.overallHappinessAvg !== null ? `${stats.overallHappinessAvg}/10` : '—';
  const favoriteVibe = stats.favoriteVibe ? INTIMACY_LABELS[stats.favoriteVibe] : 'Đa dạng';

  function triggerBuddyBoing(pid: PartnerId) {
    if (boingTimer.current) clearTimeout(boingTimer.current);
    setBoingPartner(pid);
    boingTimer.current = setTimeout(() => setBoingPartner(null), 650);
  }

  async function sendInteraction(kind: 'hug' | 'poke', point?: { x: number; y: number }) {
    const time = Date.now();
    if (interactionInFlight.current || time < interactionDeadline.current) return;
    interactionInFlight.current = true;
    interactionDeadline.current = time + INTERACTION_COOLDOWN_MS;
    setCooldownUntil(interactionDeadline.current);
    setInteractionClock(time);
    setInteractionPending(kind);
    setInteractionError(null);
    setInteractionMessage(null);
    try {
      await onInteraction(kind, other);
    } catch (cause) {
      if (mounted.current) {
        setInteractionError(cause instanceof Error && cause.message ? cause.message : 'Chưa gửi được. Thử lại sau vài giây nhé.');
      }
      return;
    } finally {
      interactionDeadline.current = Date.now() + INTERACTION_COOLDOWN_MS;
      interactionInFlight.current = false;
      if (mounted.current) {
        setInteractionClock(Date.now());
        setCooldownUntil(interactionDeadline.current);
        setInteractionPending(null);
      }
    }
    if (!mounted.current) return;
    // Celebrate only after the shared server command has succeeded.
    setInteractionMessage(kind === 'hug' ? `Đã gửi một cái ôm cho ${partners[other].displayName}.` : `Đã chọc yêu ${partners[other].displayName}.`);
    if (gothic) {
      gothicSound.play(kind);
      buzz(kind === 'hug' ? [10, 30, 10, 30, 40] : 15);
      try {
        const from = avatarRefs.current[viewerId];
        const to = avatarRefs.current[other];
        if (kind === 'hug' && from && to) await vineBetween(from, to);
        if (kind === 'poke' && point) await petalBurst(point.x, point.y, { n: 1, heart: false, power: 1.4 });
      } catch {
        // The send already succeeded even if an effect cannot play.
      }
      return;
    }
    if (manga && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    triggerBuddyBoing(other);
    try {
      const from = avatarRefs.current[viewerId];
      const to = avatarRefs.current[other];
      if (kind === 'hug' && from && to) await flyHearts(from, to, 10);
      if (kind === 'poke' && point) burstHearts(point.x, point.y, 8);
    } catch {
      // Animation failure must not turn an already-saved interaction into a failed send.
    }
  }

  async function saveCornerChange(key: string, action: () => Promise<void>): Promise<boolean> {
    if (actionInFlight.current) return false;
    actionInFlight.current = true;
    setSavingAction(key);
    setCornerError(null);
    try {
      await action();
      return true;
    } catch (cause) {
      setCornerError(cause instanceof Error && cause.message ? cause.message : 'Chưa lưu được thay đổi. Thử lại nhé.');
      return false;
    } finally {
      actionInFlight.current = false;
      setSavingAction(null);
    }
  }

  async function addNick(pid: PartnerId) {
    const n = nickDraft[pid].trim();
    const list = partners[pid].nicknames || [];
    if (!n || list.includes(n)) return;
    if (await saveCornerChange(`nick-${pid}`, () => onSaveProfile(pid, { nicknames: [...list, n] }))) {
      setNickDraft((d) => ({ ...d, [pid]: '' }));
    }
  }

  const editStartDate = (
    <button type="button" className="tactile-btn ghost relationship-edit" onClick={() => {
      setRelationshipSaved(false);
      setEditingRelationship(true);
    }}>
      Sửa ngày bắt đầu
    </button>
  );
  const savedStartDate = relationshipSaved && (
    <p className="field-hint relationship-saved" role="status">
      {manga && <span className="manga-panel-hanko" lang="ja" aria-hidden="true">済</span>}
      Đã lưu ngày bắt đầu của hai đứa.
    </p>
  );
  const notes = stats.recentLowScoreNotes.map((note) => (
    <div key={note.ratingId} className="letter">
      <div className="letter-from">
        {note.partnerId === viewerId ? 'Bạn viết' : `${partners[note.partnerId].displayName} viết`} ·{' '}
        {note.dateTitle}
      </div>
      <p className="letter-body">“{note.reason}”</p>
      <button
        type="button"
        className="tactile-btn ghost letter-done"
        disabled={savingAction !== null}
        onClick={() => void saveCornerChange(note.ratingId, () => onResolveNote(note.dateId, note.ratingId))}
      >
        {savingAction === note.ratingId ? 'Đang cất…' : 'Đã nói chuyện rồi'}
      </button>
    </div>
  ));
  const emptyNotes = (
    <p style={{ color: 'var(--muted)', fontWeight: 600 }}>
      Không còn lời nhắn nào đang chờ. Hai bạn đang làm rất tốt.
    </p>
  );

  const hugButton = (
    <button type="button" className={manga ? 'corner-cast-hug' : 'tactile-btn hot'} onClick={() => void sendInteraction('hug')} disabled={interactionDisabled} aria-busy={interactionPending === 'hug'}>
      {manga && <MangaInk kind="burst" seed={7} options={{ n: 18, inner: 0.84, fill: 'var(--hot)' }} />}
      {interactionPending ? 'Đang gửi…' : cooldownSeconds ? `Đợi ${cooldownSeconds}s` : 'Gửi một cái ôm'}
    </button>
  );

  const portraits = (
      <div className={gothic ? 'gothic-letter-portraits' : 'buddy-grid'}>
        {(['partner_a', 'partner_b'] as PartnerId[]).map((pid) => {
          const p = partners[pid];
          const isMe = pid === viewerId;
          const fullArt = p.gender === 'female' ? 'girl' : p.gender === 'male' ? 'boy' : null;
          const details = (
            <>
              {!gothic && <h3 className="display-title buddy-name">
                {p.displayName}
                {isMe && !manga && <span className="buddy-me">bạn</span>}
              </h3>}
              {manga && (
                <p className="corner-cast-role">
                  {CAST_ROLES[pid][0]}<span aria-hidden="true" lang="ja">{CAST_ROLES[pid][1]}</span>
                  {isMe && ' · bạn'}
                </p>
              )}

              {(p.nicknames || []).length > 0 && (
                <ul className="nick-list centered" aria-label={`Biệt danh của ${p.displayName}`}>
                  {(p.nicknames || []).map((n) => (
                    <li key={n} className="nick-chip">
                      {n}
                    </li>
                  ))}
                </ul>
              )}

              {p.catchphrase && (manga ? (
                <InkBalloon kind="round" className="corner-cast-quote" seed={isMe ? 11 : 13} options={{ tail: [-11, 39], curveHeight: 64 }}>
                  “{p.catchphrase}”
                </InkBalloon>
              ) : gothic ? <p className="gothic-letter-quote">“{p.catchphrase}”</p> : <div className="bbub">“{p.catchphrase}”</div>)}

              <div className="buddy-actions">
                {isMe ? (
                  <button type="button" className="tactile-btn ghost" onClick={() => setEditingOwn(true)}>
                    Sửa hồ sơ
                  </button>
                ) : (
                  <>
                    {!gothic && hugButton}
                    <form
                      className="todo-add nick-add"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void addNick(pid);
                      }}
                    >
                      <label htmlFor={`nick-${pid}`} className="visually-hidden">
                        Thêm biệt danh cho {p.displayName}
                      </label>
                      <input
                        id={`nick-${pid}`}
                        className="text-input"
                        maxLength={24}
                        // Gothic's letter column already names the partner, and is too narrow for the long hint.
                        placeholder={gothic ? 'Biệt danh mới' : `Biệt danh mới cho ${p.displayName}`}
                        value={nickDraft[pid]}
                        disabled={savingAction !== null}
                        onChange={(e) => setNickDraft((d) => ({ ...d, [pid]: e.target.value }))}
                      />
                      <button type="submit" className="tactile-btn ghost" disabled={savingAction !== null || !nickDraft[pid].trim()}>
                        {savingAction === `nick-${pid}` ? 'Đang lưu…' : 'Thêm'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </>
          );
          return (
            <article key={pid} className={gothic ? 'gothic-letter-partner' : `bcard buddy ${boingPartner === pid ? 'boing' : ''}`}>
              {!manga && !gothic && fullArt && !p.avatarUrl && (
                <CoupleArt art={fullArt} decorative className="buddy-mascot" />
              )}
              <button
                type="button"
                className={gothic ? 'gothic-letter-name' : 'buddy-face'}
                disabled={!isMe && interactionDisabled}
                aria-busy={!isMe && interactionPending === 'poke'}
                onClick={(e) => {
                  if (isMe) {
                    setEditingOwn(true);
                    return;
                  }
                  const bounds = e.currentTarget.getBoundingClientRect();
                  void sendInteraction('poke', {
                    x: e.clientX || bounds.left + bounds.width / 2,
                    y: e.clientY || bounds.top + bounds.height / 2,
                  });
                }}
                aria-label={isMe ? 'Sửa hồ sơ của bạn' : `Chọc yêu ${p.displayName}${cooldownSeconds ? `, đợi ${cooldownSeconds} giây` : ''}`}
              >
                <PartnerAvatar partner={p} size={96} ref={(el) => { avatarRefs.current[pid] = el; }} />
                {manga && boingPartner === pid && <Kakimoji name="kyun" color="var(--hot)" rotate={-10} className="corner-cast-kyun" />}
                {gothic && <span>{p.displayName}</span>}
              </button>
              {manga ? <div className="corner-cast-bio">{details}</div> : details}
            </article>
          );
        })}
        {gothic && <LetterHeart />}
      </div>
  );

  return (
    <section aria-labelledby="corner-heading" className={manga ? 'couple-details corner-details corner-cast' : gothic ? 'couple-details corner-details gothic-corner' : 'couple-details corner-details'}>
      <div className="page-head">
        <h2 id="corner-heading" className="display-title page-title">
          {manga ? 'Nhân vật chính' : gothic ? 'Đôi mình' : 'Góc đôi mình'}
        </h2>
        <p className="page-lead">{manga
          ? 'Chạm vào người kia để họ nhún nhảy. Đặt biệt danh, hoặc gửi một cái ôm.'
          : gothic ? 'Một lá thư viết mãi chưa xong.'
          : 'Chạm vào người kia để họ nhún nhảy. Thêm biệt danh cho nhau, hoặc gửi một cái ôm.'}</p>
        {manga && <span className="corner-cast-title" aria-hidden="true" lang="ja">登場人物</span>}
      </div>

      {gothic ? (
        <div className="gothic-letter">
          {portraits}
          <RoseRule className="gothic-letter-rule" />
          <div className="gothic-letter-counts">
            <LetterCount value={stats.daysTogether || null} label="ngày bên nhau" />
            <LetterCount value={stats.completedDatesCount} label="buổi hẹn hoàn thành" />
            <LetterCount value={stats.overallHappinessAvg} suffix="/10" label="điểm hạnh phúc trung bình" />
          </div>
          <RoseRule className="gothic-letter-rule" />
          <p className="gothic-letter-quote">Gai mọc quanh vườn, hoa vẫn nở giữa hai người.</p>
          {hugButton}
          <p className="field-hint">Chạm vào tên {partners[other].displayName} để chọc yêu.</p>
          <p className="field-hint">Vibe yêu thích nhất · {favoriteVibe}</p>
          {editStartDate}
          {savedStartDate}
        </div>
      ) : portraits}

      <div className="corner-feedback">
        {interactionError && <p className="form-error" role="alert">{interactionError}</p>}
        <p className="field-hint" role="status" aria-live="polite">{interactionMessage || (interactionPending ? 'Đang gửi đến người ấy…' : '')}</p>
        {cornerError && <p className="form-error" role="alert">{cornerError}</p>}
      </div>

      {editingOwn && (
        <ProfileSheet
          profile={partners[viewerId]}
          onClose={() => setEditingOwn(false)}
          onSave={(patch) => onSaveProfile(viewerId, patch)}
        />
      )}

      {editingRelationship && (
        <RelationshipSheet
          start={relationshipStartIso}
          nowMs={nowMs}
          onSave={onSaveRelationship}
          onClose={() => setEditingRelationship(false)}
          onSaved={() => {
            setEditingRelationship(false);
            setRelationshipSaved(true);
          }}
        />
      )}

      {manga ? (
        <>
          <div className="corner-cast-days">
            <MangaInk kind="focus" seed={9} options={{ cx: 0.5, cy: 0.44, rx: 0.45, ry: 0.4, n: 180, wmin: 0.25, wmax: 2.1 }} />
            <div className="corner-cast-days-copy">
              <div className="corner-cast-day-count">{stats.daysTogether || '—'}</div>
              <div className="display-title corner-cast-day-label">ngày bên nhau</div>
              {editStartDate}
              {savedStartDate}
            </div>
          </div>
          <table className="corner-cast-data">
            <caption>
              <span className="visually-hidden">Thống kê của hai đứa</span>
              <span aria-hidden="true" lang="ja">データ</span>
            </caption>
            <tbody>
              <tr><th scope="row">Buổi hẹn hoàn thành</th><td>{completedDates}</td></tr>
              <tr><th scope="row">Điểm hạnh phúc trung bình</th><td>{happiness}</td></tr>
              <tr><th scope="row">Vibe yêu thích nhất</th><td>{favoriteVibe}</td></tr>
            </tbody>
          </table>
        </>
      ) : gothic ? null : <div className="couple-stats-grid">
        <div className="tactile-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--muted)' }}>
            SỐ NGÀY BÊN NHAU
          </div>
          <div className="display-title tabular-nums" style={{ fontSize: '2.4rem', color: 'var(--hot)' }}>
            {stats.daysTogether > 0 ? `${stats.daysTogether} ngày` : '—'}
          </div>
          {editStartDate}
          {savedStartDate}
        </div>

        <div className="tactile-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--muted)' }}>
            BUỔI HẸN HOÀN THÀNH
          </div>
          <div className="display-title tabular-nums" style={{ fontSize: '2.4rem' }}>
            {completedDates}
          </div>
        </div>

        <div className="tactile-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--muted)' }}>
            ĐIỂM HẠNH PHÚC TRUNG BÌNH
          </div>
          <div className="display-title tabular-nums" style={{ fontSize: '2.4rem', color: 'var(--earth)' }}>
            {happiness}
          </div>
        </div>

        <div className="tactile-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--muted)' }}>
            VIBE YÊU THÍCH NHẤT
          </div>
          <div className="display-title" style={{ fontSize: '1.65rem', marginTop: 6 }}>
            {favoriteVibe}
          </div>
        </div>
      </div>}

      {/* Recent Low-Score Notes Reminder */}
      <div className={manga ? 'corner-afterword' : gothic ? 'gothic-letter-notes' : 'tactile-card'}>
        <h3 className="display-title" style={manga ? undefined : { fontSize: '1.5rem', marginBottom: 4 }}>
          Lời nhắn cho lần sau
          {manga && <span className="corner-afterword-title" aria-hidden="true" lang="ja">あとがき</span>}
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
            disabled={savingAction !== null}
            onChange={(e) => {
              const value = Number(e.target.value);
              void saveCornerChange('threshold', () => onChangeThreshold(value));
            }}
          >
            {[4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8].map((v) => (
              <option key={v} value={v}>
                {v.toFixed(1)} điểm
              </option>
            ))}
          </select>
        </div>
        {manga ? (
          <div className="corner-afterword-notes">
            <div className="corner-afterword-letters">{notes.length ? notes : emptyNotes}</div>
            {afterwordPanel && (
              <img className="corner-afterword-vignette" src={`/worlds/anime/panels/${afterwordPanel.src}`}
                width={afterwordPanel.w} height={afterwordPanel.h} loading="lazy" decoding="async" alt="" aria-hidden="true" />
            )}
          </div>
        ) : notes.length ? <div style={{ display: 'grid', gap: 12 }}>{notes}</div> : emptyNotes}
      </div>
    </section>
  );
}
