// Pure helpers for scripts/add-panel-set.mjs (no filesystem or sharp side effects).

export const SHOT_TYPES = /** @type {const} */ (['wide', 'insert', 'close', 'tall']);
export const STAGE_VIBES = /** @type {const} */ (['food', 'move', 'main', 'chill', 'surprise']);
export const DATE_VIBES = /** @type {const} */ ([
  'serious',
  'relax',
  'chill',
  'cocktail',
  'travel',
  'spicy_30',
]);

export const SHOT_SPECS = /** @type {const} */ ({
  wide: { w: 1536, h: 1024, focus: [0.6, 0.7], safe: [0, 0, 0.4, 0.35] },
  insert: { w: 1024, h: 1024, focus: [0.5, 0.5], safe: [0, 0, 0.4, 0.3] },
  close: { w: 1024, h: 1024, focus: [0.65, 0.45], safe: [0, 0, 0.3, 1] },
  tall: { w: 1024, h: 1536, focus: [0.5, 0.35], safe: [0, 0.66, 1, 0.34] },
});

export const EMPTY_MANIFEST = { version: 1, sets: [] };
export const ROMANCE_SET_ID = 'romance';
export const ROMANCE_DATE_VIBES = /** @type {const} */ (['spicy_30']);
export const STYLE_MAX_SIDE = 768;
export const STYLE_MIN_EDGE_PCT = 10;
export const STYLE_MAX_SMOOTH_MID_PCT = 8;

const SET_ID_RE = /^[a-z][a-z0-9-]{1,39}$/;
const SHOT_PREFIX_RE = /^(wide|insert|close|tall)-/i;
const SHOT_FILE_RE = /^(wide|insert|close|tall)-([a-zA-Z0-9_-]+)\.(png|jpe?g|webp)$/i;

/**
 * Normalizes a Vietnamese keyword the same way the storyboard does:
 * lowercase, strip Vietnamese diacritics, and convert đ -> d.
 * @param {string} text
 * @returns {string}
 */
