import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';
import { getMemoryStore } from '@/lib/supabase';
import { canMutateDate, sanitizeDateForViewer } from '@/lib/secret-guard';
import { validateDatePayload } from '@/lib/validation';
import { CreateDateInput, PartnerId } from '@/types/domain';

function resolveViewerId(req: NextRequest): PartnerId {
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const fromCookie = verifySessionToken(cookieToken);
  if (fromCookie) return fromCookie;
  const headerViewer = req.headers.get('x-partner-id');
  if (headerViewer === 'partner_b') return 'partner_b';
  return 'partner_a';
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const viewerId = resolveViewerId(req);
  const store = getMemoryStore();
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
  const actorId = resolveViewerId(req);
  const store = getMemoryStore();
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
  return NextResponse.json({
    date: sanitizeDateForViewer(updated, actorId),
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actorId = resolveViewerId(req);
  const store = getMemoryStore();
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

  store.dates.splice(idx, 1);
  return NextResponse.json({ deletedId: id });
}
