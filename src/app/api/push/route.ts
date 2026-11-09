import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { pushConfig } from '@/lib/web-push';
import { validateSubscription } from '@/lib/activity';
import { getServerDb } from '@/lib/server-db';
import { mutationError } from '@/lib/mutation';

export async function GET(req: NextRequest) {
  if (!getSessionViewer(req)) return unauthorized();
  return NextResponse.json(pushConfig(), { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const db = getServerDb();
  if (!db || !pushConfig().configured) return NextResponse.json({ error: 'Thông báo điện thoại chưa được cấu hình trên server.' }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const sub = validateSubscription(body.subscription);
  if (!sub) return NextResponse.json({ error: 'Đăng ký thông báo không hợp lệ hoặc dịch vụ push chưa được hỗ trợ.' }, { status: 400 });
  const count = await db.from('board_push_subscriptions').select('endpoint').eq('partner_id', viewer);
  if (count.error) return mutationError(new Error(count.error.message));
  if ((count.data || []).length >= 8 && !count.data?.some((s) => s.endpoint === sub.endpoint)) {
    return NextResponse.json({ error: 'Đã bật trên 8 thiết bị. Tắt trên một thiết bị cũ trước nhé.' }, { status: 429 });
  }
  // Reassigning this browser's endpoint after an explicit login switch avoids pushes for the previous person.
  const res = await db.from('board_push_subscriptions').upsert({
    partner_id: viewer, endpoint: sub.endpoint, keys: sub.keys, expiration_time: sub.expirationTime,
  }, { onConflict: 'endpoint' });
  if (res.error) return mutationError(new Error(res.error.message));
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const body = await req.json().catch(() => ({}));
  if (typeof body.endpoint !== 'string' || body.endpoint.length > 2048) return NextResponse.json({ error: 'Thiết bị không hợp lệ.' }, { status: 400 });
  const db = getServerDb();
  if (db) {
    const res = await db.from('board_push_subscriptions').delete().eq('partner_id', viewer).eq('endpoint', body.endpoint);
    if (res.error) return mutationError(new Error(res.error.message));
  }
  return NextResponse.json({ ok: true });
}
