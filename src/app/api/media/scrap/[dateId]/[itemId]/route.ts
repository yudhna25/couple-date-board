import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadScrapPage, loadStore } from '@/lib/store';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import { imageResponse } from '@/lib/media';

/** One photo from a scrapbook page. Fetched once per photo, then cached by the browser. */
export async function GET(req: NextRequest, context: { params: Promise<{ dateId: string; itemId: string }> }) {
  const viewerId = getSessionViewer(req);
  if (!viewerId) return unauthorized();
  const { dateId, itemId } = await context.params;
  const [page, store] = await Promise.all([loadScrapPage(dateId), loadStore()]);
  const date = store.dates.find((d) => d.id === dateId);
  const src = page?.items.find((it) => it.id === itemId && it.kind === 'photo')?.src;
  if (!date || !src || sanitizeDateForViewer(date, viewerId, Date.now()).isLockedSecret) {
    return NextResponse.json({ error: 'Không tìm thấy ảnh' }, { status: 404 });
  }
  return imageResponse(src);
}
