import { getServerDb } from '@/lib/server-db';
import { activityMemory, recordMemoryActivity, type ActivityRow } from '@/lib/activity-memory';
import { activityDestination, activityMessage, type ActivityDraft } from '@/lib/activity';
import type { ActivityPage, ActivityView } from '@/lib/activity-types';
import type { PartnerId } from '@/types/domain';

const view = (row: ActivityRow): ActivityView => ({
  id: String(row.id), actorId: row.actor_id, action: row.action,
  message: activityMessage(row.action, row.is_secret), createdAt: row.created_at,
  ...(row.date_id ? { dateId: row.date_id } : {}), destination: activityDestination(row.action),
});

export async function recordActivity(draft: ActivityDraft): Promise<void> {
  const db = getServerDb();
  if (!db) { recordMemoryActivity(draft); return; }
  const result = await db.rpc('cdb_apply_changes', { p_changes: [], p_activity: draft, p_request_id: draft.requestId });
  if (result.error) throw new Error(result.error.message);
}

export async function readActivity(actor: PartnerId, opts: { after?: string; before?: string; limit: number }): Promise<ActivityPage> {
  const db = getServerDb();
  if (db) {
    const res = await db.rpc('cdb_activity_page', { p_actor: actor, p_after: opts.after || null, p_before: opts.before || null, p_limit: opts.limit });
    if (res.error) throw new Error(res.error.message);
    const data = res.data as Omit<ActivityPage, 'events'> & { events: ActivityRow[] };
    return { ...data, events: (data.events || []).map(view) };
  }
  const memory = activityMemory();
  const all = memory.events;
  const readCursor = memory.reads[actor] || '0';
  const latest = all.at(-1)?.id || '0';
  let rows = all.filter((r) => (!opts.after || BigInt(r.id) > BigInt(opts.after)) && (!opts.before || BigInt(r.id) < BigInt(opts.before)));
  if (!opts.after) rows = [...rows].reverse();
  const selected = rows.slice(0, opts.limit);
  return {
    events: selected.map(view),
    latestCursor: opts.after && rows.length > opts.limit ? selected.at(-1)!.id : latest,
    readCursor,
    unreadCount: all.filter((r) => r.actor_id !== actor && BigInt(r.id) > BigInt(readCursor)).length,
    nextBefore: !opts.after && rows.length > opts.limit ? selected.at(-1)!.id : null,
  };
}

export async function markActivityRead(actor: PartnerId, through: string): Promise<void> {
  const db = getServerDb();
  if (db) {
    const res = await db.rpc('cdb_mark_activity_read', { p_actor: actor, p_through: through });
    if (res.error) throw new Error(res.error.message);
    return;
  }
  const memory = activityMemory(), latest = BigInt(memory.events.at(-1)?.id || '0');
  const wanted = BigInt(through), old = BigInt(memory.reads[actor] || '0');
  const next = wanted < latest ? wanted : latest;
  memory.reads[actor] = (next > old ? next : old).toString();
}
