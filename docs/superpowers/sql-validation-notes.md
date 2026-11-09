# Art and activity SQL handoff

Implemented in `supabase/migrations/20261109000000_art_activity.sql`.
`supabase/setup.sql` was regenerated with the unchanged `node scripts/build-setup-sql.mjs`.
No production SQL, network operations, commits or pushes were performed. No TypeScript,
test or package files were edited for this SQL task.

## Schema

- `theme_settings.art_style`: non-null text, default `illustration`; allowed values
  `illustration`, `anime`, `cyberpunk`, `retro`, `lollipop`, `pixel`.
- `theme_settings.relationship_start`: non-null date, default `2024-02-14`.
  Adding these columns does not overwrite existing theme settings.
- `board_activity`: identity bigint `id`, unique UUID `request_id`, text `actor_id`,
  allowlisted text `action`, nullable text `date_id`, boolean `is_secret`, server
  `created_at`. There is deliberately no FK on `date_id` and no user-content payload.
- `board_activity_requests`: UUID `request_id` primary key, nullable bigint `event_id`
  FK, server `created_at`. Keeps event-free maintenance requests idempotent too.
- `board_activity_read`: fixed partner text primary key, non-null bigint `last_read`
  default `0`, checked nonnegative.
- `board_push_subscriptions`: UUID `id` default `gen_random_uuid()`, fixed partner
  text `partner_id`, unique text `endpoint`, object JSONB `keys`, nullable bigint
  `expiration_time`, server `created_at`.
- `board_push_jobs`: UUID `id` default `gen_random_uuid()`, bigint activity FK,
  subscription UUID FK with `ON DELETE CASCADE`, unique event/subscription pair,
  attempts default `0` checked `0..8`, due time, lease, delivered/failed times, error.

All five new tables have RLS enabled. Existing protected tables already have RLS
from earlier migrations. Public, anon and authenticated table/function grants are
revoked; service_role receives table access, identity-sequence access and RPC execute.
All five functions are SECURITY DEFINER with `search_path = pg_catalog, pg_temp`;
all board relations and composite types are explicitly qualified with `public`.

## RPC contracts

### `cdb_apply_changes(p_changes jsonb, p_activity jsonb, p_request_id uuid) -> jsonb`

Returns `{eventId: string | null, duplicate: boolean}`. A successful request ID is
durable even if `p_activity` is SQL/JSON null. Reusing that UUID returns its original
event ID and `duplicate: true` without validating or applying the retry payload.
Use a fresh UUID for a different logical operation.

Each patch is `{table, key, id, before, after}`. Supported table/key pairs:
`partners/id`, `theme_settings/id`, `dates/id`, `date_stages/id`,
`date_event_logs/id`, `date_ratings/id`, `scrapbook_pages/date_id`.
Only the schema's explicit per-table column lists are accepted; `pin_hash` is
excluded from both expectations and writes. Duplicate table/ID entries, PK changes,
unknown fields and update fields without matching BEFORE expectations are rejected.

- `before: null` inserts and conflicts if the PK already exists. AFTER must carry
  the matching PK. Only supplied columns appear in INSERT, preserving DB defaults.
- `after: null` removes a row after comparing the supplied BEFORE fields.
- Updates compare only BEFORE's fields, excluding `updated_at`, and SET only
  AFTER's supplied non-PK fields. Unmentioned fields, including `media_url` and
  timestamps, are preserved. Explicitly supplied AFTER timestamps are honored.
- Expected values pass through the table's `jsonb_populate_record` and `to_jsonb`
  with UTC timezone before comparison, so equivalent timestamp spellings compare
  equally. Ignored `updated_at` expectations are excluded before conversion too.
- One stable transaction advisory lock precedes idempotency lookup, all comparisons
  and cooldown checks. Existing rows are also locked. Every patch is preflighted
  before writes; child removals run first, parent writes precede child writes,
  and parent removals run last. This also frees secondary unique keys before a
  replacement insert. Any failure rolls back patches, event, jobs and request record.
- Stale/missing rows, existing insert IDs and unique violations raise `CDB_CONFLICT`.

Activity consumes `{actorId, action, dateId?, secret: boolean}`. All 18 action names
match `src/lib/activity-types.ts`; date-related actions require `dateId`.
The service caller must supply the authenticated session actor. SQL rechecks all
affected current dates, including a child's old/new parent and the activity target.
An unrevealed secret is writable only by its creator (`CDB_FORBIDDEN` otherwise).
Deleted targets conflict except for `date.restored` / `memory.restored`. Missing
targets are allowed only when that date is inserted in the same batch. The stored
secret flag also incorporates current/new secret visibility, despite a stale false
flag supplied by the caller.

