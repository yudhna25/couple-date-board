'use client';

import React, { useState } from 'react';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { GothicPin } from '@/components/gothic/GothicPin';
import { PartnerId, PartnerProfile } from '@/types/domain';
import { Sheet } from '@/components/Sheet';
import { CoupleArt } from '@/components/CoupleArt';
import { PartnerAvatar } from '@/components/PartnerAvatar';

interface AuthPinGateProps {
  partners: Record<PartnerId, PartnerProfile>;
  onAuthenticated: (partnerId: PartnerId) => void;
  /** Present when someone is already signed in and is only switching; omitted on first entry. */
  onCancel?: () => void;
  initialPartner?: PartnerId;
}

async function verifyPin(partnerId: PartnerId, pin: string) {
  const res = await fetch('/api/auth/pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ partnerId, pin }),
  });
  const data = await res.json();
  return res.ok ? null : { message: data.error || 'Mã PIN chưa đúng. Thử lại nhé.', wrong: res.status === 401 };
}

export function AuthPinGate({ partners, onAuthenticated, onCancel, initialPartner }: AuthPinGateProps) {
  const gothic = useArtStyle() === 'gothic';
  const [selectedPartner, setSelectedPartner] = useState<PartnerId>(initialPartner || 'partner_a');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function finish(partnerId: PartnerId) {
    try {
      localStorage.setItem('cdb-partner-id', partnerId);
    } catch {
      // Storage can be blocked in private mode; the session still works for this visit.
    }
    onAuthenticated(partnerId);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pin.length !== 4) {
      setError('Mã PIN gồm đúng 4 chữ số.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const failure = await verifyPin(selectedPartner, pin);
      if (failure) {
        setError(failure.message);
        setPin('');
        setLoading(false);
        return;
      }
      finish(selectedPartner);
    } catch {
      setError('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    } finally {
      setLoading(false);
    }
  }

  if (gothic) {
    return <GothicPin partners={partners} initialPartner={initialPartner} onCancel={onCancel}
      verifyPin={verifyPin} onAuthenticated={finish} />;
  }

  return (
    <Sheet
      title={onCancel ? 'Đổi người đang dùng bảng' : 'Ai đang mở bảng hẹn hò?'}
      onClose={onCancel}
      maxWidth={460}
      className="pin-gate"
    >
      {!onCancel && <CoupleArt art="hug" decorative className="gate-art" />}
      <p className="sheet-lead">Chọn bạn là ai, rồi nhập mã PIN riêng của mình.</p>

      <div className="partner-pick" role="radiogroup" aria-label="Bạn là ai">
        {(['partner_a', 'partner_b'] as PartnerId[]).map((pid) => {
          const p = partners[pid];
          const active = selectedPartner === pid;
          return (
            <button
              key={pid}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setSelectedPartner(pid);
                setError(null);
              }}
              className={`partner-chip ${active ? 'is-active' : ''} ${pid === 'partner_b' ? 'is-b' : ''}`}
            >
              <PartnerAvatar partner={p} size={60} />
              <span className="partner-name">{p.displayName}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="pin-input" className="field-label">
          Mã PIN 4 số
        </label>
        <input
          id="pin-input"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={pin}
          data-autofocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'pin-error' : undefined}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
            if (error) setError(null);
          }}
          className="pin-input tabular-nums"
        />
        {error && (
          <p id="pin-error" role="alert" className="field-error">
            {error}
          </p>
        )}
        <button type="submit" className="tactile-btn ink pin-submit" disabled={loading}>
          {loading ? 'Đang mở bảng…' : `Vào bảng với tư cách ${partners[selectedPartner].displayName}`}
        </button>
      </form>
    </Sheet>
  );
}
