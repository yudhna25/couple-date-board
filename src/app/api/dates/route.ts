import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';
import { getMemoryStore } from '@/lib/supabase';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import { validateDatePayload } from '@/lib/validation';
import { CreateDateInput, DatePlan, PartnerId } from '@/types/domain';

function resolveViewerId(req: NextRequest): PartnerId {
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const fromCookie = verifySessionToken(cookieToken);
  if (fromCookie) return fromCookie;
  const headerViewer = req.headers.get('x-partner-id');
  if (headerViewer === 'partner_b') return 'partner_b';
  return 'partner_a';
}

export async function GET(req: NextRequest) {
  const viewerId = resolveViewerId(req);
  const nowParam = req.nextUrl.searchParams.get('now');
  const nowMs = nowParam ? Number(nowParam) : Date.now();
  const store = getMemoryStore();

  const sanitizedDates = store.dates.map((d) =>
    sanitizeDateForViewer(d, viewerId, nowMs)
  );

  return NextResponse.json({
    viewerId,
    dates: sanitizedDates,
    eventLogs: store.eventLogs,
    ratings: store.ratings,
  });
}

export async function POST(req: NextRequest) {
  const viewerId = resolveViewerId(req);
  const body = (await req.json()) as CreateDateInput;

  const validation = validateDatePayload(body);
  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.errors.join('. '), errors: validation.errors },
      { status: 400 }
    );
  }

  const store = getMemoryStore();
  const dateId = `date-${Date.now()}`;
  const creatorId = body.creatorId || viewerId;
  const nowIso = new Date().toISOString();

  const newDate: DatePlan = {
    id: dateId,
    creatorId,
    title: body.title.trim(),
    visibility: body.visibility,
    revealAt: body.visibility === 'secret' ? body.revealAt || null : null,
    vibe: body.vibe,
    status: 'scheduled',
    createdAt: nowIso,
    stages: body.stages.map((st, idx) => ({
      id: `${dateId}-st-${idx + 1}`,
      dateId,
      sortOrder: idx,
      startAt: st.startAt,
      endAt: st.endAt,
      title: st.title.trim(),
      vibe: st.vibe,
      locationName: st.locationName.trim(),
      mapUrl: st.mapUrl?.trim() || undefined,
      dresscode: st.dresscode?.trim() || undefined,
      description: st.description?.trim() || undefined,
      todos: (st.todos || []).map((t, tIdx) => ({
        id: t.id || `${dateId}-td-${idx}-${tIdx}`,
        text: t.text,
        doneByA: Boolean(t.doneByA),
        doneByB: Boolean(t.doneByB),
      })),
    })),
  };

  store.dates.unshift(newDate);

  const recipientId: PartnerId = creatorId === 'partner_a' ? 'partner_b' : 'partner_a';
  const recipientEmail = store.partners[recipientId].email;

  return NextResponse.json(
    {
      date: sanitizeDateForViewer(newDate, viewerId),
      emailDispatchedTo: recipientEmail,
    },
    { status: 201 }
  );
}
