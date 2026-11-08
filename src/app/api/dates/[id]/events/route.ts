import { NextRequest, NextResponse } from 'next/server';
import { loadStore, saveStore } from '@/lib/store';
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
    return NextResponse.json({
      card,
      remaining: pool.filter((c) => !used.has(c.id)).length,
      total: pool.length,
    });
  }

  if (action === 'complete') {
    const newLog: DateEventLog = {
      id: `evlog-${Date.now()}`,
      dateId: id,
      eventId: String(body.eventId || 'custom'),
      type: body.type || 'challenge',
      promptText: String(body.promptText || ''),
      mediaUrl: validPhoto(body.mediaUrl),
      answerText: body.answerText ? String(body.answerText) : undefined,
      completedAt: new Date().toISOString(),
    };
    store.eventLogs.push(newLog);
    await saveStore(store);
    return NextResponse.json({ log: newLog }, { status: 201 });
  }

  return NextResponse.json({ error: 'Hành động không hợp lệ' }, { status: 400 });
}