`hug.sent` and `poke.sent` have independent, atomic three-second cooldowns per actor
and action (`CDB_RATE_LIMIT`). Successful activity inserts one event and enqueues
one job per subscription belonging to the other partner in the same transaction.

### `cdb_activity_page(p_actor text, p_after text = null, p_before text = null, p_limit int = 30) -> jsonb`

Returns `{events, latestCursor, readCursor, unreadCount, nextBefore}`. Each event is
`{id: string, actor_id, action, date_id: string | null, is_secret, created_at}`.
Initial/before pages descend; after pages ascend. Limits clamp to `1..50` (null
uses `30`); simultaneous after/before cursors are invalid. Bounds are exclusive.
Decimal cursors accept 1..19 digits in `0..9223372036854775807`, and every returned
ID/cursor is text. No JavaScript numeric conversion is needed.

`latestCursor` is the global maximum (or `"0"`), except a truncated after page uses
its last delivered ID so later polls cannot skip the remainder. `nextBefore` is
the oldest returned ID only when older rows exist, otherwise null. Unread counts
exclude the requesting actor's own events. Page/state/counts use one SQL snapshot.

### `cdb_mark_activity_read(p_actor text, p_through text) -> text`

Uses the same decimal bounds, clamps to the current maximum event ID and performs
a monotonic `GREATEST` upsert. Returns the resulting decimal cursor string.

### `cdb_claim_push(p_limit int = 10) -> jsonb`

Returns an array of `{id: string, attempts, endpoint, keys, event_id: string, action}`.
Limits clamp to `1..50` (null uses `10`). Due, nonterminal, unleased/expired-lease
jobs are selected with `FOR UPDATE SKIP LOCKED`, leased for 45 seconds and have
attempts incremented atomically. Expired eighth-attempt leases are made terminal
in a bounded, skip-locked cleanup so worker crashes cannot strand them forever.

### `cdb_finish_push(p_job_id uuid, p_result text, p_error text = null) -> void`

- `delivered`: records delivery, clears lease/error.
- `expired`: deletes the subscription and all of its jobs through the FK cascade.
- `retry`: clears the lease, stores at most 1000 error characters and schedules
  `min(3600, 30 * 2^(attempts-1))` seconds later. Attempt eight becomes failed.

Missing, unleased or terminal jobs are no-ops. Unknown result names are rejected.
Expired-subscription handling locks the parent before its cascaded jobs to avoid
two workers deleting the same subscription while each holds a different job lock.

## Integration concerns

- SQL trusts service_role to authenticate the actor and validate subscription
  endpoints/keys. Keep completion/draw timing, restore deadlines and relationship
  date input validation in the server routes.
- Null activity has no actor and is the privileged maintenance path. Call lazy
  trash purges separately with null activity; an event-bearing save will reject
  deleted targets included in its patches, including unrelated purge targets.
- BEFORE values must be actual DB field values. A media route URL such as
  `/api/media/log/...` is not an expected value for stored `media_url`; omit that
  field unless writing it with an accurate expected value.
- All application board writers must use this RPC to share its serialization and
  event guarantees. UUID retries ignore changed payloads, so use each UUID for
  exactly one logical operation.
- Push delivery is at least once after a crash/lease expiry. The required finish
  signature has no lease token, so it cannot fence a late worker against a new
  lease; keep delivery work within 45 seconds and deduplicate clients by event ID.
- Supabase's `anon`, `authenticated` and `service_role` roles must exist. Apply the
  migration file to existing databases; the generated setup bundle also contains
  historical migrations and seed content for fresh installations.

## Validation performed locally

- Existing setup generator completed successfully. Repeated generation is checked
  for deterministic output; its migration sections match source files exactly.
- Node structural audit passed: 26 top-level DDL/privilege statements; five
  function bodies with balanced quoting, parentheses and control blocks; exact
  match for all 18 actions; seven patch tables; five new RLS tables; matching
  service-only function grants/revokes; no top-level data reset statements.
- Generated seed output matches the previous committed setup bundle byte for byte.
- `git diff --check` was run for the SQL/document scope.

No PostgreSQL runtime/parser, Docker, Supabase CLI or usable WSL database was found.
No packages or database server were installed. Structural checks are not a
PostgreSQL parser or runtime proof. Before release, a disposable PostgreSQL database
must exercise typed timestamps, default inserts/media preservation, rollback and
conflicting concurrent patches, duplicate null-activity requests, secret/deleted
targets, cooldown races, BIGINT cursor pagination/read state, RLS/grants and
simultaneous job claims/retry/expiry/eighth-attempt recovery.
