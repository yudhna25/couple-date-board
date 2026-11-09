import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadStore } from '@/lib/store';
import { activityFor } from '@/lib/activity';
import { commitBoard } from '@/lib/mutation';
import { canMutateDate, sanitizeDateForViewer } from '@/lib/secret-guard';
import { validateDatePayload } from '@/lib/validation';
import { moveToTrash, trashForViewer } from '@/lib/trash';
import { CreateDateInput } from '@/types/domain';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const viewerId = getSessionViewer(req);
  if (!viewerId) return unauthorized();
  const store = await loadStore();
  const found = store.dates.find((d) => d.id === id);

  if (!found) {
    return NextResponse.json({ error: 'Không tìm thấy lịch hẹn' }, { status: 404 });
  }

  return NextResponse.json({
    date: sanitizeDateForViewer(found, viewerId),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actorId = getSessionViewer(req);
  if (!actorId) return unauthorized();
  const store = await loadStore();
  const idx = store.dates.findIndex((d) => d.id === id);

  if (idx === -1) {
    return NextResponse.json({ error: 'Không tìm thấy lịch hẹn' }, { status: 404 });
  }

  const existing = store.dates[idx];
  if (!canMutateDate(existing, actorId)) {
    return NextResponse.json(
      { error: 'Bạn không có quyền chỉnh sửa lịch Bí mật trước thời điểm mở khóa' },
      { status: 403 }
    );
  }

  const body = (await req.json()) as Partial<CreateDateInput>;
  const mergedInput: CreateDateInput = {
    title: body.title ?? existing.title,
    visibility: body.visibility ?? existing.visibility,
    revealAt: body.revealAt !== undefined ? body.revealAt : existing.revealAt,
    vibe: (body.vibe ?? existing.vibe) || 'serious',
    stages: body.stages ?? existing.stages,
  };

  const validation = validateDatePayload(mergedInput);
  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.errors.join('. '), errors: validation.errors },
      { status: 400 }
    );
  }

  const updated = {
    ...existing,
    title: mergedInput.title.trim(),
    visibility: mergedInput.visibility,
    revealAt: mergedInput.visibility === 'secret' ? mergedInput.revealAt || null : null,
    vibe: mergedInput.vibe,
    stages: mergedInput.stages.map((st, sIdx) => ({
      id: `${existing.id}-st-${sIdx + 1}`,
      dateId: existing.id,
      sortOrder: sIdx,
      startAt: st.startAt,
      endAt: st.endAt,
      title: st.title.trim(),
      vibe: st.vibe,
      locationName: st.locationName.trim(),
      mapUrl: st.mapUrl,
      dresscode: st.dresscode,
      description: st.description,
      todos: (st.todos || []).map((t, tIdx) => ({
        id: t.id || `${existing.id}-td-${sIdx}-${tIdx}`,
        text: t.text,
        doneByA: Boolean(t.doneByA),
        doneByB: Boolean(t.doneByB),
      })),
    })),
  };

  store.dates[idx] = updated;
  const error = await commitBoard(store, activityFor(req, actorId, 'date.updated', updated));
  if (error) return error;
  return NextResponse.json({
    date: sanitizeDateForViewer(updated, actorId),
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actorId = getSessionViewer(req);
  if (!actorId) return unauthorized();
  const store = await loadStore();
  const idx = store.dates.findIndex((d) => d.id === id);

  if (idx === -1) {
    return NextResponse.json({ error: 'Không tìm thấy lịch hẹn' }, { status: 404 });
  }

  const existing = store.dates[idx];
  if (!canMutateDate(existing, actorId)) {
    return NextResponse.json(
      { error: 'Bạn không có quyền xóa lịch Bí mật trước thời điểm mở khóa' },
      { status: 403 }
    );
  }

  // Soft delete: the date waits in the trash for UNDO_WINDOW_MS so either partner can bring it back.
  const nowMs = Date.now();
  // Unrelated expired trash is cleaned up separately by the next board read.
  moveToTrash(store, id, actorId, nowMs);
  const isMemory = existing.status === 'archived' || existing.status === 'pending_rating';
  const error = await commitBoard(store, activityFor(req, actorId, isMemory ? 'memory.deleted' : 'date.deleted', existing));
  if (error) return error;
  return NextResponse.json({ deletedId: id, trash: trashForViewer(store, actorId, nowMs) });
}
