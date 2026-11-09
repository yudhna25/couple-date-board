import { randomUUID } from 'node:crypto';
import { getServerDb as db } from '@/lib/server-db';
import type { ActivityDraft } from '@/lib/activity';
import { checkActivityDraft, recordMemoryActivity } from '@/lib/activity-memory';
import { applyRowChanges, rowChanges, StoreConflictError, type RowChange } from '@/lib/store-changes';
import { hashPin } from '@/lib/auth';
import { getMemoryStore, MemoryStore } from '@/lib/supabase';
import { SEED_THEME } from '@/lib/seed-data';
import {
  DateEventLog,
  DatePlan,
  DateRating,
  DateStage,
  PartnerId,
  PartnerProfile,
  ScrapPage,
  ThemeConfig,
} from '@/types/domain';

/**
 * Persistence for the board.
 *
 * With SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY set, every request
 * loads the couple's whole board from Postgres (a few dozen rows), mutates it in memory exactly as
 * the routes always have, then `saveStore` writes back only the rows that changed.
 * Without those variables (local dev, tests) it falls back to the in-process memory store.
 *
 * The service-role key never reaches the browser; tables have RLS on with no policies, so the
 * public anon key cannot read them.
 */

export function isPersistent(): boolean {
  return db() !== null;
}

const snapshots = new WeakMap<MemoryStore, string>();
/** Stores whose scrapbook pages were loaded; only those may write scrapbook changes back. */
const withPages = new WeakSet<MemoryStore>();

/** Photos are served from these URLs instead of riding along inside every JSON response. */
export const logMediaPath = (logId: string) => `/api/media/log/${encodeURIComponent(logId)}`;
export const isDataImage = (v: unknown): v is string => typeof v === 'string' && v.startsWith('data:image/');

function pinHashFor(id: PartnerId, stored: string | null | undefined): string {
  const fromEnv = id === 'partner_a' ? process.env.PARTNER_A_PIN : process.env.PARTNER_B_PIN;
  if (fromEnv) return hashPin(fromEnv);
  return stored || hashPin('1234');
}

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`Database ${what} failed: ${res.error.message}`);
  return (res.data ?? ([] as unknown)) as T;
}

/* ---------- row mapping ---------- */

type Row = Record<string, unknown>;

const toIso = (v: unknown): string => (v ? new Date(String(v)).toISOString() : '');
const toIsoOrNull = (v: unknown): string | null => (v ? new Date(String(v)).toISOString() : null);
const orUndef = (v: unknown): string | undefined => (v === null || v === undefined ? undefined : String(v));

function partnerFromRow(r: Row): PartnerProfile {
  const id = r.id as PartnerId;
  return {
    id,
    displayName: String(r.display_name),
    email: String(r.email),
    avatarUrl: String(r.avatar_url || ''),
    catchphrase: String(r.catchphrase || ''),
    nicknames: Array.isArray(r.nicknames) ? (r.nicknames as string[]) : [],
    gender: (r.gender as PartnerProfile['gender']) || undefined,
    pinHash: pinHashFor(id, r.pin_hash as string | null),
  };
}

function partnerToRow(p: PartnerProfile): Row {
  // pin_hash is deliberately not written: PINs come from env vars or are set in the database directly.
  return {
    id: p.id,
    display_name: p.displayName,
    email: p.email,
    avatar_url: p.avatarUrl || '',
    catchphrase: p.catchphrase,
    nicknames: p.nicknames || [],
    gender: p.gender || null,
    updated_at: new Date().toISOString(),
  };
}

function stageFromRow(r: Row): DateStage {
  return {
    id: String(r.id),
    dateId: String(r.date_id),
    sortOrder: Number(r.sort_order),
    startAt: toIso(r.start_at),
    endAt: toIso(r.end_at),
    title: String(r.title),
    vibe: r.vibe as DateStage['vibe'],
    locationName: String(r.location_name || ''),
    mapUrl: orUndef(r.map_url),
    dresscode: orUndef(r.dresscode),
    description: orUndef(r.description),
    todos: Array.isArray(r.todos) ? (r.todos as DateStage['todos']) : [],
  };
}

function stageToRow(s: DateStage): Row {
  return {
    id: s.id,
    date_id: s.dateId,
    sort_order: s.sortOrder,
    start_at: s.startAt,
    end_at: s.endAt,
    title: s.title,
    vibe: s.vibe,
    location_name: s.locationName || '',
    map_url: s.mapUrl || null,
    dresscode: s.dresscode || null,
    description: s.description || null,
    todos: s.todos || [],
  };
}

