import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadStore } from '@/lib/store';
import { activityFor } from '@/lib/activity';
import { commitBoard } from '@/lib/mutation';
import { canMutateDate, sanitizeDateForViewer } from '@/lib/secret-guard';
import { purgeExpiredTrash, restoreFromTrash } from '@/lib/trash';

/** Brings a deleted date back while it is still inside the undo window. */
export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const viewerId = getSessionViewer(req);
  if (!viewerId) return unauthorized();
  const { id } = await context.params;
  const nowMs = Date.now();
  const store = await loadStore();

  const trashed = (store.trash || []).find((d) => d.id === id);
  if (trashed && !canMutateDate(trashed, viewerId, nowMs)) {
    return NextResponse.json({ error: 'Lịch Bí mật này chỉ người tạo mới lấy lại được' }, { status: 403 });
  }

  const result = restoreFromTrash(store, id, nowMs);
  if (!result.ok) {
    purgeExpiredTrash(store, nowMs);
    const error = await commitBoard(store);
    if (error) return error;
    return result.reason === 'expired'
      ? NextResponse.json({ error: 'Đã quá 5 phút nên lịch hẹn này không lấy lại được nữa' }, { status: 410 })
      : NextResponse.json({ error: 'Không tìm thấy lịch hẹn đã xóa' }, { status: 404 });
  }

  const isMemory = result.date.status === 'archived' || result.date.status === 'pending_rating';
  const error = await commitBoard(store, activityFor(req, viewerId, isMemory ? 'memory.restored' : 'date.restored', result.date));
  if (error) return error;
  return NextResponse.json({ date: sanitizeDateForViewer(result.date, viewerId, nowMs) });
}
