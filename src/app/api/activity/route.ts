import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { validCursor } from '@/lib/activity';
import { readActivity, markActivityRead } from '@/lib/activity-store';
import { mutationError, schedulePush } from '@/lib/mutation';

export async function GET(req: NextRequest) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const query = req.nextUrl.searchParams;
  const after = query.get('after'), before = query.get('before');
  if ((after !== null && validCursor(after) === null) || (before !== null && validCursor(before) === null) || (after && before)) {
    return NextResponse.json({ error: 'Mốc thông báo không hợp lệ.' }, { status: 400 });
  }
  const limit = Math.max(1, Math.min(50, Number(query.get('limit')) || 30));
  try {
    const page = await readActivity(viewer, { after: after || undefined, before: before || undefined, limit: Math.floor(limit) });
    schedulePush();
    return NextResponse.json(page, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) { return mutationError(error); }
}

export async function PATCH(req: NextRequest) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const through = validCursor(body.through);
  if (!through) return NextResponse.json({ error: 'Mốc thông báo không hợp lệ.' }, { status: 400 });
  try { await markActivityRead(viewer, through); return NextResponse.json({ ok: true }); }
  catch (error) { return mutationError(error); }
}
