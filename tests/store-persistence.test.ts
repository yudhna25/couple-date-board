import { describe, it, expect, vi, beforeEach } from 'vitest';

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
// Simulates a database where the undo migration (deleted_at / deleted_by) has not run yet.
let rejectTrashColumns = false;
let rpcRequests = new Set<string>();

async function rpc(name: string, args: { p_changes: import('@/lib/store-changes').RowChange[]; p_request_id: string }) {
  if (name !== 'cdb_apply_changes') throw new Error('Unexpected RPC');
  if (rpcRequests.has(args.p_request_id)) return { data: { duplicate: true }, error: null };
  if (rejectTrashColumns && args.p_changes.some((c) => c.table === 'dates' && ('deleted_at' in (c.after || {})))) {
    return { data: null, error: { message: 'missing deleted_at column' } };
  }
  const normalize = (row: Row | null): Row | null => row && Object.fromEntries(Object.entries(row).map(([k, v]) =>
    [k, k.endsWith('_at') && typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : v]));
  const { applyRowChanges } = await import('@/lib/store-changes');
  try {
    const normalized = Object.fromEntries(Object.entries(tables).map(([k, rows]) => [k, rows.map((r) => normalize(r)!)]));
    const next = applyRowChanges(normalized, args.p_changes.map((c) => ({ ...c, before: normalize(c.before), after: normalize(c.after) })));
    const alive = new Set(next.dates?.map((r) => r.id));
    for (const child of ['date_stages', 'date_event_logs', 'date_ratings', 'scrapbook_pages']) {
      next[child] = (next[child] || []).filter((r) => alive.has(r.date_id));
    }
    for (const [key, rows] of Object.entries(next)) tables[key] = rows;
    rpcRequests.add(args.p_request_id);
    return { data: { duplicate: false }, error: null };
  } catch { return { data: null, error: { message: 'CDB_CONFLICT' } }; }
}

// Minimal stand-in for the supabase-js query builder: just the calls store.ts makes.
function builder(name: string) {
  let rows = () => tables[name] || [];
  const filters: Array<(r: Row) => boolean> = [];
  let limitN: number | null = null;
  let columns: string[] | null = null;
  const result = () => {
    let out = rows().filter((r) => filters.every((f) => f(r)));
    if (limitN !== null) out = out.slice(0, limitN);
    const pick = (r: Row) => structuredClone(columns ? Object.fromEntries(columns.map((c) => [c, r[c] ?? null])) : r);
    return { data: out.map(pick), error: null };
  };
  const q: Record<string, unknown> = {
    select: (cols = '*') => {
      columns = cols === '*' ? null : cols.split(',').map((c) => c.trim());
      return q;
    },
    not: (col: string, op: string, val: unknown) => {
      if (op === 'is' && val === null) filters.push((r) => r[col] !== null && r[col] !== undefined);
      return q;
    },
    order: (col: string) => {
      const base = rows;
      rows = () => [...base()].sort((a, b) => Number(a[col]) - Number(b[col]));
      return q;
    },
    eq: (col: string, val: unknown) => {
      filters.push((r) => r[col] === val);
      return q;
    },
    limit: (n: number) => {
      limitN = n;
      return q;
    },
    then: (res: (v: unknown) => void) => res(result()),
    upsert: (input: Row | Row[], opts?: { onConflict?: string }) => {
      const key = opts?.onConflict || 'id';
      const list = Array.isArray(input) ? input : [input];
      if (rejectTrashColumns && name === 'dates' && list.some((r) => 'deleted_at' in r)) {
        return Promise.resolve({ data: null, error: { message: "Could not find the 'deleted_at' column of 'dates' in the schema cache" } });
      }
      const t = (tables[name] ||= []);
      for (const r of list) {
        const i = t.findIndex((x) => x[key] === r[key]);
        if (i >= 0) t[i] = { ...t[i], ...r };
        else t.push({ ...r });
      }
      return Promise.resolve({ data: null, error: null });
    },
    delete: () => ({
      in: (col: string, ids: unknown[]) => {
        const doomed = (tables[name] || []).filter((r) => ids.includes(r[col]));
        const removed = new Set(doomed.map((r) => r.id));
        tables[name] = (tables[name] || []).filter((r) => !doomed.includes(r));
        // Emulate ON DELETE CASCADE from dates.
        if (name === 'dates') {
          for (const child of ['date_stages', 'date_event_logs', 'date_ratings', 'scrapbook_pages']) {
            tables[child] = (tables[child] || []).filter((r) => !removed.has(r.date_id as string));
          }
        }
        return Promise.resolve({ data: null, error: null });
      },
    }),
  };
  return q;
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: (name: string) => builder(name), rpc }),
}));

