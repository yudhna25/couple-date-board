import type { ActivityDraft } from '@/lib/activity';

export interface ActivityRow {
  id: string;
  request_id: string;
  actor_id: ActivityDraft['actorId'];
  action: ActivityDraft['action'];
  date_id: string | null;
  is_secret: boolean;
  created_at: string;
}
interface ActivityMemory {
  events: ActivityRow[];
  reads: Record<string, string>;
  requests: Set<string>;
}
const host = globalThis as unknown as { __cdbActivity?: ActivityMemory };
export function activityMemory(): ActivityMemory {
  return host.__cdbActivity ||= { events: [], reads: {}, requests: new Set() };
}

export function checkActivityDraft(draft: ActivityDraft): 'duplicate' | 'new' {
  const memory = activityMemory();
  if (memory.requests.has(draft.requestId)) return 'duplicate';
  if ((draft.action === 'hug.sent' || draft.action === 'poke.sent') && memory.events.some(
    (e) => e.actor_id === draft.actorId && e.action === draft.action && Date.now() - Date.parse(e.created_at) < 3000
  )) throw new Error('CDB_RATE_LIMIT');
  return 'new';
}

export function recordMemoryActivity(draft: ActivityDraft): void {
  if (checkActivityDraft(draft) === 'duplicate') return;
  const memory = activityMemory();
  const last = memory.events.at(-1)?.id || '0';
  memory.events.push({ id: (BigInt(last) + 1n).toString(), request_id: draft.requestId,
    actor_id: draft.actorId, action: draft.action, date_id: draft.dateId || null,
    is_secret: draft.secret, created_at: new Date().toISOString() });
  memory.requests.add(draft.requestId);
}
