'use client';

import React, { useState } from 'react';
import { PartnerId, PartnerProfile } from '@/types/domain';

interface AuthPinGateProps {
  partners: Record<PartnerId, PartnerProfile>;
  onAuthenticated: (partnerId: PartnerId) => void;
}

export function AuthPinGate({ partners, onAuthenticated }: AuthPinGateProps) {
  const [selectedPartner, setSelectedPartner] = useState<PartnerId>('partner_a');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partnerId: selectedPartner, pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Mã PIN không đúng');
        setLoading(false);
        return;
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem('cdb-partner-id', selectedPartner);
      }
      onAuthenticated(selectedPartner);
    } catch {
      setError('Không thể kết nối máy chủ');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true">
      <div className="sheet-modal" style={{ maxWidth: 480, textAlign: 'center' }}>
        <div
          style={{
            display: 'inline-block',
            padding: '4px 14px',
            borderRadius: 999,
            background: 'var(--sun)',
            border: '2px solid #221429',
            fontWeight: 800,
            fontSize: '0.8rem',
            marginBottom: 12,
          }}
        >
          ✦ COUPLE DATE BOARD ✦
        </div>
        <h1 className="display-title" style={{ fontSize: '2rem', marginBottom: 8 }}>
          Hôm nay ai đang mở bảng hẹn hò thế?
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem', marginBottom: 20 }}>
          Chọn thẻ đại diện của bạn và nhập mã PIN 4 số riêng tư (mặc định demo: <code>1234</code>)
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 12,
            marginBottom: 20,
          }}
        >
          {(['partner_a', 'partner_b'] as PartnerId[]).map((pid) => {
            const p = partners[pid];
            const active = selectedPartner === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => {
                  setSelectedPartner(pid);
                  setError(null);
                }}
                className="tactile-card"
                style={{
                  cursor: 'pointer',
                  padding: 16,
                  background: active ? 'var(--sun)' : 'var(--card)',
                  color: active ? '#221429' : 'var(--ink)',
                  transform: active ? 'translateY(-3px)' : 'none',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '2.2rem', marginBottom: 6 }}>
                  {pid === 'partner_a' ? '🦁' : '🐱'}
                </div>
                <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{p.displayName}</div>
                <div style={{ fontSize: '0.78rem', opacity: 0.78, marginTop: 2 }}>{p.email}</div>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit}>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            placeholder="Nhập PIN 4 số (1234)"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="tabular-nums"
            style={{
              width: '100%',
              padding: '14px 18px',
              fontSize: '1.35rem',
              letterSpacing: '0.4em',
              textAlign: 'center',
              borderRadius: 16,
              border: '2.5px solid var(--border)',
              background: 'var(--bg)',
              color: 'var(--ink)',
              fontWeight: 800,
              marginBottom: 14,
            }}
          />
          {error && (
            <div
              style={{
                color: 'var(--hot)',
                fontWeight: 700,
                fontSize: '0.88rem',
                marginBottom: 12,
              }}
            >
              ⚠️ {error}
            </div>
          )}
          <button
            type="submit"
            className="tactile-btn hot"
            disabled={pin.length !== 4 || loading}
            style={{ width: '100%', padding: '14px 20px', fontSize: '1.05rem' }}
          >
            {loading ? 'Đang mở khóa...' : `Vào bảng với tư cách ${partners[selectedPartner].displayName} →`}
          </button>
        </form>
      </div>
    </div>
  );
}