export function normalizeKeyword(text) {
  return String(text ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits (if string), normalizes, drops empties, and deduplicates preserving order.
 * @param {string | string[] | undefined | null} input
 * @returns {string[]}
 */
export function normalizeKeywords(input) {
  const parts = Array.isArray(input)
    ? input.flatMap((item) => String(item).split(','))
    : typeof input === 'string'
      ? input.split(',')
      : [];
  const out = [];
  const seen = new Set();
  for (const raw of parts) {
    const kw = normalizeKeyword(raw);
    if (!kw || seen.has(kw)) continue;
    seen.add(kw);
    out.push(kw);
  }
  return out;
}

/**
 * Validates a kebab-case panel set id. Returns an error message or null when valid.
 * @param {unknown} id
 * @returns {string | null}
 */
export function validateSetId(id) {
  if (typeof id !== 'string' || !id) return 'Thiếu --id cho bộ tranh (ví dụ: --id beach).';
  if (!SET_ID_RE.test(id) || id.includes('--') || id.endsWith('-')) {
    return `Id "${id}" không hợp lệ: chỉ dùng chữ thường a-z, số và dấu "-" đơn, bắt đầu bằng chữ cái (2-40 ký tự).`;
  }
  return null;
}

/**
 * Parses a shot filename (`wide-*`, `insert-*`, `close-*`, `tall-*`).
 * Returns null for non-shot files (e.g. meta.json), or throws on invalid shot extensions.
 * @param {string} filename
 * @returns {{ shot: 'wide' | 'insert' | 'close' | 'tall'; stem: string; outFile: string } | null}
 */
export function parseShotFilename(filename) {
  if (!SHOT_PREFIX_RE.test(filename)) return null;
  const match = SHOT_FILE_RE.exec(filename);
  if (!match) {
    if (/\.(png|jpe?g|webp)$/i.test(filename)) {
      throw new Error(
        `Tên file "${filename}" phải dùng ký tự ASCII không dấu (chỉ a-z, 0-9, -, _; ví dụ: wide-bai-bien.png).`
      );
    }
    throw new Error(
      `File "${filename}" sai định dạng: cần tên ASCII dạng <wide|insert|close|tall>-<ten-khong-dau>.(png|jpg|jpeg|webp) (ví dụ: wide-bai-bien.png).`
    );
  }
  const shot = /** @type {'wide' | 'insert' | 'close' | 'tall'} */ (match[1].toLowerCase());
  const stem = match[2];
  return { shot, stem, outFile: `${shot}-${stem}.webp` };
}

/**
 * Rejects output-name collisions within a batch (e.g. wide-1.png + wide-1.jpg, case-only variants)
 * and case-insensitive collisions against differently-cased manifest or disk entries.
 * @param {Array<{ filename: string; shot: string; outFile: string }>} shotFiles
 * @param {any} existingSet
 * @param {string[]} [existingOutputFiles]
 */
export function detectShotCollisions(shotFiles, existingSet, existingOutputFiles = []) {
  /** @type {Map<string, { filename: string; outFile: string }>} */
  const seenOut = new Map();
  for (const item of shotFiles) {
    const key = item.outFile.toLowerCase();
    const prev = seenOut.get(key);
    if (prev) {
      if (prev.outFile === item.outFile) {
        throw new Error(
          `Trùng tên file xuất "${item.outFile}" giữa "${prev.filename}" và "${item.filename}".`
        );
      }
      throw new Error(
        `Trùng tên file xuất khác hoa/thường: "${prev.outFile}" (${prev.filename}) và "${item.outFile}" (${item.filename}).`
      );
    }
    seenOut.set(key, { filename: item.filename, outFile: item.outFile });
  }

  /** @type {Map<string, string>} */
  const existingByLower = new Map();
  if (existingSet && existingSet.shots) {
    for (const shotType of SHOT_TYPES) {
      const list = Array.isArray(existingSet.shots[shotType]) ? existingSet.shots[shotType] : [];
      for (const entry of list) {
        if (!entry || typeof entry.src !== 'string') continue;
        const base = entry.src.includes('/') ? entry.src.slice(entry.src.lastIndexOf('/') + 1) : entry.src;
        existingByLower.set(base.toLowerCase(), entry.src);
      }
    }
  }

  /** @type {Map<string, string>} */
  const diskByLower = new Map();
  for (const file of existingOutputFiles) {
    if (typeof file === 'string') diskByLower.set(file.toLowerCase(), file);
  }

  for (const item of shotFiles) {
    const lower = item.outFile.toLowerCase();
    const existingSrc = existingByLower.get(lower);
    if (existingSrc) {
      const existingBase = existingSrc.includes('/')
        ? existingSrc.slice(existingSrc.lastIndexOf('/') + 1)
        : existingSrc;
      if (existingBase !== item.outFile) {
        throw new Error(
          `Ảnh "${item.filename}" (${item.outFile}) trùng khác hoa/thường với mục đã có "${existingSrc}".`
        );
      }
    }

    const diskFile = diskByLower.get(lower);
    if (diskFile && diskFile !== item.outFile) {
      throw new Error(
        `Ảnh "${item.filename}" (${item.outFile}) trùng khác hoa/thường với file đã tồn tại "${diskFile}".`
      );
    }
  }
}

/**
 * Prevents overriding or clearing the `romance` set's mandatory `["spicy_30"]` date gate.
 * @param {string} id
 * @param {string[] | null | undefined} dateVibes
 * @param {string} [sourceLabel]
 */
export function assertRomanceDateVibes(id, dateVibes, sourceLabel = '--date-vibes') {
  if (id !== ROMANCE_SET_ID || dateVibes === undefined) return;
  const isValidRomanceGate =
    Array.isArray(dateVibes) && dateVibes.length === 1 && dateVibes[0] === 'spicy_30';
  if (!isValidRomanceGate) {
    throw new Error(
      `Bộ tranh "romance" bắt buộc giữ giới hạn ["spicy_30"]; không thể dùng ${sourceLabel} để gỡ bỏ hoặc đổi sang loại buổi hẹn khác.`
    );
  }
}

/**
 * Parses a comma-separated list flag and validates against an allow-list.
 * @param {string | string[] | undefined} raw
 * @param {readonly string[]} allowed
 * @param {string} flagName
 * @returns {string[]}
 */
export function parseVibeList(raw, allowed, flagName) {
  const parts = Array.isArray(raw)
    ? raw.flatMap((v) => String(v).split(','))
    : String(raw ?? '').split(',');
  const out = [];
  const seen = new Set();
  for (const part of parts) {
    const val = part.trim();
    if (!val) continue;
    if (!allowed.includes(val)) {
      throw new Error(
        `${flagName} không hợp lệ: "${val}". Giá trị hợp lệ: ${allowed.join(', ')}.`
      );
    }
    if (!seen.has(val)) {
      seen.add(val);
      out.push(val);
    }
  }
  return out;
}

/**
 * Parses CLI arguments for `scripts/add-panel-set.mjs`.
 * @param {string[]} argv
 */
export function parseCliArgs(argv) {
  /** @type {{
   *   help: boolean;
   *   folder: string | undefined;
   *   id: string | undefined;
   *   label: string | undefined;
   *   keywords: string[] | undefined;
   *   stageVibes: string[] | undefined;
   *   dateVibes: string[] | null | undefined;
   *   manifestPath: string | undefined;
   *   panelsDir: string | undefined;
   * }} */
  const parsed = {
    help: false,
    folder: undefined,
    id: undefined,
    label: undefined,
    keywords: undefined,
    stageVibes: undefined,
    dateVibes: undefined,
    manifestPath: undefined,
    panelsDir: undefined,
  };

  const keywordChunks = [];
  const stageVibeChunks = [];
  const dateVibeChunks = [];
  let sawDateVibes = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      parsed.help = true;
      continue;
    }
    if (!arg.startsWith('-')) {
      if (parsed.folder !== undefined) {
        throw new Error(`Thừa tham số vị trí "${arg}" (đã chọn thư mục "${parsed.folder}").`);
      }
      parsed.folder = arg;
      continue;
    }
    const eq = arg.indexOf('=');
    const flag = eq >= 0 ? arg.slice(0, eq) : arg;
    const readValue = () => {
      if (eq >= 0) return arg.slice(eq + 1);
      if (i + 1 >= argv.length) throw new Error(`Thiếu giá trị cho ${flag}.`);
      return argv[++i];
    };

    switch (flag) {
      case '--id':
        parsed.id = readValue().trim();
        break;
      case '--label':
        parsed.label = readValue().trim();
        break;
      case '--keywords':
        keywordChunks.push(readValue());
        break;
      case '--stage-vibes':
        stageVibeChunks.push(readValue());
        break;
      case '--date-vibes':
        sawDateVibes = true;
        dateVibeChunks.push(readValue());
        break;
      case '--manifest':
        parsed.manifestPath = readValue();
        break;
      case '--panels-dir':
        parsed.panelsDir = readValue();
        break;
      default:
        throw new Error(`Unknown option: ${flag}`);
    }
  }

  if (keywordChunks.length > 0) parsed.keywords = normalizeKeywords(keywordChunks);
  if (stageVibeChunks.length > 0) {
    parsed.stageVibes = parseVibeList(stageVibeChunks, STAGE_VIBES, '--stage-vibes');
  }
  if (sawDateVibes) {
    const joined = dateVibeChunks.join(',').trim().toLowerCase();
    if (joined === 'null' || joined === 'all' || joined === 'none' || joined === '') {
      parsed.dateVibes = null;
    } else {
      parsed.dateVibes = parseVibeList(dateVibeChunks, DATE_VIBES, '--date-vibes');
    }
  }

  return parsed;
}

