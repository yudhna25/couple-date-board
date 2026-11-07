import { summarizeDateRatings } from '@/lib/ratings';
import { formatVnDateTime } from '@/lib/time';
import { DateEventLog, DatePlan, DateRating, ScrapItem, ScrapPage } from '@/types/domain';

let seq = 0;
export const newItemId = () => `it-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** Dates that become scrapbook pages: rated, or waiting for the second rating. */
export function scrapbookDates(dates: DatePlan[]): DatePlan[] {
  return dates
    .filter((d) => d.status === 'archived' || d.status === 'pending_rating')
    .sort((a, b) => Date.parse(a.stages[0]?.startAt || a.createdAt) - Date.parse(b.stages[0]?.startAt || b.createdAt));
}

/**
 * A ready-made page from what the date already holds: title, date, photos, answers, scores.
 * Shown until someone decorates the page; once saved, the saved layout wins.
 */
export function defaultScrapPage(date: DatePlan, logs: DateEventLog[], ratings: DateRating[], threshold: number): ScrapPage {
  const items: ScrapItem[] = [];
  let z = 1;
  const add = (it: Omit<ScrapItem, 'id' | 'z'>) => items.push({ ...it, id: `auto-${items.length}`, z: z++ });

  add({ kind: 'text', x: 50, y: 10, w: 84, rot: -2, text: date.title, font: 'serif' });
  const when = date.stages[0] ? formatVnDateTime(date.stages[0].startAt) : '';
  if (when) add({ kind: 'text', x: 50, y: 18.5, w: 60, rot: 0, text: when, font: 'sans', color: '#6E5D78' });

  const photos = logs.filter((l) => l.dateId === date.id && l.mediaUrl).slice(0, 2);
  if (photos.length) {
    photos.forEach((p, i) => add({ kind: 'photo', x: i ? 66 : 36, y: i ? 44 : 38, w: 46, rot: i ? 5 : -4, src: p.mediaUrl }));
    add({ kind: 'doodle', x: 28, y: 22, w: 22, rot: -12, src: 'tape' });
  } else {
    const art = date.vibe === 'travel' ? 'adventure' : date.vibe === 'cocktail' ? 'cheers' : 'selfie';
    add({ kind: 'sticker', x: 50, y: 41, w: 62, rot: -3, src: art });
  }

  const answer = logs.find((l) => l.dateId === date.id && l.answerText && !l.mediaUrl);
  if (answer) {
    add({ kind: 'text', x: 50, y: 66, w: 78, rot: 1.5, text: `“${answer.answerText}”`, font: 'hand' });
  } else if (date.stages.length) {
    add({ kind: 'text', x: 50, y: 66, w: 78, rot: 1, text: date.stages.map((s) => s.title).slice(0, 4).join(' → '), font: 'hand' });
  }

  const summary = summarizeDateRatings(ratings.filter((r) => r.dateId === date.id), threshold);
  if (summary.averageScore !== null) {
    add({ kind: 'doodle', x: 80, y: 85, w: 20, rot: 8, src: 'stamp' });
    add({ kind: 'text', x: 38, y: 85, w: 56, rot: -2, text: `Điểm của hai đứa: ${summary.averageScore.toFixed(1)}/10`, font: 'sans' });
  }
  add({ kind: 'doodle', x: 88, y: 12, w: 13, rot: 14, src: 'heart' });
  add({ kind: 'doodle', x: 12, y: 74, w: 12, rot: -10, src: 'sparkle' });
  return { paper: 'cream', items };
}
