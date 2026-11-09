import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadStore } from '@/lib/store';
import { activityFor } from '@/lib/activity';
import { commitBoard } from '@/lib/mutation';
import { sanitizeDateForViewer } from '@/lib/secret-guard';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; stageId: string }> }
) {
  const { id, stageId } = await context.params;
  const actorId = getSessionViewer(req);
  if (!actorId) return unauthorized();
  const body = await req.json();
  const todoId = String(body.todoId || '');

  const store = await loadStore();
  const date = store.dates.find((d) => d.id === id);
  if (!date) {
    return NextResponse.json({ error: 'Không tìm thấy lịch hẹn' }, { status: 404 });
  }

  const sanitized = sanitizeDateForViewer(date, actorId);
  if (sanitized.isLockedSecret) {
    return NextResponse.json({ error: 'Lịch hẹn đang khóa bí mật' }, { status: 403 });
  }

  const stage = date.stages.find((s) => s.id === stageId);
  if (!stage) {
    return NextResponse.json({ error: 'Không tìm thấy chặng' }, { status: 404 });
  }

  const todo = stage.todos.find((t) => t.id === todoId);
  if (!todo) {
    return NextResponse.json({ error: 'Không tìm thấy mục việc cần làm' }, { status: 404 });
  }

  if (actorId === 'partner_a') {
    todo.doneByA = !todo.doneByA;
  } else {
    todo.doneByB = !todo.doneByB;
  }
  const error = await commitBoard(store, activityFor(req, actorId, 'todo.toggled', date));
  if (error) return error;

  return NextResponse.json({
    date: sanitizeDateForViewer(date, actorId),
  });
}