/**
 * Validates `[x, y]` focus tuple in `[0, 1]`.
 * @param {unknown} value
 * @param {string} label
 * @returns {readonly [number, number]}
 */
function validateFocus(value, label) {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    !value.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1)
  ) {
    throw new Error(`Invalid focus in ${label}: cần mảng [x, y] với giá trị từ 0 đến 1.`);
  }
  return [Number(value[0]), Number(value[1])];
}

/**
 * Validates `[x, y, w, h]` safe rectangle inside `[0, 1]`.
 * @param {unknown} value
 * @param {string} label
 * @returns {readonly [number, number, number, number]}
 */
function validateSafe(value, label) {
  if (
    !Array.isArray(value) ||
    value.length !== 4 ||
    !value.every((n) => typeof n === 'number' && Number.isFinite(n))
  ) {
    throw new Error(`Invalid safe rect in ${label}: cần mảng [x, y, w, h] trong 0..1.`);
  }
  const [x, y, w, h] = value;
  const isEmptyMarker = x === 0 && y === 0 && w === 0 && h === 0;
  if (!isEmptyMarker && (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1 + 1e-6 || y + h > 1 + 1e-6)) {
    throw new Error(
      `Invalid safe rect in ${label}: [x, y, w, h] phải nằm gọn trong [0, 1] (x+w <= 1, y+h <= 1), hoặc [0, 0, 0, 0].`
    );
  }
  return [Number(x), Number(y), Number(w), Number(h)];
}

