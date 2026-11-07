-- Make the schema match what the app stores, and lock tables to the server.
-- Migration: 20261108000000_persist_board.sql

-- Low-score notes can be marked "talked it through".
ALTER TABLE date_ratings ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

-- Event logs also hold retro photos and custom moments that are not in the challenge bank.
ALTER TABLE date_event_logs DROP CONSTRAINT IF EXISTS date_event_logs_event_id_fkey;

-- Only the server (service-role key) touches these tables. RLS on with no policies
-- means the public anon key can read or write nothing.
ALTER TABLE partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE date_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE random_events_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE date_event_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE date_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE theme_settings ENABLE ROW LEVEL SECURITY;