function dateFromRow(r: Row, stages: DateStage[]): DatePlan {
  return {
    id: String(r.id),
    creatorId: r.creator_id as PartnerId,
    title: String(r.title),
    visibility: r.visibility as DatePlan['visibility'],
    revealAt: toIsoOrNull(r.reveal_at),
    vibe: (r.vibe as DatePlan['vibe']) ?? null,
    status: r.status as DatePlan['status'],
    createdAt: toIso(r.created_at),
    stages,
    ...(r.deleted_at ? { deletedAt: toIso(r.deleted_at), deletedBy: (r.deleted_by as PartnerId | null) ?? null } : {}),
  };
}

function dateToRow(d: DatePlan): Row {
  return {
    id: d.id,
    creator_id: d.creatorId,
    title: d.title,
    visibility: d.visibility,
    reveal_at: d.revealAt,
    vibe: d.vibe,
    status: d.status,
    created_at: d.createdAt,
    deleted_at: d.deletedAt ?? null,
    deleted_by: d.deletedBy ?? null,
    updated_at: new Date().toISOString(),
  };
}

/** Live dates and the undo-window trash as one list, so a delete or restore is just a row update. */
function allDates(s: Pick<MemoryStore, 'dates' | 'trash'>): DatePlan[] {
  return [
    ...s.dates.map((d) => ({ ...d, deletedAt: null, deletedBy: null })),
    ...(s.trash || []),
  ];
}

function logFromRow(r: Row): DateEventLog {
  return {
    id: String(r.id),
    dateId: String(r.date_id),
    eventId: String(r.event_id),
    type: r.type as DateEventLog['type'],
    promptText: String(r.prompt_text),
    mediaUrl: orUndef(r.media_url),
    answerText: orUndef(r.answer_text),
    completedAt: toIso(r.completed_at),
  };
}

function logToRow(l: DateEventLog): Row {
  return {
    id: l.id,
    date_id: l.dateId,
    event_id: l.eventId,
    type: l.type,
    prompt_text: l.promptText,
    // Photos are loaded as a link (see loadStore); only a freshly uploaded photo is written.
    ...(isDataImage(l.mediaUrl) ? { media_url: l.mediaUrl } : {}),
    answer_text: l.answerText ?? null,
    completed_at: l.completedAt,
  };
}

function ratingFromRow(r: Row): DateRating {
  return {
    id: String(r.id),
    dateId: String(r.date_id),
    partnerId: r.partner_id as PartnerId,
    score: Number(r.score),
    comment: String(r.comment || ''),
    lowScoreReason: (r.low_score_reason as string | null) ?? null,
    resolvedAt: toIsoOrNull(r.resolved_at),
    createdAt: toIso(r.created_at),
  };
}

function ratingToRow(r: DateRating): Row {
  return {
    id: r.id,
    date_id: r.dateId,
    partner_id: r.partnerId,
    score: r.score,
    comment: r.comment,
    low_score_reason: r.lowScoreReason,
    resolved_at: r.resolvedAt ?? null,
    created_at: r.createdAt,
  };
}

function themeFromRow(r: Row | undefined): ThemeConfig {
  if (!r) return { ...SEED_THEME };
  return {
    palettePreset: r.palette_preset as ThemeConfig['palettePreset'],
    artStyle: (r.art_style as ThemeConfig['artStyle']) || 'illustration',
    customVars: (r.custom_vars as ThemeConfig['customVars']) || undefined,
    mascotPack: r.mascot_pack as ThemeConfig['mascotPack'],
    ribbonText: String(r.ribbon_text),
    fontPair: r.font_pair as ThemeConfig['fontPair'],
    applyScope: r.apply_scope as ThemeConfig['applyScope'],
    lowScoreThreshold: Number(r.low_score_threshold),
  };
}

function themeToRow(t: ThemeConfig): Row {
  return {
    id: 'global',
    palette_preset: t.palettePreset,
    art_style: t.artStyle || 'illustration',
    custom_vars: t.customVars || {},
    mascot_pack: t.mascotPack,
    ribbon_text: t.ribbonText,
    font_pair: t.fontPair,
    apply_scope: t.applyScope,
    low_score_threshold: t.lowScoreThreshold,
    updated_at: new Date().toISOString(),
  };
}

/* ---------- load / save ---------- */

const LOG_COLUMNS = 'id,date_id,event_id,type,prompt_text,answer_text,completed_at';
const NO_ROWS = Promise.resolve({ data: [] as Row[], error: null });

/**
 * Only the two profiles: what the PIN gate needs. One small query instead of the whole board.
 */
export async function loadPartners(): Promise<MemoryStore['partners']> {
  const sb = db();
  const base = getMemoryStore();
  if (!sb) return base.partners;
  const rows = check<Row[]>(await sb.from('partners').select('*'), 'load partners');
  const map = { ...base.partners };
  for (const r of rows) map[r.id as PartnerId] = partnerFromRow(r);
  return map;
}