/**
 * Resolves `focus` and `safe` for a shot image from optional `meta.json` or shot defaults.
 * @param {'wide' | 'insert' | 'close' | 'tall'} shot
 * @param {string} sourceFilename
 * @param {string} outFilename
 * @param {Record<string, unknown> | null | undefined} metaJson
 */
export function resolveShotMeta(shot, sourceFilename, outFilename, metaJson) {
  const defaults = SHOT_SPECS[shot];
  const baseName = sourceFilename.replace(/\.[^.]+$/, '');
  const shotsSection =
    metaJson && typeof metaJson.shots === 'object' && metaJson.shots !== null
      ? /** @type {Record<string, unknown>} */ (metaJson.shots)
      : null;

  const entry = /** @type {{ focus?: unknown; safe?: unknown } | undefined} */ (
    shotsSection?.[sourceFilename] ??
      shotsSection?.[outFilename] ??
      shotsSection?.[baseName] ??
      metaJson?.[sourceFilename] ??
      metaJson?.[outFilename] ??
      metaJson?.[baseName]
  );

  const focus = entry?.focus !== undefined ? validateFocus(entry.focus, sourceFilename) : [...defaults.focus];
  const safe = entry?.safe !== undefined ? validateSafe(entry.safe, sourceFilename) : [...defaults.safe];
  return { focus, safe };
}

/**
 * Checks an RGBA raw buffer for full opacity and full-bleed edge variation.
 * Rejects any transparent pixel and rejects images whose 4 outer edges are all flat/bordered.
 * @param {{ data: Uint8Array; width: number; height: number }} raw
 * @returns {{ ok: true } | { ok: false; reason: string }}
 */
export function validateOpaqueAndFullBleed({ data, width, height }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    return { ok: false, reason: 'Kích thước ảnh không hợp lệ.' };
  }
  const expected = width * height * 4;
  if (data.length < expected) {
    return { ok: false, reason: 'Dữ liệu ảnh không khớp kích thước.' };
  }

  for (let i = 3; i < expected; i += 4) {
    if (data[i] < 250) {
      return { ok: false, reason: 'Ảnh có vùng trong suốt (opaque required).' };
    }
  }

  const band = Math.max(1, Math.min(2, Math.floor(Math.min(width, height) / 2)));
  const lumAt = (x, y) => {
    const p = (y * width + x) * 4;
    return 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
  };

  const rangeOf = (x0, y0, x1, y1) => {
    let min = 255;
    let max = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const l = lumAt(x, y);
        if (l < min) min = l;
        if (l > max) max = l;
      }
    }
    return max - min;
  };

  const edgeRanges = [
    rangeOf(0, 0, width, band),
    rangeOf(0, height - band, width, height),
    rangeOf(0, 0, band, height),
    rangeOf(width - band, 0, width, height),
  ];

  if (edgeRanges.every((r) => r < 20)) {
    return {
      ok: false,
      reason: 'Ảnh chưa tràn mép (full-bleed): cả 4 cạnh ngoài đều là màu trơn hoặc khung viền.',
    };
  }

  return { ok: true };
}

/**
 * Measures manga line-work (`edge%`) and smooth midtone (`smoothMid%`) ratios on a
 * 1-channel greyscale raster (matching the `stylemetric` reference implementation).
 * @param {{ data: Uint8Array; width: number; height: number }} gray
 */
export function measureMangaStyle({ data, width, height }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 5 || height < 5) {
    throw new Error('Ảnh quá nhỏ để kiểm tra phong cách manga (tối thiểu 5×5 px).');
  }
  if (data.length < width * height) {
    throw new Error('Dữ liệu greyscale không khớp kích thước ảnh.');
  }

  const L = (x, y) => data[y * width + x];
  let mid = 0;
  let smooth = 0;
  let black = 0;
  let white = 0;
  let edge = 0;
  let n = 0;

  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const v = L(x, y);
      n++;
      if (v < 50) {
        black++;
      } else if (v > 205) {
        white++;
      } else {
        mid++;
        let s = 0;
        let s2 = 0;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const u = L(x + dx, y + dy);
            s += u;
            s2 += u * u;
          }
        }
        const sd = Math.sqrt(Math.max(0, s2 / 25 - (s / 25) ** 2));
        if (sd < 9) smooth++;
      }
      const gx = L(x + 1, y) - L(x - 1, y);
      const gy = L(x, y + 1) - L(x, y - 1);
      if (Math.hypot(gx, gy) > 90) edge++;
    }
  }

  const pct = (k) => (n > 0 ? (100 * k) / n : 0);
  return {
    edgePct: pct(edge),
    smoothMidPct: pct(smooth),
    midPct: pct(mid),
    blackPct: pct(black),
    whitePct: pct(white),
    sampleCount: n,
  };
}

