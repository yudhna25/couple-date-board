-- Shared art settings, atomic field patches, private activity and a durable push outbox.
-- Apply this migration to an existing board; setup.sql is the generated fresh-install bundle.

ALTER TABLE public.theme_settings
  ADD COLUMN IF NOT EXISTS art_style TEXT NOT NULL DEFAULT 'illustration'
    CHECK (art_style IN ('illustration', 'anime', 'cyberpunk', 'retro', 'lollipop', 'pixel')),
  ADD COLUMN IF NOT EXISTS relationship_start DATE NOT NULL DEFAULT DATE '2024-02-14';

CREATE TABLE IF NOT EXISTS public.board_activity (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id UUID NOT NULL UNIQUE,
  actor_id TEXT NOT NULL CHECK (actor_id IN ('partner_a', 'partner_b')),
  action TEXT NOT NULL CHECK (action IN (
    'date.created', 'date.updated', 'date.deleted', 'date.restored',
    'memory.deleted', 'memory.restored', 'todo.toggled',
    'card.drawn', 'card.completed', 'rating.saved', 'rating.resolved',
    'scrapbook.saved', 'scrapbook.reset', 'profile.updated',
    'relationship.updated', 'theme.updated', 'hug.sent', 'poke.sent'
  )),
  -- Intentionally no date FK: hard deletion must retain activity and its privacy flag.
  date_id TEXT,
  is_secret BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS board_activity_actor_action_time_idx
  ON public.board_activity (actor_id, action, created_at DESC);

-- Separate from events so even a maintenance save with p_activity = NULL is idempotent.
CREATE TABLE IF NOT EXISTS public.board_activity_requests (
  request_id UUID PRIMARY KEY,
  event_id BIGINT REFERENCES public.board_activity(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS public.board_activity_read (
  partner_id TEXT PRIMARY KEY CHECK (partner_id IN ('partner_a', 'partner_b')),
  last_read BIGINT NOT NULL DEFAULT 0 CHECK (last_read >= 0)
);

CREATE TABLE IF NOT EXISTS public.board_push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id TEXT NOT NULL CHECK (partner_id IN ('partner_a', 'partner_b')),
  endpoint TEXT NOT NULL UNIQUE,
  keys JSONB NOT NULL CHECK (jsonb_typeof(keys) = 'object'),
  expiration_time BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS board_push_subscriptions_partner_idx
  ON public.board_push_subscriptions (partner_id);

CREATE TABLE IF NOT EXISTS public.board_push_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id BIGINT NOT NULL REFERENCES public.board_activity(id),
  subscription_id UUID NOT NULL REFERENCES public.board_push_subscriptions(id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 8),
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  leased_until TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,
  last_error TEXT,
  UNIQUE (event_id, subscription_id)
);

CREATE INDEX IF NOT EXISTS board_push_jobs_due_idx
  ON public.board_push_jobs (next_attempt_at, id)
  WHERE delivered_at IS NULL AND failed_at IS NULL;
CREATE INDEX IF NOT EXISTS board_push_jobs_subscription_idx
  ON public.board_push_jobs (subscription_id);

CREATE OR REPLACE FUNCTION public.cdb_apply_changes(
  p_changes JSONB,
  p_activity JSONB,
  p_request_id UUID
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
AS $function$
DECLARE
  v_change JSONB;
  v_validated JSONB := '[]'::jsonb;
  v_table TEXT;
  v_key TEXT;
  v_id TEXT;
  v_allowed TEXT[];
  v_before JSONB;
  v_after JSONB;
  v_current JSONB;
  v_expected JSONB;
  v_before_keys TEXT[];
  v_after_keys TEXT[];
  v_columns TEXT;
  v_values TEXT;
  v_assignments TEXT;
  v_has_activity BOOLEAN := p_activity IS NOT NULL AND p_activity <> 'null'::jsonb;
  v_actor TEXT;
  v_action TEXT;
  v_activity_date TEXT;
  v_is_secret BOOLEAN := FALSE;
  v_targets TEXT[] := ARRAY[]::text[];
  v_new_dates TEXT[] := ARRAY[]::text[];
  v_target TEXT;
  v_date public.dates%ROWTYPE;
  v_event_id BIGINT;
  v_now TIMESTAMPTZ;
BEGIN
  IF p_request_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_REQUEST_ID';
  END IF;

  -- All callers acquire this lock BEFORE reading/comparing rows or checking cooldowns.
  -- Keep the key stable across versions of this function.
  PERFORM pg_advisory_xact_lock(1128546865, 1);

  SELECT r.event_id INTO v_event_id
    FROM public.board_activity_requests AS r WHERE r.request_id = p_request_id;
  IF FOUND THEN
    RETURN jsonb_build_object('eventId', v_event_id::text, 'duplicate', TRUE);
  END IF;

  IF p_changes IS NULL OR jsonb_typeof(p_changes) <> 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_CHANGES';
  END IF;

  IF v_has_activity THEN
    IF jsonb_typeof(p_activity) <> 'object'
      OR jsonb_typeof(p_activity -> 'actorId') IS DISTINCT FROM 'string'
      OR jsonb_typeof(p_activity -> 'action') IS DISTINCT FROM 'string'
      OR jsonb_typeof(p_activity -> 'secret') IS DISTINCT FROM 'boolean'
    THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_ACTIVITY';
    END IF;
    v_actor := p_activity ->> 'actorId';
    v_action := p_activity ->> 'action';
    v_activity_date := p_activity ->> 'dateId';
    v_is_secret := (p_activity ->> 'secret')::boolean;
    IF v_actor NOT IN ('partner_a', 'partner_b') OR v_action NOT IN (
      'date.created', 'date.updated', 'date.deleted', 'date.restored',
      'memory.deleted', 'memory.restored', 'todo.toggled',
      'card.drawn', 'card.completed', 'rating.saved', 'rating.resolved',
      'scrapbook.saved', 'scrapbook.reset', 'profile.updated',
      'relationship.updated', 'theme.updated', 'hug.sent', 'poke.sent'
    ) THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_ACTIVITY';
    END IF;
    IF p_activity ? 'dateId' AND p_activity -> 'dateId' <> 'null'::jsonb THEN
      IF jsonb_typeof(p_activity -> 'dateId') <> 'string' OR v_activity_date = '' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_ACTIVITY';
      END IF;
      v_targets := array_append(v_targets, v_activity_date);
    END IF;
    IF v_action IN (
      'date.created', 'date.updated', 'date.deleted', 'date.restored',
      'memory.deleted', 'memory.restored', 'todo.toggled',
      'card.drawn', 'card.completed', 'rating.saved', 'rating.resolved',
      'scrapbook.saved', 'scrapbook.reset'
    ) AND v_activity_date IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_ACTIVITY';
    END IF;
  END IF;

  -- Preflight the entire batch before any write. This also avoids cascade deletes
  -- invalidating the optimistic comparisons for explicitly removed child rows.
  FOR v_change IN SELECT value FROM jsonb_array_elements(p_changes)
  LOOP
    IF jsonb_typeof(v_change) <> 'object'
      OR NOT (v_change ?& ARRAY['table', 'key', 'id', 'before', 'after'])
      OR jsonb_typeof(v_change -> 'table') IS DISTINCT FROM 'string'
      OR jsonb_typeof(v_change -> 'key') IS DISTINCT FROM 'string'
      OR jsonb_typeof(v_change -> 'id') IS DISTINCT FROM 'string'
      OR v_change ->> 'id' = ''
      OR jsonb_typeof(v_change -> 'before') NOT IN ('object', 'null')
      OR jsonb_typeof(v_change -> 'after') NOT IN ('object', 'null')
      OR (v_change -> 'before' = 'null'::jsonb AND v_change -> 'after' = 'null'::jsonb)
    THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_CHANGE';
    END IF;

    -- Only these literal identifiers can reach format(). pin_hash is never allowed,
    -- including in BEFORE expectations or inserts.
    CASE v_change ->> 'table'
      WHEN 'partners' THEN
        v_table := 'partners'; v_key := 'id';
        v_allowed := ARRAY['id', 'display_name', 'email', 'avatar_url', 'catchphrase',
          'nicknames', 'gender', 'created_at', 'updated_at'];
      WHEN 'theme_settings' THEN
        v_table := 'theme_settings'; v_key := 'id';
        v_allowed := ARRAY['id', 'palette_preset', 'custom_vars', 'mascot_pack',
          'ribbon_text', 'font_pair', 'apply_scope', 'low_score_threshold',
          'art_style', 'relationship_start', 'updated_at'];
      WHEN 'dates' THEN
        v_table := 'dates'; v_key := 'id';
        v_allowed := ARRAY['id', 'creator_id', 'title', 'visibility', 'reveal_at',
          'vibe', 'status', 'created_at', 'updated_at', 'deleted_at', 'deleted_by'];
      WHEN 'date_stages' THEN
        v_table := 'date_stages'; v_key := 'id';
        v_allowed := ARRAY['id', 'date_id', 'sort_order', 'start_at', 'end_at',
          'title', 'vibe', 'location_name', 'map_url', 'dresscode', 'description',
          'todos', 'created_at'];
      WHEN 'date_event_logs' THEN
        v_table := 'date_event_logs'; v_key := 'id';
        v_allowed := ARRAY['id', 'date_id', 'event_id', 'type', 'prompt_text',
          'media_url', 'answer_text', 'completed_at'];
      WHEN 'date_ratings' THEN
        v_table := 'date_ratings'; v_key := 'id';
        v_allowed := ARRAY['id', 'date_id', 'partner_id', 'score', 'comment',
          'low_score_reason', 'created_at', 'resolved_at'];
      WHEN 'scrapbook_pages' THEN
        v_table := 'scrapbook_pages'; v_key := 'date_id';
        v_allowed := ARRAY['date_id', 'data', 'updated_at'];
      ELSE
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_TABLE';
    END CASE;

    v_id := v_change ->> 'id';
    v_before := NULLIF(v_change -> 'before', 'null'::jsonb);
    v_after := NULLIF(v_change -> 'after', 'null'::jsonb);
    IF v_change ->> 'key' <> v_key
      OR EXISTS (
        SELECT 1 FROM jsonb_object_keys(COALESCE(v_before, '{}'::jsonb)) AS k(name)
        WHERE NOT (k.name = ANY(v_allowed))
      ) OR EXISTS (
        SELECT 1 FROM jsonb_object_keys(COALESCE(v_after, '{}'::jsonb)) AS k(name)
        WHERE NOT (k.name = ANY(v_allowed))
      )
    THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_COLUMN';
    END IF;
    IF (v_before ? v_key AND v_before -> v_key IS DISTINCT FROM to_jsonb(v_id))
      OR (v_after IS NOT NULL AND v_after -> v_key IS DISTINCT FROM to_jsonb(v_id))
      OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_validated) AS c(value)
        WHERE c.value ->> 'table' = v_table AND c.value ->> 'id' = v_id
      )
    THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_CHANGE';
    END IF;

    IF v_before IS NOT NULL AND v_after IS NOT NULL THEN
      SELECT array_agg(k.name ORDER BY k.name) INTO v_before_keys
        FROM jsonb_object_keys(v_before - v_key - 'updated_at') AS k(name);
      SELECT array_agg(k.name ORDER BY k.name) INTO v_after_keys
        FROM jsonb_object_keys(v_after - v_key - 'updated_at') AS k(name);
      IF v_before_keys IS DISTINCT FROM v_after_keys THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_PATCH';
      END IF;
    END IF;

    v_current := NULL;
    EXECUTE format('SELECT to_jsonb(t) FROM public.%I AS t WHERE t.%I = $1 FOR UPDATE', v_table, v_key)
      INTO v_current USING v_id;
    IF v_before IS NULL THEN
      IF v_current IS NOT NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CDB_CONFLICT';
      END IF;
      IF v_table = 'dates' THEN
        v_new_dates := array_append(v_new_dates, v_id);
      END IF;
    ELSE
      IF v_current IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CDB_CONFLICT';
      END IF;
      -- Cast expectations through the actual table type: UTC offsets, timestamp
      -- spelling and numeric scales compare as typed values, not raw JSON strings.
      EXECUTE format('SELECT to_jsonb(jsonb_populate_record(NULL::public.%I, $1))', v_table)
        INTO v_expected USING v_before - 'updated_at';
      IF EXISTS (
        SELECT 1 FROM jsonb_object_keys(v_before - 'updated_at') AS k(name)
        WHERE v_current -> k.name IS DISTINCT FROM v_expected -> k.name
      ) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CDB_CONFLICT';
      END IF;
    END IF;

    IF v_table = 'dates' OR v_table = 'scrapbook_pages' THEN
      v_targets := array_append(v_targets, v_id);
    ELSIF v_table IN ('date_stages', 'date_event_logs', 'date_ratings') THEN
      IF v_current ->> 'date_id' IS NOT NULL THEN
        v_targets := array_append(v_targets, v_current ->> 'date_id');
      END IF;
      IF v_after ->> 'date_id' IS NOT NULL THEN
        v_targets := array_append(v_targets, v_after ->> 'date_id');
      END IF;
    END IF;
    IF v_table = 'dates' AND v_id = v_activity_date AND v_after ->> 'visibility' = 'secret' THEN
      v_is_secret := TRUE;
    END IF;
    v_validated := v_validated || jsonb_build_array(jsonb_build_object(
      'table', v_table, 'key', v_key, 'id', v_id, 'before', v_before, 'after', v_after
    ));
  END LOOP;

  IF v_has_activity THEN
    FOR v_target IN SELECT DISTINCT t.id FROM unnest(v_targets) AS t(id)
    LOOP
      SELECT d.* INTO v_date FROM public.dates AS d WHERE d.id = v_target FOR UPDATE;
      IF NOT FOUND THEN
        -- A creation is checked by the insert conflict/FK constraints below.
        IF NOT (v_target = ANY(v_new_dates)) THEN
          RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CDB_CONFLICT';
        END IF;
      ELSE
        IF v_date.visibility = 'secret' AND v_date.creator_id <> v_actor
          AND (v_date.reveal_at IS NULL OR v_date.reveal_at > clock_timestamp())
        THEN
          RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'CDB_FORBIDDEN';
        END IF;
        IF v_date.deleted_at IS NOT NULL
          AND v_action NOT IN ('date.restored', 'memory.restored')
        THEN
          RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CDB_CONFLICT';
        END IF;
        IF v_target = v_activity_date AND v_date.visibility = 'secret' THEN
          v_is_secret := TRUE;
        END IF;
      END IF;
    END LOOP;
    v_now := clock_timestamp();
    IF v_action IN ('hug.sent', 'poke.sent') AND EXISTS (
      SELECT 1 FROM public.board_activity AS a
      WHERE a.actor_id = v_actor AND a.action = v_action
        AND a.created_at > v_now - INTERVAL '3 seconds'
    ) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CDB_RATE_LIMIT';
    END IF;
  END IF;

  -- Remove children first (also frees secondary unique keys), write parents before
  -- children, then remove parents. All optimistic checks already passed above.
  -- The validated list is private to this function; identifiers are allowlisted above.
  FOR v_change IN
    SELECT c.value FROM jsonb_array_elements(v_validated) WITH ORDINALITY AS c(value, ordinal)
    ORDER BY CASE
      WHEN c.value -> 'after' = 'null'::jsonb
        AND c.value ->> 'table' IN ('date_stages', 'date_event_logs', 'date_ratings', 'scrapbook_pages') THEN 0
      WHEN c.value -> 'after' = 'null'::jsonb THEN 2
      ELSE 1 END,
      (CASE c.value ->> 'table'
        WHEN 'partners' THEN 1 WHEN 'theme_settings' THEN 2 WHEN 'dates' THEN 3
        WHEN 'date_stages' THEN 4 WHEN 'date_event_logs' THEN 5
        WHEN 'date_ratings' THEN 6 WHEN 'scrapbook_pages' THEN 7
      END) * (CASE WHEN c.value -> 'after' = 'null'::jsonb THEN -1 ELSE 1 END),
      c.ordinal
  LOOP
    v_table := v_change ->> 'table';
    v_key := v_change ->> 'key';
    v_id := v_change ->> 'id';
    v_before := NULLIF(v_change -> 'before', 'null'::jsonb);
    v_after := NULLIF(v_change -> 'after', 'null'::jsonb);
    IF v_after IS NULL THEN
      EXECUTE format('DELETE FROM public.%I WHERE %I = $1', v_table, v_key) USING v_id;
    ELSIF v_before IS NULL THEN
      SELECT string_agg(format('%I', k.name), ', ' ORDER BY k.name),
        string_agg(format('patch.%I', k.name), ', ' ORDER BY k.name)
        INTO v_columns, v_values FROM jsonb_object_keys(v_after) AS k(name);
      -- Naming only supplied columns lets PostgreSQL fill every omitted DB default.
      EXECUTE format(
        'INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_record(NULL::public.%I, $1) AS patch',
        v_table, v_columns, v_values, v_table
      ) USING v_after;
    ELSE
      SELECT string_agg(format('%1$I = patch.%1$I', k.name), ', ' ORDER BY k.name)
        INTO v_assignments FROM jsonb_object_keys(v_after - v_key) AS k(name);
      IF v_assignments IS NOT NULL THEN
        EXECUTE format(
          'UPDATE public.%I AS target SET %s FROM jsonb_populate_record(NULL::public.%I, $1) AS patch WHERE target.%I = $2',
          v_table, v_assignments, v_table, v_key
        ) USING v_after, v_id;
      END IF;
    END IF;
  END LOOP;

  v_event_id := NULL;
  IF v_has_activity THEN
    -- Copy metadata only. No title, prompt, answer, profile text, score or media.
    INSERT INTO public.board_activity (request_id, actor_id, action, date_id, is_secret)
      VALUES (p_request_id, v_actor, v_action, v_activity_date, v_is_secret)
      RETURNING id INTO v_event_id;
    INSERT INTO public.board_push_jobs (event_id, subscription_id)
      SELECT v_event_id, s.id FROM public.board_push_subscriptions AS s
      WHERE s.partner_id <> v_actor;
  END IF;
  INSERT INTO public.board_activity_requests (request_id, event_id) VALUES (p_request_id, v_event_id);
  RETURN jsonb_build_object('eventId', v_event_id::text, 'duplicate', FALSE);
EXCEPTION
  WHEN unique_violation THEN
    -- The block rolls back every patch, event and job before raising the conflict.
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CDB_CONFLICT';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cdb_activity_page(
  p_actor TEXT,
  p_after TEXT DEFAULT NULL,
  p_before TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 30
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
AS $function$
DECLARE
  v_after BIGINT;
  v_before BIGINT;
  v_limit INTEGER := LEAST(50, GREATEST(1, COALESCE(p_limit, 30)));
  v_cursor TEXT;
  v_result JSONB;
BEGIN
  IF p_actor IS NULL OR p_actor NOT IN ('partner_a', 'partner_b') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_ACTOR';
  END IF;
  IF p_after IS NOT NULL AND p_before IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_CURSOR';
  END IF;
  FOREACH v_cursor IN ARRAY ARRAY[p_after, p_before]
  LOOP
    IF v_cursor IS NOT NULL THEN
      IF v_cursor !~ '^[0-9]{1,19}$' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_CURSOR';
      END IF;
      IF v_cursor::numeric > 9223372036854775807::numeric THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_CURSOR';
      END IF;
    END IF;
  END LOOP;
  v_after := p_after::bigint;
  v_before := p_before::bigint;

  -- One SQL snapshot for rows, high-water mark and per-person read/unread state.
  WITH state AS (
    SELECT COALESCE((SELECT max(a.id) FROM public.board_activity AS a), 0) AS latest,
      COALESCE((SELECT r.last_read FROM public.board_activity_read AS r WHERE r.partner_id = p_actor), 0) AS read_id
  ), candidates AS (
    SELECT a.* FROM public.board_activity AS a
    WHERE (v_after IS NULL OR a.id > v_after) AND (v_before IS NULL OR a.id < v_before)
    ORDER BY CASE WHEN v_after IS NOT NULL THEN a.id END ASC,
      CASE WHEN v_after IS NULL THEN a.id END DESC
    LIMIT v_limit + 1
  ), page AS (
    SELECT c.* FROM candidates AS c
    ORDER BY CASE WHEN v_after IS NOT NULL THEN c.id END ASC,
      CASE WHEN v_after IS NULL THEN c.id END DESC
    LIMIT v_limit
  )
  SELECT jsonb_build_object(
    'events', COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'id', p.id::text, 'actor_id', p.actor_id, 'action', p.action,
      'date_id', p.date_id, 'is_secret', p.is_secret, 'created_at', p.created_at
    ) ORDER BY CASE WHEN v_after IS NOT NULL THEN p.id END ASC,
      CASE WHEN v_after IS NULL THEN p.id END DESC) FROM page AS p), '[]'::jsonb),
    'latestCursor', (CASE
      WHEN v_after IS NOT NULL AND (SELECT count(*) FROM candidates) > v_limit
        THEN (SELECT max(p.id) FROM page AS p)
      ELSE s.latest END)::text,
    'readCursor', s.read_id::text,
    'unreadCount', (SELECT count(*) FROM public.board_activity AS a WHERE a.id > s.read_id AND a.actor_id <> p_actor),
    'nextBefore', CASE WHEN EXISTS (
      SELECT 1 FROM public.board_activity AS a WHERE a.id < (SELECT min(p.id) FROM page AS p)
    ) THEN (SELECT min(p.id)::text FROM page AS p) ELSE NULL END
  ) INTO v_result FROM state AS s;
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cdb_mark_activity_read(p_actor TEXT, p_through TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_through BIGINT;
  v_result BIGINT;
BEGIN
  IF p_actor IS NULL OR p_actor NOT IN ('partner_a', 'partner_b') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_ACTOR';
  END IF;
  IF p_through IS NULL OR p_through !~ '^[0-9]{1,19}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_CURSOR';
  END IF;
  IF p_through::numeric > 9223372036854775807::numeric THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_CURSOR';
  END IF;
  SELECT LEAST(p_through::bigint, COALESCE(max(a.id), 0)) INTO v_through FROM public.board_activity AS a;
  INSERT INTO public.board_activity_read AS r (partner_id, last_read) VALUES (p_actor, v_through)
    ON CONFLICT (partner_id) DO UPDATE SET last_read = GREATEST(r.last_read, EXCLUDED.last_read)
    RETURNING last_read INTO v_result;
  RETURN v_result::text;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cdb_claim_push(p_limit INTEGER DEFAULT 10)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
AS $function$
DECLARE
  v_limit INTEGER := LEAST(50, GREATEST(1, COALESCE(p_limit, 10)));
  v_now TIMESTAMPTZ := clock_timestamp();
  v_result JSONB;
BEGIN
  -- A worker can die during its eighth lease. Expiry must still make that job terminal.
  WITH exhausted AS (
    SELECT j.id FROM public.board_push_jobs AS j
    WHERE j.delivered_at IS NULL AND j.failed_at IS NULL AND j.attempts >= 8
      AND (j.leased_until IS NULL OR j.leased_until <= v_now)
    ORDER BY j.next_attempt_at, j.id LIMIT v_limit FOR UPDATE SKIP LOCKED
  )
  UPDATE public.board_push_jobs AS j SET failed_at = v_now, leased_until = NULL,
    last_error = COALESCE(j.last_error, 'Push attempt limit reached')
    FROM exhausted AS e WHERE j.id = e.id;

  WITH due AS (
    SELECT j.id FROM public.board_push_jobs AS j
    WHERE j.delivered_at IS NULL AND j.failed_at IS NULL AND j.attempts < 8
      AND j.next_attempt_at <= v_now AND (j.leased_until IS NULL OR j.leased_until <= v_now)
    ORDER BY j.next_attempt_at, j.id LIMIT v_limit FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE public.board_push_jobs AS j SET attempts = j.attempts + 1,
      leased_until = v_now + INTERVAL '45 seconds'
    FROM due AS d WHERE j.id = d.id
    RETURNING j.id, j.attempts, j.subscription_id, j.event_id, j.next_attempt_at
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', c.id::text, 'attempts', c.attempts, 'endpoint', s.endpoint,
    'keys', s.keys, 'event_id', c.event_id::text, 'action', a.action
  ) ORDER BY c.next_attempt_at, c.id), '[]'::jsonb) INTO v_result
  FROM claimed AS c JOIN public.board_push_subscriptions AS s ON s.id = c.subscription_id
    JOIN public.board_activity AS a ON a.id = c.event_id;
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cdb_finish_push(p_job_id UUID, p_result TEXT, p_error TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_job public.board_push_jobs%ROWTYPE;
  v_now TIMESTAMPTZ := clock_timestamp();
BEGIN
  IF p_result IS NULL OR p_result NOT IN ('delivered', 'expired', 'retry') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CDB_INVALID_PUSH_RESULT';
  END IF;
  IF p_result = 'expired' THEN
    -- Lock the subscription before its cascaded jobs, so simultaneous expired
    -- results for different jobs on the same endpoint cannot deadlock each other.
    DELETE FROM public.board_push_subscriptions AS s USING public.board_push_jobs AS j
      WHERE j.id = p_job_id AND s.id = j.subscription_id
        AND j.delivered_at IS NULL AND j.failed_at IS NULL AND j.leased_until IS NOT NULL;
    RETURN;
  END IF;
  SELECT j.* INTO v_job FROM public.board_push_jobs AS j WHERE j.id = p_job_id FOR UPDATE;
  IF NOT FOUND OR v_job.delivered_at IS NOT NULL OR v_job.failed_at IS NOT NULL OR v_job.leased_until IS NULL THEN
    RETURN;
  END IF;
  IF p_result = 'delivered' THEN
    UPDATE public.board_push_jobs SET delivered_at = v_now, leased_until = NULL, last_error = NULL
      WHERE id = p_job_id;
  ELSIF v_job.attempts >= 8 THEN
    UPDATE public.board_push_jobs SET failed_at = v_now, leased_until = NULL, last_error = left(p_error, 1000)
      WHERE id = p_job_id;
  ELSE
    UPDATE public.board_push_jobs SET leased_until = NULL, last_error = left(p_error, 1000),
      next_attempt_at = v_now + make_interval(secs => LEAST(3600, 30 * power(2, GREATEST(0, v_job.attempts - 1)))::double precision)
      WHERE id = p_job_id;
  END IF;
END;
$function$;

-- Existing and new protected tables remain inaccessible to browser/database public roles.
ALTER TABLE public.board_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_activity_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_activity_read ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_push_jobs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.partners, public.theme_settings, public.dates, public.date_stages,
  public.date_event_logs, public.date_ratings, public.scrapbook_pages, public.random_events_bank,
  public.board_activity, public.board_activity_requests, public.board_activity_read,
  public.board_push_subscriptions, public.board_push_jobs FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.partners, public.theme_settings, public.dates, public.date_stages,
  public.date_event_logs, public.date_ratings, public.scrapbook_pages, public.random_events_bank,
  public.board_activity, public.board_activity_requests, public.board_activity_read,
  public.board_push_subscriptions, public.board_push_jobs TO service_role;
REVOKE ALL ON SEQUENCE public.board_activity_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.board_activity_id_seq TO service_role;

REVOKE ALL ON FUNCTION public.cdb_apply_changes(JSONB, JSONB, UUID),
  public.cdb_activity_page(TEXT, TEXT, TEXT, INTEGER), public.cdb_mark_activity_read(TEXT, TEXT),
  public.cdb_claim_push(INTEGER), public.cdb_finish_push(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cdb_apply_changes(JSONB, JSONB, UUID),
  public.cdb_activity_page(TEXT, TEXT, TEXT, INTEGER), public.cdb_mark_activity_read(TEXT, TEXT),
  public.cdb_claim_push(INTEGER), public.cdb_finish_push(UUID, TEXT, TEXT) TO service_role;
