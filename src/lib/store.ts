import { createClient, SupabaseClient } from '@supabase/supabase-js';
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

let client: SupabaseClient | null | undefined;

function db(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return client;
}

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

const missingTrashColumns = (msg: string) => /deleted_(at|by)/i.test(msg);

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
  if (!sb) return getMemoryStore();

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
    relationshipStartIso: base.relationshipStartIso,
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

function diffById<T extends { id: string }>(before: T[], after: T[]) {
  const prev = new Map(before.map((x) => [x.id, JSON.stringify(x)]));
  const changed = after.filter((x) => prev.get(x.id) !== JSON.stringify(x));
  const keep = new Set(after.map((x) => x.id));
  const removed = before.filter((x) => !keep.has(x.id)).map((x) => x.id);
  return { changed, removed };
}

export async function saveStore(store: MemoryStore): Promise<void> {
  const sb = db();
  if (!sb) return; // memory store was mutated in place
  const snap = snapshots.get(store);
  if (!snap) throw new Error('saveStore called with a store that was not loaded by loadStore');
  const before = JSON.parse(snap) as MemoryStore;

  // Partners and theme
  const changedPartners = (Object.keys(store.partners) as PartnerId[]).filter(
    (id) => JSON.stringify(store.partners[id]) !== JSON.stringify(before.partners[id])
  );
  if (changedPartners.length) {
    check(await sb.from('partners').upsert(changedPartners.map((id) => partnerToRow(store.partners[id]))), 'save partners');
  }
  if (JSON.stringify(store.theme) !== JSON.stringify(before.theme)) {
    check(await sb.from('theme_settings').upsert(themeToRow(store.theme)), 'save theme');
  }

  // Dates first (parents), then their stages, logs and ratings.
  const prevAll = allDates(before);
  const dates = diffById(prevAll, allDates(store));
  if (dates.changed.length) {
    const res = await sb.from('dates').upsert(dates.changed.map(dateToRow));
    if (res.error && missingTrashColumns(res.error.message)) {
      // The undo migration has not run yet: save without the trash columns and delete trashed dates for good.
      const rows = dates.changed.map(dateToRow).map(({ deleted_at, deleted_by, ...rest }) => rest);
      check(await sb.from('dates').upsert(rows), 'save dates');
      for (const d of dates.changed) if (d.deletedAt) dates.removed.push(d.id);
    } else check(res, 'save dates');
    for (const d of dates.changed) {
      const prevDate = prevAll.find((x) => x.id === d.id);
      const keepIds = new Set(d.stages.map((s) => s.id));
      const gone = (prevDate?.stages || []).map((s) => s.id).filter((id) => !keepIds.has(id));
      if (gone.length) check(await sb.from('date_stages').delete().in('id', gone), 'remove stages');
      if (d.stages.length) check(await sb.from('date_stages').upsert(d.stages.map(stageToRow)), 'save stages');
    }
  }

  const logs = diffById(before.eventLogs, store.eventLogs);
  if (logs.changed.length) check(await sb.from('date_event_logs').upsert(logs.changed.map(logToRow)), 'save event logs');
  if (logs.removed.length) check(await sb.from('date_event_logs').delete().in('id', logs.removed), 'remove event logs');

  const ratings = diffById(before.ratings, store.ratings);
  if (ratings.changed.length) check(await sb.from('date_ratings').upsert(ratings.changed.map(ratingToRow)), 'save ratings');
  if (ratings.removed.length) check(await sb.from('date_ratings').delete().in('id', ratings.removed), 'remove ratings');

  const pageIds = new Set(!withPages.has(store) ? [] : [...Object.keys(before.scrapbook || {}), ...Object.keys(store.scrapbook || {})]);
  const changedPages: Row[] = [];
  const removedPages: string[] = [];
  for (const id of pageIds) {
    const now = store.scrapbook?.[id];
    if (!now) removedPages.push(id);
    else if (JSON.stringify(now) !== JSON.stringify(before.scrapbook?.[id])) {
      changedPages.push({ date_id: id, data: { paper: now.paper, items: now.items }, updated_at: new Date().toISOString() });
    }
  }
  if (changedPages.length) check(await sb.from('scrapbook_pages').upsert(changedPages, { onConflict: 'date_id' }), 'save scrapbook');
  if (removedPages.length) check(await sb.from('scrapbook_pages').delete().in('date_id', removedPages), 'remove scrapbook');

  // Deleting a date cascades to its stages, logs, ratings and scrapbook page.
  if (dates.removed.length) check(await sb.from('dates').delete().in('id', dates.removed), 'remove dates');

  snapshots.set(store, JSON.stringify(store));
}
