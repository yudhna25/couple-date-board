-- Profiles get pet names and a gender (drives the mascot); memories become scrapbook pages.
-- Migration: 20261108100000_profiles_scrapbook.sql

ALTER TABLE partners ADD COLUMN IF NOT EXISTS nicknames JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IN ('female', 'male', 'other'));

-- New default names; only rows still on the old defaults are touched.
UPDATE partners SET display_name = 'Anh', gender = COALESCE(gender, 'male')
  WHERE id = 'partner_a' AND display_name = 'Anh Yêu';
UPDATE partners SET display_name = 'Bé', gender = COALESCE(gender, 'female')
  WHERE id = 'partner_b' AND display_name = 'Em Yêu';
-- The old placeholder avatar paths never existed; empty means "use the mascot".
UPDATE partners SET avatar_url = '' WHERE avatar_url LIKE '/chars/%.svg';

CREATE TABLE IF NOT EXISTS scrapbook_pages (
  date_id TEXT PRIMARY KEY REFERENCES dates(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE scrapbook_pages ENABLE ROW LEVEL SECURITY;
