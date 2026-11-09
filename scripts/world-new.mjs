// Dùng: npm run world:new -- <id>   (ví dụ: npm run world:new -- neon-noir)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  insertRegistryEntry, insertSkinImport, renderTemplate, validateWorldId,
} from './world-scaffold.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const worldsDir = join(root, 'src', 'worlds');
const id = process.argv[2];

const existing = readdirSync(worldsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory()).map((entry) => entry.name);
const error = validateWorldId(id, existing);
if (error) {
  console.error(error);
  process.exit(1);
}

const MASCOT_KEYS = ['greet', 'love', 'shy', 'sulk', 'hug', 'selfie', 'cheers', 'adventure', 'boy', 'girl', 'boyFace', 'girlFace'];
const FILES = [
  ['world.ts.tpl', 'world.ts'],
  ['skin.css.tpl', 'skin.css'],
  ['ui.tsx.tpl', 'ui.tsx'],
  ['icons.tsx.tpl', 'icons.tsx'],
  ['bow.tsx.tpl', 'bow.tsx'],
];

try {
  // Đọc và tính toán hết trước khi ghi, để lỗi marker không để lại nửa chừng.
  const registry = [
    [join(worldsDir, 'index.ts'), (src) => insertRegistryEntry(src, id, 'world')],
    [join(worldsDir, 'ui.tsx'), (src) => insertRegistryEntry(src, id, 'ui')],
    [join(worldsDir, 'skins.css'), (src) => insertSkinImport(src, id)],
  ].map(([file, edit]) => [file, edit(readFileSync(file, 'utf8'))]);

  const packDir = join(worldsDir, id);
  mkdirSync(packDir, { recursive: true });
  for (const [tpl, out] of FILES) {
    const text = readFileSync(join(root, 'scripts', 'world-template', tpl), 'utf8');
    writeFileSync(join(packDir, out), renderTemplate(text, id));
  }

  const charsDir = join(root, 'public', 'chars', 'worlds', id);
  mkdirSync(charsDir, { recursive: true });
  const readme = [
    `# Mascot của world "${id}"`,
    '',
    'Cần đủ 12 file .webp (nền trong suốt, vuông, 512x512) trong thư mục này:',
    '',
    ...MASCOT_KEYS.map((key) => `- ${key}.webp`),
    '',
    'Chưa có đủ ảnh thì test tests/world-packs.test.ts sẽ báo thiếu mascot.',
    '',
  ].join('\n');
  writeFileSync(join(charsDir, 'README.md'), readme);

  for (const [file, text] of registry) writeFileSync(file, text);

  console.log(`Đã tạo world "${id}":`);
  console.log(`  src/worlds/${id}/  (world.ts, skin.css, ui.tsx, icons.tsx, bow.tsx)`);
  console.log(`  public/chars/worlds/${id}/README.md`);
  console.log('  Đã đăng ký trong src/worlds/index.ts, src/worlds/ui.tsx, src/worlds/skins.css');
  console.log('');
  console.log('Bước tiếp theo:');
  console.log(`  1. Sửa src/worlds/${id}/world.ts (tên, màu, font có subset tiếng Việt) và skin.css.`);
  console.log(`  2. Thêm đủ 12 ảnh mascot vào public/chars/worlds/${id}/ (xem README.md trong đó).`);
  console.log('  3. Chạy migration supabase/migrations/20261109120000_open_art_style.sql nếu chưa chạy.');
  console.log('  4. Kiểm tra: npx vitest run tests/world-packs.test.ts');
  console.log('  5. Xem hướng dẫn đầy đủ: docs/art-worlds/them-style-moi.md');
} catch (err) {
  console.error(`Không tạo được world "${id}": ${err instanceof Error ? err.message : String(err)}`);
  console.error("Kiểm tra các marker // @world-imports, // @world-list, /* @world-skins */ và xem lại git status.");
  process.exit(1);
}
