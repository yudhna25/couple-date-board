-- Couple Date & Memory Board Initial Schema
-- Migration: 20261107000000_init_couple_board.sql

-- 1. Partners Table (fixed 2-partner couple)
CREATE TABLE IF NOT EXISTS partners (
  id TEXT PRIMARY KEY CHECK (id IN ('partner_a', 'partner_b')),
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  avatar_url TEXT NOT NULL DEFAULT '',
  catchphrase TEXT NOT NULL DEFAULT '',
  pin_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Dates Table (Public & Secret Dates)
CREATE TABLE IF NOT EXISTS dates (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  visibility TEXT NOT NULL CHECK (visibility IN ('public', 'secret')),
  reveal_at TIMESTAMPTZ,
  vibe TEXT CHECK (vibe IN ('serious', 'relax', 'chill', 'cocktail', 'travel', 'spicy_30')),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'active', 'pending_rating', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 3. Date Stages Table (Multi-stage itinerary)
CREATE TABLE IF NOT EXISTS date_stages (
  id TEXT PRIMARY KEY,
  date_id TEXT NOT NULL REFERENCES dates(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  title TEXT NOT NULL,
  vibe TEXT NOT NULL CHECK (vibe IN ('food', 'move', 'main', 'chill', 'surprise')),
  location_name TEXT NOT NULL DEFAULT '',
  map_url TEXT,
  dresscode TEXT,
  description TEXT,
  todos JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 4. Random Events Bank (Intimacy-matched challenges)
CREATE TABLE IF NOT EXISTS random_events_bank (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('serious', 'relax', 'chill', 'cocktail', 'travel', 'spicy_30')),
  type TEXT NOT NULL CHECK (type IN ('selfie', 'question', 'challenge')),
  prompt_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 5. Date Event Logs (Completed/drawn events during dates)
CREATE TABLE IF NOT EXISTS date_event_logs (
  id TEXT PRIMARY KEY,
  date_id TEXT NOT NULL REFERENCES dates(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL REFERENCES random_events_bank(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('selfie', 'question', 'challenge')),
  prompt_text TEXT NOT NULL,
  media_url TEXT,
  answer_text TEXT,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 6. Date Ratings Table (Post-date dual rating with mandatory low-score reason)
CREATE TABLE IF NOT EXISTS date_ratings (
  id TEXT PRIMARY KEY,
  date_id TEXT NOT NULL REFERENCES dates(id) ON DELETE CASCADE,
  partner_id TEXT NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  score NUMERIC(3, 1) NOT NULL CHECK (score >= 1.0 AND score <= 10.0),
  comment TEXT NOT NULL DEFAULT '',
  low_score_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT date_ratings_date_partner_unique UNIQUE (date_id, partner_id)
);

-- 7. Theme Settings Table (Theme & Style Studio preferences)
CREATE TABLE IF NOT EXISTS theme_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  palette_preset TEXT NOT NULL DEFAULT 'warm_sun' CHECK (palette_preset IN ('warm_sun', 'romantic_rose', 'midnight_cocktail', 'ocean_breeze', 'custom')),
  custom_vars JSONB NOT NULL DEFAULT '{}'::jsonb,
  mascot_pack TEXT NOT NULL DEFAULT 'elements' CHECK (mascot_pack IN ('elements', 'pets', 'tarot')),
  ribbon_text TEXT NOT NULL DEFAULT 'ANH ♥ EM  ✦  OUR DATE BOARD',
  font_pair TEXT NOT NULL DEFAULT 'playful' CHECK (font_pair IN ('playful', 'editorial', 'rounded')),
  apply_scope TEXT NOT NULL DEFAULT 'both' CHECK (apply_scope IN ('self', 'both')),
  low_score_threshold NUMERIC(3, 1) NOT NULL DEFAULT 6.0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_dates_status ON dates(status);
CREATE INDEX IF NOT EXISTS idx_dates_creator_id ON dates(creator_id);
CREATE INDEX IF NOT EXISTS idx_dates_created_at ON dates(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_date_stages_date_order ON date_stages(date_id, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_date_stages_start_at ON date_stages(start_at ASC);
CREATE INDEX IF NOT EXISTS idx_random_events_bank_level ON random_events_bank(level);
CREATE INDEX IF NOT EXISTS idx_date_event_logs_date_id ON date_event_logs(date_id);
CREATE INDEX IF NOT EXISTS idx_date_ratings_date_id ON date_ratings(date_id);