/**
 * Enforces Gate 1 of `docs/superpowers/art/panel-library.md`:
 * `edge% >= 10` AND `smoothMid% <= 8`.
 * @param {{ data: Uint8Array; width: number; height: number }} gray
 */
export function validateMangaStyle(gray) {
  const metrics = measureMangaStyle(gray);
  if (
    metrics.edgePct >= STYLE_MIN_EDGE_PCT &&
    metrics.smoothMidPct <= STYLE_MAX_SMOOTH_MID_PCT
  ) {
    return { ok: true, ...metrics };
  }

  return {
    ok: false,
    ...metrics,
    reason:
      `Ảnh giống ảnh chụp/xám mượt, không đạt phong cách manga ` +
      `(edge% = ${metrics.edgePct.toFixed(1)}% cần >= ${STYLE_MIN_EDGE_PCT}%, ` +
      `smoothMid% = ${metrics.smoothMidPct.toFixed(1)}% cần <= ${STYLE_MAX_SMOOTH_MID_PCT}%). ` +
      `Xem quy chuẩn tại docs/superpowers/art/panel-library.md.`,
  };
}

function emptyShots() {
  return { wide: [], insert: [], close: [], tall: [] };
}

/**
 * Idempotently merges a panel set into a manifest object without mutating inputs.
 * @param {any} manifest
 * @param {any} incomingSet
 */
export function mergePanelSetIntoManifest(manifest, incomingSet) {
  const base =
    manifest && typeof manifest === 'object'
      ? {
          version: typeof manifest.version === 'number' ? manifest.version : 1,
          sets: Array.isArray(manifest.sets) ? manifest.sets : [],
        }
      : { ...EMPTY_MANIFEST };

  const existingIndex = base.sets.findIndex((s) => s && s.id === incomingSet.id);
  const existing = existingIndex >= 0 ? base.sets[existingIndex] : null;

  const keywords = normalizeKeywords([
    ...(Array.isArray(existing?.keywords) ? existing.keywords : []),
    ...(Array.isArray(incomingSet.keywords) ? incomingSet.keywords : []),
  ]);

  const stageVibes =
    incomingSet.stageVibes !== undefined
      ? [...new Set(incomingSet.stageVibes)]
      : Array.isArray(existing?.stageVibes)
        ? [...existing.stageVibes]
        : [];

  const dateVibes =
    incomingSet.id === ROMANCE_SET_ID
      ? [...ROMANCE_DATE_VIBES]
      : incomingSet.dateVibes !== undefined
        ? incomingSet.dateVibes === null
          ? null
          : [...new Set(incomingSet.dateVibes)]
        : existing?.dateVibes ?? null;

  const shots = emptyShots();
  for (const shotType of SHOT_TYPES) {
    const bySrc = new Map();
    const existingList = Array.isArray(existing?.shots?.[shotType]) ? existing.shots[shotType] : [];
    const incomingList = Array.isArray(incomingSet.shots?.[shotType]) ? incomingSet.shots[shotType] : [];
    for (const item of existingList) {
      if (item && typeof item.src === 'string') bySrc.set(item.src, item);
    }
    for (const item of incomingList) {
      if (item && typeof item.src === 'string') bySrc.set(item.src, item);
    }
    shots[shotType] = [...bySrc.values()].sort((a, b) => a.src.localeCompare(b.src));
  }

  const mergedSet = {
    id: incomingSet.id,
    label: incomingSet.label || existing?.label || incomingSet.id,
    keywords,
    stageVibes,
    dateVibes,
    shots,
  };

  const nextSets = base.sets.map((s) => structuredClone(s));
  if (existingIndex >= 0) {
    nextSets[existingIndex] = mergedSet;
  } else {
    nextSets.push(mergedSet);
  }

  return { version: base.version, sets: nextSets };
}
