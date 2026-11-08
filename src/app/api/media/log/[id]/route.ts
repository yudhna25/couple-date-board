import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadLogMedia, loadStore } from '@/lib/store';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import { imageResponse } from '@/lib/media';

/** The photo saved with a challenge card. Fetched once per photo, then cached by the browser. */
export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const viewerId = getSessionViewer(req);
  if (!viewerId) return unauthorized();
  const { id } = await context.params;
  const [found, store] = await Promise.all([loadLogMedia(id), loadStore()]);
  if (!found) return NextResponse.json({ error: 'Không tìm thấy ảnh' }, { status: 404 });
  const date = [...store.dates, ...(store.trash || [])].find((d) => d.id === found.dateId);
  if (!date || sanitizeDateForViewer(date, viewerId, Date.now()).isLockedSecret) {
    return NextResponse.json({ error: 'Không tìm thấy ảnh' }, { status: 404 });
  }
  return imageResponse(found.media);
}
