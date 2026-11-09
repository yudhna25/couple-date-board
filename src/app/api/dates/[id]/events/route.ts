import { NextRequest, NextResponse } from 'next/server';
import { loadStore, logMediaPath } from '@/lib/store';
import { activityFor } from '@/lib/activity';
import { recordActivity } from '@/lib/activity-store';
import { commitBoard, mutationError, schedulePush } from '@/lib/mutation';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { resolveDateState } from '@/lib/time';
import { eventPoolFor, pickRandomEvent } from '@/lib/random-events';
import { DateEventLog, IntimacyLevel, RandomEventType } from '@/types/domain';

const TYPES = new Set<unknown>(['selfie', 'question', 'challenge']);
const MAX_PHOTO_CHARS = 1_500_000;

/** Only small image data URLs are kept; the app shrinks photos before upload. */
function validPhoto(v: unknown): string | undefined {
  if (typeof v !== 'string' || !/^data:image\/(webp|jpeg|png);base64,/.test(v)) return undefined;
  return v.length <= MAX_PHOTO_CHARS ? v : undefined;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const viewerId = getSessionViewer(req);
  if (!viewerId) return unauthorized();
  const { id } = await context.params;
  const body = await req.json();
  const action = body.action as 'draw' | 'complete';

  const store = await loadStore();
  const date = store.dates.find((d) => d.id === id);
  if (!date) {
    return NextResponse.json({ error: 'Không tìm thấy lịch hẹn' }, { status: 404 });
  }

  const state = resolveDateState(date, viewerId, Date.now());
  if (state.isSecretLocked || (state.phase !== 'during' && state.phase !== 'gap')) {
    return NextResponse.json({ error: 'Thẻ thử thách chỉ mở trong lúc buổi hẹn đang diễn ra.' }, { status: 409 });
  }

  if (action === 'draw') {
    // Challenge cards belong to the date itself: not before it starts, and never while it is still secret.
    const state = resolveDateState(date, viewerId, Date.now());
    if (state.isSecretLocked || (state.phase !== 'during' && state.phase !== 'gap')) {
      return NextResponse.json(
        { error: 'Thẻ thử thách chỉ mở trong lúc buổi hẹn đang diễn ra.' },
        { status: 409 }
      );
    }
    const level: IntimacyLevel = date.vibe || 'serious';
    // Completed cards plus the ones skipped in this sitting, so "Đổi thẻ khác" keeps showing new cards.
    const seenIds: string[] = Array.isArray(body.seenIds)
      ? body.seenIds.filter((x: unknown): x is string => typeof x === 'string').slice(-500)
      : [];
    const alreadyDrawnIds = [
      ...store.eventLogs.filter((l) => l.dateId === id).map((l) => l.eventId),
      ...seenIds,
    ];
    const lastType = TYPES.has(body.lastType) ? (body.lastType as RandomEventType) : undefined;

    const card = pickRandomEvent(store.eventBank, level, alreadyDrawnIds, Math.random, {
      avoidType: lastType,
      avoidId: typeof body.currentId === 'string' ? body.currentId : undefined,
    });
    const used = new Set([...alreadyDrawnIds, card.id]);
    const pool = eventPoolFor(store.eventBank, level);
    try {
      await recordActivity(activityFor(req, viewerId, 'card.drawn', date));
      schedulePush();
    } catch (error) { return mutationError(error); }
    return NextResponse.json({
      card,
      remaining: pool.filter((c) => !used.has(c.id)).length,
      total: pool.length,
    });
  }

  if (action === 'complete') {
    const card = eventPoolFor(store.eventBank, date.vibe || 'serious').find((c) => c.id === body.eventId);
    if (!card) return NextResponse.json({ error: 'Thẻ sự kiện không thuộc bộ của buổi hẹn này.' }, { status: 400 });
    const draft = activityFor(req, viewerId, 'card.completed', date);
    const newLog: DateEventLog = {
      id: `evlog-${draft.requestId}`,
      dateId: id,
      eventId: String(body.eventId || 'custom'),
      type: card.type,
      promptText: card.promptText,
      mediaUrl: validPhoto(body.mediaUrl),
      answerText: body.answerText ? String(body.answerText).slice(0, 3000) : undefined,
      completedAt: new Date().toISOString(),
    };
    store.eventLogs.push(newLog);
    const error = await commitBoard(store, draft);
    if (error) return error;
    return NextResponse.json({ log: { ...newLog, mediaUrl: newLog.mediaUrl ? logMediaPath(newLog.id) : undefined } }, { status: 201 });
  }

  return NextResponse.json({ error: 'Hành động không hợp lệ' }, { status: 400 });
}