function seedTables() {
  rejectTrashColumns = false;
  rpcRequests = new Set();
  for (const k of Object.keys(tables)) delete tables[k];
  tables.partners = [
    { id: 'partner_a', display_name: 'Anh Yêu', email: 'a@x', avatar_url: '', catchphrase: 'hi', pin_hash: null, nicknames: [], gender: null },
    { id: 'partner_b', display_name: 'Em Yêu', email: 'b@x', avatar_url: '', catchphrase: 'yo', pin_hash: null, nicknames: [], gender: null },
  ];
  tables.dates = [
    { id: 'd1', creator_id: 'partner_a', title: 'Chủ Nhật', visibility: 'public', reveal_at: null, vibe: 'relax', status: 'scheduled', created_at: '2026-11-07T15:00:00+00:00' },
  ];
  tables.date_stages = [
    { id: 'd1-st-2', date_id: 'd1', sort_order: 1, start_at: '2026-11-08T02:00:00+00:00', end_at: '2026-11-08T03:00:00+00:00', title: 'Bảo tàng', vibe: 'main', location_name: 'Q3', map_url: null, dresscode: null, description: null, todos: [] },
    { id: 'd1-st-1', date_id: 'd1', sort_order: 0, start_at: '2026-11-08T00:00:00+00:00', end_at: '2026-11-08T01:00:00+00:00', title: 'Đón em', vibe: 'main', location_name: 'Nhà', map_url: null, dresscode: 'Trắng', description: null, todos: [{ id: 't1', text: 'Cute', doneByA: false, doneByB: false }] },
  ];
  tables.date_event_logs = [];
  tables.date_ratings = [];
  tables.scrapbook_pages = [];
  tables.theme_settings = [
    { id: 'global', art_style: 'illustration', relationship_start: '2024-02-14', palette_preset: 'romantic_rose', custom_vars: {}, mascot_pack: 'elements', ribbon_text: 'minthuw ♥ jue', font_pair: 'editorial', apply_scope: 'both', low_score_threshold: 6 },
  ];
}

async function freshStoreModule(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return import('@/lib/store');
}

