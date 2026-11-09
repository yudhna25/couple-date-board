import {
  DatePlan,
  DateRating,
  DEFAULT_LOW_SCORE_THRESHOLD,
  IntimacyLevel,
  PartnerId,
} from '@/types/domain';
import { daysTogether as relationshipDaysTogether } from '@/lib/relationship';

export function validateRatingInput(
  input: { score: number; comment: string; lowScoreReason?: string | null },
  threshold: number = DEFAULT_LOW_SCORE_THRESHOLD
): { valid: boolean; error?: string } {
  const { score, lowScoreReason } = input;
  if (typeof score !== 'number' || Number.isNaN(score) || score < 1.0 || score > 10.0) {
    return { valid: false, error: 'Điểm đánh giá phải từ 1.0 đến 10.0' };
  }
  if (Math.round(score * 2) !== score * 2) {
    return { valid: false, error: 'Điểm đánh giá chỉ nhận bước nhảy 0.5' };
  }
  if (score < threshold) {
    if (!lowScoreReason || lowScoreReason.trim().length === 0) {
      return {
        valid: false,
        error: `Bắt buộc nhập lý do chưa hài lòng khi chấm dưới ${threshold.toFixed(1)} điểm`,
      };
    }
  }
  return { valid: true };
}

export interface DateRatingSummary {
  partnerAScore: number | null;
  partnerBScore: number | null;
  averageScore: number | null;
  isComplete: boolean;
  publicLowScoreReasons: Array<{
    ratingId: string;
    partnerId: PartnerId;
    score: number;
    reason: string;
    resolved: boolean;
  }>;
}

export function summarizeDateRatings(
  ratings: DateRating[],
  threshold: number = DEFAULT_LOW_SCORE_THRESHOLD
): DateRatingSummary {
  const rA = ratings.find((r) => r.partnerId === 'partner_a') || null;
  const rB = ratings.find((r) => r.partnerId === 'partner_b') || null;

  const partnerAScore = rA ? rA.score : null;
  const partnerBScore = rB ? rB.score : null;
  const isComplete = partnerAScore !== null && partnerBScore !== null;
  const averageScore = isComplete
    ? Number(((partnerAScore + partnerBScore) / 2).toFixed(2))
    : null;

  const publicLowScoreReasons: DateRatingSummary['publicLowScoreReasons'] = [];

  for (const r of [rA, rB]) {
    if (r && r.score < threshold && r.lowScoreReason && r.lowScoreReason.trim().length > 0) {
      publicLowScoreReasons.push({
        ratingId: r.id,
        partnerId: r.partnerId,
        score: r.score,
        reason: r.lowScoreReason.trim(),
        resolved: Boolean(r.resolvedAt),
      });
    }
  }

  return {
    partnerAScore,
    partnerBScore,
    averageScore,
    isComplete,
    publicLowScoreReasons,
  };
}

export interface CoupleStatsSummary {
  daysTogether: number;
  completedDatesCount: number;
  overallHappinessAvg: number | null;
  favoriteVibe: IntimacyLevel | null;
  recentLowScoreNotes: Array<{
    dateId: string;
    ratingId: string;
    dateTitle: string;
    partnerId: PartnerId;
    score: number;
    reason: string;
  }>;
}

export function computeCoupleStats(
  archivedDates: DatePlan[],
  allRatings: DateRating[],
  relationshipStartIso: string,
  nowMs: number = Date.now(),
  threshold: number = DEFAULT_LOW_SCORE_THRESHOLD
): CoupleStatsSummary {
  const daysTogether = relationshipDaysTogether(relationshipStartIso, nowMs);
  const completedDatesCount = archivedDates.length;

  const vibeCounter: Partial<Record<IntimacyLevel, number>> = {};
  const dateMeans: number[] = [];
  const recentLowScoreNotes: CoupleStatsSummary['recentLowScoreNotes'] = [];

  for (const d of archivedDates) {
    if (d.vibe) {
      vibeCounter[d.vibe] = (vibeCounter[d.vibe] || 0) + 1;
    }
    const dRatings = allRatings.filter((r) => r.dateId === d.id);
    const summary = summarizeDateRatings(dRatings, threshold);
    if (summary.averageScore !== null) {
      dateMeans.push(summary.averageScore);
    }
    for (const note of summary.publicLowScoreReasons) {
      if (note.resolved) continue;
      recentLowScoreNotes.push({
        dateId: d.id,
        ratingId: note.ratingId,
        dateTitle: d.title,
        partnerId: note.partnerId,
        score: note.score,
        reason: note.reason,
      });
    }
  }

  let favoriteVibe: IntimacyLevel | null = null;
  let maxCount = 0;
  for (const [vibe, count] of Object.entries(vibeCounter) as Array<[IntimacyLevel, number]>) {
    if (count > maxCount) {
      maxCount = count;
      favoriteVibe = vibe;
    }
  }

  const overallHappinessAvg =
    dateMeans.length > 0
      ? Number((dateMeans.reduce((a, b) => a + b, 0) / dateMeans.length).toFixed(2))
      : null;

  return {
    daysTogether,
    completedDatesCount,
    overallHappinessAvg,
    favoriteVibe,
    recentLowScoreNotes,
  };
}
