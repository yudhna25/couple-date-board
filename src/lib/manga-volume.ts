import { summarizeDateRatings } from '@/lib/ratings';
import { formatVnDateTime, resolveDateState } from '@/lib/time';
import type { DateEventLog, DatePlan, DateRating, PartnerId, ScrapPage } from '@/types/domain';

export interface VolumeObi {
  volumeNumber: number;
  quote: string;
  caption: string;
  jpLabel: string;
}

function cleanQuote(raw: string, maxLen = 58): string {
  const trimmed = raw.replace(/\s+/g, ' ').trim().replace(/^[“"']+|["”']+$/g, '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= maxLen) return trimmed;
  const slice = trimmed.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}…`;
}

/** Extracts a concise quote from the latest scrapbook page for the tankōbon obi band. */
export function extractObiQuote({
  date,
  page,
  eventLogs,
  ratings,
}: {
  date: DatePlan;
  page: ScrapPage;
  eventLogs: readonly DateEventLog[];
  ratings: readonly DateRating[];
}): string {
  const titleTrimmed = date.title.trim();
  const when = date.stages[0] && Number.isFinite(Date.parse(date.stages[0].startAt))
    ? formatVnDateTime(date.stages[0].startAt)
    : '';

  const textItems = [...page.items]
    .filter((item) => item.kind === 'text' && typeof item.text === 'string' && item.text.trim().length > 0)
    .sort((a, b) => a.z - b.z)
    .filter((item) => {
      const text = item.text!.trim();
      if (text === titleTrimmed) return false;
      if (when && text === when) return false;
      if (/^Điểm của hai đứa:/i.test(text)) return false;
      return true;
    });

  const preferredText = textItems.find((item) => item.font === 'hand') ?? textItems[0];
  if (preferredText?.text) {
    const cleaned = cleanQuote(preferredText.text);
    if (cleaned) return cleaned;
  }

  const answer = eventLogs.find((log) => log.dateId === date.id && log.answerText?.trim())?.answerText;
  if (answer) {
    const cleaned = cleanQuote(answer);
    if (cleaned) return cleaned;
  }

  const comment = ratings.find((rating) => rating.dateId === date.id && rating.comment?.trim())?.comment;
  if (comment) {
    const cleaned = cleanQuote(comment);
    if (cleaned) return cleaned;
  }

  const stageSummary = date.stages.map((stage) => stage.title.trim()).filter(Boolean).slice(0, 3).join(' → ');
  return cleanQuote(stageSummary || date.title) || date.title;
}

/** Builds the spot-colour obi band data from the latest scrapbook page. */
export function buildVolumeObi(
  latest: { date: DatePlan; page: ScrapPage } | undefined,
  pageCount: number,
  ratings: readonly DateRating[],
  eventLogs: readonly DateEventLog[],
  threshold: number,
): VolumeObi | null {
  if (!latest || pageCount <= 0) return null;
  const summary = summarizeDateRatings(
    ratings.filter((rating) => rating.dateId === latest.date.id),
    threshold,
  );
  const quote = extractObiQuote({ date: latest.date, page: latest.page, eventLogs, ratings });
  const scorePart = summary.averageScore !== null ? `${summary.averageScore.toFixed(1)}/10` : 'chờ đủ 2 người chấm';
  return {
    volumeNumber: 1,
    quote,
    caption: `${latest.date.title} · ${scorePart}`,
    jpLabel: `全${pageCount}話収録`,
  };
}

/** Finds ended, unlocked dates that are not yet in the scrapbook so users can rate and add them. */
export function findRateableDatesForScrapbook(
  dates: readonly DatePlan[],
  viewerId: PartnerId,
  nowMs: number,
): DatePlan[] {
  return dates.filter((date) => {
    if (date.deletedAt || date.status === 'archived' || date.status === 'pending_rating') return false;
    const state = resolveDateState(date, viewerId, nowMs);
    return !state.isSecretLocked && !date.isLockedSecret && state.phase === 'after';
  });
}
