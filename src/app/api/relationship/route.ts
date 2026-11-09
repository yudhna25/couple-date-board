import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { activityFor } from '@/lib/activity';
import { loadStore } from '@/lib/store';
import { commitBoard } from '@/lib/mutation';
import { validateRelationshipDate } from '@/lib/relationship';

export async function PATCH(req: NextRequest) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const result = validateRelationshipDate(body.startDate, Date.now());
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  const store = await loadStore();
  store.relationshipStartIso = result.startDate;
  const error = await commitBoard(store, activityFor(req, viewer, 'relationship.updated'));
  if (error) return error;
  return NextResponse.json({ relationshipStartIso: store.relationshipStartIso });
}
