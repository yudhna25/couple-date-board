import { describe, it, expect } from 'vitest';
import { sanitizeDateForViewer, canMutateDate } from '@/lib/secret-guard';
import { createSessionToken, verifySessionToken, verifyPartnerPin, hashPin } from '@/lib/auth';

describe('Secret Date Server Redaction & Mutation Guard', () => {
  const secretDate = {
    id: 'sec-1',
    creatorId: 'partner_a' as const,
    title: 'Bất ngờ cầu hôn kỷ niệm',
    visibility: 'secret' as const,
    revealAt: '2026-11-20T18:00:00+07:00',
    vibe: 'spicy_30' as const,
    status: 'scheduled' as const,
    createdAt: '2026-11-07T12:00:00+07:00',
    stages: [{
      id: 'st-1', dateId: 'sec-1', sortOrder: 0,
      startAt: '2026-11-20T19:00:00+07:00', endAt: '2026-11-20T22:00:00+07:00',
      title: 'Rooftop Bí Mật', vibe: 'surprise' as const,
      locationName: 'Skybar 45F', dresscode: 'Đầm đen', description: 'Bí mật',
      todos: [{ id: 't1', text: 'Mang hoa', doneByA: false, doneByB: false }]
    }]
  };

  it('strips title, vibe, and stages when recipient views secret date before revealAt', () => {
    const beforeReveal = Date.parse('2026-11-20T17:59:59+07:00');
    const redacted = sanitizeDateForViewer(secretDate, 'partner_b', beforeReveal);
    expect(redacted.isLockedSecret).toBe(true);
    expect(redacted.title).toBe('Lịch Hẹn Bí Mật 🔒');
    expect(redacted.vibe).toBeNull();
    expect(redacted.stages).toEqual([]);
    expect(redacted.firstStageStartAt).toBe('2026-11-20T19:00:00+07:00');
  });

  it('preserves full details for creator before revealAt and for recipient at/after revealAt', () => {
    const beforeReveal = Date.parse('2026-11-20T17:00:00+07:00');
    expect(sanitizeDateForViewer(secretDate, 'partner_a', beforeReveal).stages).toHaveLength(1);

    const atReveal = Date.parse('2026-11-20T18:00:00+07:00');
    const unlocked = sanitizeDateForViewer(secretDate, 'partner_b', atReveal);
    expect(unlocked.isLockedSecret).toBe(false);
    expect(unlocked.title).toBe('Bất ngờ cầu hôn kỷ niệm');
    expect(unlocked.stages[0].locationName).toBe('Skybar 45F');
  });

  it('forbids recipient from editing or deleting unrevealed secret date', () => {
    const beforeReveal = Date.parse('2026-11-20T17:00:00+07:00');
    expect(canMutateDate(secretDate, 'partner_b', beforeReveal)).toBe(false);
    expect(canMutateDate(secretDate, 'partner_a', beforeReveal)).toBe(true);
  });

  it('signs and verifies partner session token and 4-digit PIN', () => {
    const token = createSessionToken('partner_a', 'test-secret-key');
    expect(verifySessionToken(token, 'test-secret-key')).toBe('partner_a');
    expect(verifySessionToken(token + 'tamper', 'test-secret-key')).toBeNull();

    const pinHash = hashPin('1234');
    expect(verifyPartnerPin('partner_a', '1234', pinHash)).toBe(true);
    expect(verifyPartnerPin('partner_a', '9999', pinHash)).toBe(false);
  });
});
