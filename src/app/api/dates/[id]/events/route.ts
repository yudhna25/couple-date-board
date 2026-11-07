import { NextRequest, NextResponse } from 'next/server';
import { getMemoryStore } from '@/lib/supabase';
import { pickRandomEvent } from '@/lib/random-events';
import { DateEventLog, IntimacyLevel } from '@/types/domain';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();
  const action = body.action as 'draw' | 'complete';

  const store = getMemoryStore();
  const date = store.dates.find((d) => d.id === id);
  if (!date) {
    return NextResponse.json({ error: 'Không tìm thấy lịch hẹn' }, { status: 404 });
  }

  if (action === 'draw') {
    const level: IntimacyLevel = date.vibe || 'serious';
    const alreadyDrawnIds = store.eventLogs
      .filter((l) => l.dateId === id)
      .map((l) => l.eventId);

    const card = pickRandomEvent(store.eventBank, level, alreadyDrawnIds);
    return NextResponse.json({ card });
  }

  if (action === 'complete') {
    const newLog: DateEventLog = {
      id: `evlog-${Date.now()}`,
      dateId: id,
      eventId: String(body.eventId || 'custom'),
      type: body.type || 'challenge',
      promptText: String(body.promptText || ''),
      mediaUrl: body.mediaUrl ? String(body.mediaUrl) : undefined,
      answerText: body.answerText ? String(body.answerText) : undefined,
      completedAt: new Date().toISOString(),
    };
    store.eventLogs.push(newLog);
    return NextResponse.json({ log: newLog }, { status: 201 });
  }

  return NextResponse.json({ error: 'Hành động không hợp lệ' }, { status: 400 });
}
