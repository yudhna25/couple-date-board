import { NextRequest, NextResponse } from 'next/server';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { loadStore } from '@/lib/store';
import { activityFor } from '@/lib/activity';
import { commitBoard } from '@/lib/mutation';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import { resolveDateState } from '@/lib/time';
import { summarizeDateRatings, validateRatingInput } from '@/lib/ratings';
import { DateRating } from '@/types/domain';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();
  const partnerId = getSessionViewer(req);
  if (!partnerId) return unauthorized();
  const score = Number(body.score);
  const comment = String(body.comment || '').trim();
  const lowScoreReason =
    body.lowScoreReason !== undefined && body.lowScoreReason !== null
      ? String(body.lowScoreReason)
      : null;

  const store = await loadStore();
  const date = store.dates.find((d) => d.id === id);
  if (!date) {
    return NextResponse.json({ error: 'Không tìm thấy lịch hẹn' }, { status: 404 });
  }

  const threshold = store.theme.lowScoreThreshold || 6.0;
  const state = resolveDateState(date, partnerId, Date.now());
  if (state.isSecretLocked) return NextResponse.json({ error: 'Buổi hẹn này còn đang bí mật.' }, { status: 403 });
  if (state.phase !== 'after') return NextResponse.json({ error: 'Hai bạn chấm điểm sau khi buổi hẹn kết thúc nhé.' }, { status: 409 });
  const draft = activityFor(req, partnerId, 'rating.saved', date);
  const validation = validateRatingInput({ score, comment, lowScoreReason }, threshold);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const existingIdx = store.ratings.findIndex(
    (r) => r.dateId === id && r.partnerId === partnerId
  );
  const newRating: DateRating = {
    id: existingIdx >= 0 ? store.ratings[existingIdx].id : `rat-${draft.requestId}`,
    dateId: id,
    partnerId,
    score,
    comment,
    lowScoreReason: score < threshold ? lowScoreReason!.trim() : null,
    resolvedAt: null,
    createdAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    store.ratings[existingIdx] = newRating;
  } else {
    store.ratings.push(newRating);
  }

  const dateRatings = store.ratings.filter((r) => r.dateId === id);
  const summary = summarizeDateRatings(dateRatings, threshold);

  // Only archive into Memories when BOTH Partner A & Partner B have rated
  if (summary.isComplete) {
    date.status = 'archived';
  } else {
    date.status = 'pending_rating';
  }
  const error = await commitBoard(store, draft);
  if (error) return error;

  return NextResponse.json({
    rating: newRating,
    summary,
    dateStatus: date.status,
  });
}

/** Either partner can mark a low-score note as talked through. */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const { id } = await context.params;
  const body = await req.json();
  const ratingId = String(body.ratingId || '');
  const store = await loadStore();
  const date = store.dates.find((d) => d.id === id);
  if (!date) return NextResponse.json({ error: 'Không tìm thấy buổi hẹn.' }, { status: 404 });
  if (sanitizeDateForViewer(date, viewer).isLockedSecret) return NextResponse.json({ error: 'Buổi hẹn này còn đang bí mật.' }, { status: 403 });
  const rating = store.ratings.find((r) => r.dateId === id && r.id === ratingId);
  if (!rating) {
    return NextResponse.json({ error: 'Không tìm thấy lời góp ý này' }, { status: 404 });
  }
  rating.resolvedAt = body.resolved === false ? null : new Date().toISOString();
  const error = await commitBoard(store, activityFor(req, viewer, 'rating.resolved', date));
  if (error) return error;
  return NextResponse.json({ rating });
}
