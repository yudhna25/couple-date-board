import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyPartnerPin,
  verifySessionToken,
} from '@/lib/auth';
import { loadPartners, loadStore, saveStore } from '@/lib/store';
import { getMemoryStore } from '@/lib/supabase';
import { PartnerId } from '@/types/domain';
import { privatePartner, publicPartner } from '@/lib/profile';

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const partnerId = verifySessionToken(token);
  // The gate only needs the two profiles: one small query instead of the whole board.
  const partners = await loadPartners();

  // Before a PIN, only what the gate needs (name, gender, avatar); the rest after sign-in.
  const view = partnerId ? privatePartner : publicPartner;
  const publicPartners = {
    partner_a: view(partners.partner_a),
    partner_b: view(partners.partner_b),
  };

  return NextResponse.json({
    authenticatedPartnerId: partnerId,
    partners: publicPartners,
    relationshipStartIso: getMemoryStore().relationshipStartIso,
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const partnerId = body.partnerId as PartnerId;
  const pin = String(body.pin || '');

  if (partnerId !== 'partner_a' && partnerId !== 'partner_b') {
    return NextResponse.json({ error: 'Người dùng không hợp lệ' }, { status: 400 });
  }

  const profile = (await loadPartners())[partnerId];
  if (!profile.pinHash || !verifyPartnerPin(partnerId, pin, profile.pinHash)) {
    return NextResponse.json({ error: 'Mã PIN 4 số không chính xác' }, { status: 401 });
  }

  const token = createSessionToken(partnerId);
  const res = NextResponse.json({
    partnerId,
    profile: { ...profile, pinHash: undefined },
  });

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 90,
  });

  return res;
}

export async function PATCH(req: NextRequest) {
  // Each partner edits only their own catchphrase.
  const partnerId = verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!partnerId) {
    return NextResponse.json({ error: 'Phiên đã hết hạn. Nhập lại mã PIN để tiếp tục nhé.' }, { status: 401 });
  }
  const body = await req.json();
  const catchphrase = String(body.catchphrase || '').trim().slice(0, 140);

  if (!catchphrase) {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ' }, { status: 400 });
  }

  const store = await loadStore();
  store.partners[partnerId].catchphrase = catchphrase;
  await saveStore(store);
  return NextResponse.json({
    profile: { ...store.partners[partnerId], pinHash: undefined },
  });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return res;
}
