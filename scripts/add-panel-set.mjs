// Validates a folder of manga panel images, converts them to WebP (<= 200 KB),
// and merges the set idempotently into src/worlds/anime/panels.manifest.json.
// Usage:
//   node scripts/add-panel-set.mjs <folder> --id beach --label "Biển" --keywords "biển, vũng tàu" [--stage-vibes move,chill] [--date-vibes spicy_30]

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import {
  assertRomanceDateVibes,
  DATE_VIBES,
  detectShotCollisions,
  EMPTY_MANIFEST,
  mergePanelSetIntoManifest,
  normalizeKeywords,
  parseCliArgs,
  parseShotFilename,
  parseVibeList,
  resolveShotMeta,
  SHOT_SPECS,
  SHOT_TYPES,
  STAGE_VIBES,
  STYLE_MAX_SIDE,
  validateMangaStyle,
  validateOpaqueAndFullBleed,
  validateSetId,
} from './panel-set-lib.mjs';

const MAX_WEBP_BYTES = 200_000;
// Screentone compresses like noise: below ~46 WebP smears the dots, so shrink the image instead.
const QUALITY_STEPS = [88, 82, 76, 70, 62, 54, 46];
const SCALE_STEPS = [1, 0.875, 0.75, 0.625, 0.5];

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_MANIFEST_PATH = path.join(repoRoot, 'src', 'worlds', 'anime', 'panels.manifest.json');
export const DEFAULT_PANELS_DIR = path.join(repoRoot, 'public', 'worlds', 'anime', 'panels');

/**
 * Encodes an auto-oriented opaque raster file or buffer as WebP at or below `maxBytes`,
 * returning the WebP buffer along with its actual encoded width and height.
 * @param {string | Buffer} input
 * @param {number} [maxBytes]
 * @returns {Promise<{ buffer: Buffer; width: number; height: number }>}
 */
export async function encodeWebpWithMeta(input, maxBytes = MAX_WEBP_BYTES) {
  const sourceBuffer = typeof input === 'string' ? readFileSync(input) : input;
  const label = typeof input === 'string' ? path.basename(input) : 'image';
  const { data: rawData, info: rawInfo } = await sharp(sourceBuffer)
    .rotate()
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let smallest = Infinity;
  for (const scale of SCALE_STEPS) {
    for (const quality of QUALITY_STEPS) {
      let pipeline = sharp(rawData, {
        raw: { width: rawInfo.width, height: rawInfo.height, channels: rawInfo.channels },
      });
      if (scale < 1) {
        pipeline = pipeline.resize({ width: Math.round(rawInfo.width * scale) });
      }
      const { data: buffer, info: outInfo } = await pipeline
        .webp({ quality, effort: 6 })
        .toBuffer({ resolveWithObject: true });
      if (buffer.length < smallest) smallest = buffer.length;
      if (buffer.length <= maxBytes) {
        return { buffer, width: outInfo.width, height: outInfo.height };
      }
    }
  }
  throw new Error(
    `Ảnh "${label}" vượt quá ${maxBytes} bytes khi nén WebP (nhỏ nhất: ${smallest} bytes).`
  );
}

/**
 * Encodes an opaque raster file as WebP at or below `maxBytes`.
 * @param {string} filePath
 * @param {number} [maxBytes]
 * @returns {Promise<Buffer>}
 */
export async function encodeWebpWithinBudget(filePath, maxBytes = MAX_WEBP_BYTES) {
  const { buffer } = await encodeWebpWithMeta(filePath, maxBytes);
  return buffer;
}

/**
 * Reads optional `meta.json` inside the source folder.
 * @param {string} folder
 * @returns {Record<string, unknown> | null}
 */
