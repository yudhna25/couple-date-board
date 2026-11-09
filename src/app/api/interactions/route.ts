import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { activityFor } from '@/lib/activity';
import { recordActivity } from '@/lib/activity-store';
import { mutationError, schedulePush } from '@/lib/mutation';

export async function POST(req: NextRequest) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const body = await req.json().catch(() => ({}));
  if (!['hug', 'poke'].includes(body.kind) || !['partner_a', 'partner_b'].includes(body.targetId)) {
    return NextResponse.json({ error: 'Tương tác không hợp lệ.' }, { status: 400 });
  }
  try {
    await recordActivity(activityFor(req, viewer, body.kind === 'hug' ? 'hug.sent' : 'poke.sent'));
    schedulePush();
    return NextResponse.json({ ok: true });
  } catch (error) { return mutationError(error); }
}