export interface LoadOptions {
  /**
   * Scrapbook pages carry their photos inline and are the heaviest rows; only the board view and the
   * scrapbook routes ask for them. Without them, the store simply leaves scrapbook pages alone on save.
   */
  scrapbook?: boolean;
}

export async function loadStore(opts: LoadOptions = {}): Promise<MemoryStore> {
  const sb = db();
  if (!sb) {
    const base = getMemoryStore();
    const store: MemoryStore = structuredClone({ ...base, scrapbook: opts.scrapbook ? base.scrapbook : {}, eventBank: [] });
    store.eventBank = base.eventBank;
    store.eventLogs = store.eventLogs.map((l) => isDataImage(l.mediaUrl) ? { ...l, mediaUrl: logMediaPath(l.id) } : l);
    snapshots.set(store, JSON.stringify(store));
    if (opts.scrapbook) withPages.add(store);
    return store;
  }

  const base = getMemoryStore(); // event bank and relationship start still come from code
  // Event photos stay in the database: each log only learns *whether* it has one.
  const [partners, dates, stages, logs, logsWithMedia, ratings, theme, pages] = await Promise.all([
    sb.from('partners').select('*'),
    sb.from('dates').select('*'),
    sb.from('date_stages').select('*').order('sort_order', { ascending: true }),
    sb.from('date_event_logs').select(LOG_COLUMNS),
    sb.from('date_event_logs').select('id').not('media_url', 'is', null),
    sb.from('date_ratings').select('*'),
    sb.from('theme_settings').select('*').eq('id', 'global').limit(1),
    opts.scrapbook ? sb.from('scrapbook_pages').select('*') : NO_ROWS,
  ]);
  const hasMedia = new Set(check<Row[]>(logsWithMedia, 'load event photos').map((r) => String(r.id)));

  const scrapbook: MemoryStore['scrapbook'] = {};
  // Until the scrapbook migration has run, the table is missing: show default pages instead of failing.
  const pageRows = pages.error && /scrapbook_pages|does not exist|schema cache/i.test(pages.error.message)
    ? []
    : check<Row[]>(pages, 'load scrapbook');
  for (const r of pageRows) {
    const data = (r.data || {}) as ScrapPage;
    scrapbook[String(r.date_id)] = {
      paper: data.paper || 'cream',
      items: Array.isArray(data.items) ? data.items : [],
      updatedAt: toIso(r.updated_at),
    };
  }

  const stageRows = check<Row[]>(stages, 'load stages').map(stageFromRow);
  const byDate = new Map<string, DateStage[]>();
  for (const s of stageRows) {
    const list = byDate.get(s.dateId) || [];
    list.push(s);
    byDate.set(s.dateId, list);
  }

  const partnerRows = check<Row[]>(partners, 'load partners');
  const partnerMap = { ...base.partners };
  for (const r of partnerRows) {
    const p = partnerFromRow(r);
    partnerMap[p.id] = p;
  }

  const allRows = check<Row[]>(dates, 'load dates')
    .map((r) => dateFromRow(r, byDate.get(String(r.id)) || []))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const store: MemoryStore = {
    relationshipStartIso: String(check<Row[]>(theme, 'load theme')[0]?.relationship_start || base.relationshipStartIso),
    eventBank: base.eventBank,
    partners: partnerMap,
    dates: allRows.filter((d) => !d.deletedAt),
    trash: allRows.filter((d) => d.deletedAt),
    eventLogs: check<Row[]>(logs, 'load event logs').map((r) => {
      const log = logFromRow(r);
      return hasMedia.has(log.id) ? { ...log, mediaUrl: logMediaPath(log.id) } : log;
    }),
    ratings: check<Row[]>(ratings, 'load ratings').map(ratingFromRow),
    theme: themeFromRow(check<Row[]>(theme, 'load theme')[0]),
    scrapbook,
  };
  snapshots.set(store, JSON.stringify(store));
  if (opts.scrapbook) withPages.add(store);
  return store;
}

/** One event photo, as stored (a data URL), or null. */
export async function loadLogMedia(logId: string): Promise<{ dateId: string; media: string } | null> {
  const sb = db();
  if (!sb) {
    const log = getMemoryStore().eventLogs.find((l) => l.id === logId);
    return log && isDataImage(log.mediaUrl) ? { dateId: log.dateId, media: log.mediaUrl } : null;
  }
  const res = await sb.from('date_event_logs').select('date_id,media_url').eq('id', logId).limit(1);
  const row = check<Row[]>(res, 'load event photo')[0];
  return row && isDataImage(row.media_url) ? { dateId: String(row.date_id), media: row.media_url } : null;
}

