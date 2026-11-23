'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import { Sheet } from '@/components/Sheet';
import type { PartnerId, PartnerProfile } from '@/types/domain';
import { bloom, buzz, reducedMotion } from './motion';
import { Rose } from './Rose';
import { gothicSound } from './sound';
import { thornPath, wave } from './thorns';

const GATE = [0, Math.PI].map((phase) => thornPath(wave([0, 12], [200, 12], 3, 1.5, phase), { steps: 50, every: 5, len: 4 }));
const PARTNERS: PartnerId[] = ['partner_a', 'partner_b'];
const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

interface GothicPinProps {
  partners: Record<PartnerId, PartnerProfile>;
  initialPartner?: PartnerId;
  onCancel?: () => void;
  verifyPin(partnerId: PartnerId, pin: string): Promise<{ message: string; wrong: boolean } | null>;
  onAuthenticated(partnerId: PartnerId): void;
}

export function GothicPin({ partners, initialPartner = 'partner_a', onCancel, verifyPin, onAuthenticated }: GothicPinProps) {
  const [partner, setPartner] = useState(initialPartner);
  const [length, setLength] = useState(0);
  const [phase, setPhase] = useState<'entry' | 'checking' | 'bad' | 'open'>('entry');
  const [error, setError] = useState('');
  const code = useRef('');
  const locked = useRef(false);
  const unlocked = useRef(false);
  const mounted = useRef(false);
  const timers = useRef<number[]>([]);
  const buds = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    mounted.current = true;
    const flowers = buds.current?.querySelectorAll('.rose *');
    return () => {
      mounted.current = false;
      timers.current.forEach((timer) => window.clearTimeout(timer));
      if (flowers) gsap.killTweensOf(flowers);
    };
  }, []);

  function clear() {
    code.current = '';
    setLength(0);
    locked.current = false;
    setPhase('entry');
  }

  async function submit(pin: string) {
    locked.current = true;
    setPhase('checking');
    let failure;
    try {
      failure = await verifyPin(partner, pin);
    } catch {
      failure = { message: 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', wrong: false };
    }
    if (!mounted.current) return;

    // Only the number of entered digits is needed once the server has answered.
    code.current = '';
    const still = reducedMotion();
    if (failure) {
      setError(failure.message);
      gothicSound.play(failure.wrong ? 'pinBad' : 'error');
      if (failure.wrong) buzz([20, 40, 20]);
      if (still) clear();
      else {
        setPhase('bad');
        timers.current = [window.setTimeout(clear, 320)];
      }
      return;
    }

    gothicSound.play('pinOk');
    if (still) {
      onAuthenticated(partner);
      return;
    }
    setPhase('open');
    const flowers = Array.from(buds.current?.querySelectorAll<SVGSVGElement>('.rose') ?? []);
    timers.current = flowers.map((flower, i) => window.setTimeout(() => void bloom(flower), i * 120));
    timers.current.push(window.setTimeout(() => onAuthenticated(partner), 1320));
  }

  function press(key: string) {
    if (locked.current) return;
    if (!unlocked.current) {
      gothicSound.unlock();
      unlocked.current = true;
    }
    setError('');
    if (key === 'Backspace') {
      code.current = code.current.slice(0, -1);
    } else {
      gothicSound.play('pinKey', code.current.length);
      code.current += key;
    }
    setLength(code.current.length);
    if (code.current.length === 4) void submit(code.current);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (!/^[0-9]$/.test(event.key) && event.key !== 'Backspace') return;
    event.preventDefault();
    if (!event.repeat) press(event.key);
  }

  return (
    <Sheet inline className="gothic-pin" onClose={onCancel && phase === 'entry' ? onCancel : undefined}
      title={`${partners.partner_a.displayName} & ${partners.partner_b.displayName}`}>
      <div className="gothic-pin-body" onKeyDown={handleKeyDown} data-phase={phase}>
        <p>Nhập mã để mở cổng hoa hồng.</p>
        <fieldset className="gothic-pin-partners" aria-disabled={phase !== 'entry' || undefined}>
          <legend className="gothic-sr-only">Bạn là ai</legend>
          {PARTNERS.map((pid) => (
            <label key={pid}>
              <input type="radio" name={id} value={pid} checked={partner === pid}
                data-autofocus={partner === pid ? '' : undefined} onChange={() => {
                  if (locked.current) return;
                  setPartner(pid);
                  setError('');
                  clear();
                }} />
              <span>{partners[pid].displayName}</span>
            </label>
          ))}
        </fieldset>
        <div className="gothic-pin-flowers">
          <div className="gothic-pin-gate" aria-hidden="true">
            {GATE.map((path) => (
              <svg key={path} viewBox="0 0 200 24" preserveAspectRatio="none" focusable="false">
                <path d={path} pathLength={1} />
              </svg>
            ))}
          </div>
          <div className="gothic-pin-buds" ref={buds} aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} data-filled={phase !== 'bad' && i < length ? '' : undefined}>
                <Rose state="bud" stem={false} />
              </span>
            ))}
          </div>
        </div>
        <p className="gothic-pin-message" role="status" aria-live="polite">
          {phase === 'open' ? 'Cổng đang mở…' : phase === 'checking' ? 'Đang kiểm tra mã…' : (
            <span className="gothic-sr-only">Đã nhập {length} trên 4 số</span>
          )}
        </p>
        {error && <p className="field-error gothic-pin-error" role="alert">{error}</p>}
        <div className="gothic-pin-keys" role="group" aria-label="Mã PIN 4 số">
          {DIGITS.map((digit) => (
            <button key={digit} type="button" aria-disabled={phase !== 'entry' || undefined}
              onClick={() => press(digit)}>{digit}</button>
          ))}
          <button type="button" aria-label="Xoá một số" aria-disabled={phase !== 'entry' || undefined}
            onClick={() => press('Backspace')}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm-4.5 4-6 6m0-6 6 6" />
            </svg>
          </button>
        </div>
      </div>
    </Sheet>
  );
}
