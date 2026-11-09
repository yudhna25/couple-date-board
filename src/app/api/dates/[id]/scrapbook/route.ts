import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadStore, loadLogMedia } from '@/lib/store';
import { activityFor } from '@/lib/activity';
import { commitBoard } from '@/lib/mutation';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import { sanitizeScrapPage } from '@/lib/profile';
import { pageWithPhotoLinks, restorePhotoLinks, restoreEventPhotoLinks } from '@/lib/media';

/** Saves the decorated scrapbook page for one date. Both partners can decorate. */
export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const { id } = await context.params;
  const store = await loadStore({ scrapbook: true });
  const date = store.dates.find((d) => d.id === id);
  if (!date) return NextResponse.json({ error: 'Không tìm thấy buổi hẹn' }, { status: 404 });
  if (sanitizeDateForViewer(date, viewer).isLockedSecret) {
    return NextResponse.json({ error: 'Buổi hẹn này còn đang bí mật' }, { status: 403 });
  }

  // Photos already on the page come back as links; put the stored pictures back before saving.
  const linked = restorePhotoLinks(id, await req.json(), store.scrapbook[id]);
  const result = sanitizeScrapPage(await restoreEventPhotoLinks(id, linked, loadLogMedia));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  store.scrapbook[id] = result.page;
  const error = await commitBoard(store, activityFor(req, viewer, 'scrapbook.saved', date));
  if (error) return error;
  return NextResponse.json({ page: pageWithPhotoLinks(id, store.scrapbook[id]) });
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const { id } = await context.params;
  const store = await loadStore({ scrapbook: true });
  const date = store.dates.find((d) => d.id === id);
  if (!date) return NextResponse.json({ error: 'Không tìm thấy buổi hẹn' }, { status: 404 });
  if (sanitizeDateForViewer(date, viewer).isLockedSecret) {
    return NextResponse.json({ error: 'Buổi hẹn này còn đang bí mật' }, { status: 403 });
  }
  delete store.scrapbook[id];
  const error = await commitBoard(store, activityFor(req, viewer, 'scrapbook.reset', date));
  if (error) return error;
  return NextResponse.json({ ok: true });
}
