// Hàm thuần cho `npm run world:new` (không đụng tới ổ đĩa, để test được).

const ID_PATTERN = /^[a-z][a-z0-9-]{1,31}$/;

/** Trả về thông báo lỗi tiếng Việt, hoặc null nếu id hợp lệ. */
export function validateWorldId(id, existing) {
  if (typeof id !== 'string' || !id) return 'Thiếu id. Cách dùng: npm run world:new -- <id>';
  if (!ID_PATTERN.test(id)) {
    return `Id "${id}" không hợp lệ: dùng chữ thường a-z, số và dấu gạch ngang, bắt đầu bằng chữ cái, dài 2-32 ký tự (ví dụ neon-noir).`;
  }
  if (id.includes('--') || id.endsWith('-')) return `Id "${id}" không hợp lệ: không dùng hai dấu gạch ngang liền nhau và không kết thúc bằng dấu gạch ngang.`;
  if (existing.includes(id)) return `Style "${id}" đã tồn tại trong src/worlds.`;
  return null;
}

/** neon-noir -> neonNoir */
export function toCamel(id) {
  return id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
}

/** neon-noir -> Neon Noir */
export function toLabel(id) {
  return id.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

/** Thay các chỗ giữ chỗ __ID__, __LABEL__, __CAMEL__ trong template. */
export function renderTemplate(text, id) {
  return text
    .replaceAll('__ID__', id)
    .replaceAll('__LABEL__', toLabel(id))
    .replaceAll('__CAMEL__', toCamel(id));
}

function insertBefore(source, marker, line) {
  const at = source.indexOf(marker);
  if (at === -1) throw new Error(`Thiếu marker ${marker}`);
  const lineStart = source.lastIndexOf('\n', at) + 1;
  const indent = source.slice(lineStart, at);
  return `${source.slice(0, lineStart)}${indent}${line}\n${source.slice(lineStart)}`;
}

/**
 * Thêm một pack vào registry.
 * 'world' -> src/worlds/index.ts (import + phần tử WORLD_PACKS)
 * 'ui'    -> src/worlds/ui.tsx (import + mục WORLD_UI)
 */
export function insertRegistryEntry(source, id, kind) {
  const camel = toCamel(id);
  let importLine;
  let listLine;
  if (kind === 'world') {
    importLine = `import { ${camel}World } from './${id}/world';`;
    listLine = `${camel}World,`;
  } else if (kind === 'ui') {
    importLine = `import ${camel}Ui from './${id}/ui';`;
    const key = id.includes('-') ? `'${id}'` : id;
    listLine = `${key}: ${camel}Ui,`;
  } else {
    throw new Error(`kind không hợp lệ: ${kind}`);
  }
  if (source.includes(importLine)) throw new Error(`"${id}" đã có trong registry (${kind}).`);
  let next = insertBefore(source, '// @world-imports', importLine);
  next = insertBefore(next, '// @world-list', listLine);
  return next;
}

/** Thêm `@import './<id>/skin.css';` phía trên marker. */
export function insertSkinImport(source, id) {
  const line = `@import './${id}/skin.css';`;
  if (source.includes(line)) throw new Error(`"${id}" đã có trong skins.css.`);
  return insertBefore(source, '/* @world-skins */', line);
}
