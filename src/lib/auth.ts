import crypto from 'crypto';
import { PartnerId } from '@/types/domain';

export const SESSION_COOKIE_NAME = 'cdb_session';
// Set SESSION_SECRET in production: the fallback is public in the repo, so anyone could forge a session with it.
const DEFAULT_SECRET = process.env.SESSION_SECRET || 'couple-date-board-default-hmac-secret-2026';

export function hashPin(pin: string): string {
  return crypto.createHash('sha256').update(pin.trim()).digest('hex');
}

export function verifyPartnerPin(
  _partnerId: PartnerId,
  pin: string,
  storedHash: string
): boolean {
  if (!/^\d{4}$/.test(pin.trim())) {
    return false;
  }
  const computed = hashPin(pin);
  if (computed.length !== storedHash.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(storedHash));
}

export function createSessionToken(
  partnerId: PartnerId,
  secret: string = DEFAULT_SECRET
): string {
  const payload = Buffer.from(
    JSON.stringify({ partnerId, iat: Date.now() }),
    'utf-8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  secret: string = DEFAULT_SECRET
): PartnerId | null {
  if (!token || !token.includes('.')) {
    return null;
  }
  const [payload, sig] = token.split('.');
  if (!payload || !sig) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');

  if (sig.length !== expectedSig.length) {
    return null;
  }
  const isValid = crypto.timingSafeEqual(
    Buffer.from(sig),
    Buffer.from(expectedSig)
  );
  if (!isValid) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (decoded.partnerId === 'partner_a' || decoded.partnerId === 'partner_b') {
      return decoded.partnerId;
    }
    return null;
  } catch {
    return null;
  }
}
