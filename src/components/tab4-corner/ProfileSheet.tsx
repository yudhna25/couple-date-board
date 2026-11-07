'use client';

import React, { useRef, useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { PartnerAvatar } from '@/components/PartnerAvatar';
import { fileToDataUrl } from '@/lib/image';
import { Gender, PartnerProfile } from '@/types/domain';

interface ProfileSheetProps {
  profile: PartnerProfile;
  onClose: () => void;
  onSave: (patch: Partial<PartnerProfile>) => Promise<void>;
}

const GENDERS: Array<{ v: Gender; l: string }> = [
  { v: 'female', l: 'Nữ' },
  { v: 'male', l: 'Nam' },
  { v: 'other', l: 'Khác' },
];

export function ProfileSheet({ profile, onClose, onSave }: ProfileSheetProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [gender, setGender] = useState<Gender>(profile.gender || 'other');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');
  const [catchphrase, setCatchphrase] = useState(profile.catchphrase || '');
  const [nicknames, setNicknames] = useState<string[]>(profile.nicknames || []);
  const [nickDraft, setNickDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setAvatarUrl(await fileToDataUrl(file, { maxSide: 256, square: true, quality: 0.85 }));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function addNick() {
    const n = nickDraft.trim();
    if (!n || nicknames.includes(n) || nicknames.length >= 8) return;
    setNicknames([...nicknames, n]);
    setNickDraft('');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      setError('Tên gọi không được để trống.');
      return;
    }
    setSaving(true);
    try {
      await onSave({ displayName: displayName.trim(), gender, avatarUrl, catchphrase: catchphrase.trim(), nicknames });
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Chưa lưu được. Thử lại nhé.');
    } finally {
      setSaving(false);
    }
  }

  const preview = { ...profile, displayName: displayName || '?', gender, avatarUrl };

  return (
    <Sheet title="Hồ sơ của bạn" onClose={onClose} maxWidth={500}>
      <form className="date-form" onSubmit={submit} noValidate>
        <div className="profile-photo">
          <PartnerAvatar partner={preview} size={104} className="profile-photo-avatar" />
          <div className="profile-photo-actions">
            <button type="button" className="tactile-btn ghost" onClick={() => fileRef.current?.click()}>
              {avatarUrl ? 'Đổi ảnh' : 'Tải ảnh lên'}
            </button>
            {avatarUrl && (
              <button type="button" className="tactile-btn ghost danger-text" onClick={() => setAvatarUrl('')}>
                Dùng mascot
              </button>
            )}
            <p className="field-hint">Không có ảnh thì dùng nhân vật theo giới tính bạn chọn.</p>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="visually-hidden" onChange={pickPhoto} tabIndex={-1} />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="pf-name">
            Tên gọi
          </label>
          <input
            id="pf-name"
            className="text-input"
            maxLength={24}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Ví dụ: Anh, Bé, Mây"
          />
        </div>

        <fieldset className="field">
          <legend className="field-label">Giới tính</legend>
          <div className="chip-group">
            {GENDERS.map((g) => (
              <label key={g.v} className={`chip ${gender === g.v ? 'is-on' : ''}`}>
                <input
                  type="radio"
                  name="pf-gender"
                  className="visually-hidden"
                  checked={gender === g.v}
                  onChange={() => setGender(g.v)}
                />
                {g.l}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <span className="field-label" id="pf-nick-label">
            Biệt danh
          </span>
          {nicknames.length > 0 && (
            <ul className="nick-list" aria-labelledby="pf-nick-label">
              {nicknames.map((n) => (
                <li key={n} className="nick-chip">
                  {n}
                  <button type="button" aria-label={`Bỏ biệt danh ${n}`} onClick={() => setNicknames(nicknames.filter((x) => x !== n))}>
                    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="todo-add">
            <input
              className="text-input"
              aria-labelledby="pf-nick-label"
              maxLength={24}
              value={nickDraft}
              placeholder="Ví dụ: Gấu, Bé Mây"
              onChange={(e) => setNickDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addNick();
                }
              }}
            />
            <button type="button" className="tactile-btn ghost" onClick={addNick}>
              Thêm
            </button>
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="pf-phrase">
            Câu cửa miệng
          </label>
          <input
            id="pf-phrase"
            className="text-input"
            maxLength={140}
            value={catchphrase}
            onChange={(e) => setCatchphrase(e.target.value)}
          />
        </div>

        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}

        <div className="form-submit">
          <button type="submit" className="tactile-btn hot" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Lưu hồ sơ'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
