// Builds supabase/setup.sql: both migrations plus the board's current content from src/lib/seed-data.ts.
// Paste the output into the Supabase SQL editor once. Run with: node scripts/build-setup-sql.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');

// Node 22.6+ strips TypeScript types on import.
const seed = await import(pathToFileURL(join(root, 'src/lib/seed-data.ts')).href);

const q = (v) =>
  v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
const j = (v) => `${q(JSON.stringify(v ?? []))}::jsonb`;

const lines = [];
const migrationsDir = join(root, 'supabase/migrations');
for (const f of readdirSync(migrationsDir).sort()) {
  lines.push(`-- ===== ${f} =====`, readFileSync(join(migrationsDir, f), 'utf8'), '');
}

lines.push('-- ===== Board content (generated from src/lib/seed-data.ts) =====');
lines.push(`INSERT INTO partners (id, display_name, email, avatar_url, catchphrase, gender) VALUES
  ('partner_a', 'Anh', 'anh@couple.vn', '', 'Hôm nay muốn đi đâu nào em ơi? ✨', 'male'),
  ('partner_b', 'Bé', 'em@couple.vn', '', 'Đang thèm ăn đồ ngon và đi chơi đây! 🌸', 'female')
ON CONFLICT (id) DO NOTHING;`);

for (const d of seed.SEED_DATES) {
  lines.push(
    `INSERT INTO dates (id, creator_id, title, visibility, reveal_at, vibe, status, created_at) VALUES (${[
      d.id, d.creatorId, d.title, d.visibility, d.revealAt, d.vibe, d.status, d.createdAt,
    ].map(q).join(', ')}) ON CONFLICT (id) DO NOTHING;`
  );
  for (const s of d.stages) {
    lines.push(
      `INSERT INTO date_stages (id, date_id, sort_order, start_at, end_at, title, vibe, location_name, map_url, dresscode, description, todos) VALUES (${[
        s.id, s.dateId, s.sortOrder, s.startAt, s.endAt, s.title, s.vibe, s.locationName,
        s.mapUrl || null, s.dresscode || null, s.description || null,
      ].map(q).join(', ')}, ${j(s.todos)}) ON CONFLICT (id) DO NOTHING;`
    );
  }
}

for (const l of seed.SEED_EVENT_LOGS) {
  lines.push(
    `INSERT INTO date_event_logs (id, date_id, event_id, type, prompt_text, media_url, answer_text, completed_at) VALUES (${[
      l.id, l.dateId, l.eventId, l.type, l.promptText, l.mediaUrl ?? null, l.answerText ?? null, l.completedAt,
    ].map(q).join(', ')}) ON CONFLICT (id) DO NOTHING;`
  );
}

for (const r of seed.SEED_RATINGS) {
  lines.push(
    `INSERT INTO date_ratings (id, date_id, partner_id, score, comment, low_score_reason, created_at) VALUES (${[
      r.id, r.dateId, r.partnerId, r.score, r.comment, r.lowScoreReason, r.createdAt,
    ].map(q).join(', ')}) ON CONFLICT (id) DO NOTHING;`
  );
}

const t = seed.SEED_THEME;
lines.push(
  `INSERT INTO theme_settings (id, palette_preset, custom_vars, mascot_pack, ribbon_text, font_pair, apply_scope, low_score_threshold) VALUES ('global', ${[
    t.palettePreset,
  ].map(q).join(', ')}, ${j(t.customVars || {})}, ${[t.mascotPack, t.ribbonText, t.fontPair, t.applyScope, t.lowScoreThreshold]
    .map(q)
    .join(', ')}) ON CONFLICT (id) DO NOTHING;`
);

writeFileSync(join(root, 'supabase/setup.sql'), lines.join('\n') + '\n');
console.log('wrote supabase/setup.sql');
