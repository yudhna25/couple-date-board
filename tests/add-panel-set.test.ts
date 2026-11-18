import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import * as panelSetLib from '../scripts/panel-set-lib.mjs';
import { addPanelSet, encodeWebpWithinBudget } from '../scripts/add-panel-set.mjs';

const {
  EMPTY_MANIFEST,
  mergePanelSetIntoManifest,
  normalizeKeyword,
  normalizeKeywords,
  parseCliArgs,
  parseShotFilename,
  resolveShotMeta,
  SHOT_SPECS,
  validateOpaqueAndFullBleed,
  validateSetId,
} = panelSetLib;

const tempDirs: string[] = [];
function makeTmpDir(prefix = 'add-panel-set-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

/** Creates an opaque full-bleed manga-hatched raster reaching all 4 edges (passes style gate). */
async function makeFullBleedPng(path: string, width: number, height: number) {
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ink = ((x + y) >> 4) % 2 === 0;
      const v = ink ? 24 : 248;
      const i = (y * width + x) * 3;
      raw[i] = v;
      raw[i + 1] = v;
      raw[i + 2] = v;
    }
  }
  await sharp(raw, { raw: { width, height, channels: 3 } }).png().toFile(path);
}

/** Creates an opaque full-bleed smooth greyscale gradient PNG (photo-like, fails style gate). */
async function makeSmoothGradientPng(path: string, width: number, height: number) {
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = (x + y) / (width + height - 2);
      const v = Math.round(70 + t * 120);
      const i = (y * width + x) * 3;
      raw[i] = v;
      raw[i + 1] = v;
      raw[i + 2] = v;
    }
  }
  await sharp(raw, { raw: { width, height, channels: 3 } }).png().toFile(path);
}

/** Creates an opaque image with a solid border around an inner drawing (not full-bleed). */
async function makeBorderedPng(path: string, width: number, height: number, borderColor = 255) {
  const raw = Buffer.alloc(width * height * 3, borderColor);
  for (let y = 20; y < height - 20; y++) {
    for (let x = 20; x < width - 20; x++) {
      const i = (y * width + x) * 3;
      const v = ((x + y) >> 4) % 2 === 0 ? 20 : 240;
      raw[i] = v;
      raw[i + 1] = v;
      raw[i + 2] = v;
    }
  }
  await sharp(raw, { raw: { width, height, channels: 3 } }).png().toFile(path);
}

/** Creates a 1-channel greyscale buffer simulating halftone dot screen + ink hatching. */
function makeDotScreenGrayBuffer(width: number, height: number): Uint8Array {
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isDot = x % 4 === 0 && y % 4 === 0;
      const isHatch = (x + y) % 7 === 0;
      data[y * width + x] = isDot || isHatch ? 18 : 248;
    }
  }
  return data;
}

/** Creates a 1-channel greyscale buffer simulating a smooth photo-like gradient. */
function makeSmoothGradientGrayBuffer(width: number, height: number): Uint8Array {
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data[y * width + x] = Math.round(70 + ((x + y) / (width + height - 2)) * 120);
    }
  }
  return data;
}

