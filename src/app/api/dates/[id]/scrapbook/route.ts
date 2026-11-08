import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadStore, saveStore } from '@/lib/store';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import { sanitizeScrapPage } from '@/lib/profile';
import { pageWithPhotoLinks, restorePhotoLinks } from '@/lib/media';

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
  const result = sanitizeScrapPage(restorePhotoLinks(id, await req.json(), store.scrapbook[id]));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  store.scrapbook[id] = result.page;
  await saveStore(store);
  return NextResponse.json({ page: pageWithPhotoLinks(id, store.scrapbook[id]) });
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const { id } = await context.params;
  const store = await loadStore({ scrapbook: true });
  delete store.scrapbook[id];
  await saveStore(store);
  return NextResponse.json({ ok: true });
}
