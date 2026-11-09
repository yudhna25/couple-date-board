import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadStore } from '@/lib/store';
import { activityFor } from '@/lib/activity';
import { commitBoard } from '@/lib/mutation';
import { applyProfilePatch, privatePartner, validateProfilePatch } from '@/lib/profile';
import { PartnerId } from '@/types/domain';

export async function PATCH(req: NextRequest) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const body = (await req.json()) as Record<string, unknown>;
  const target = (body.partnerId === 'partner_a' || body.partnerId === 'partner_b' ? body.partnerId : viewer) as PartnerId;

  const result = validateProfilePatch(body, viewer, target);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  const store = await loadStore();
  store.partners[target] = applyProfilePatch(store.partners[target], result.patch);
  const error = await commitBoard(store, activityFor(req, viewer, 'profile.updated'));
  if (error) return error;
  return NextResponse.json({ profile: privatePartner(store.partners[target]) });
}