describe('panel-set-lib pure helpers', () => {
  it('normalizes Vietnamese keywords with lowercase, diacritic stripping and đ -> d', () => {
    expect(normalizeKeyword('  Biển Vũng Tàu  ')).toBe('bien vung tau');
    expect(normalizeKeyword('Đà Lạt · Đêm Đông')).toBe('da lat · dem dong');
    expect(normalizeKeywords('biển, Vũng Tàu, BIỂN,  Đà Nẵng , ')).toEqual([
      'bien',
      'vung tau',
      'da nang',
    ]);
  });

  it('validates kebab-case set ids', () => {
    expect(validateSetId('beach')).toBeNull();
    expect(validateSetId('fine-dining')).toBeNull();
    expect(validateSetId('Beach')).not.toBeNull();
    expect(validateSetId('bad--id')).not.toBeNull();
    expect(validateSetId('bad-')).not.toBeNull();
    expect(validateSetId('')).not.toBeNull();
  });

  it('parses ASCII shot filenames and rejects non-ASCII or bad shot extensions with clear examples', () => {
    expect(parseShotFilename('wide-1.png')).toEqual({
      shot: 'wide',
      stem: '1',
      outFile: 'wide-1.webp',
    });
    expect(parseShotFilename('close-smile_2.JPG')).toEqual({
      shot: 'close',
      stem: 'smile_2',
      outFile: 'close-smile_2.webp',
    });
    expect(parseShotFilename('meta.json')).toBeNull();
    expect(() => parseShotFilename('wide-1.gif')).toThrow(/webp|png|jpg/i);
    expect(() => parseShotFilename('wide-bãi-biển.png')).toThrow(/ASCII|wide-bai-bien\.png/i);
  });

  it('parses CLI arguments cleanly', () => {
    const parsed = parseCliArgs([
      'art/beach',
      '--id', 'beach',
      '--label', 'Biển',
      '--keywords', 'biển, vũng tàu',
      '--stage-vibes', 'move,chill',
      '--date-vibes=spicy_30',
    ]);
    expect(parsed).toMatchObject({
      folder: 'art/beach',
      id: 'beach',
      label: 'Biển',
      keywords: ['bien', 'vung tau'],
      stageVibes: ['move', 'chill'],
      dateVibes: ['spicy_30'],
    });
    expect(() => parseCliArgs(['art/beach', '--unknown', '1'])).toThrow(/unknown/i);
  });

  it('resolves default shot meta and overrides from meta.json with bounds validation', () => {
    expect(resolveShotMeta('wide', 'wide-1.png', 'wide-1.webp', null)).toEqual({
      focus: SHOT_SPECS.wide.focus,
      safe: SHOT_SPECS.wide.safe,
    });
    expect(
      resolveShotMeta('close', 'close-1.png', 'close-1.webp', {
        'close-1': { focus: [0.3, 0.4], safe: [0.7, 0, 0.3, 1] },
      })
    ).toEqual({
      focus: [0.3, 0.4],
      safe: [0.7, 0, 0.3, 1],
    });
    expect(
      resolveShotMeta('close', 'close-eyes.png', 'close-eyes.webp', {
        'close-eyes': { safe: [0, 0, 0, 0] },
      })
    ).toEqual({
      focus: SHOT_SPECS.close.focus,
      safe: [0, 0, 0, 0],
    });
    expect(() =>
      resolveShotMeta('wide', 'wide-1.png', 'wide-1.webp', {
        'wide-1.png': { safe: [0.8, 0, 0.5, 0.3] },
      })
    ).toThrow(/safe/i);
    expect(() =>
      resolveShotMeta('wide', 'wide-1.png', 'wide-1.webp', {
        'wide-1.png': { focus: [1.5, 0.5] },
      })
    ).toThrow(/focus/i);
  });

  it('detects transparency and non-full-bleed borders in pixel buffers', () => {
    const w = 12;
    const h = 12;
    const fullBleed = Buffer.alloc(w * h * 4, 255);
    for (let x = 0; x < w; x++) {
      const idx = x * 4;
      fullBleed[idx] = x % 2 === 0 ? 18 : 250;
      fullBleed[idx + 1] = fullBleed[idx];
      fullBleed[idx + 2] = fullBleed[idx];
    }
    expect(validateOpaqueAndFullBleed({ data: fullBleed, width: w, height: h })).toEqual({ ok: true });

    const transparent = Buffer.from(fullBleed);
    transparent[3] = 0;
    expect(validateOpaqueAndFullBleed({ data: transparent, width: w, height: h }).ok).toBe(false);

    const blankWhite = Buffer.alloc(w * h * 4, 255);
    expect(validateOpaqueAndFullBleed({ data: blankWhite, width: w, height: h }).ok).toBe(false);
  });

  it('detects output-name collisions across extensions, case variants, and existing entries', () => {
    const detectShotCollisions = (panelSetLib as { detectShotCollisions?: Function }).detectShotCollisions;
    expect(detectShotCollisions).toBeTypeOf('function');

    expect(() =>
      detectShotCollisions!(
        [
          { filename: 'wide-1.png', shot: 'wide', outFile: 'wide-1.webp' },
          { filename: 'wide-1.jpg', shot: 'wide', outFile: 'wide-1.webp' },
        ],
        null
      )
    ).toThrow(/trùng|wide-1\.webp/i);

    expect(() =>
      detectShotCollisions!(
        [
          { filename: 'wide-Hero.png', shot: 'wide', outFile: 'wide-Hero.webp' },
          { filename: 'wide-hero.png', shot: 'wide', outFile: 'wide-hero.webp' },
        ],
        null
      )
    ).toThrow(/trùng|khác hoa\/thường|wide-hero/i);

    expect(() =>
      detectShotCollisions!(
        [{ filename: 'wide-hero.png', shot: 'wide', outFile: 'wide-hero.webp' }],
        {
          id: 'beach',
          shots: { wide: [{ src: 'beach/wide-Hero.webp' }], insert: [], close: [], tall: [] },
        }
      )
    ).toThrow(/khác hoa\/thường|wide-Hero\.webp/i);

    expect(() =>
      detectShotCollisions!(
        [{ filename: 'wide-hero.png', shot: 'wide', outFile: 'wide-hero.webp' }],
        null,
        ['wide-Hero.webp']
      )
    ).toThrow(/khác hoa\/thường|wide-Hero\.webp/i);

    // Exact same case is idempotent and allowed.
    expect(() =>
      detectShotCollisions!(
        [{ filename: 'wide-hero.png', shot: 'wide', outFile: 'wide-hero.webp' }],
        {
          id: 'beach',
          shots: { wide: [{ src: 'beach/wide-hero.webp' }], insert: [], close: [], tall: [] },
        },
        ['wide-hero.webp']
      )
    ).not.toThrow();
  });

  it('merges sets into manifest idempotently without duplicating sets, keywords or shots, and never drops romance spicy_30 gate', () => {
    const setV1 = {
      id: 'beach',
      label: 'Biển',
      keywords: ['bien', 'vung tau'],
      stageVibes: ['move', 'chill'],
      dateVibes: null,
      shots: {
        wide: [{ src: 'beach/wide-1.webp', w: 1536, h: 1024, focus: [0.6, 0.7], safe: [0, 0, 0.4, 0.35] }],
        insert: [],
        close: [],
        tall: [],
      },
    };
    const once = mergePanelSetIntoManifest(EMPTY_MANIFEST, setV1);
    const twice = mergePanelSetIntoManifest(once, setV1);
    expect(JSON.stringify(twice)).toBe(JSON.stringify(once));
    expect(twice.sets).toHaveLength(1);

    const updated = mergePanelSetIntoManifest(once, {
      id: 'beach',
      label: 'Biển đẹp',
      keywords: ['bien', 'nha trang'],
      shots: {
        wide: [{ src: 'beach/wide-1.webp', w: 1536, h: 1024, focus: [0.5, 0.5], safe: [0, 0, 0.4, 0.35] }],
        insert: [{ src: 'beach/insert-1.webp', w: 1024, h: 1024, focus: [0.5, 0.5], safe: [0, 0, 0.4, 0.3] }],
        close: [],
        tall: [],
      },
    });
    expect(updated.sets[0].label).toBe('Biển đẹp');
    expect(updated.sets[0].keywords).toEqual(['bien', 'vung tau', 'nha trang']);
    expect(updated.sets[0].shots.wide[0].focus).toEqual([0.5, 0.5]);
    expect(updated.sets[0].shots.insert).toHaveLength(1);

    // Romance safety gate: merge must NEVER remove ["spicy_30"].
    const romanceManifest = mergePanelSetIntoManifest(EMPTY_MANIFEST, {
      id: 'romance',
      label: '30 sắc thái',
      keywords: ['30 sac thai'],
      dateVibes: ['spicy_30'],
      shots: { wide: [], insert: [], close: [], tall: [] },
    });
    expect(romanceManifest.sets[0].dateVibes).toEqual(['spicy_30']);

    const afterNullMerge = mergePanelSetIntoManifest(romanceManifest, {
      id: 'romance',
      label: '30 sắc thái',
      dateVibes: null,
      shots: { wide: [], insert: [], close: [], tall: [] },
    });
    expect(afterNullMerge.sets[0].dateVibes).toEqual(['spicy_30']);

    const afterOtherVibeMerge = mergePanelSetIntoManifest(romanceManifest, {
      id: 'romance',
      label: '30 sắc thái',
      dateVibes: ['chill'],
      shots: { wide: [], insert: [], close: [], tall: [] },
    });
    expect(afterOtherVibeMerge.sets[0].dateVibes).toEqual(['spicy_30']);

    const freshRomance = mergePanelSetIntoManifest(EMPTY_MANIFEST, {
      id: 'romance',
      label: '30 sắc thái',
      dateVibes: null,
      shots: { wide: [], insert: [], close: [], tall: [] },
    });
    expect(freshRomance.sets[0].dateVibes).toEqual(['spicy_30']);
  });

  it('evaluates stylemetric on greyscale buffers: dot-screen/hatched passes and smooth gradient fails', () => {
    const validateMangaStyle = (panelSetLib as { validateMangaStyle?: Function }).validateMangaStyle;
    expect(validateMangaStyle).toBeTypeOf('function');

    const hatched = makeDotScreenGrayBuffer(64, 64);
    const pass = validateMangaStyle!({ data: hatched, width: 64, height: 64 });
    expect(pass.ok).toBe(true);
    expect(pass.edgePct).toBeGreaterThanOrEqual(10);
    expect(pass.smoothMidPct).toBeLessThanOrEqual(8);

    const smooth = makeSmoothGradientGrayBuffer(64, 64);
    const fail = validateMangaStyle!({ data: smooth, width: 64, height: 64 });
    expect(fail.ok).toBe(false);
    expect(fail.smoothMidPct).toBeGreaterThan(8);
    expect(fail.edgePct).toBeLessThan(10);
    expect(fail.reason).toMatch(/edge%|smoothMid%/i);
  });
});

