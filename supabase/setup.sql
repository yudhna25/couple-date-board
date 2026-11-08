-- ===== 20261107000000_init_couple_board.sql =====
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


-- ===== 20261108000000_persist_board.sql =====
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


-- ===== 20261108100000_profiles_scrapbook.sql =====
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


-- ===== 20261108200000_undo_delete.sql =====
-- Undo delete: a deleted date stays restorable for 5 minutes before it is removed for good.
ALTER TABLE dates ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE dates ADD COLUMN IF NOT EXISTS deleted_by text CHECK (deleted_by IN ('partner_a', 'partner_b'));
CREATE INDEX IF NOT EXISTS dates_deleted_at_idx ON dates (deleted_at) WHERE deleted_at IS NOT NULL;


-- ===== Board content (generated from src/lib/seed-data.ts) =====
INSERT INTO partners (id, display_name, email, avatar_url, catchphrase, gender) VALUES
  ('partner_a', 'Anh', 'anh@couple.vn', '', 'Hôm nay muốn đi đâu nào em ơi? ✨', 'male'),
  ('partner_b', 'Bé', 'em@couple.vn', '', 'Đang thèm ăn đồ ngon và đi chơi đây! 🌸', 'female')
ON CONFLICT (id) DO NOTHING;
INSERT INTO dates (id, creator_id, title, visibility, reveal_at, vibe, status, created_at) VALUES ('date-1794065829781', 'partner_a', 'Chủ Nhật tui iu #1', 'public', NULL, 'relax', 'scheduled', '2026-11-07T15:37:09.782Z') ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-1', 'date-1794065829781', 0, '2026-11-08T07:00:00+07:00', '2026-11-08T08:00:00+07:00', 'Đón em và đi thôiii', 'main', 'Bcons Greenview', NULL, 'Trắng / đen', NULL, '[{"id":"todo-0-0","text":"Chuẩn bị một tâm hồn thật cute và xinh gái để bắt đầu một ngày vui nhé","doneByA":false,"doneByB":false}]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-2', 'date-1794065829781', 1, '2026-11-08T08:15:00+07:00', '2026-11-08T11:45:00+07:00', 'Tham quan bảo tàng', 'main', 'Bảo tàng chứng tích chiến tranh', 'https://www.google.com/maps/place/B%E1%BA%A3o+t%C3%A0ng+Ch%E1%BB%A9ng+t%C3%ADch+Chi%E1%BA%BFn+tranh/@10.7795106,106.6920916,17z/data=!3m1!4b1!4m6!3m5!1s0x31752f30a23708cf:0x7cd94adf2b1474aa!8m2!3d10.7795106!4d106.6920916!16s%2Fm%2F02pt71k?entry=ttu&g_ep=EgoyMDI2MTEwMy4wIKXMDSoASAFQAw%3D%3D', NULL, NULL, '[{"id":"todo-1-0","text":"Đồ ăn, nước uống đầy đủ và tham quan thoiii","doneByA":false,"doneByB":false}]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-3', 'date-1794065829781', 2, '2026-11-08T12:00:00+07:00', '2026-11-08T13:30:00+07:00', 'Ăn trưaaaa', 'food', 'Beefsteak', 'https://maps.app.goo.gl/GVAcT5tg7rnq6ErY6', NULL, NULL, '[]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-4', 'date-1794065829781', 3, '2026-11-08T13:45:00+07:00', '2026-11-08T15:15:00+07:00', 'Vì sẽ là một ngày dài nên nghỉ trưa là điều cần thiết', 'chill', 'Chidori', 'https://maps.app.goo.gl/yNdyBZwAGpqR5UTy9', NULL, NULL, '[]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-5', 'date-1794065829781', 4, '2026-11-08T15:30:00+07:00', '2026-11-08T19:00:00+07:00', 'Xem phim và đi dạo Vincom Đồng Khởi', 'main', 'CGV Vincom Đồng Khởi', 'https://maps.app.goo.gl/UkArNkS4fXkBt8YF9', NULL, NULL, '[{"id":"todo-4-0","text":"Đặt vé xem phim lúc ăn trưa nhé","doneByA":false,"doneByB":false}]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-6', 'date-1794065829781', 5, '2026-11-08T19:15:00+07:00', '2026-11-08T20:45:00+07:00', 'Ăn tối', 'food', 'Texas Chicken', 'https://maps.app.goo.gl/tcuA1NGntGWmoBmo9', NULL, NULL, '[]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-7', 'date-1794065829781', 6, '2026-11-08T21:00:00+07:00', '2026-11-08T22:00:00+07:00', 'Tráng miệng bằng kem cá', 'food', 'Nhớ chỗ và biết đường là đủ ahihi', NULL, NULL, NULL, '[]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-8', 'date-1794065829781', 7, '2026-11-08T22:10:00+07:00', '2026-11-09T00:00:00+07:00', 'Đi dạooo', 'chill', 'Công viên Sala hoặc Chợ Bến Thành', NULL, NULL, NULL, '[]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('date-1794065829781-st-9', 'date-1794065829781', 8, '2026-11-09T00:15:00+07:00', '2026-11-09T01:45:00+07:00', 'Vìa nhà thui', 'move', 'T-T', NULL, NULL, NULL, '[]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO dates (id, creator_id, title, visibility, reveal_at, vibe, status, created_at) VALUES ('date-mem-1', 'partner_b', 'Đêm Cocktail & Phim Ngoài Trời', 'public', NULL, 'cocktail', 'archived', '2026-10-18T10:00:00+07:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES ('st-mem-1', 'date-mem-1', 0, '2026-10-24T18:30:00+07:00', '2026-10-24T21:30:00+07:00', 'Rạp chiếu phim sân thượng & Tapas', 'main', 'Rooftop Cinema Thảo Điền', NULL, 'Retro Vintage', 'Xem bộ phim kinh điển About Time dưới bầu trời sao.', '[]'::jsonb) ON CONFLICT (id) DO NOTHING;
INSERT INTO date_event_logs (id, date_id, event_id, type, prompt_text, media_url, answer_text, completed_at) VALUES ('log-mem-1', 'date-mem-1', 'ev-cok-01', 'question', 'Nếu vị tình yêu của hai đứa là một ly cocktail, nó sẽ mang hương vị gì?', NULL, 'Vị chanh dây chua ngọt đầu môi nhưng hậu vị rượu rum ấm nồng kéo dài mãi!', '2026-10-24T19:45:00+07:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO date_event_logs (id, date_id, event_id, type, prompt_text, media_url, answer_text, completed_at) VALUES ('log-mem-2', 'date-mem-1', 'ev-cok-03', 'challenge', 'Chạm nhẹ đầu mũi vào nhau trong 10 giây và mỉm cười.', NULL, 'Đã hoàn thành thử thách! (+1 Kỷ niệm)', '2026-10-24T20:20:00+07:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO date_ratings (id, date_id, partner_id, score, comment, low_score_reason, created_at) VALUES ('rat-mem-a', 'date-mem-1', 'partner_a', 9, 'Phim siêu cảm động, nắm tay em suốt buổi chiếu thích lắm!', NULL, '2026-10-24T22:30:00+07:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO date_ratings (id, date_id, partner_id, score, comment, low_score_reason, created_at) VALUES ('rat-mem-b', 'date-mem-1', 'partner_b', 5.5, 'Không gian đẹp nhưng lúc về hơi mệt vì kẹt xe và gió lạnh.', 'Sân thượng tối gió hơi lạnh mà tụi mình quên mang áo khoác, lần sau nhớ dặn nhau mang áo ấm nha!', '2026-10-24T22:35:00+07:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO theme_settings (id, palette_preset, custom_vars, mascot_pack, ribbon_text, font_pair, apply_scope, low_score_threshold) VALUES ('global', 'romantic_rose', '{}'::jsonb, 'elements', 'minthuw ♥ jue  ✦  OUR DATE BOARD', 'editorial', 'both', 6) ON CONFLICT (id) DO NOTHING;
