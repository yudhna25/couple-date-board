import type { MemoryStore } from '@/lib/supabase';
import { sanitizeDateForViewer } from '@/lib/secret-guard';
import type { DatePlan, PartnerId, TrashedDate } from '@/types/domain';

/** How long a deleted date can still be brought back. */
export const UNDO_WINDOW_MS = 5 * 60 * 1000;

function trashOf(store: MemoryStore): DatePlan[] {
  if (!store.trash) store.trash = [];
  return store.trash;
}

function remaining(d: DatePlan, nowMs: number): number {
  return Date.parse(d.deletedAt || '') + UNDO_WINDOW_MS - nowMs;
}

/**
 * Drops trashed dates whose undo window has passed, along with their logs, ratings and scrapbook page.
 * Returns the ids it removed so callers know whether the store needs saving.
 */
export function purgeExpiredTrash(store: MemoryStore, nowMs: number): string[] {
  const trash = trashOf(store);
  const expired = new Set(trash.filter((d) => !(remaining(d, nowMs) > 0)).map((d) => d.id));
  if (!expired.size) return [];
  store.trash = trash.filter((d) => !expired.has(d.id));
  store.eventLogs = store.eventLogs.filter((l) => !expired.has(l.dateId));
  store.ratings = store.ratings.filter((r) => !expired.has(r.dateId));
  for (const id of expired) delete store.scrapbook?.[id];
  return [...expired];
}

/** Moves a date from the board into the undo window. Its logs, ratings and page stay untouched. */
export function moveToTrash(store: MemoryStore, dateId: string, actorId: PartnerId, nowMs: number): DatePlan | null {
  const idx = store.dates.findIndex((d) => d.id === dateId);
  if (idx === -1) return null;
  const [date] = store.dates.splice(idx, 1);
  const trashed = { ...date, deletedAt: new Date(nowMs).toISOString(), deletedBy: actorId };
  trashOf(store).unshift(trashed);
  return trashed;
}

export type RestoreResult =
  | { ok: true; date: DatePlan }
  | { ok: false; reason: 'not_found' | 'expired' };

export function restoreFromTrash(store: MemoryStore, dateId: string, nowMs: number): RestoreResult {
  const trash = trashOf(store);
  const found = trash.find((d) => d.id === dateId);
  if (!found) return { ok: false, reason: 'not_found' };
  if (!(remaining(found, nowMs) > 0)) return { ok: false, reason: 'expired' };
  store.trash = trash.filter((d) => d.id !== dateId);
  const date: DatePlan = { ...found };
  delete date.deletedAt;
  delete date.deletedBy;
  store.dates.push(date);
  store.dates.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return { ok: true, date };
}

/** What the board shows for each recently deleted date; secret titles stay hidden from the partner. */
export function trashForViewer(store: MemoryStore, viewerId: PartnerId, nowMs: number): TrashedDate[] {
  return trashOf(store)
    .filter((d) => remaining(d, nowMs) > 0)
    .map((d) => ({
      id: d.id,
      title: sanitizeDateForViewer(d, viewerId, nowMs).title,
      deletedAt: d.deletedAt as string,
      deletedBy: d.deletedBy ?? null,
      remainingMs: remaining(d, nowMs),
      kind: d.status === 'archived' || d.status === 'pending_rating' ? 'memory' : 'date',
    }));
}
