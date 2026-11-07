import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';
import { getMemoryStore } from '@/lib/supabase';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import { PartnerId } from '@/types/domain';

function resolveViewerId(req: NextRequest): PartnerId {
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const fromCookie = verifySessionToken(cookieToken);
  if (fromCookie) return fromCookie;
  const headerViewer = req.headers.get('x-partner-id');
  if (headerViewer === 'partner_b') return 'partner_b';
  return 'partner_a';
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; stageId: string }> }
) {
  const { id, stageId } = await context.params;
  const actorId = resolveViewerId(req);
  const body = await req.json();
  const todoId = String(body.todoId || '');

  const store = getMemoryStore();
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

  return NextResponse.json({
    date: sanitizeDateForViewer(date, actorId),
  });
}
