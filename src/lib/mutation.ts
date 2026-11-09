import { after, NextResponse } from 'next/server';
import type { ActivityDraft } from '@/lib/activity';
import { saveStore } from '@/lib/store';
import type { MemoryStore } from '@/lib/supabase';
import { dispatchPendingPush } from '@/lib/web-push';
import { StoreConflictError } from '@/lib/store-changes';

export function mutationError(error: unknown): NextResponse {
  const message = error instanceof Error ? error.message : '';
  if (error instanceof StoreConflictError || /CDB_CONFLICT/.test(message)) {
    return NextResponse.json({ error: 'Người kia vừa cập nhật mục này. Tải lại rồi thử lại nhé.' }, { status: 409 });
  }
  if (/CDB_RATE_LIMIT/.test(message)) {
    return NextResponse.json({ error: 'Chờ một nhịp rồi gửi tiếp nhé.' }, { status: 429 });
  }
  if (/CDB_(FORBIDDEN|PERMISSION)/.test(message)) {
    return NextResponse.json({ error: 'Mục này còn đang bí mật hoặc đã được xóa.' }, { status: 403 });
  }
  const schemaMissing = /schema cache|does not exist|function .*cdb_|missing .*column/i.test(message);
  return NextResponse.json({ error: schemaMissing
    ? 'Phần dữ liệu mới chưa sẵn sàng. Nội dung của bạn vẫn được giữ nguyên.'
    : 'Chưa lưu được thay đổi. Thử lại sau một chút nhé.' }, { status: schemaMissing ? 503 : 500 });
}

/** Delivery happens after the response; a failed push never changes a successful save. */
export function schedulePush(): void {
  after(async () => { await dispatchPendingPush().catch(() => undefined); });
}

export async function commitBoard(store: MemoryStore, draft?: ActivityDraft): Promise<NextResponse | null> {
  try {
    await saveStore(store, draft);
    if (draft) schedulePush();
    return null;
  } catch (error) { return mutationError(error); }
}
