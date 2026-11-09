import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';

let db: PGlite;
let sequence = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;
const draft = (action = 'date.updated', dateId = 'db-date') => ({ actorId: 'partner_a', action, dateId, secret: false });
const commit = async (changes: unknown[], activity: unknown, id = uuid()) => {
  const result = await db.query<{ result: { eventId: string; duplicate: boolean } }>(
    'SELECT public.cdb_apply_changes($1::jsonb,$2::jsonb,$3::uuid) AS result', [JSON.stringify(changes), activity === null ? null : JSON.stringify(activity), id]);
  return result.rows[0].result;
};

describe('real PostgreSQL transaction in a disposable local database', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    const files = (await readdir('supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) await db.exec(await readFile(`supabase/migrations/${file}`, 'utf8'));
    await db.exec(`INSERT INTO public.partners(id,display_name,email) VALUES ('partner_a','Anh','a@test'),('partner_b','Bé','b@test');
      INSERT INTO public.theme_settings(id) VALUES ('global');
      INSERT INTO public.dates(id,creator_id,title,visibility,status,created_at) VALUES ('db-date','partner_a','Original','public','archived','2026-11-08T00:00:00Z');
      INSERT INTO public.date_event_logs(id,date_id,event_id,type,prompt_text,media_url) VALUES ('db-photo','db-date','x','selfie','Photo','data:image/webp;base64,AAAA');`);
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('accepts an open-ended well-formed art style id', async () => {
    await db.exec("UPDATE public.theme_settings SET art_style = 'vaporwave' WHERE id = 'global'");
    expect((await db.query<{ art_style: string }>("SELECT art_style FROM public.theme_settings WHERE id = 'global'")).rows[0].art_style).toBe('vaporwave');
  });
  it('rejects an art style id with invalid format', async () => {
    await expect(db.exec("UPDATE public.theme_settings SET art_style = 'Bad Id' WHERE id = 'global'")).rejects.toThrow('check constraint');
  });

  it('creates event and updates the board atomically, preserving media not in the patch', async () => {
    await commit([{ table: 'date_event_logs', key: 'id', id: 'db-photo', before: { answer_text: null }, after: { id: 'db-photo', answer_text: 'Hello' } }], draft('card.completed'));
    const row = await db.query<{ media_url: string; answer_text: string }>("SELECT media_url,answer_text FROM public.date_event_logs WHERE id='db-photo'");
    expect(row.rows[0]).toEqual({ media_url: 'data:image/webp;base64,AAAA', answer_text: 'Hello' });
    expect((await db.query('SELECT * FROM public.board_activity')).rows).toHaveLength(1);
  });
  it('normalizes timestamps and deduplicates the exact request on retry', async () => {
    const id = uuid();
    const changes = [{ table: 'dates', key: 'id', id: 'db-date', before: { title: 'Original', created_at: '2026-11-08T07:00:00+07:00' }, after: { id: 'db-date', title: 'Updated', created_at: '2026-11-08T00:00:00Z' } }];
    const first = await commit(changes, draft(), id), retry = await commit(changes, draft(), id);
    expect(first.duplicate).toBe(false); expect(retry.duplicate).toBe(true); expect(retry.eventId).toBe(first.eventId);
  });
  it('rolls back all fields and the event on a stale field', async () => {
    const before = (await db.query('SELECT id FROM public.board_activity')).rows.length;
    await expect(commit([
      { table: 'partners', key: 'id', id: 'partner_a', before: { display_name: 'Anh' }, after: { id: 'partner_a', display_name: 'Should rollback' } },
      { table: 'dates', key: 'id', id: 'db-date', before: { title: 'Original' }, after: { id: 'db-date', title: 'Stale' } },
    ], draft())).rejects.toThrow('CDB_CONFLICT');
    expect((await db.query<{ display_name: string }>("SELECT display_name FROM public.partners WHERE id='partner_a'")).rows[0].display_name).toBe('Anh');
    expect((await db.query('SELECT id FROM public.board_activity')).rows).toHaveLength(before);
  });
  it('keeps a soft-deleted memory and every attached photo intact when restored', async () => {
    const deleted = new Date().toISOString();
    await commit([{ table: 'dates', key: 'id', id: 'db-date', before: { deleted_at: null, deleted_by: null }, after: { id: 'db-date', deleted_at: deleted, deleted_by: 'partner_a' } }], draft('memory.deleted'));
    await commit([{ table: 'dates', key: 'id', id: 'db-date', before: { deleted_at: deleted, deleted_by: 'partner_a' }, after: { id: 'db-date', deleted_at: null, deleted_by: null } }], draft('memory.restored'));
    expect((await db.query<{ media_url: string }>("SELECT media_url FROM public.date_event_logs WHERE id='db-photo'")).rows[0].media_url).toContain('AAAA');
  });
  it('blocks other-partner secret writes without emitting an activity', async () => {
    await db.exec("UPDATE public.dates SET visibility='secret',reveal_at='2099-01-01' WHERE id='db-date'");
    await expect(commit([], { ...draft('card.drawn'), actorId: 'partner_b' })).rejects.toThrow('CDB_FORBIDDEN');
    await db.exec("UPDATE public.dates SET visibility='public',reveal_at=NULL WHERE id='db-date'");
  });
  it('paginates sequence IDs as strings, isolates read state and excludes own events from unread', async () => {
    for (let i = 0; i < 3; i++) await commit([], draft('card.drawn'));
    const result = await db.query<{ page: { events: Array<{ id: string }>; latestCursor: string; unreadCount: number } }>("SELECT public.cdb_activity_page('partner_b','0',NULL,2) AS page");
    const page = result.rows[0].page;
    expect(page.events).toHaveLength(2); expect(typeof page.events[0].id).toBe('string');
    expect(page.latestCursor).toBe(page.events[1].id);
    await db.query("SELECT public.cdb_mark_activity_read('partner_b','9223372036854775807')");
    const a = await db.query<{ page: { readCursor: string; unreadCount: number } }>("SELECT public.cdb_activity_page('partner_a',NULL,NULL,30) AS page");
    expect(a.rows[0].page.readCursor).toBe('0'); expect(a.rows[0].page.unreadCount).toBe(0);
  });
  it('queues only the other person, leases once, and removes expired subscriptions', async () => {
    await db.exec(`INSERT INTO public.board_push_subscriptions(partner_id,endpoint,keys) VALUES ('partner_b','https://fcm.googleapis.com/test','{"p256dh":"test","auth":"test"}');`);
    await commit([], draft('card.drawn'));
    const claim = await db.query<{ jobs: Array<{ id: string; attempts: number; event_id: string }> }>('SELECT public.cdb_claim_push(10) AS jobs');
    expect(claim.rows[0].jobs).toHaveLength(1); expect(claim.rows[0].jobs[0].attempts).toBe(1);
    expect((await db.query<{ jobs: unknown[] }>('SELECT public.cdb_claim_push(10) AS jobs')).rows[0].jobs).toHaveLength(0);
    await db.query("SELECT public.cdb_finish_push($1::uuid,'expired',NULL)", [claim.rows[0].jobs[0].id]);
    expect((await db.query('SELECT id FROM public.board_push_subscriptions')).rows).toHaveLength(0);
  });
  it('does not grant private tables or RPC access to anonymous or browser roles', async () => {
    const result = await db.query<{ anon: boolean; authenticated: boolean; rls: boolean }>(`SELECT
      has_function_privilege('anon','public.cdb_apply_changes(jsonb,jsonb,uuid)','EXECUTE') AS anon,
      has_table_privilege('authenticated','public.board_activity','SELECT') AS authenticated,
      (SELECT relrowsecurity FROM pg_class WHERE oid='public.board_activity'::regclass) AS rls`);
    expect(result.rows[0]).toEqual({ anon: false, authenticated: false, rls: true });
  });
  it('creates a new date, its nested stage and decorated page in one transaction', async () => {
    await commit([
      { table: 'dates', key: 'id', id: 'new-date', before: null, after: { id: 'new-date', creator_id: 'partner_a', title: 'New date', visibility: 'public', status: 'scheduled' } },
      { table: 'date_stages', key: 'id', id: 'new-stage', before: null, after: { id: 'new-stage', date_id: 'new-date', start_at: '2026-11-10T07:00:00+07:00', end_at: '2026-11-10T08:00:00+07:00', title: 'Coffee', vibe: 'food', todos: [{ id: 't1', text: 'Camera', doneByA: false, doneByB: true }] } },
      { table: 'scrapbook_pages', key: 'date_id', id: 'new-date', before: null, after: { date_id: 'new-date', data: { paper: 'cream', items: [{ id: 'x', kind: 'text', text: 'Hello' }] } } },
    ], draft('date.created', 'new-date'));
    const result = await db.query<{ title: string; todos: Array<{ doneByB: boolean }>; paper: string }>("SELECT s.title,s.todos,p.data->>'paper' AS paper FROM public.date_stages s JOIN public.scrapbook_pages p ON p.date_id=s.date_id WHERE s.id='new-stage'");
    expect(result.rows[0]).toMatchObject({ title: 'Coffee', paper: 'cream', todos: [{ doneByB: true }] });
  });
});