describe('Supabase-backed store', () => {
  beforeEach(() => seedTables());

  it('loads rows into the same shape the routes already use, stages in order', async () => {
    const { loadStore, isPersistent } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    expect(isPersistent()).toBe(true);
    const store = await loadStore();
    expect(store.dates).toHaveLength(1);
    expect(store.dates[0].stages.map((s) => s.title)).toEqual(['Đón em', 'Bảo tàng']);
    expect(store.dates[0].stages[0].todos[0].text).toBe('Cute');
    expect(store.theme.lowScoreThreshold).toBe(6);
    expect(store.theme.ribbonText).toBe('minthuw ♥ jue');
  });

  it('writes back only what changed, and survives a fresh load', async () => {
    const { loadStore, saveStore } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    const store = await loadStore();
    store.dates[0].stages[0].todos[0].doneByB = true;
    store.dates[0].stages = store.dates[0].stages.slice(0, 1); // drop "Bảo tàng"
    store.dates.unshift({
      id: 'd2', creatorId: 'partner_b', title: 'Đà Lạt', visibility: 'public', revealAt: null, vibe: 'travel',
      status: 'scheduled', createdAt: '2026-11-07T16:00:00.000Z',
      stages: [{ id: 'd2-st-1', dateId: 'd2', sortOrder: 0, startAt: '2026-11-20T01:00:00.000Z', endAt: '2026-11-20T03:00:00.000Z', title: 'Bay', vibe: 'move', locationName: 'TSN', todos: [] }],
    });
    store.ratings.push({ id: 'r1', dateId: 'd1', partnerId: 'partner_a', score: 9, comment: 'vui', lowScoreReason: null, createdAt: '2026-11-08T15:00:00.000Z' });
    store.theme = { ...store.theme, ribbonText: 'đổi rồi' };
    await saveStore(store);

    const again = await loadStore();
    expect(again.dates.map((d) => d.title)).toEqual(['Đà Lạt', 'Chủ Nhật']);
    expect(again.dates[1].stages.map((s) => s.title)).toEqual(['Đón em']);
    expect(again.dates[1].stages[0].todos[0].doneByB).toBe(true);
    expect(again.ratings).toHaveLength(1);
    expect(again.theme.ribbonText).toBe('đổi rồi');
  });

  it('deletes a date together with its stages, logs and ratings', async () => {
    tables.date_ratings = [{ id: 'r1', date_id: 'd1', partner_id: 'partner_a', score: 8, comment: '', low_score_reason: null, resolved_at: null, created_at: '2026-11-08T00:00:00+00:00' }];
    const { loadStore, saveStore } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    const store = await loadStore();
    store.dates.splice(0, 1);
    await saveStore(store);
    expect(tables.dates).toHaveLength(0);
    expect(tables.date_stages).toHaveLength(0);
    expect(tables.date_ratings).toHaveLength(0);
  });

  it('takes PINs from env and never writes pin hashes back', async () => {
    const { loadStore, saveStore } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k', PARTNER_A_PIN: '2468' });
    const { hashPin } = await import('@/lib/auth');
    const store = await loadStore();
    expect(store.partners.partner_a.pinHash).toBe(hashPin('2468'));
    expect(store.partners.partner_b.pinHash).toBe(hashPin('1234'));
    store.partners.partner_a.catchphrase = 'mới';
    await saveStore(store);
    expect(tables.partners.find((p) => p.id === 'partner_a')).toMatchObject({ catchphrase: 'mới', pin_hash: null });
    delete process.env.PARTNER_A_PIN;
  });

  it('round-trips a scrapbook page and profile fields', async () => {
    const { loadStore, saveStore } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    const store = await loadStore({ scrapbook: true });
    store.scrapbook.d1 = { paper: 'kraft', items: [{ id: 'i1', kind: 'text', x: 50, y: 20, w: 60, rot: -3, z: 1, text: 'Ngày đầu' }] };
    store.partners.partner_b.nicknames = ['Bé Mây'];
    store.partners.partner_b.gender = 'female';
    await saveStore(store);
    const again = await loadStore({ scrapbook: true });
    expect(again.scrapbook.d1.paper).toBe('kraft');
    expect(again.scrapbook.d1.items[0].text).toBe('Ngày đầu');
    expect(again.partners.partner_b.nicknames).toEqual(['Bé Mây']);
    expect(again.partners.partner_b.gender).toBe('female');
    again.scrapbook.d1.items = [];
    await saveStore(again);
    expect((await loadStore({ scrapbook: true })).scrapbook.d1.items).toEqual([]);
  });

  it('leaves scrapbook pages alone when a route did not load them', async () => {
    tables.scrapbook_pages = [{ date_id: 'd1', data: { paper: 'grid', items: [] }, updated_at: '2026-11-08T00:00:00+00:00' }];
    const { loadStore, saveStore } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    const store = await loadStore();
    expect(store.scrapbook).toEqual({});
    store.dates[0].title = 'Đổi tên';
    await saveStore(store);
    expect(tables.scrapbook_pages).toHaveLength(1);
    expect(tables.dates[0].title).toBe('Đổi tên');
  });

  it('loads challenge photos as links and never overwrites them', async () => {
    const photo = 'data:image/webp;base64,AAAA';
    tables.date_event_logs = [
      { id: 'l1', date_id: 'd1', event_id: 'ev-1', type: 'selfie', prompt_text: 'Cười', media_url: photo, answer_text: null, completed_at: '2026-11-08T00:00:00+00:00' },
      { id: 'l2', date_id: 'd1', event_id: 'ev-2', type: 'question', prompt_text: 'Hỏi', media_url: null, answer_text: 'Đáp', completed_at: '2026-11-08T00:00:00+00:00' },
    ];
    const { loadStore, saveStore, loadLogMedia } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    const store = await loadStore();
    expect(store.eventLogs.find((l) => l.id === 'l1')?.mediaUrl).toBe('/api/media/log/l1');
    expect(store.eventLogs.find((l) => l.id === 'l2')?.mediaUrl).toBeUndefined();

    // Editing a log that only has a link must keep the stored photo.
    store.eventLogs[0] = { ...store.eventLogs[0], answerText: 'Đẹp' };
    store.eventLogs.push({ id: 'l3', dateId: 'd1', eventId: 'ev-3', type: 'selfie', promptText: 'Mới', mediaUrl: photo, completedAt: '2026-11-08T01:00:00.000Z' });
    await saveStore(store);
    expect(tables.date_event_logs.find((r) => r.id === 'l1')).toMatchObject({ media_url: photo, answer_text: 'Đẹp' });
    expect(tables.date_event_logs.find((r) => r.id === 'l3')).toMatchObject({ media_url: photo });
    expect(await loadLogMedia('l1')).toEqual({ dateId: 'd1', media: photo });
    expect(await loadLogMedia('l2')).toBeNull();
  });

  it('keeps a deleted date restorable for 5 minutes, then removes it for good', async () => {
    tables.date_ratings = [{ id: 'r1', date_id: 'd1', partner_id: 'partner_a', score: 8, comment: '', low_score_reason: null, resolved_at: null, created_at: '2026-11-08T00:00:00+00:00' }];
    const { loadStore, saveStore } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    const { moveToTrash, restoreFromTrash, purgeExpiredTrash, trashForViewer, UNDO_WINDOW_MS } = await import('@/lib/trash');
    const t0 = Date.parse('2026-11-08T10:00:00.000Z');

    const store = await loadStore();
    moveToTrash(store, 'd1', 'partner_b', t0);
    await saveStore(store);
    expect(tables.dates[0]).toMatchObject({ id: 'd1', deleted_by: 'partner_b' });
    expect(tables.date_stages).toHaveLength(2);

    const afterDelete = await loadStore();
    expect(afterDelete.dates).toHaveLength(0);
    expect(trashForViewer(afterDelete, 'partner_a', t0 + 1000)).toEqual([
      expect.objectContaining({ id: 'd1', title: 'Chủ Nhật', deletedBy: 'partner_b', remainingMs: UNDO_WINDOW_MS - 1000 }),
    ]);

    expect(restoreFromTrash(afterDelete, 'd1', t0 + UNDO_WINDOW_MS - 1).ok).toBe(true);
    await saveStore(afterDelete);
    const back = await loadStore();
    expect(back.dates.map((d) => d.stages.length)).toEqual([2]);
    expect(back.dates[0].deletedAt).toBeUndefined();
    expect(back.ratings).toHaveLength(1);

    moveToTrash(back, 'd1', 'partner_a', t0);
    await saveStore(back);
    const late = await loadStore();
    expect(restoreFromTrash(late, 'd1', t0 + UNDO_WINDOW_MS)).toEqual({ ok: false, reason: 'expired' });
    expect(purgeExpiredTrash(late, t0 + UNDO_WINDOW_MS)).toEqual(['d1']);
    await saveStore(late);
    expect(tables.dates).toHaveLength(0);
    expect(tables.date_stages).toHaveLength(0);
    expect(tables.date_ratings).toHaveLength(0);
  });

  it('fails closed when undo columns are missing and never permanently deletes the date', async () => {
    rejectTrashColumns = true;
    const { loadStore, saveStore } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    const { moveToTrash } = await import('@/lib/trash');
    const store = await loadStore();
    store.dates[0].title = 'Đổi tên';
    await saveStore(store);
    expect(tables.dates[0].title).toBe('Đổi tên');
    moveToTrash(store, 'd1', 'partner_a', Date.now());
    await expect(saveStore(store)).rejects.toThrow('deleted_at');
    expect(tables.dates).toHaveLength(1);
    expect(tables.date_stages).toHaveLength(2);
  });

  it('persists art style and relationship date without overwriting concurrent theme fields', async () => {
    const { loadStore, saveStore } = await freshStoreModule({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    const a = await loadStore(), b = await loadStore();
    a.theme = { ...a.theme, artStyle: 'pixel' };
    b.relationshipStartIso = '2025-02-28';
    await saveStore(a);
    await saveStore(b);
    const reloaded = await loadStore();
    expect(reloaded.theme.artStyle).toBe('pixel');
    expect(reloaded.relationshipStartIso).toBe('2025-02-28');
  });

  it('falls back to the in-process store when Supabase is not configured', async () => {
    const { loadStore, isPersistent } = await freshStoreModule({ SUPABASE_URL: undefined, NEXT_PUBLIC_SUPABASE_URL: undefined, SUPABASE_SERVICE_ROLE_KEY: undefined });
    expect(isPersistent()).toBe(false);
    const store = await loadStore();
    expect(store.dates.some((d) => d.title === 'Chủ Nhật tui iu #1')).toBe(true);
  });
});
