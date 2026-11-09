import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadStore } from '@/lib/store';
import { commitBoard } from '@/lib/mutation';
import { activityFor } from '@/lib/activity';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import { validateDatePayload } from '@/lib/validation';
import { purgeExpiredTrash, trashForViewer } from '@/lib/trash';
import { privatePartner } from '@/lib/profile';
import { pageWithPhotoLinks } from '@/lib/media';
import { isDataImage, logMediaPath } from '@/lib/store';
import { CreateDateInput, DatePlan } from '@/types/domain';

export async function GET(req: NextRequest) {
  const viewerId = getSessionViewer(req);
  if (!viewerId) return unauthorized();
  // Server time only: a client-supplied clock would let anyone open a secret date early.
  const nowMs = Date.now();
  const store = await loadStore({ scrapbook: true });
  // Expired undo windows are cleaned up lazily, on the next read.
  if (purgeExpiredTrash(store, nowMs).length) {
    const error = await commitBoard(store);
    if (error) return error;
  }

  const sanitizedDates = store.dates.map((d) =>
    sanitizeDateForViewer(d, viewerId, nowMs)
  );

  // Scrapbook pages only for dates this viewer can already see.
  const visible = new Set(sanitizedDates.filter((d) => !d.isLockedSecret).map((d) => d.id));
  const scrapbook = Object.fromEntries(
    Object.entries(store.scrapbook || {})
      .filter(([id]) => visible.has(id))
      .map(([id, page]) => [id, pageWithPhotoLinks(id, page)])
  );

  // Logs and ratings of a date in the trash stay stored (so undo restores them) but are not shown.
  const live = visible;

  // Everything the board needs in one response, so a refresh is a single round trip.
  return NextResponse.json({
    viewerId,
    partners: { partner_a: privatePartner(store.partners.partner_a), partner_b: privatePartner(store.partners.partner_b) },
    relationshipStartIso: store.relationshipStartIso,
    theme: store.theme,
    dates: sanitizedDates,
    eventLogs: store.eventLogs
      .filter((l) => live.has(l.dateId))
      .map((l) => (isDataImage(l.mediaUrl) ? { ...l, mediaUrl: logMediaPath(l.id) } : l)),
    ratings: store.ratings.filter((r) => live.has(r.dateId)),
    scrapbook,
    trash: trashForViewer(store, viewerId, nowMs),
  });
}

export async function POST(req: NextRequest) {
  const viewerId = getSessionViewer(req);
  if (!viewerId) return unauthorized();
  const body = (await req.json()) as CreateDateInput;

  const validation = validateDatePayload(body);
  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.errors.join('. '), errors: validation.errors },
      { status: 400 }
    );
  }

  const store = await loadStore();
  const draft = activityFor(req, viewerId, 'date.created');
  const dateId = `date-${draft.requestId}`;
  const creatorId = viewerId;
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
  const error = await commitBoard(store, { ...draft, dateId, secret: newDate.visibility === 'secret' });
  if (error) return error;

  return NextResponse.json(
    {
      date: sanitizeDateForViewer(newDate, viewerId),
    },
    { status: 201 }
  );
}