function readFolderMeta(folder) {
  const metaPath = path.join(folder, 'meta.json');
  if (!existsSync(metaPath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(metaPath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('meta.json phải là một JSON object.');
    }
    return parsed;
  } catch (err) {
    throw new Error(`Không đọc được meta.json: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/**
 * Loads the manifest file, or returns a fresh `{"version":1,"sets":[]}` structure if absent.
 * @param {string} manifestPath
 */
function readManifestOrInit(manifestPath) {
  if (!existsSync(manifestPath)) return structuredClone(EMPTY_MANIFEST);
  const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sets)) {
    throw new Error(`Manifest "${manifestPath}" sai cấu trúc: cần {"version":1,"sets":[]}.`);
  }
  return parsed;
}

/**
 * Validates and converts all shot images in `folder`, then merges into the manifest idempotently.
 * @param {{
 *   folder: string;
 *   id: string;
 *   label?: string;
 *   keywords?: string | string[];
 *   stageVibes?: string[];
 *   dateVibes?: string[] | null;
 *   manifestPath?: string;
 *   panelsDir?: string;
 *   maxBytes?: number;
 * }} options
 */
export async function addPanelSet(options) {
  const folder = path.resolve(options.folder);
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    throw new Error(`Không tìm thấy thư mục ảnh: ${options.folder}`);
  }

  const metaJson = readFolderMeta(folder);
  const id = options.id ?? (typeof metaJson?.id === 'string' ? metaJson.id.trim() : '');
  const idError = validateSetId(id);
  if (idError) throw new Error(idError);

  const manifestPath = path.resolve(options.manifestPath ?? DEFAULT_MANIFEST_PATH);
  const panelsDir = path.resolve(options.panelsDir ?? DEFAULT_PANELS_DIR);
  const manifest = readManifestOrInit(manifestPath);
  const existingSet = manifest.sets.find((s) => s && s.id === id) ?? null;

  const label =
    options.label ??
    (typeof metaJson?.label === 'string' ? metaJson.label.trim() : undefined) ??
    existingSet?.label;
  if (!label) {
    throw new Error(`Thiếu --label cho bộ tranh mới "${id}" (ví dụ: --label "Biển").`);
  }

  const keywords =
    options.keywords !== undefined
      ? normalizeKeywords(options.keywords)
      : Array.isArray(metaJson?.keywords) || typeof metaJson?.keywords === 'string'
        ? normalizeKeywords(/** @type {string | string[]} */ (metaJson.keywords))
        : [];

  const stageVibes =
    options.stageVibes !== undefined
      ? parseVibeList(options.stageVibes, STAGE_VIBES, '--stage-vibes')
      : Array.isArray(metaJson?.stageVibes)
        ? parseVibeList(/** @type {string[]} */ (metaJson.stageVibes), STAGE_VIBES, 'meta.stageVibes')
        : undefined;

  let dateVibes = options.dateVibes;
  let dateVibesSource = '--date-vibes';
  if (dateVibes === undefined && metaJson && 'dateVibes' in metaJson) {
    dateVibesSource = 'meta.dateVibes';
    dateVibes =
      metaJson.dateVibes === null
        ? null
        : parseVibeList(/** @type {string[]} */ (metaJson.dateVibes), DATE_VIBES, 'meta.dateVibes');
  }
  assertRomanceDateVibes(id, dateVibes, dateVibesSource);

  const entries = readdirSync(folder, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));

  /** @type {Array<{ filename: string; shot: 'wide' | 'insert' | 'close' | 'tall'; outFile: string }>} */
  const shotFiles = [];
  for (const filename of entries) {
    const parsed = parseShotFilename(filename);
    if (parsed) shotFiles.push({ filename, shot: parsed.shot, outFile: parsed.outFile });
  }
  if (shotFiles.length === 0) {
    throw new Error(
      `Không tìm thấy ảnh wide-*, insert-*, close-* hoặc tall-* trong "${options.folder}".`
    );
  }

  const targetDir = path.join(panelsDir, id);
  const existingOutputFiles = existsSync(targetDir) ? readdirSync(targetDir) : [];
  detectShotCollisions(shotFiles, existingSet, existingOutputFiles);

  // Validate and convert every image in memory before writing anything to disk.
  const shots = /** @type {Record<'wide' | 'insert' | 'close' | 'tall', any[]>} */ ({
    wide: [],
    insert: [],
    close: [],
    tall: [],
  });
  /** @type {Array<{ outPath: string; buffer: Buffer }>} */
  const pendingWrites = [];
  const maxBytes = options.maxBytes ?? MAX_WEBP_BYTES;

  for (const { filename, shot, outFile } of shotFiles) {
    const filePath = path.join(folder, filename);
    const inputBuffer = readFileSync(filePath);
    const expected = SHOT_SPECS[shot];
    const { data, info } = await sharp(inputBuffer)
      .rotate()
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    if (info.width !== expected.w || info.height !== expected.h) {
      throw new Error(
        `Ảnh "${filename}" (${shot}) sai kích thước: nhận ${info.width}×${info.height}, cần đúng ${expected.w}×${expected.h}.`
      );
    }

    const check = validateOpaqueAndFullBleed({ data, width: info.width, height: info.height });
    if (!check.ok) {
      throw new Error(`Ảnh "${filename}" không đạt: ${check.reason}`);
    }

    const { data: grayData, info: grayInfo } = await sharp(inputBuffer)
      .rotate()
      .removeAlpha()
      .greyscale()
      .resize({ width: STYLE_MAX_SIDE, height: STYLE_MAX_SIDE, fit: 'inside' })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const styleCheck = validateMangaStyle({
      data: grayData,
      width: grayInfo.width,
      height: grayInfo.height,
    });
    if (!styleCheck.ok) {
      throw new Error(`Ảnh "${filename}" không đạt: ${styleCheck.reason}`);
    }

    const { focus, safe } = resolveShotMeta(shot, filename, outFile, metaJson);
    const encoded = await encodeWebpWithMeta(inputBuffer, maxBytes);
    pendingWrites.push({
      outPath: path.join(targetDir, outFile),
      buffer: encoded.buffer,
    });
    shots[shot].push({
      src: `${id}/${outFile}`,
      w: encoded.width,
      h: encoded.height,
      focus,
      safe,
    });
  }

  mkdirSync(targetDir, { recursive: true });
  for (const { outPath, buffer } of pendingWrites) {
    writeFileSync(outPath, buffer);
  }

  const nextManifest = mergePanelSetIntoManifest(manifest, {
    id,
    label,
    keywords,
    stageVibes,
    dateVibes,
    shots,
  });

  mkdirSync(path.dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(nextManifest, null, 2) + '\n');

  const mergedSet = nextManifest.sets.find((s) => s.id === id);
  return {
    manifest: nextManifest,
    set: mergedSet,
    files: pendingWrites.map((w) => ({ path: w.outPath, bytes: w.buffer.length })),
  };
}

function usageText() {
  return [
    'Cách dùng:',
    '  node scripts/add-panel-set.mjs <thư-mục> --id <id> --label "<Tên>" --keywords "<từ khóa>" [tùy chọn]',
    '',
    'Tùy chọn:',
    '  --stage-vibes <list>   food,move,main,chill,surprise',
    '  --date-vibes <list>    serious,relax,chill,cocktail,travel,spicy_30 (hoặc null; riêng "romance" luôn khóa ở spicy_30)',
    '  --manifest <path>      Mặc định: src/worlds/anime/panels.manifest.json',
    '  --panels-dir <path>    Mặc định: public/worlds/anime/panels',
    '',
    'Quy ước ảnh: wide-* (1536x1024), insert-* (1024x1024), close-* (1024x1024), tall-* (1024x1536).',
    'Tên file dùng ASCII không dấu (ví dụ: wide-bai-bien.png), tự xoay EXIF trước khi kiểm tra.',
    'Ảnh phải không trong suốt (opaque), tràn mép (full-bleed), và đạt cổng phong cách (edge% >= 10, smoothMid% <= 8).',
  ].join('\n');
}

async function main(argv) {
  const args = parseCliArgs(argv);
  if (args.help) {
    console.log(usageText());
    return;
  }
  if (!args.folder) {
    throw new Error('Thiếu đường dẫn <thư-mục> chứa ảnh.\n\n' + usageText());
  }
  if (!args.id) {
    throw new Error('Thiếu --id <id>.\n\n' + usageText());
  }

  const result = await addPanelSet({
    folder: args.folder,
    id: args.id,
    label: args.label,
    keywords: args.keywords,
    stageVibes: args.stageVibes,
    dateVibes: args.dateVibes,
    manifestPath: args.manifestPath,
    panelsDir: args.panelsDir,
  });

  const summary = {
    id: result.set?.id,
    counts: Object.fromEntries(SHOT_TYPES.map((s) => [s, result.set?.shots[s].length ?? 0])),
    files: result.files.map((f) => ({ file: path.basename(f.path), bytes: f.bytes })),
  };
  console.log(JSON.stringify(summary));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