/** One scrapbook page with its photos, or null. */
export async function loadScrapPage(dateId: string): Promise<ScrapPage | null> {
  const sb = db();
  if (!sb) return getMemoryStore().scrapbook[dateId] || null;
  const res = await sb.from('scrapbook_pages').select('data,updated_at').eq('date_id', dateId).limit(1);
  const row = check<Row[]>(res, 'load scrapbook page')[0];
  if (!row) return null;
  const data = (row.data || {}) as ScrapPage;
  return { paper: data.paper || 'cream', items: Array.isArray(data.items) ? data.items : [], updatedAt: toIso(row.updated_at) };
}

/** Mappings used by both the database transaction and the local adapter. */
function storeTables(store: MemoryStore): Record<string, Row[]> {
  return {
    partners: Object.values(store.partners).map(partnerToRow),
    theme_settings: [{ ...themeToRow(store.theme), relationship_start: store.relationshipStartIso.slice(0, 10) }],
    dates: allDates(store).map(dateToRow),
    date_stages: allDates(store).flatMap((d) => d.stages.map(stageToRow)),
    date_event_logs: store.eventLogs.map(logToRow),
    date_ratings: store.ratings.map(ratingToRow),
    scrapbook_pages: Object.entries(store.scrapbook).map(([date_id, page]) => ({ date_id, data: { paper: page.paper, items: page.items } })),
  };
}

function changesFor(before: MemoryStore, store: MemoryStore): RowChange[] {
  const old = storeTables(before), next = storeTables(store);
  const dates = rowChanges('dates', 'id', old.dates, next.dates);
  return [
    ...rowChanges('partners', 'id', old.partners, next.partners),
    ...rowChanges('theme_settings', 'id', old.theme_settings, next.theme_settings),
    ...dates.filter((c) => c.after !== null),
    ...rowChanges('date_stages', 'id', old.date_stages, next.date_stages),
    ...rowChanges('date_event_logs', 'id', old.date_event_logs, next.date_event_logs),
    ...rowChanges('date_ratings', 'id', old.date_ratings, next.date_ratings),
    ...(withPages.has(store) ? rowChanges('scrapbook_pages', 'date_id', old.scrapbook_pages, next.scrapbook_pages) : []),
    ...dates.filter((c) => c.after === null),
  ];
}

function applyMemory(store: MemoryStore, changes: RowChange[]): void {
  const base = getMemoryStore();
  const tables = applyRowChanges(storeTables(base), changes);
  const alive = new Set(tables.dates.map((d) => String(d.id)));
  const stages = tables.date_stages.filter((r) => alive.has(String(r.date_id))).map(stageFromRow);
  const dates = tables.dates.map((r) => dateFromRow(r, stages.filter((s) => s.dateId === r.id).sort((a, b) => a.sortOrder - b.sortOrder)));
  base.partners = Object.fromEntries(tables.partners.map((r) => [r.id, partnerFromRow(r)])) as MemoryStore['partners'];
  base.theme = themeFromRow(tables.theme_settings[0]);
  base.relationshipStartIso = String(tables.theme_settings[0]?.relationship_start || base.relationshipStartIso);
  base.dates = dates.filter((d) => !d.deletedAt).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  base.trash = dates.filter((d) => d.deletedAt);
  base.eventLogs = tables.date_event_logs.filter((r) => alive.has(String(r.date_id))).map(logFromRow);
  base.ratings = tables.date_ratings.filter((r) => alive.has(String(r.date_id))).map(ratingFromRow);
  base.scrapbook = Object.fromEntries(tables.scrapbook_pages.filter((r) => alive.has(String(r.date_id))).map((r) => [String(r.date_id), r.data as ScrapPage]));
}

/** Changes, activity and the push outbox commit together; missing schema never falls back to hard delete. */
export async function saveStore(store: MemoryStore, activity?: ActivityDraft): Promise<void> {
  const snap = snapshots.get(store);
  if (!snap) throw new Error('saveStore called with a store that was not loaded by loadStore');
  const before = JSON.parse(snap) as MemoryStore;
  const changes = changesFor(before, store);
  if (!changes.length && !activity) return;
  // Saving an unchanged form is not a new interaction. Draws/hugs use recordActivity instead.
  if (!changes.length && activity && !/^(card\.drawn|hug\.sent|poke\.sent)$/.test(activity.action)) return;
  const sb = db();
  if (sb) {
    const res = await sb.rpc('cdb_apply_changes', {
      p_changes: changes, p_activity: activity || null, p_request_id: activity?.requestId || randomUUID(),
    });
    if (res.error) {
      if (/CDB_CONFLICT/.test(res.error.message)) throw new StoreConflictError();
      throw new Error(`Database save failed: ${res.error.message}`);
    }
  } else {
    if (activity && checkActivityDraft(activity) === 'duplicate') return;
    applyMemory(store, changes);
    if (activity) recordMemoryActivity(activity);
  }
  snapshots.set(store, JSON.stringify(store));
}
