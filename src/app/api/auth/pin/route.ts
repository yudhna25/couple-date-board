import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyPartnerPin,
  verifySessionToken,
} from '@/lib/auth';
import { getMemoryStore } from '@/lib/supabase';
import { PartnerId } from '@/types/domain';

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const partnerId = verifySessionToken(token);
  const store = getMemoryStore();

  const publicPartners = {
    partner_a: { ...store.partners.partner_a, pinHash: undefined },
    partner_b: { ...store.partners.partner_b, pinHash: undefined },
  };

  return NextResponse.json({
    authenticatedPartnerId: partnerId,
    partners: publicPartners,
    relationshipStartIso: store.relationshipStartIso,
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const partnerId = body.partnerId as PartnerId;
  const pin = String(body.pin || '');

  if (partnerId !== 'partner_a' && partnerId !== 'partner_b') {
    return NextResponse.json({ error: 'Người dùng không hợp lệ' }, { status: 400 });
  }

  const store = getMemoryStore();
  const profile = store.partners[partnerId];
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
    path: '/',
    maxAge: 60 * 60 * 24 * 90,
  });

  return res;
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const partnerId = body.partnerId as PartnerId;
  const catchphrase = String(body.catchphrase || '').trim();

  if ((partnerId !== 'partner_a' && partnerId !== 'partner_b') || !catchphrase) {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ' }, { status: 400 });
  }

  const store = getMemoryStore();
  store.partners[partnerId].catchphrase = catchphrase;
  return NextResponse.json({
    profile: { ...store.partners[partnerId], pinHash: undefined },
  });
}