describe('addPanelSet pipeline', () => {
  it('creates missing manifest, converts valid full-bleed shots to <=200KB WebP, and stays idempotent', async () => {
    const work = makeTmpDir();
    const srcDir = join(work, 'raw-beach');
    const panelsDir = join(work, 'panels');
    const manifestPath = join(work, 'nested', 'panels.manifest.json');
    mkdirSync(srcDir, { recursive: true });

    await makeFullBleedPng(join(srcDir, 'wide-1.png'), 1536, 1024);
    await makeFullBleedPng(join(srcDir, 'insert-1.png'), 1024, 1024);
    await makeFullBleedPng(join(srcDir, 'close-1.png'), 1024, 1024);
    await makeFullBleedPng(join(srcDir, 'tall-1.png'), 1024, 1536);
    writeFileSync(
      join(srcDir, 'meta.json'),
      JSON.stringify({
        'wide-1': { focus: [0.6, 0.7], safe: [0, 0, 0.4, 0.35] },
        'close-1.png': { focus: [0.4, 0.5], safe: [0.7, 0, 0.3, 1] },
      })
    );

    await addPanelSet({
      folder: srcDir,
      id: 'beach',
      label: 'Biển',
      keywords: 'biển, Vũng Tàu, Đà Nẵng',
      stageVibes: ['move', 'chill'],
      dateVibes: ['spicy_30'],
      manifestPath,
      panelsDir,
    });

    expect(existsSync(manifestPath)).toBe(true);
    const firstJson = readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(firstJson);
    expect(manifest.version).toBe(1);
    expect(manifest.sets).toHaveLength(1);
    expect(manifest.sets[0]).toMatchObject({
      id: 'beach',
      label: 'Biển',
      keywords: ['bien', 'vung tau', 'da nang'],
      stageVibes: ['move', 'chill'],
      dateVibes: ['spicy_30'],
    });
    expect(manifest.sets[0].shots.wide[0]).toEqual({
      src: 'beach/wide-1.webp',
      w: 1536,
      h: 1024,
      focus: [0.6, 0.7],
      safe: [0, 0, 0.4, 0.35],
    });
    expect(manifest.sets[0].shots.close[0].safe).toEqual([0.7, 0, 0.3, 1]);
    expect(manifest.sets[0].shots.tall[0].safe).toEqual(SHOT_SPECS.tall.safe);

    for (const name of ['wide-1.webp', 'insert-1.webp', 'close-1.webp', 'tall-1.webp']) {
      const outPath = join(panelsDir, 'beach', name);
      expect(existsSync(outPath), name).toBe(true);
      const bytes = readFileSync(outPath);
      expect(bytes.length, name).toBeLessThanOrEqual(200_000);
      const meta = await sharp(bytes).metadata();
      expect(meta.format).toBe('webp');
      expect(meta.hasAlpha).toBe(false);
    }

    // Re-running is idempotent.
    await addPanelSet({
      folder: srcDir,
      id: 'beach',
      label: 'Biển',
      keywords: 'biển, Vũng Tàu, Đà Nẵng',
      stageVibes: ['move', 'chill'],
      dateVibes: ['spicy_30'],
      manifestPath,
      panelsDir,
    });
    expect(readFileSync(manifestPath, 'utf8')).toBe(firstJson);
  }, 30_000);

  it('rejects output-name collisions before encoding or writing anything', async () => {
    const work = makeTmpDir();
    const manifestPath = join(work, 'panels.manifest.json');
    const panelsDir = join(work, 'panels');

    // 1) Same stem with different extensions (corrupt bytes prove it fails BEFORE reading/encoding).
    const extCollisionDir = join(work, 'ext-collision');
    mkdirSync(extCollisionDir, { recursive: true });
    writeFileSync(join(extCollisionDir, 'wide-1.png'), 'not-an-image');
    writeFileSync(join(extCollisionDir, 'wide-1.jpg'), 'not-an-image');
    await expect(
      addPanelSet({ folder: extCollisionDir, id: 'beach', label: 'Biển', manifestPath, panelsDir })
    ).rejects.toThrow(/trùng|wide-1\.webp/i);
    expect(existsSync(manifestPath)).toBe(false);

    // 2) Case-only variant in same folder.
    const caseCollisionDir = join(work, 'case-collision');
    mkdirSync(caseCollisionDir, { recursive: true });
    writeFileSync(join(caseCollisionDir, 'wide-Hero.png'), 'not-an-image');
    writeFileSync(join(caseCollisionDir, 'wide-hero.jpg'), 'not-an-image');
    await expect(
      addPanelSet({ folder: caseCollisionDir, id: 'beach', label: 'Biển', manifestPath, panelsDir })
    ).rejects.toThrow(/trùng|khác hoa\/thường/i);
    expect(existsSync(manifestPath)).toBe(false);

    // 3) Differently-cased entry already in manifest.
    writeFileSync(
      manifestPath,
      JSON.stringify({
        version: 1,
        sets: [
          {
            id: 'beach',
            label: 'Biển',
            keywords: [],
            stageVibes: [],
            dateVibes: null,
            shots: {
              wide: [{ src: 'beach/wide-Hero.webp', w: 1536, h: 1024, focus: [0.6, 0.7], safe: [0, 0, 0.4, 0.35] }],
              insert: [],
              close: [],
              tall: [],
            },
          },
        ],
      })
    );
    const manifestCollisionDir = join(work, 'manifest-collision');
    mkdirSync(manifestCollisionDir, { recursive: true });
    writeFileSync(join(manifestCollisionDir, 'wide-hero.png'), 'not-an-image');
    await expect(
      addPanelSet({ folder: manifestCollisionDir, id: 'beach', label: 'Biển', manifestPath, panelsDir })
    ).rejects.toThrow(/khác hoa\/thường|wide-Hero\.webp/i);
  });

  it('records encoded WebP width/height in manifest when downscaled and auto-orients EXIF JPEGs', async () => {
    const work = makeTmpDir();
    const manifestPath = join(work, 'panels.manifest.json');
    const panelsDir = join(work, 'panels');

    // 1) Screentone noise that requires downscaling under budget -> manifest w/h must match encoded WebP.
    const downscaleDir = join(work, 'downscale');
    mkdirSync(downscaleDir, { recursive: true });
    const size = 1024;
    const raw = Buffer.alloc(size * size * 3);
    let seed = 7;
    for (let i = 0; i < size * size; i++) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      raw.fill(seed >>> 24 > 128 ? 24 : 248, i * 3, i * 3 + 3);
    }
    const noisePng = join(downscaleDir, 'insert-noise.png');
    await sharp(raw, { raw: { width: size, height: size, channels: 3 } }).png().toFile(noisePng);
    const fullAtFloor = (await sharp(noisePng).webp({ quality: 46, effort: 6 }).toBuffer()).length;
    const tightBudget = Math.round(fullAtFloor * 0.55);

    await addPanelSet({
      folder: downscaleDir,
      id: 'beach',
      label: 'Biển',
      manifestPath,
      panelsDir,
      maxBytes: tightBudget,
    });

    const manifestAfterNoise = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const entry = manifestAfterNoise.sets[0].shots.insert[0];
    const encodedMeta = await sharp(readFileSync(join(panelsDir, 'beach', 'insert-noise.webp'))).metadata();
    expect(entry.w).toBeLessThan(1024);
    expect(entry.h).toBeLessThan(1024);
    expect(entry.w).toBe(encodedMeta.width);
    expect(entry.h).toBe(encodedMeta.height);

    // 2) Portrait 1024x1536 JPEG with EXIF orientation 6 (visually 1536x1024 wide shot).
    const exifDir = join(work, 'exif-wide');
    mkdirSync(exifDir, { recursive: true });
    const rawPortrait = Buffer.alloc(1024 * 1536 * 3);
    for (let y = 0; y < 1536; y++) {
      for (let x = 0; x < 1024; x++) {
        const v = ((x + y) >> 4) % 2 === 0 ? 24 : 248;
        const i = (y * 1024 + x) * 3;
        rawPortrait[i] = v;
        rawPortrait[i + 1] = v;
        rawPortrait[i + 2] = v;
      }
    }
    await sharp(rawPortrait, { raw: { width: 1024, height: 1536, channels: 3 } })
      .jpeg({ quality: 95 })
      .withMetadata({ orientation: 6 })
      .toFile(join(exifDir, 'wide-exif.jpg'));

    await addPanelSet({
      folder: exifDir,
      id: 'beach',
      label: 'Biển',
      manifestPath,
      panelsDir,
    });

    const exifManifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const wideEntry = exifManifest.sets[0].shots.wide[0];
    const wideMeta = await sharp(readFileSync(join(panelsDir, 'beach', 'wide-exif.webp'))).metadata();
    expect(wideMeta.width).toBe(1536);
    expect(wideMeta.height).toBe(1024);
    expect(wideEntry.w).toBe(1536);
    expect(wideEntry.h).toBe(1024);
  }, 60_000);

  it('protects the romance set spicy_30 date gate against --date-vibes overrides', async () => {
    const work = makeTmpDir();
    const srcDir = join(work, 'romance');
    const panelsDir = join(work, 'panels');
    const manifestPath = join(work, 'panels.manifest.json');
    mkdirSync(srcDir, { recursive: true });
    await makeFullBleedPng(join(srcDir, 'insert-1.png'), 1024, 1024);

    await expect(
      addPanelSet({
        folder: srcDir,
        id: 'romance',
        label: '30 sắc thái',
        dateVibes: null,
        manifestPath,
        panelsDir,
      })
    ).rejects.toThrow(/romance.*spicy_30/i);
    expect(existsSync(manifestPath)).toBe(false);

    await expect(
      addPanelSet({
        folder: srcDir,
        id: 'romance',
        label: '30 sắc thái',
        dateVibes: ['chill'],
        manifestPath,
        panelsDir,
      })
    ).rejects.toThrow(/romance.*spicy_30/i);

    await addPanelSet({
      folder: srcDir,
      id: 'romance',
      label: '30 sắc thái',
      manifestPath,
      panelsDir,
    });
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    expect(manifest.sets[0].dateVibes).toEqual(['spicy_30']);
  });

  it('rejects photo-like smooth gradient images via the style gate before encoding', async () => {
    const work = makeTmpDir();
    const srcDir = join(work, 'photo-like');
    const panelsDir = join(work, 'panels');
    const manifestPath = join(work, 'panels.manifest.json');
    mkdirSync(srcDir, { recursive: true });

    await makeSmoothGradientPng(join(srcDir, 'wide-photo.png'), 1536, 1024);
    await expect(
      addPanelSet({ folder: srcDir, id: 'beach', label: 'Biển', manifestPath, panelsDir })
    ).rejects.toThrow(/edge.*smoothMid|phong cách manga|panel-library\.md/i);
    expect(existsSync(manifestPath)).toBe(false);
    expect(existsSync(join(panelsDir, 'beach', 'wide-photo.webp'))).toBe(false);
  });

  it('rejects wrong dimensions, transparency, and bordered images without touching manifest', async () => {
    const work = makeTmpDir();
    const manifestPath = join(work, 'panels.manifest.json');
    const panelsDir = join(work, 'panels');

    const badSizeDir = join(work, 'bad-size');
    mkdirSync(badSizeDir, { recursive: true });
    await makeFullBleedPng(join(badSizeDir, 'wide-1.png'), 1024, 1024);
    await expect(
      addPanelSet({ folder: badSizeDir, id: 'beach', label: 'Biển', manifestPath, panelsDir })
    ).rejects.toThrow(/1536×1024/);
    expect(existsSync(manifestPath)).toBe(false);

    const alphaDir = join(work, 'bad-alpha');
    mkdirSync(alphaDir, { recursive: true });
    await sharp({
      create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toFile(join(alphaDir, 'insert-1.png'));
    await expect(
      addPanelSet({ folder: alphaDir, id: 'beach', label: 'Biển', manifestPath, panelsDir })
    ).rejects.toThrow(/trong suốt|opaque/i);
    expect(existsSync(manifestPath)).toBe(false);

    const borderedDir = join(work, 'bad-border');
    mkdirSync(borderedDir, { recursive: true });
    await makeBorderedPng(join(borderedDir, 'close-1.png'), 1024, 1024, 255);
    await expect(
      addPanelSet({ folder: borderedDir, id: 'beach', label: 'Biển', manifestPath, panelsDir })
    ).rejects.toThrow(/tràn mép|full-bleed/i);
    expect(existsSync(manifestPath)).toBe(false);
  });

  it('runs cleanly as a CLI script against custom --manifest and --panels-dir paths', async () => {
    const work = makeTmpDir();
    const srcDir = join(work, 'cli-cafe');
    const panelsDir = join(work, 'panels');
    const manifestPath = join(work, 'panels.manifest.json');
    mkdirSync(srcDir, { recursive: true });
    await makeFullBleedPng(join(srcDir, 'insert-1.png'), 1024, 1024);

    const stdout = execFileSync(
      'node',
      [
        'scripts/add-panel-set.mjs',
        srcDir,
        '--id', 'cafe',
        '--label', 'Cà phê',
        '--keywords', 'cà phê, trà sữa',
        '--stage-vibes', 'chill,food',
        '--manifest', manifestPath,
        '--panels-dir', panelsDir,
      ],
      { encoding: 'utf8' }
    );
    const summary = JSON.parse(stdout);
    expect(summary.id).toBe('cafe');
    expect(summary.counts.insert).toBe(1);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    expect(manifest.sets[0].keywords).toEqual(['ca phe', 'tra sua']);
    expect(existsSync(join(panelsDir, 'cafe', 'insert-1.webp'))).toBe(true);
  });
});

describe('encodeWebpWithinBudget', () => {
  it('shrinks screentone-heavy art instead of crushing its quality when full size cannot fit', async () => {
    // Fine dot noise compresses like real screentone: it will not fit a tight budget at full size.
    const dir = makeTmpDir();
    const file = join(dir, 'insert-noise.png');
    const size = 1024;
    const raw = Buffer.alloc(size * size * 3);
    let seed = 7;
    for (let i = 0; i < size * size; i++) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      raw.fill(seed >>> 24 > 128 ? 24 : 248, i * 3, i * 3 + 3);
    }
    await sharp(raw, { raw: { width: size, height: size, channels: 3 } }).png().toFile(file);
    const fileBytes = readFileSync(file);
    const fullAtFloor = (await sharp(fileBytes).webp({ quality: 46, effort: 6 }).toBuffer()).length;
    const budget = Math.round(fullAtFloor * 0.55);

    const out = await encodeWebpWithinBudget(file, budget);
    const meta = await sharp(out).metadata();
    expect(out.length).toBeLessThanOrEqual(budget);
    expect(meta.width).toBeLessThan(size);
    expect(meta.width! / meta.height!).toBeCloseTo(1, 2);
  }, 60_000);
});
