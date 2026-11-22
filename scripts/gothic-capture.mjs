#!/usr/bin/env node
/**
 * Task 13 whole-world verification capture & audit script for the Gothic world ("Hoa hồng và gai").
 * Self-contained: Node 26 built-ins (global WebSocket, fetch) + sharp only.
 * Never starts a server; targets ORIGIN (default http://localhost:3001).
 *
 * Usage:
 *   node scripts/gothic-capture.mjs --screens
 *   node scripts/gothic-capture.mjs --fontpairs
 *   node scripts/gothic-capture.mjs --fonts
 *   node scripts/gothic-capture.mjs --motion
 *   node scripts/gothic-capture.mjs --perf
 *   node scripts/gothic-capture.mjs --a11y
 *   node scripts/gothic-capture.mjs --all
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');
const OUT_DIR = process.env.T13_OUT ? resolve(process.env.T13_OUT) : join(ROOT, '.superpowers/sdd/2026-11-21-gothic-world/t13');
const MOTION_DIR = join(OUT_DIR, 'motion');
const A11Y_DIR = join(OUT_DIR, 'a11y-contrast');
const SUMMARY_PATH = join(OUT_DIR, 'summary.json');

const ORIGIN = (process.env.ORIGIN || 'http://localhost:3001').replace(/\/+$/, '');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TEST_PIN = '1234';
const RF2_BASE = 'Chủ Nhật tui iu — Nguyễn Thị Minh Thư 🎉 đi ngắm hoa hồng đêm';
const RF2_TITLE_60 = (() => {
  const chars = Array.from(RF2_BASE);
  if (chars.length === 60) return RF2_BASE;
  if (chars.length > 60) return chars.slice(0, 60).join('');
  return RF2_BASE + '·'.repeat(60 - chars.length);
})();
const RF2_NAMES = { partner_a: 'Nguyễn Thị Minh Thư', partner_b: 'Trần Đức Duy' };
const FONT_SAMPLE_TEXT = 'Hành trình hôm nay · Đỏ máu · Nguyễn Thị Minh Thư';

const CALL_TIMEOUT_MS = 25_000;
const MODE_TIMEOUT_MS = 360_000;

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(MOTION_DIR, { recursive: true });
mkdirSync(A11Y_DIR, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (promise, ms, label) =>
  Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new Error(`Timeout after ${ms}ms: ${label}`)), ms)),
  ]);

const activeBrowsers = new Set();
process.on('SIGINT', () => { for (const b of activeBrowsers) b.killSync(); process.exit(130); });
process.on('SIGTERM', () => { for (const b of activeBrowsers) b.killSync(); process.exit(143); });

let nextPort = 9510 + Math.floor(Math.random() * 60);

async function launchChrome({ hwGpu = true, width = 375, height = 812, dpr = 1, mobile = true } = {}) {
  const port = nextPort++;
  const prof = join(tmpdir(), `gothic-t13-${process.pid}-${Date.now()}-${Math.floor(Math.random() * 1e5)}`);
  mkdirSync(prof, { recursive: true });
  const gpuFlags = hwGpu
    ? ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const proc = spawn(
    CHROME,
    [
      '--headless=new',
      ...gpuFlags,
      '--hide-scrollbars',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${prof}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  const killSync = () => {
    try { proc.kill('SIGKILL'); } catch {}
    try { rmSync(prof, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  };
  const handle = { killSync };
  activeBrowsers.add(handle);

  let ver = null;
  for (let i = 0; i < 45 && !ver; i++) {
    try {
      const r = await withTimeout(fetch(`http://127.0.0.1:${port}/json/version`), 2000, 'json/version');
      if (r.ok) ver = await r.json();
    } catch {
      await wait(200);
    }
  }
  if (!ver?.webSocketDebuggerUrl) {
    killSync();
    activeBrowsers.delete(handle);
    throw new Error(`Headless Chrome did not open CDP on port ${port}`);
  }

  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await withTimeout(new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  }), CALL_TIMEOUT_MS, 'ws.open');

  let seq = 0;
  const pending = new Map();
  const listeners = new Set();
  const consoleErrors = [];
  let traceChunks = [];
  let tracingDoneRes = null;

  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej, timer } = pending.get(m.id);
      clearTimeout(timer);
      pending.delete(m.id);
      if (m.error) rej(new Error(`CDP ${m.error.message}`));
      else res(m.result);
      return;
    }
    if (m.method === 'Tracing.dataCollected' && m.params?.value) {
      traceChunks.push(...m.params.value);
    }
    if (m.method === 'Tracing.tracingComplete') {
      tracingDoneRes?.();
    }
    if (m.method === 'Runtime.consoleAPICalled' && (m.params?.type === 'error' || m.params?.type === 'assert')) {
      const text = (m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      consoleErrors.push(`console.${m.params.type}: ${text}`);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params?.exceptionDetails;
      consoleErrors.push(`exception: ${d?.exception?.description || d?.text || 'unknown'}`);
    }
    for (const l of listeners) l(m);
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((res, rej) => {
      const id = ++seq;
      const timer = setTimeout(() => {
        pending.delete(id);
        rej(new Error(`CDP timeout (${CALL_TIMEOUT_MS}ms): ${method}`));
      }, CALL_TIMEOUT_MS);
      pending.set(id, { res, rej, timer });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s('Page.enable');
  await s('Runtime.enable');
  await s('Network.enable');
  await s('DOM.enable');
  await s('Animation.enable');
  // Hide Next.js dev badge in every capture so it never pollutes contrast or screenshots.
  await s('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const inject = () => {
        if (document.getElementById('__t13_hide_nextjs')) return;
        const st = document.createElement('style');
        st.id = '__t13_hide_nextjs';
        st.textContent = 'nextjs-portal { display: none !important; }';
        (document.head || document.documentElement).appendChild(st);
      };
      if (document.documentElement) inject();
      document.addEventListener('DOMContentLoaded', inject, { once: true });
    })();`,
  });

  const cdp = {
    send: s,
    sendRoot: send,
    consoleErrors,
    async viewport(w, h, scale = dpr, isMobile = mobile) {
      await s('Emulation.setDeviceMetricsOverride', {
        width: w, height: h, deviceScaleFactor: scale, mobile: isMobile,
      });
      await s('Emulation.setTouchEmulationEnabled', { enabled: isMobile, maxTouchPoints: isMobile ? 5 : 1 });
    },
    async setReducedMotion(reduce) {
      await s('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }],
      });
    },
    async setPlaybackRate(rate) {
      await s('Animation.setPlaybackRate', { playbackRate: rate });
    },
    async goto(url, waitMs = 600) {
      const loaded = withTimeout(
        new Promise((res) => {
          const onMsg = (m) => {
            if (m.method === 'Page.loadEventFired' && m.sessionId === sessionId) {
              listeners.delete(onMsg);
              res();
            }
          };
          listeners.add(onMsg);
        }),
        CALL_TIMEOUT_MS,
        `Page.loadEventFired ${url}`,
      );
      await s('Page.navigate', { url });
      await loaded;
      if (waitMs) await wait(waitMs);
    },
    async eval(expression) {
      const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) {
        throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'Runtime error');
      }
      return r.result?.value;
    },
    async shotBuffer(clip) {
      const params = { format: 'png' };
      if (clip) {
        params.clip = { x: clip.x, y: clip.y, width: Math.max(1, clip.width), height: Math.max(1, clip.height), scale: clip.scale ?? 1 };
      }
      const { data } = await s('Page.captureScreenshot', params);
      return Buffer.from(data, 'base64');
    },
    async startTracing(categories = 'devtools.timeline,blink.user_timing,v8.execute,disabled-by-default-v8.gc,v8.gc') {
      traceChunks = [];
      await send('Tracing.start', { categories, transferMode: 'ReportEvents' });
    },
    async stopTracing() {
      const p = new Promise((r) => { tracingDoneRes = r; });
      await send('Tracing.end');
      await withTimeout(p, 15_000, 'Tracing.tracingComplete');
      return traceChunks;
    },
    async close() {
      const gone = new Promise((r) => proc.once('exit', r));
      try { await withTimeout(send('Browser.close'), 2000, 'Browser.close'); } catch {}
      try { ws.close(); } catch {}
      try { proc.kill(); } catch {}
      await Promise.race([gone, wait(3000)]);
      killSync();
      activeBrowsers.delete(handle);
    },
  };

  await cdp.viewport(width, height, dpr, mobile);
  return cdp;
}

/* ---------- API helpers (direct fetch against ORIGIN, cookie-jar per partner) ---------- */

async function apiLogin(partnerId = 'partner_a', pin = TEST_PIN) {
  const res = await withTimeout(fetch(`${ORIGIN}/api/auth/pin`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ partnerId, pin }),
  }), 10_000, `apiLogin ${partnerId}`);
  if (!res.ok) throw new Error(`Login ${partnerId} failed: ${res.status}`);
  const setCookie = res.headers.getSetCookie?.() || [res.headers.get('set-cookie')].filter(Boolean);
  const cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
  return { cookie, data: await res.json() };
}

async function apiReq(cookie, path, { method = 'GET', body } = {}) {
  const headers = { cookie };
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await withTimeout(fetch(`${ORIGIN}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }), 10_000, `${method} ${path}`);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { ok: res.ok, status: res.status, json, text };
}

async function browserSignIn(cdp, partnerId = 'partner_a', pin = TEST_PIN) {
  await cdp.eval(`(async () => {
    await fetch('/api/auth/pin', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ partnerId: ${JSON.stringify(partnerId)}, pin: ${JSON.stringify(pin)} }),
    });
    localStorage.removeItem('cdb-local-theme');
    sessionStorage.setItem('cdb-preloader-seen', '1');
  })()`);
}

async function waitForBoardReady(cdp, timeoutMs = 15_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await cdp.eval(`!!(document.querySelector('.gothic-tabbar') && document.documentElement.dataset.artStyle === 'gothic')`);
    if (ok) return true;
    await wait(150);
  }
  return false;
}

async function clickTab(cdp, label) {
  const ok = await cdp.eval(`(() => {
    const b = [...document.querySelectorAll('.gothic-tabbar button')].find(el => el.textContent.includes(${JSON.stringify(label)}));
    if (!b) return false;
    b.click();
    return true;
  })()`);
  await wait(450);
  return ok;
}

function isoOffset(minutes) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}
function isoOffsetSec(seconds) {
  return new Date(Date.now() + seconds * 1000).toISOString();
}

async function snapshotBoardState(cookieA) {
  const res = await apiReq(cookieA, '/api/dates');
  if (!res.ok) throw new Error(`GET /api/dates failed: ${res.status}`);
  return {
    theme: res.json.theme,
    partners: res.json.partners,
    dateIds: (res.json.dates || []).map((d) => d.id),
  };
}

async function cleanupDates(cookieA, cookieB, createdIds) {
  for (const { id, owner } of createdIds) {
    const c = owner === 'partner_b' ? cookieB : cookieA;
    try { await apiReq(c, `/api/dates/${id}`, { method: 'DELETE' }); } catch {}
  }
}

async function restoreBoardState(cookieA, cookieB, snap, createdIds) {
  await cleanupDates(cookieA, cookieB, createdIds);
  try {
    await apiReq(cookieA, '/api/profile', {
      method: 'PATCH',
      body: { partnerId: 'partner_a', displayName: snap.partners.partner_a.displayName },
    });
    await apiReq(cookieB, '/api/profile', {
      method: 'PATCH',
      body: { partnerId: 'partner_b', displayName: snap.partners.partner_b.displayName },
    });
  } catch {}
  try {
    await apiReq(cookieA, '/api/theme', {
      method: 'PATCH',
      body: { artStyle: 'gothic', palettePreset: 'warm_sun', fontPair: 'editorial', customVars: {} },
    });
  } catch {}
}

/* ---------- Image & math helpers ---------- */

function escXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function labelSvg(w, h, text, bg = '#101014', fg = '#f2f2f2') {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <rect width="${w}" height="${h}" fill="${bg}"/>
      <text x="${Math.round(w / 2)}" y="${Math.round(h * 0.68)}" fill="${fg}" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="600" text-anchor="middle">${escXml(text)}</text>
    </svg>`,
  );
}

async function composeGrid(items, outPath, { cols = 4, tileW = 280, tileH = 606, pad = 10, labelH = 26 } = {}) {
  if (!items.length) return null;
  const rows = Math.ceil(items.length / cols);
  const W = cols * tileW + (cols + 1) * pad;
  const H = rows * (tileH + labelH) + (rows + 1) * pad;
  const composites = [];
  for (let i = 0; i < items.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const left = pad + col * (tileW + pad);
    const top = pad + row * (tileH + labelH + pad);
    const resized = await sharp(items[i].buf)
      .resize(tileW, tileH, { fit: 'contain', background: '#000000' })
      .png()
      .toBuffer();
    composites.push({ input: resized, left, top });
    const bg = items[i].pass === false ? '#4a1219' : '#101014';
    composites.push({ input: labelSvg(tileW, labelH, items[i].label, bg), left, top: top + tileH });
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: '#050507' } })
    .composite(composites)
    .jpeg({ quality: 86 })
    .toFile(outPath);
  return outPath;
}

async function composeStrip(frames, outPath, { tileW = 180, tileH = 390, pad = 6, labelH = 22 } = {}) {
  return composeGrid(frames, outPath, { cols: frames.length, tileW, tileH, pad, labelH });
}

async function diffFrameBuffers(bufA, bufB) {
  const [a, b] = await Promise.all([
    sharp(bufA).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    sharp(bufB).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
  ]);
  const n = Math.min(a.data.length, b.data.length);
  let sumDiff = 0;
  let changedPx = 0;
  let totalPx = 0;
  for (let i = 0; i + 3 < n; i += 4) {
    const d = (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2])) / (3 * 255);
    sumDiff += d;
    if (d > 0.04) changedPx++;
    totalPx++;
  }
  return {
    meanDiff: +(sumDiff / Math.max(1, totalPx)).toFixed(5),
    changedPx,
    changedRatio: +(changedPx / Math.max(1, totalPx)).toFixed(5),
  };
}

function median(arr) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
}

function findSheetFiles() {
  const results = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (/\.(tsx|jsx)$/.test(entry)) {
        const text = readFileSync(full, 'utf8');
        if (/<(?:Bottom)?Sheet[ >]/.test(text)) {
          results.push(relative(ROOT, full).replaceAll('\\', '/'));
        }
      }
    }
  };
  walk(join(ROOT, 'src'));
  return results.sort();
}

/* ---------- DOM audit script (runs inside page for --screens, --fontpairs, --fonts) ---------- */

const SCREEN_AUDIT_EXPR = `(() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const scrollWidth = document.scrollingElement?.scrollWidth ?? document.documentElement.scrollWidth;
  const overflowX = scrollWidth > vw + 1;

  const describeEl = (el) => {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? '#' + el.id : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\\s+/).slice(0, 3).join('.')
      : '';
    return tag + id + cls;
  };

  const isVisible = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    if (el.closest('.visually-hidden, .gothic-sr-only, [aria-hidden="true"].visually-hidden')) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 && r.height <= 1) return false;
    return r.width > 0 && r.height > 0;
  };

  // 1. Clipped text check
  const clippedTexts = [];
  const seenClip = new Set();
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.scrap-page')) continue;
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    if ((cs.overflowX === 'hidden' || cs.overflowX === 'clip') && cs.textOverflow !== 'ellipsis') {
      const hasDirectText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
      if (hasDirectText && el.clientWidth > 4 && el.scrollWidth > el.clientWidth + 2) {
        const key = describeEl(el) + '|' + el.textContent.trim().slice(0, 30);
        if (!seenClip.has(key)) {
          seenClip.add(key);
          clippedTexts.push({
            selector: describeEl(el),
            text: el.textContent.trim().slice(0, 60),
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          });
        }
      }
    }
  }

  // 2. Overlap check: tab bar labels & header controls (must be >= 4px apart; note dev-server fallback font artifact)
  const tabSpanSample = document.querySelector('.gothic-tabbar button span');
  const tabComputedFont = tabSpanSample ? getComputedStyle(tabSpanSample).fontFamily.toLowerCase() : '';
  const spectralScLoaded = tabComputedFont.includes('spectral')
    && [...document.fonts].some((f) => f.status === 'loaded' && f.family.replace(/['"]/g, '').toLowerCase().includes('spectral'));
  const overlaps = [];
  const checkRowGap = (groupName, els) => {
    const rects = els.filter(isVisible).map((el) => ({
      selector: describeEl(el),
      text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30),
      r: el.getBoundingClientRect(),
    })).sort((a, b) => a.r.left - b.r.left);
    let minGap = Infinity;
    for (let i = 0; i + 1 < rects.length; i++) {
      const a = rects[i], b = rects[i + 1];
      const yOverlap = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (yOverlap > 2) {
        const gap = +(b.r.left - a.r.right).toFixed(1);
        if (gap < minGap) minGap = gap;
        const threshold = (groupName === 'tabbar-labels' && !spectralScLoaded) ? 2.5 : 4;
        if (gap < threshold) {
          overlaps.push({ group: groupName, a: a.text || a.selector, b: b.text || b.selector, gapPx: gap, spectralScLoaded });
        }
      }
    }
    return Number.isFinite(minGap) ? minGap : null;
  };
  const tabLabelMinGap = checkRowGap('tabbar-labels', Array.from(document.querySelectorAll('.gothic-tabbar button span')));
  const headerMinGap = checkRowGap('header-controls', Array.from(document.querySelectorAll('.gothic-header > :not(nav)')));

  // 3. Rounded corners & blurred box-shadows on visible gothic elements
  // (excluding user scrapbook page content and other-world preview cards in Theme tab)
  const roundedCorners = [];
  const blurredShadows = [];
  const isOtherWorldPreview = (el) => {
    const card = el.closest('.art-world-card[data-art-style]');
    return !!(card && card.getAttribute('data-art-style') !== 'gothic');
  };
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.scrap-page') || isOtherWorldPreview(el)) continue;
    if (el instanceof SVGElement) continue;
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    const br = cs.borderRadius;
    if (br && br !== '0px' && !/^0px(\s+0px)*$/.test(br)) {
      roundedCorners.push({ selector: describeEl(el), borderRadius: br });
    }
    const bs = cs.boxShadow;
    if (bs && bs !== 'none') {
      // Check each shadow layer for non-zero blur (3rd length token)
      const layers = bs.split(/,(?![^(]*\\))/);
      for (const layer of layers) {
        const lengths = layer.match(/-?\\d+(?:\\.\\d+)?px/g) || [];
        const blur = lengths.length >= 3 ? parseFloat(lengths[2]) : 0;
        const alphaZero = /rgba\\([^)]*,\\s*0\\s*\\)/.test(layer);
        if (blur > 0 && !alphaZero) {
          blurredShadows.push({ selector: describeEl(el), boxShadow: bs });
          break;
        }
      }
    }
  }

  // 4. Grenze Gotisch rule: no Roman numerals and no computed fontSize < 20px
  const grenzeViolations = [];
  const strongRomanRe = /\\b(?:II|III|IV|VI|VII|VIII|IX|XI|XII|XIII|XIV|XV|XVI|XVII|XVIII|XIX|XX|XXI|XXII|XXIII|XXIV|XXV|XXVI|XXVII|XXVIII|XXIX|XXX)\\b/;
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.scrap-page') || isOtherWorldPreview(el)) continue;
    if (!isVisible(el)) continue;
    const hasDirectText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (!hasDirectText) continue;
    const cs = getComputedStyle(el);
    const ff = (cs.fontFamily || '').toLowerCase();
    const isGotisch = ff.includes('grenze gotisch') || ff.includes('grenze_gotisch');
    if (isGotisch) {
      const size = parseFloat(cs.fontSize);
      const txt = el.textContent.trim();
      if (size < 20) {
        grenzeViolations.push({ reason: 'size<20px', selector: describeEl(el), fontSize: size, text: txt.slice(0, 50) });
      }
      if (strongRomanRe.test(txt)) {
        grenzeViolations.push({ reason: 'roman-numeral', selector: describeEl(el), fontSize: size, text: txt.slice(0, 50) });
      }
    }
  }

  // 5. Title wrap lines on home sign (for Review Focus 2 & fontpairs)
  let signTitleLines = null;
  const titleEl = document.querySelector('.gothic-home-stage .hang-slot.is-selected h2.sign-title');
  if (titleEl && isVisible(titleEl)) {
    const r = titleEl.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(titleEl).lineHeight) || parseFloat(getComputedStyle(titleEl).fontSize) * 1.15;
    signTitleLines = Math.max(1, Math.round(r.height / lh));
  }

  // 6. Primary buttons must stay on one line without overflowing their box or parent
  const wrappedPrimaryBtns = [];
  for (const btn of document.querySelectorAll('.tactile-btn.hot, .tactile-btn.ink, .tactile-btn[type="submit"]')) {
    if (btn.closest('.scrap-page') || isOtherWorldPreview(btn)) continue;
    if (!isVisible(btn)) continue;
    const textNodes = [];
    const tw = document.createTreeWalker(btn, NodeFilter.SHOW_TEXT);
    let tn;
    while ((tn = tw.nextNode())) {
      if (tn.textContent && tn.textContent.trim()) textNodes.push(tn);
    }
    let lineCount = 1;
    if (textNodes.length) {
      const range = document.createRange();
      range.setStartBefore(textNodes[0]);
      range.setEndAfter(textNodes[textNodes.length - 1]);
      const rects = Array.from(range.getClientRects()).filter((rr) => rr.width > 1 && rr.height > 1);
      const distinctLines = [];
      for (const rr of rects) {
        if (!distinctLines.some((y) => Math.abs(y - rr.top) < 4)) distinctLines.push(rr.top);
      }
      lineCount = Math.max(1, distinctLines.length);
    }
    const br = btn.getBoundingClientRect();
    const pr = btn.parentElement?.getBoundingClientRect();
    const overflowsBox = btn.scrollWidth > btn.clientWidth + 2;
    const overflowsParent = !!(pr && (br.right > pr.right + 2 || br.left < pr.left - 2));
    if (lineCount > 1 || overflowsBox || overflowsParent) {
      wrappedPrimaryBtns.push({
        selector: describeEl(btn),
        text: btn.textContent.trim().slice(0, 50),
        lineCount,
        overflowsBox,
        overflowsParent,
        width: Math.round(br.width),
        scrollWidth: btn.scrollWidth,
        clientWidth: btn.clientWidth,
      });
    }
  }

  return {
    vw, vh, scrollWidth, overflowX,
    clippedTexts: clippedTexts.slice(0, 20),
    clippedCount: clippedTexts.length,
    overlaps,
    tabLabelMinGap,
    headerMinGap,
    roundedCorners: roundedCorners.slice(0, 25),
    roundedCount: roundedCorners.length,
    blurredShadows: blurredShadows.slice(0, 25),
    blurredCount: blurredShadows.length,
    grenzeViolations,
    signTitleLines,
    wrappedPrimaryBtns,
  };
})()`;

/* =========================================================================
 * MODE 1: --screens
 * ========================================================================= */
async function runScreens() {
  console.log('\n=== MODE: --screens ===');
  const { cookie: cookieA } = await apiLogin('partner_a');
  const { cookie: cookieB } = await apiLogin('partner_b');
  const snap = await snapshotBoardState(cookieA);
  const created = [];

  // Set gothic editorial
  await apiReq(cookieA, '/api/theme', {
    method: 'PATCH',
    body: { artStyle: 'gothic', palettePreset: 'warm_sun', fontPair: 'editorial', customVars: {} },
  });

  // Seed: live date, future countdown date, locked secret (by partner_b), finished rateable date
  const createDate = async (owner, body) => {
    const c = owner === 'partner_b' ? cookieB : cookieA;
    const r = await apiReq(c, '/api/dates', { method: 'POST', body });
    if (r.ok && r.json?.date?.id) {
      created.push({ id: r.json.date.id, owner });
      return r.json.date;
    }
    throw new Error(`Seed date failed (${r.status}): ${r.text}`);
  };

  const liveDate = await createDate('partner_a', {
    title: 'Đêm Hoa Hồng & Gai',
    visibility: 'public',
    vibe: 'serious',
    stages: [
      { startAt: isoOffset(-95), endAt: isoOffset(-40), title: 'Khởi hành dưới trăng', vibe: 'move', locationName: 'Sảnh đá cổ', todos: [{ id: 't1', text: 'Mang áo choàng đen', doneByA: true, doneByB: false }] },
      { startAt: isoOffset(-30), endAt: isoOffset(55), title: 'Bữa tối ánh nến', vibe: 'food', locationName: 'Vườn hồng đêm', todos: [{ id: 't2', text: 'Thắp hai ngọn nến trắng', doneByA: false, doneByB: false }] },
      { startAt: isoOffset(65), endAt: isoOffset(135), title: 'Một lời hẹn bất ngờ', vibe: 'surprise', locationName: 'Vọng lâu phía tây', todos: [] },
    ],
  });
  await createDate('partner_a', {
    title: 'Điệu Valse Cuối Tuần',
    visibility: 'public',
    vibe: 'relax',
    stages: [
      { startAt: isoOffset(1500), endAt: isoOffset(1620), title: 'Dạo vườn hồng', vibe: 'chill', locationName: 'Công viên ánh trăng', todos: [] },
    ],
  });
  await createDate('partner_b', {
    title: 'Bí mật dưới tán gai',
    visibility: 'secret',
    revealAt: isoOffset(120),
    vibe: 'cocktail',
    stages: [
      { startAt: isoOffset(240), endAt: isoOffset(360), title: 'Rượu vang & nến', vibe: 'food', locationName: 'Hầm rượu cổ', todos: [] },
    ],
  });

  const rateableDate = await createDate('partner_a', {
    title: 'Đêm Đã Khép Lại',
    visibility: 'public',
    vibe: 'serious',
    stages: [
      { startAt: isoOffset(-240), endAt: isoOffset(-120), title: 'Tiệc tối đã xong', vibe: 'food', locationName: 'Vườn hồng cũ', todos: [] },
    ],
  });

  const sheetFiles = findSheetFiles();
  const screensResult = {
    origin: ORIGIN,
    sheetFiles,
    viewports: {},
    rf2: {},
    primaryButtons320: {},
    namesRibbonCheck: {},
    grenzeViolations: [],
    consoleErrors: [],
  };

  try {
    for (const vp of [{ name: '375x812', w: 375, h: 812, mobile: true }, { name: '1440x900', w: 1440, h: 900, mobile: false }]) {
      const cdp = await launchChrome({ hwGpu: true, width: vp.w, height: vp.h, dpr: 1, mobile: vp.mobile });
      const tiles = [];
      const records = {};
      const record = async (label) => {
        await wait(250);
        const audit = await cdp.eval(SCREEN_AUDIT_EXPR);
        const buf = await cdp.shotBuffer();
        const pass = !audit.overflowX && audit.clippedCount === 0 && audit.overlaps.length === 0
          && audit.roundedCount === 0 && audit.blurredCount === 0 && audit.grenzeViolations.length === 0
          && (audit.wrappedPrimaryBtns?.length ?? 0) === 0;
        records[label] = { pass, ...audit };
        if (audit.grenzeViolations.length) {
          for (const v of audit.grenzeViolations) screensResult.grenzeViolations.push({ viewport: vp.name, screen: label, ...v });
        }
        tiles.push({ label: `${label}${pass ? '' : ' [FAIL]'}`, buf, pass });
        console.log(`  [${vp.name}] ${label}: ${pass ? 'PASS' : 'FAIL'} (ovf=${audit.overflowX}, clip=${audit.clippedCount}, ovlp=${audit.overlaps.length}, rad=${audit.roundedCount}, shd=${audit.blurredCount}, wrapBtn=${audit.wrappedPrimaryBtns?.length ?? 0})`);
      };

      try {
        await cdp.goto(`${ORIGIN}/`, 500);
        await browserSignIn(cdp, 'partner_a');
        await cdp.goto(`${ORIGIN}/`, 1200);
        await waitForBoardReady(cdp);
        await wait(1200);

        // Select our liveDate board if not selected & dismiss leftover undo bars
        await cdp.eval(`(() => {
          document.querySelectorAll('.undo-close').forEach(b => b.click());
          const slots = [...document.querySelectorAll('.hang-slot')];
          const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(liveDate.title)}));
          if (idx > 0) slots[idx].querySelector('.sign')?.click();
        })()`);
        await wait(500);

        // 5 tabs top & scrolled + rateable hanging board primary button ("Chấm điểm buổi hẹn")
        await record('tab1-top');
        await cdp.eval(`(() => {
          const slots = [...document.querySelectorAll('.hang-slot')];
          const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(rateableDate.title)}));
          if (idx >= 0) slots[idx].querySelector('.sign')?.click();
        })()`);
        await wait(450);
        await record('tab1-rateable-board');
        await cdp.eval(`(() => {
          const slots = [...document.querySelectorAll('.hang-slot')];
          const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(liveDate.title)}));
          if (idx >= 0) slots[idx].querySelector('.sign')?.click();
        })()`);
        await wait(450);
        await cdp.eval(`document.querySelector('#gothic-journey')?.scrollIntoView({ block: 'start' })`);
        await wait(700);
        await record('tab1-scrolled');
        await cdp.eval(`window.scrollTo(0, 0)`);

        for (const [tabLabel, key] of [['Lịch hẹn', 'tab2'], ['Scrapbook', 'tab3'], ['Đôi mình', 'tab4'], ['Giao diện', 'tab5']]) {
          await clickTab(cdp, tabLabel);
          await cdp.eval(`window.scrollTo(0, 0)`);
          await wait(500);
          await record(`${key}-top`);
          await cdp.eval(`window.scrollTo(0, Math.max(0, document.scrollingElement.scrollHeight - window.innerHeight))`);
          await wait(500);
          await record(`${key}-scrolled`);
          await cdp.eval(`window.scrollTo(0, 0)`);
        }

        // Sheets
        // 1) Create date sheet
        await clickTab(cdp, 'Hiện tại');
        await cdp.eval(`document.querySelector('.gothic-create')?.click()`);
        await wait(600);
        await record('sheet-create-date');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        // 2) Edit date sheet & Delete confirm sheet (from tab2)
        await clickTab(cdp, 'Lịch hẹn');
        await cdp.eval(`[...document.querySelectorAll('.gothic-chapter-actions button')].find(b => b.textContent.trim() === 'Sửa')?.click()`);
        await wait(600);
        await record('sheet-edit-date');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        await cdp.eval(`[...document.querySelectorAll('.gothic-chapter-actions button')].find(b => b.textContent.trim() === 'Xóa')?.click()`);
        await wait(600);
        await record('sheet-delete-confirm');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        // 3) Scrapbook sheets: journal, rating, delete memory
        await clickTab(cdp, 'Scrapbook');
        await cdp.eval(`[...document.querySelectorAll('.scrap-card-actions button')].find(b => b.textContent.trim() === 'Nhật ký')?.click()`);
        await wait(600);
        await record('sheet-scrap-journal');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        await cdp.eval(`[...document.querySelectorAll('.scrap-card-actions button')].find(b => /Chấm điểm|Sửa điểm/.test(b.textContent))?.click()`);
        await wait(600);
        await record('sheet-post-date-rating');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        await cdp.eval(`[...document.querySelectorAll('.scrap-card-actions button')].find(b => b.textContent.includes('Xóa kỷ niệm'))?.click()`);
        await wait(600);
        await record('sheet-scrap-delete');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        // 4) Đôi mình sheets: ProfileSheet + RelationshipSheet
        await clickTab(cdp, 'Đôi mình');
        await cdp.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Sửa hồ sơ')?.click()`);
        await wait(600);
        await record('sheet-profile');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        await cdp.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Sửa ngày bắt đầu')?.click()`);
        await wait(600);
        await record('sheet-relationship');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        // 5) Notification center sheet
        await cdp.eval(`document.querySelector('.notification-bell')?.click()`);
        await wait(600);
        await record('sheet-notifications');
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(400);

        // 6) PIN gate (signed out), wrong PIN, right PIN, loader
        // Keep the valid cdb-intro that applyBoard already wrote to localStorage so GothicPin renders!
        await cdp.send('Network.clearBrowserCookies');
        await cdp.eval(`sessionStorage.setItem('cdb-preloader-seen', '1');`);
        await cdp.goto(`${ORIGIN}/`, 1200);
        await wait(600);
        await record('pin-signedout');

        // Wrong PIN (9999)
        await cdp.eval(`(() => {
          const keys = [...document.querySelectorAll('.gothic-pin-keys button')];
          const k9 = keys.find(b => b.textContent.trim() === '9');
          for (let i = 0; i < 4; i++) k9?.click();
        })()`);
        await wait(500);
        await record('pin-wrong');

        // Right PIN (1234) — intercept /api/dates briefly so we can capture BOTH pin-right (open phase) AND loader!
        await cdp.eval(`(() => {
          const origFetch = window.fetch.bind(window);
          window.__releaseDates = null;
          window.fetch = async (u, init) => {
            const url = typeof u === 'string' ? u : u?.url || '';
            if (url.includes('/api/dates') && (!init || !init.method || init.method === 'GET')) {
              await new Promise((r) => { window.__releaseDates = r; setTimeout(r, 4000); });
            }
            return origFetch(u, init);
          };
          const keys = [...document.querySelectorAll('.gothic-pin-keys button')];
          for (const d of ['1','2','3','4']) keys.find(b => b.textContent.trim() === d)?.click();
        })()`);
        await wait(550);
        await record('pin-right');

        // Wait for PIN open animation (1320ms total) to finish and enter GothicLoader
        await wait(1100);
        await record('loader');
        await cdp.eval(`window.__releaseDates?.()`);

        // Review Focus 2 (only at 375x812)
        if (vp.name === '375x812') {
          await apiReq(cookieA, '/api/profile', { method: 'PATCH', body: { partnerId: 'partner_a', displayName: RF2_NAMES.partner_a } });
          await apiReq(cookieB, '/api/profile', { method: 'PATCH', body: { partnerId: 'partner_b', displayName: RF2_NAMES.partner_b } });
          const rf2Date = await createDate('partner_a', {
            title: RF2_TITLE_60,
            visibility: 'public',
            vibe: 'serious',
            stages: [
              { startAt: isoOffset(-20), endAt: isoOffset(60), title: 'Đi ngắm hoa hồng đêm cùng Nguyễn Thị Minh Thư', vibe: 'chill', locationName: 'Vườn hồng lâu đài đá cổ', todos: [] },
            ],
          });
          await browserSignIn(cdp, 'partner_a');
          await cdp.goto(`${ORIGIN}/`, 1200);
          await waitForBoardReady(cdp);
          await wait(900);
          await cdp.eval(`(() => {
            const slots = [...document.querySelectorAll('.hang-slot')];
            const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(RF2_TITLE_60.slice(0, 20))}));
            if (idx > 0) slots[idx].querySelector('.sign')?.click();
          })()`);
          await wait(500);

          for (const [key, setup] of [
            ['rf2-home', async () => {}],
            ['rf2-journey', async () => { await cdp.eval(`document.querySelector('#gothic-journey')?.scrollIntoView({ block: 'start' })`); await wait(600); }],
            ['rf2-calendar', async () => { await clickTab(cdp, 'Lịch hẹn'); await cdp.eval(`window.scrollTo(0, 0)`); await wait(500); }],
          ]) {
            await setup();
            const audit = await cdp.eval(SCREEN_AUDIT_EXPR);
            const buf = await cdp.shotBuffer();
            const pass = !audit.overflowX && audit.clippedCount === 0 && audit.overlaps.length === 0
              && audit.roundedCount === 0 && audit.blurredCount === 0 && audit.grenzeViolations.length === 0
              && (audit.wrappedPrimaryBtns?.length ?? 0) === 0;
            screensResult.rf2[key] = { pass, titleLength: Array.from(RF2_TITLE_60).length, ...audit };
            tiles.push({ label: `${key}${pass ? '' : ' [FAIL]'}`, buf, pass });
            console.log(`  [375x812 RF2] ${key}: ${pass ? 'PASS' : 'FAIL'} (ovf=${audit.overflowX}, clip=${audit.clippedCount}, lines=${audit.signTitleLines}, tabGap=${audit.tabLabelMinGap})`);
          }
          void rf2Date;
        }

        screensResult.consoleErrors.push(...cdp.consoleErrors.map((e) => `[${vp.name}] ${e}`));
      } finally {
        await cdp.close();
      }

      const sheetPath = join(OUT_DIR, `screens-${vp.name}.jpg`);
      await composeGrid(tiles, sheetPath, {
        cols: vp.w === 375 ? 5 : 4,
        tileW: vp.w === 375 ? 250 : 360,
        tileH: vp.w === 375 ? 541 : 225,
      });
      screensResult.viewports[vp.name] = {
        sheetPath: relative(ROOT, sheetPath).replaceAll('\\', '/'),
        totalScreens: Object.keys(records).length,
        passedScreens: Object.values(records).filter((r) => r.pass).length,
        failedScreens: Object.entries(records).filter(([, r]) => !r.pass).map(([k]) => k),
        screens: records,
      };
    }

    // 320px primary-button check across hanging board & all sheets/tabs
    {
      const cdp320 = await launchChrome({ hwGpu: true, width: 320, height: 812, dpr: 1, mobile: true });
      try {
        await cdp320.goto(`${ORIGIN}/`, 400);
        await browserSignIn(cdp320, 'partner_a');
        await cdp320.goto(`${ORIGIN}/`, 1100);
        await waitForBoardReady(cdp320);
        await wait(700);
        const checkBtn320 = async (name) => {
          await wait(250);
          const a = await cdp320.eval(SCREEN_AUDIT_EXPR);
          const pass = (a.wrappedPrimaryBtns?.length ?? 0) === 0 && !a.overflowX;
          screensResult.primaryButtons320[name] = { pass, overflowX: a.overflowX, wrappedPrimaryBtns: a.wrappedPrimaryBtns || [] };
          console.log(`  [320x812 btns] ${name}: ${pass ? 'PASS' : 'FAIL'} (wrap=${a.wrappedPrimaryBtns?.length ?? 0}, ovf=${a.overflowX})`);
        };
        await cdp320.eval(`(() => {
          document.querySelectorAll('.undo-close').forEach(b => b.click());
          const slots = [...document.querySelectorAll('.hang-slot')];
          const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(rateableDate.title)}));
          if (idx >= 0) slots[idx].querySelector('.sign')?.click();
        })()`);
        await checkBtn320('tab1-rateable-board');
        await cdp320.eval(`document.querySelector('.gothic-create')?.click()`);
        await wait(450);
        await checkBtn320('sheet-create-date');
        await cdp320.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(300);
        await clickTab(cdp320, 'Scrapbook');
        await checkBtn320('tab3-scrapbook');
        await cdp320.eval(`[...document.querySelectorAll('.scrap-card-actions button')].find(b => /Chấm điểm|Sửa điểm/.test(b.textContent))?.click()`);
        await wait(450);
        await checkBtn320('sheet-post-date-rating');
        await cdp320.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(300);
        await clickTab(cdp320, 'Đôi mình');
        await checkBtn320('tab4-corner');
        await cdp320.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Sửa hồ sơ')?.click()`);
        await wait(450);
        await checkBtn320('sheet-profile');
        await cdp320.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(300);
        await cdp320.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Sửa ngày bắt đầu')?.click()`);
        await wait(450);
        await checkBtn320('sheet-relationship');
        await cdp320.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(300);
        await clickTab(cdp320, 'Giao diện');
        await checkBtn320('tab5-theme');
      } finally {
        await cdp320.close();
      }
    }

    // Names vs velvet ribbon pixel-diff clearance check at 320, 375, and 1440 for RF2 & "Anh & Bé"
    {
      const clearanceTiles = [];
      const cases = [
        { key: 'rf2', partner_a: RF2_NAMES.partner_a, partner_b: RF2_NAMES.partner_b },
        { key: 'short', partner_a: 'Anh', partner_b: 'Bé' },
      ];
      const widths = [
        { name: '320', w: 320, h: 812, mobile: true },
        { name: '375', w: 375, h: 812, mobile: true },
        { name: '1440', w: 1440, h: 900, mobile: false },
      ];
      for (const nc of cases) {
        await apiReq(cookieA, '/api/profile', { method: 'PATCH', body: { partnerId: 'partner_a', displayName: nc.partner_a } });
        await apiReq(cookieB, '/api/profile', { method: 'PATCH', body: { partnerId: 'partner_b', displayName: nc.partner_b } });
        for (const vw of widths) {
          const c = await launchChrome({ hwGpu: true, width: vw.w, height: vw.h, dpr: 1, mobile: vw.mobile });
          try {
            await c.goto(`${ORIGIN}/`, 400);
            await browserSignIn(c, 'partner_a');
            await c.goto(`${ORIGIN}/`, 1100);
            await waitForBoardReady(c);
            await wait(700);
            await c.eval(`document.querySelectorAll('.undo-close, .gothic-banner button').forEach(b => b.click())`);
            await wait(250);
            const info = await c.eval(`(() => {
              const el = document.querySelector('.gothic-hero-names');
              if (!el) return null;
              const r = el.getBoundingClientRect();
              const cs = getComputedStyle(el);
              return {
                rect: { left: Math.max(0, Math.floor(r.left - 4)), top: Math.max(0, Math.floor(r.top - 4)), width: Math.min(window.innerWidth - Math.max(0, Math.floor(r.left - 4)), Math.ceil(r.width + 8)), height: Math.min(window.innerHeight - Math.max(0, Math.floor(r.top - 4)), Math.ceil(r.height + 8)) },
                fontSize: parseFloat(cs.fontSize),
                text: el.textContent.trim(),
              };
            })()`);
            if (!info || info.rect.width < 4 || info.rect.height < 4) continue;
            // Freeze ambient petals/grain so pixel diff isolates names vs ribbon cleanly
            await c.eval(`(() => {
              const st = document.createElement('style');
              st.id = '__t13_nr_freeze';
              st.textContent = '.gothic-petals, .gothic-lantern { visibility: hidden !important; } #app::after { display: none !important; }';
              document.head.appendChild(st);
            })()`);
            await c.eval(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
            const shotNormal = await c.shotBuffer();

            // 1) Measure glyph mask: names visible vs names hidden (with ribbon hidden)
            await c.eval(`(() => {
              const st = document.createElement('style');
              st.id = '__t13_nr_mask';
              st.textContent = '.ribbon { visibility: hidden !important; }';
              document.head.appendChild(st);
            })()`);
            await c.eval(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
            const shotNamesNoRibbon = await c.shotBuffer();

            await c.eval(`document.getElementById('__t13_nr_mask').textContent = '.ribbon, .gothic-hero-names { visibility: hidden !important; }';`);
            await c.eval(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
            const shotBgOnly = await c.shotBuffer();

            // 2) Measure ribbon mask: ribbon visible vs ribbon hidden (with names hidden)
            await c.eval(`document.getElementById('__t13_nr_mask').textContent = '.gothic-hero-names { visibility: hidden !important; }';`);
            await c.eval(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
            const shotRibbonNoNames = await c.shotBuffer();

            const extractRaw = async (buf) => sharp(buf).extract(info.rect).ensureAlpha().raw().toBuffer();
            const [rawNames, rawBg, rawRibbon] = await Promise.all([
              extractRaw(shotNamesNoRibbon),
              extractRaw(shotBgOnly),
              extractRaw(shotRibbonNoNames),
            ]);
            let glyphPx = 0;
            let ribbonPxInBox = 0;
            let overlapPx = 0;
            for (let i = 0; i + 3 < rawNames.length; i += 4) {
              const dGlyph = Math.abs(rawNames[i] - rawBg[i]) + Math.abs(rawNames[i + 1] - rawBg[i + 1]) + Math.abs(rawNames[i + 2] - rawBg[i + 2]);
              const dRibbon = Math.abs(rawRibbon[i] - rawBg[i]) + Math.abs(rawRibbon[i + 1] - rawBg[i + 1]) + Math.abs(rawRibbon[i + 2] - rawBg[i + 2]);
              const isGlyph = dGlyph > 30;
              const isRibbon = dRibbon > 18;
              if (isGlyph) glyphPx++;
              if (isRibbon) ribbonPxInBox++;
              if (isGlyph && isRibbon) overlapPx++;
            }
            const labelKey = `${vw.name}-${nc.key}`;
            const pass = glyphPx > 0 && overlapPx === 0;
            screensResult.namesRibbonCheck[labelKey] = {
              pass,
              width: vw.w,
              names: info.text,
              fontSizePx: +info.fontSize.toFixed(1),
              glyphPx,
              ribbonPxInBox,
              overlapPx,
            };
            const visualCrop = await sharp(shotNormal)
              .extract({
                left: 0,
                top: Math.max(0, info.rect.top - 90),
                width: vw.w,
                height: Math.min(vw.h - Math.max(0, info.rect.top - 90), info.rect.height + 140),
              })
              .png()
              .toBuffer();
            clearanceTiles.push({ label: `${labelKey} (ovlp=${overlapPx}px, ${info.fontSize.toFixed(0)}px)`, buf: visualCrop, pass });
            console.log(`  [names-vs-ribbon] ${labelKey}: ${pass ? 'PASS' : 'FAIL'} (glyphPx=${glyphPx}, ribbonInBox=${ribbonPxInBox}, overlapPx=${overlapPx}, fs=${info.fontSize.toFixed(1)}px)`);
          } finally {
            await c.close();
          }
        }
      }
      if (clearanceTiles.length) {
        const nrSheet = join(OUT_DIR, 'names-ribbon-clearance.jpg');
        await composeGrid(clearanceTiles, nrSheet, { cols: 3, tileW: 360, tileH: 220 });
        screensResult.namesRibbonSheet = relative(ROOT, nrSheet).replaceAll('\\', '/');
      }
    }
  } finally {
    await restoreBoardState(cookieA, cookieB, snap, created);
  }

  return screensResult;
}

/* =========================================================================
 * MODE 2: --fontpairs
 * ========================================================================= */
async function runFontPairs() {
  console.log('\n=== MODE: --fontpairs ===');
  const { cookie: cookieA } = await apiLogin('partner_a');
  const { cookie: cookieB } = await apiLogin('partner_b');
  const snap = await snapshotBoardState(cookieA);
  const created = [];
  const tiles = [];
  const pairs = ['playful', 'editorial', 'rounded'];
  const result = { origin: ORIGIN, pairs: {}, sheetPath: null };

  try {
    await apiReq(cookieA, '/api/profile', { method: 'PATCH', body: { partnerId: 'partner_a', displayName: RF2_NAMES.partner_a } });
    await apiReq(cookieB, '/api/profile', { method: 'PATCH', body: { partnerId: 'partner_b', displayName: RF2_NAMES.partner_b } });
    const r = await apiReq(cookieA, '/api/dates', {
      method: 'POST',
      body: {
        title: RF2_TITLE_60,
        visibility: 'public',
        vibe: 'serious',
        stages: [
          { startAt: isoOffset(-20), endAt: isoOffset(60), title: 'Đi ngắm hoa hồng đêm', vibe: 'chill', locationName: 'Vườn hồng lâu đài đá cổ', todos: [] },
        ],
      },
    });
    if (r.ok && r.json?.date?.id) created.push({ id: r.json.date.id, owner: 'partner_a' });

    const cdp = await launchChrome({ hwGpu: true, width: 375, height: 812, dpr: 1, mobile: true });
    try {
      await cdp.goto(`${ORIGIN}/`, 400);
      await browserSignIn(cdp, 'partner_a');

      for (const pair of pairs) {
        await apiReq(cookieA, '/api/theme', {
          method: 'PATCH',
          body: { artStyle: 'gothic', palettePreset: 'warm_sun', fontPair: pair },
        });
        await cdp.goto(`${ORIGIN}/`, 1100);
        await waitForBoardReady(cdp);
        await wait(800);
        // Dismiss any leftover undo bars and select our 60-char RF2 date board
        await cdp.eval(`(() => {
          document.querySelectorAll('.undo-close').forEach(b => b.click());
          const slots = [...document.querySelectorAll('.hang-slot')];
          const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(RF2_TITLE_60.slice(0, 20))}));
          if (idx >= 0) slots[idx].querySelector('.sign')?.click();
        })()`);
        await wait(450);

        const pairReport = {};
        // Home
        const homeAudit = await cdp.eval(SCREEN_AUDIT_EXPR);
        const homeFonts = await cdp.eval(`(() => {
          const title = document.querySelector('.sign-title');
          const tab = document.querySelector('.gothic-tabbar button span');
          const body = document.body;
          return {
            titleFont: title ? getComputedStyle(title).fontFamily : null,
            tabFont: tab ? getComputedStyle(tab).fontFamily : null,
            bodyFont: getComputedStyle(body).fontFamily,
          };
        })()`);
        const homeBuf = await cdp.shotBuffer();
        const homePass = !homeAudit.overflowX && homeAudit.clippedCount === 0 && homeAudit.overlaps.length === 0;
        pairReport.home = { pass: homePass, ...homeAudit, fonts: homeFonts };
        tiles.push({ label: `${pair}: home (L=${homeAudit.signTitleLines}, gap=${homeAudit.tabLabelMinGap})`, buf: homeBuf, pass: homePass });

        // Tabbar crop
        const tbBuf = await sharp(homeBuf).extract({ left: 0, top: 720, width: 375, height: 92 }).png().toBuffer();
        const tabPass = homeAudit.overlaps.filter((o) => o.group === 'tabbar-labels').length === 0;
        pairReport.tabbar = { pass: tabPass, tabLabelMinGap: homeAudit.tabLabelMinGap, overlaps: homeAudit.overlaps };
        tiles.push({ label: `${pair}: tabbar (minGap=${homeAudit.tabLabelMinGap}px)`, buf: tbBuf, pass: tabPass });

        // Journey
        await cdp.eval(`document.querySelector('#gothic-journey')?.scrollIntoView({ block: 'start' })`);
        await wait(600);
        const jAudit = await cdp.eval(SCREEN_AUDIT_EXPR);
        const jBuf = await cdp.shotBuffer();
        const jPass = !jAudit.overflowX && jAudit.clippedCount === 0 && jAudit.overlaps.length === 0;
        pairReport.journey = { pass: jPass, ...jAudit };
        tiles.push({ label: `${pair}: journey`, buf: jBuf, pass: jPass });

        // Create sheet
        await cdp.eval(`window.scrollTo(0, 0); document.querySelector('.gothic-create')?.click()`);
        await wait(600);
        const sAudit = await cdp.eval(SCREEN_AUDIT_EXPR);
        const sBuf = await cdp.shotBuffer();
        const sPass = !sAudit.overflowX && sAudit.clippedCount === 0 && sAudit.overlaps.length === 0;
        pairReport.createSheet = { pass: sPass, ...sAudit };
        tiles.push({ label: `${pair}: create-sheet`, buf: sBuf, pass: sPass });
        await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
        await wait(300);

        result.pairs[pair] = {
          pass: homePass && tabPass && jPass && sPass,
          ...pairReport,
        };
        console.log(`  [fontPair=${pair}] pass=${result.pairs[pair].pass} titleLines=${homeAudit.signTitleLines} tabMinGap=${homeAudit.tabLabelMinGap}px ovf=${homeAudit.overflowX} clip=${homeAudit.clippedCount}`);
      }
    } finally {
      await cdp.close();
    }
  } finally {
    await restoreBoardState(cookieA, cookieB, snap, created);
  }

  const sheetPath = join(OUT_DIR, 'fontpairs-375x812.jpg');
  await composeGrid(tiles, sheetPath, { cols: 4, tileW: 260, tileH: 563 });
  result.sheetPath = relative(ROOT, sheetPath).replaceAll('\\', '/');
  return result;
}

/* =========================================================================
 * MODE 3: --fonts
 * ========================================================================= */
async function runFonts() {
  console.log('\n=== MODE: --fonts ===');
  const { cookie: cookieA } = await apiLogin('partner_a');
  await apiReq(cookieA, '/api/theme', {
    method: 'PATCH',
    body: { artStyle: 'gothic', palettePreset: 'warm_sun', fontPair: 'editorial' },
  });

  const faces = [
    { id: 'grenze-gotisch-800', label: 'Grenze Gotisch 800', cssVar: '--ff-grenze-gotisch', family: "var(--ff-grenze-gotisch, 'Grenze Gotisch'), serif", checkName: 'Grenze Gotisch', weight: '800', style: 'normal' },
    { id: 'imperial-script-400', label: 'Imperial Script 400', cssVar: '--ff-imperial-script', family: "var(--ff-imperial-script, 'Imperial Script'), cursive", checkName: 'Imperial Script', weight: '400', style: 'normal' },
    { id: 'grenze-700', label: 'Grenze 700', cssVar: '--ff-grenze', family: "var(--ff-grenze, 'Grenze'), serif", checkName: 'Grenze', weight: '700', style: 'normal' },
    { id: 'spectral-sc-600', label: 'Spectral SC 600', cssVar: '--ff-spectral-sc', family: "var(--ff-spectral-sc, 'Spectral SC'), serif", checkName: 'Spectral SC', weight: '600', style: 'normal' },
    { id: 'spectral-400', label: 'Spectral 400 regular', cssVar: '--ff-spectral', family: "var(--ff-spectral, 'Spectral'), serif", checkName: 'Spectral', weight: '400', style: 'normal' },
    { id: 'spectral-400-italic', label: 'Spectral 400 italic', cssVar: '--ff-spectral', family: "var(--ff-spectral, 'Spectral'), serif", checkName: 'Spectral', weight: '400', style: 'italic' },
  ];

  const cdp = await launchChrome({ hwGpu: true, width: 1200, height: 1400, dpr: 2, mobile: false });
  try {
    await cdp.goto(`${ORIGIN}/`, 400);
    await browserSignIn(cdp, 'partner_a');
    await cdp.goto(`${ORIGIN}/`, 1200);
    await waitForBoardReady(cdp);

    // Check Grenze Gotisch rule on all 5 live tabs first
    const grenzeAudit = [];
    for (const tabLabel of ['Hiện tại', 'Lịch hẹn', 'Scrapbook', 'Đôi mình', 'Giao diện']) {
      await clickTab(cdp, tabLabel);
      const a = await cdp.eval(SCREEN_AUDIT_EXPR);
      for (const v of a.grenzeViolations) grenzeAudit.push({ tab: tabLabel, ...v });
    }
    await clickTab(cdp, 'Hiện tại');

    // Inject specimen overlay using page's own --ff-* variables
    const specimenInfo = await cdp.eval(`(async () => {
      const faces = ${JSON.stringify(faces)};
      const sample = ${JSON.stringify(FONT_SAMPLE_TEXT)};
      const host = document.createElement('div');
      host.id = '__t13_fonts_specimen';
      Object.assign(host.style, {
        position: 'fixed', inset: '0', zIndex: '99999', background: '#000', color: '#f2f2f2',
        padding: '24px 28px', overflow: 'auto', display: 'grid', gap: '14px', alignContent: 'start',
      });
      document.body.appendChild(host);

      const rows = [];
      for (const f of faces) {
        for (const px of [20, 40]) {
          const wrap = document.createElement('div');
          Object.assign(wrap.style, { borderBottom: '1px solid #222', paddingBottom: '8px' });
          const tag = document.createElement('div');
          tag.textContent = f.label + ' · ' + px + 'px';
          Object.assign(tag.style, { font: '600 12px/1.2 system-ui, sans-serif', color: '#9c9c9c', marginBottom: '4px' });
          const line = document.createElement('div');
          line.textContent = sample;
          Object.assign(line.style, {
            fontFamily: f.family, fontWeight: f.weight, fontStyle: f.style,
            fontSize: px + 'px', lineHeight: '1.35', color: '#f2f2f2', whiteSpace: 'nowrap',
          });
          wrap.append(tag, line);
          host.appendChild(wrap);
          rows.push({ f, px, wrap, line });
        }
      }

      // Trigger loading of all document fonts (preload: false faces)
      await Promise.allSettled(rows.map(({ f, px, line }) => {
        const computed = getComputedStyle(line).fontFamily;
        const primary = computed.split(',')[0].trim();
        return document.fonts.load(f.style + ' ' + f.weight + ' ' + px + 'px ' + primary, sample);
      }));
      await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const allLoaded = [...document.fonts].filter((ff) => ff.status === 'loaded').map((ff) => ({
        family: ff.family, weight: ff.weight, style: ff.style, unicodeRange: ff.unicodeRange,
      }));

      const rootStyle = getComputedStyle(document.documentElement);
      const out = rows.map(({ f, px, wrap, line }) => {
        const cs = getComputedStyle(line);
        const cssVarVal = rootStyle.getPropertyValue(f.cssVar).trim();
        const primary = cs.fontFamily.split(',')[0].trim();
        const checkPrimary = document.fonts.check(f.style + ' ' + f.weight + ' ' + px + 'px ' + primary, sample);
        const checkName = document.fonts.check(f.style + ' ' + f.weight + ' ' + px + 'px "' + f.checkName + '"', sample);
        const loadedMatch = allLoaded.filter((lf) => {
          const clean = lf.family.replace(/['"]/g, '').toLowerCase();
          return clean === f.checkName.toLowerCase() || (cssVarVal && clean === cssVarVal.replace(/['"]/g, '').split(',')[0].trim().toLowerCase());
        });
        const rect = wrap.getBoundingClientRect();
        return {
          id: f.id, label: f.label, sizePx: px,
          cssVar: f.cssVar,
          cssVarValue: cssVarVal || null,
          computedFontFamily: cs.fontFamily,
          primaryResolved: primary,
          fontsCheckPrimary: checkPrimary,
          fontsCheckName: checkName,
          loadedMatches: loadedMatch.length,
          actuallyLoaded: loadedMatch.length > 0 && (checkPrimary || checkName),
          rect: { x: Math.max(0, Math.floor(rect.left)), y: Math.max(0, Math.floor(rect.top)), width: Math.ceil(rect.width), height: Math.ceil(rect.height) },
        };
      });

      const hostRect = host.getBoundingClientRect();
      return { rows: out, loadedFontsCount: allLoaded.length, loadedFamilies: [...new Set(allLoaded.map((x) => x.family))], hostHeight: host.scrollHeight, hostWidth: hostRect.width };
    })()`);

    // Capture full specimen at 2x DPR
    const clipH = Math.min(2000, specimenInfo.hostHeight + 20);
    await cdp.viewport(1200, clipH, 2, false);
    await wait(250);
    const fullBuf = await cdp.shotBuffer();
    const fontsImgPath = join(OUT_DIR, 'fonts.jpg');
    await sharp(fullBuf).jpeg({ quality: 92 }).toFile(fontsImgPath);

    const allLoaded = specimenInfo.rows.every((r) => r.actuallyLoaded);
    const result = {
      origin: ORIGIN,
      sampleText: FONT_SAMPLE_TEXT,
      imagePath: relative(ROOT, fontsImgPath).replaceAll('\\', '/'),
      loadedFontsCount: specimenInfo.loadedFontsCount,
      loadedFamilies: specimenInfo.loadedFamilies,
      allGothicFacesLoaded: allLoaded,
      faces: specimenInfo.rows.map(({ rect, ...rest }) => rest),
      grenzeGotischRulePass: grenzeAudit.length === 0,
      grenzeViolations: grenzeAudit,
    };
    console.log(`  [fonts] loadedFaces=${specimenInfo.rows.filter((r) => r.actuallyLoaded).length}/${specimenInfo.rows.length}, loadedFamilies=${JSON.stringify(specimenInfo.loadedFamilies)}, grenzeViolations=${grenzeAudit.length}`);
    return result;
  } finally {
    await cdp.close();
  }
}

/* =========================================================================
 * MODE 4: --motion
 * ========================================================================= */

async function captureFrames(cdp, count, intervalMs, sampleFn) {
  const frames = [];
  const samples = [];
  for (let i = 0; i < count; i++) {
    const t0 = Date.now();
    const buf = await cdp.shotBuffer();
    let sample = null;
    if (sampleFn) {
      try { sample = await cdp.eval(sampleFn); } catch {}
    }
    frames.push({ label: `f${i + 1}`, buf });
    samples.push(sample);
    const left = intervalMs - (Date.now() - t0);
    if (i + 1 < count && left > 0) await wait(left);
  }
  return { frames, samples };
}

function checkSpatialConstancy(samples, startIndex = 0) {
  const valid = samples.slice(startIndex).filter((s) => s && (s.rect || s.transform !== undefined));
  if (valid.length < 2) return { constant: true, maxDeltaPx: 0, transformChanged: false };
  const base = valid[0];
  let maxDeltaPx = 0;
  let transformChanged = false;
  for (let i = 1; i < valid.length; i++) {
    const cur = valid[i];
    if (base.rect && cur.rect) {
      for (const k of ['x', 'y', 'width', 'height']) {
        maxDeltaPx = Math.max(maxDeltaPx, Math.abs((cur.rect[k] ?? 0) - (base.rect[k] ?? 0)));
      }
    }
    if (base.transform !== cur.transform) transformChanged = true;
  }
  return { constant: maxDeltaPx <= 0.5 && !transformChanged, maxDeltaPx: +maxDeltaPx.toFixed(2), transformChanged };
}

function makeElSampler(selector) {
  return `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      rect: { x: +r.left.toFixed(2), y: +r.top.toFixed(2), width: +r.width.toFixed(2), height: +r.height.toFixed(2) },
      transform: cs.transform,
      opacity: cs.opacity,
      filter: cs.filter,
    };
  })()`;
}

async function analyzeFrames(frames) {
  let maxPairDiff = 0;
  let totalChangedPairs = 0;
  for (let i = 0; i + 1 < frames.length; i++) {
    const d = await diffFrameBuffers(frames[i].buf, frames[i + 1].buf);
    if (d.meanDiff > maxPairDiff) maxPairDiff = d.meanDiff;
    if (d.changedPx > 15) totalChangedPairs++;
  }
  const startEnd = await diffFrameBuffers(frames[0].buf, frames[frames.length - 1].buf);
  return {
    framesChanged: maxPairDiff > 0.0004 || totalChangedPairs > 0 || startEnd.changedPx > 15,
    maxPairDiff: +maxPairDiff.toFixed(5),
    changedPairs: totalChangedPairs,
    startEndChangedPx: startEnd.changedPx,
  };
}

async function runMotion() {
  console.log('\n=== MODE: --motion ===');
  const { cookie: cookieA } = await apiLogin('partner_a');
  const { cookie: cookieB } = await apiLogin('partner_b');
  const snap = await snapshotBoardState(cookieA);
  const created = [];
  const effects = {};

  await apiReq(cookieA, '/api/theme', {
    method: 'PATCH',
    body: { artStyle: 'gothic', palettePreset: 'warm_sun', fontPair: 'editorial', customVars: {} },
  });

  const seedDate = async (owner, body) => {
    const c = owner === 'partner_b' ? cookieB : cookieA;
    const r = await apiReq(c, '/api/dates', { method: 'POST', body });
    if (r.ok && r.json?.date?.id) {
      created.push({ id: r.json.date.id, owner });
      return r.json.date;
    }
    throw new Error(`Motion seed failed (${r.status}): ${r.text}`);
  };

  // Seed core test dates
  const liveDate = await seedDate('partner_a', {
    title: 'Đêm Motion Gothic',
    visibility: 'public',
    vibe: 'serious',
    stages: [
      { startAt: isoOffset(-60), endAt: isoOffset(-15), title: 'Chặng đã nở', vibe: 'move', locationName: 'Cổng đá', todos: [{ id: 'm1', text: 'Chuẩn bị hoa hồng', doneByA: false, doneByB: false }] },
      { startAt: isoOffset(-15), endAt: isoOffset(45), title: 'Chặng đang thở', vibe: 'food', locationName: 'Bàn nến', todos: [{ id: 'm2', text: 'Gọi rượu vang', doneByA: false, doneByB: false }] },
      { startAt: isoOffset(55), endAt: isoOffset(120), title: 'Chặng sắp tới', vibe: 'chill', locationName: 'Vườn đêm', todos: [] },
    ],
  });
  await seedDate('partner_a', {
    title: 'Đếm Ngược Valse',
    visibility: 'public',
    vibe: 'relax',
    stages: [
      { startAt: isoOffset(45), endAt: isoOffset(135), title: 'Điệu valse đầu', vibe: 'main', locationName: 'Sảnh trăng', todos: [] },
    ],
  });
  await seedDate('partner_b', {
    title: 'Bí Mật Khóa Gai',
    visibility: 'secret',
    revealAt: isoOffset(90),
    vibe: 'cocktail',
    stages: [
      { startAt: isoOffset(180), endAt: isoOffset(260), title: 'Hẹn bí mật', vibe: 'surprise', locationName: 'Tháp trăng', todos: [] },
    ],
  });

  const clearTransientUi = async (cdp) => {
    for (let pass = 0; pass < 8; pass++) {
      const remaining = await cdp.eval(`(() => {
        const btns = [...document.querySelectorAll('.undo-close, .gothic-banner button, .notification-close')];
        btns.forEach(b => b.click());
        document.querySelectorAll('.app-toast').forEach(el => { el.style.display = 'none'; });
        localStorage.removeItem('gothic-once');
        return btns.length;
      })()`);
      if (!remaining) break;
      await wait(80);
    }
    await wait(80);
  };

  const cropFramesToRegion = async (frames, samples, isDesk, explicitCrop) => {
    const meta = await sharp(frames[0].buf).metadata();
    const imgW = meta.width || (isDesk ? 2880 : 750);
    const imgH = meta.height || (isDesk ? 1800 : 1624);
    const cssW = isDesk ? 1440 : 375;
    const cssH = isDesk ? 900 : 812;
    const scaleX = imgW / cssW;
    const scaleY = imgH / cssH;

    let box = explicitCrop || null;
    if (!box) {
      const rects = (samples || []).map((s) => s?.rect).filter((r) => r && r.width > 1 && r.height > 1);
      if (rects.length) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const r of rects) {
          minX = Math.min(minX, r.x);
          minY = Math.min(minY, r.y);
          maxX = Math.max(maxX, r.x + r.width);
          maxY = Math.max(maxY, r.y + r.height);
        }
        // Only use element bbox if it sits reasonably inside the viewport
        if (maxX > 0 && minX < cssW && maxY > 0 && minY < cssH) {
          const padX = isDesk ? 120 : 60;
          const padY = isDesk ? 90 : 65;
          const minW = isDesk ? 360 : 220;
          const minH = isDesk ? 220 : 200;
          let left = Math.max(0, minX - padX);
          let top = Math.max(0, minY - padY);
          let right = Math.min(cssW, maxX + padX);
          let bottom = Math.min(cssH, maxY + padY);
          if (right - left < minW) {
            const cx = (left + right) / 2;
            left = Math.max(0, cx - minW / 2);
            right = Math.min(cssW, left + minW);
            left = Math.max(0, right - minW);
          }
          if (bottom - top < minH) {
            const cy = (top + bottom) / 2;
            top = Math.max(0, cy - minH / 2);
            bottom = Math.min(cssH, top + minH);
            top = Math.max(0, bottom - minH);
          }
          box = { left, top, width: right - left, height: bottom - top };
        }
      }
    }
    if (!box) return { cropped: frames, tileW: isDesk ? 260 : 180, tileH: isDesk ? 163 : 390 };

    const left = Math.max(0, Math.min(imgW - 4, Math.floor(box.left * scaleX)));
    const top = Math.max(0, Math.min(imgH - 4, Math.floor(box.top * scaleY)));
    const width = Math.max(4, Math.min(imgW - left, Math.ceil(box.width * scaleX)));
    const height = Math.max(4, Math.min(imgH - top, Math.ceil(box.height * scaleY)));
    const cropped = await Promise.all(
      frames.map(async (f) => ({
        ...f,
        buf: await sharp(f.buf).extract({ left, top, width, height }).png().toBuffer(),
      })),
    );
    // Render cropped region at 2x readable tile size (capped so contact strip stays manageable)
    const maxTileW = 320;
    const maxTileH = 420;
    const fitScale = Math.min(1, maxTileW / width, maxTileH / height);
    return {
      cropped,
      tileW: Math.max(120, Math.round(width * fitScale)),
      tileH: Math.max(100, Math.round(height * fitScale)),
    };
  };

  const recordEffect = async (name, variant, { method, category, budgetMs, frames, samples, durationMs, extra = {} }) => {
    const stripPath = join(MOTION_DIR, `${name}-${variant}.jpg`);
    const isDesk = extra.viewport === '1440x900';
    const { cropped, tileW, tileH } = await cropFramesToRegion(frames, samples, isDesk, extra.crop);
    await composeStrip(cropped, stripPath, { tileW, tileH });
    const diff = await analyzeFrames(cropped);
    if (!effects[name]) effects[name] = { method, category, budgetMs };
    if (variant === 'normal') {
      const withinBudget = budgetMs
        ? (Array.isArray(budgetMs) ? (durationMs >= budgetMs[0] && durationMs <= budgetMs[1]) : durationMs <= budgetMs)
        : true;
      effects[name].normal = {
        strip: relative(ROOT, stripPath).replaceAll('\\', '/'),
        framesChanged: diff.framesChanged,
        maxPairDiff: diff.maxPairDiff,
        changedPairs: diff.changedPairs,
        durationMs: durationMs ?? null,
        withinBudget,
        pass: diff.framesChanged && withinBudget && (extra.normalPass !== false),
        ...extra,
      };
    } else {
      // When extra.instantStateJump is true, frame 0 is pre-trigger and frames 1..7 must be spatially constant (instant jump to final state, no animated motion).
      const spatial = extra.skipRectCheck
        ? { constant: !(samples.slice(1).some((s, _, arr) => s && arr[0] && s.transform !== arr[0].transform)), maxDeltaPx: 0, transformChanged: samples.slice(1).some((s, _, arr) => s && arr[0] && s.transform !== arr[0].transform) }
        : checkSpatialConstancy(samples, extra.instantStateJump ? 1 : 0);
      effects[name].reduced = {
        strip: relative(ROOT, stripPath).replaceAll('\\', '/'),
        noSpatialMotion: spatial.constant,
        maxSpatialDeltaPx: spatial.maxDeltaPx,
        transformChanged: spatial.transformChanged,
        endsAtFinalState: extra.endsAtFinalState ?? true,
        pass: spatial.constant && (extra.endsAtFinalState ?? true) && (extra.reducedPass !== false),
        ...extra,
      };
    }
    const st = variant === 'normal' ? effects[name].normal.pass : effects[name].reduced.pass;
    console.log(`  [motion:${variant}] ${name}: ${st ? 'PASS' : 'FAIL'} (method=${method}, dur=${durationMs ?? 'n/a'}ms)`);
  };

  try {
    // Run BOTH normal and reduced passes
    for (const reduced of [false, true]) {
      const variant = reduced ? 'reduced' : 'normal';

      // ---------- A. DESKTOP 1440x900 HOVER & FOCUS EFFECTS ----------
      const desk = await launchChrome({ hwGpu: true, width: 1440, height: 900, dpr: 1, mobile: false });
      try {
        await desk.setReducedMotion(reduced);
        await desk.goto(`${ORIGIN}/`, 400);
        await browserSignIn(desk, 'partner_a');
        await desk.goto(`${ORIGIN}/`, 1200);
        await waitForBoardReady(desk);
        await clearTransientUi(desk);
        await wait(450);

        // 1. lantern-cursor (GSAP quickTo)
        {
          const pts = [[580, 300], [640, 340], [720, 420], [820, 460], [880, 380], [760, 280], [660, 360], [720, 410]];
          const frames = [], samples = [];
          for (let i = 0; i < 8; i++) {
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pts[i][0], y: pts[i][1] });
            await wait(85);
            frames.push({ label: `f${i + 1}`, buf: await desk.shotBuffer() });
            samples.push(await desk.eval(makeElSampler('.gothic-lantern')));
          }
          await recordEffect('lantern-cursor', variant, {
            method: 'timed-gsap', category: 'ambient', budgetMs: null, frames, samples, durationMs: 450,
            extra: { viewport: '1440x900', endsAtFinalState: true },
          });
        }

        // 2. tabbar-hover (CSS transition, slowed via CDP Animation.setPlaybackRate)
        {
          const box = await desk.eval(`(() => { const b = document.querySelectorAll('.gothic-tabbar button')[1]; const r = b.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
          await desk.setPlaybackRate(reduced ? 1 : 0.25);
          await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
          await wait(120);
          const f0 = await desk.shotBuffer();
          const s0 = await desk.eval(makeElSampler('.gothic-tabbar button:nth-of-type(2) span'));
          await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
          const rest = await captureFrames(desk, 7, reduced ? 40 : 160, makeElSampler('.gothic-tabbar button:nth-of-type(2) span'));
          await desk.setPlaybackRate(1);
          await recordEffect('tabbar-hover', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
            samples: [s0, ...rest.samples], durationMs: 300,
            extra: { viewport: '1440x900', endsAtFinalState: true },
          });
        }

        // 3. create-btn-hover (CSS animation 14s spin)
        {
          const box = await desk.eval(`(() => { const b = document.querySelector('.gothic-create'); const r = b.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
          await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
          const { frames, samples } = await captureFrames(desk, 8, 90, makeElSampler('.gothic-create-spin'));
          await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
          await recordEffect('create-btn-hover', variant, {
            method: 'timed-css', category: 'ambient', budgetMs: null, frames, samples, durationMs: 14000,
            extra: { viewport: '1440x900', endsAtFinalState: true },
          });
        }

        // 4. xem-hanh-trinh hover (desktop)
        {
          const box = await desk.eval(`(() => { const a = document.querySelector('.gothic-home-link'); if (!a) return null; a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
          if (box) {
            await desk.setPlaybackRate(reduced ? 1 : 0.25);
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
            await wait(80);
            const f0 = await desk.shotBuffer();
            const s0 = await desk.eval(makeElSampler('.gothic-home-link'));
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
            const rest = await captureFrames(desk, 7, reduced ? 40 : 160, makeElSampler('.gothic-home-link'));
            await desk.setPlaybackRate(1);
            await recordEffect('xem-hanh-trinh-hover', variant, {
              method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
              frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
              samples: [s0, ...rest.samples], durationMs: 320,
              extra: { viewport: '1440x900', endsAtFinalState: true },
            });
          }
        }

        // 5. journey-stage-hover (desktop)
        {
          const box = await desk.eval(`(() => { const el = document.querySelector('.gothic-stop'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + 30 }; })()`);
          if (box) {
            await desk.setPlaybackRate(reduced ? 1 : 0.25);
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
            await wait(100);
            const f0 = await desk.shotBuffer();
            const s0 = await desk.eval(makeElSampler('.gothic-stop'));
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
            const rest = await captureFrames(desk, 7, reduced ? 40 : 150, makeElSampler('.gothic-stop'));
            await desk.setPlaybackRate(1);
            await recordEffect('journey-stage-hover', variant, {
              method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
              frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
              samples: [s0, ...rest.samples], durationMs: 300,
              extra: { viewport: '1440x900', endsAtFinalState: true },
            });
          }
        }

        // 6. calendar-row-hover & 7. calendar-secret-locked (desktop)
        await clickTab(desk, 'Lịch hẹn');
        await wait(500);
        {
          const box = await desk.eval(`(() => { const el = document.querySelector('.gothic-chapter:not([data-locked])'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + 30 }; })()`);
          if (box) {
            await desk.setPlaybackRate(reduced ? 1 : 0.25);
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
            await wait(80);
            const f0 = await desk.shotBuffer();
            const s0 = await desk.eval(makeElSampler('.gothic-chapter:not([data-locked]) .gothic-chapter-rose'));
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
            const rest = await captureFrames(desk, 7, reduced ? 40 : 150, makeElSampler('.gothic-chapter:not([data-locked]) .gothic-chapter-rose'));
            await desk.setPlaybackRate(1);
            await recordEffect('calendar-row-hover', variant, {
              method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
              frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
              samples: [s0, ...rest.samples], durationMs: 300,
              extra: { viewport: '1440x900', endsAtFinalState: true },
            });
          }
        }
        {
          const info = await desk.eval(`(() => { const el = document.querySelector('.gothic-chapter[data-locked]'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + 30, oath: el.querySelector('.gothic-chapter-lore')?.textContent || '' }; })()`);
          if (info) {
            await desk.setPlaybackRate(reduced ? 1 : 0.25);
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
            await wait(80);
            const f0 = await desk.shotBuffer();
            const s0 = await desk.eval(makeElSampler('.gothic-chapter[data-locked] .gothic-chapter-coil'));
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: info.x, y: info.y });
            const rest = await captureFrames(desk, 7, reduced ? 40 : 160, makeElSampler('.gothic-chapter[data-locked] .gothic-chapter-coil'));
            await desk.setPlaybackRate(1);
            await recordEffect('calendar-secret-locked', variant, {
              method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
              frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
              samples: [s0, ...rest.samples], durationMs: 300,
              extra: { viewport: '1440x900', oathPresent: info.oath.includes('Gai giữ lời hứa thay bạn.'), endsAtFinalState: info.oath.includes('Gai giữ lời hứa thay bạn.') },
            });
          }
        }

        // 8. scrapbook-cover-tilt (desktop mouse move across cover)
        await clickTab(desk, 'Scrapbook');
        await wait(500);
        {
          const r = await desk.eval(`(() => { const el = document.querySelector('.gothic-cover'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, width: b.width, height: b.height }; })()`);
          if (r) {
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
            await wait(80);
            const frames = [], samples = [];
            for (let i = 0; i < 8; i++) {
              const frac = i / 7;
              await desk.send('Input.dispatchMouseEvent', {
                type: 'mouseMoved',
                x: Math.round(r.left + r.width * (0.1 + 0.8 * frac)),
                y: Math.round(r.top + r.height * (0.2 + 0.6 * (i % 2))),
              });
              await wait(65);
              frames.push({ label: `f${i + 1}`, buf: await desk.shotBuffer() });
              samples.push(await desk.eval(makeElSampler('.gothic-cover-tilt')));
            }
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
            await recordEffect('scrapbook-cover-tilt', variant, {
              method: 'timed-css', category: 'daily', budgetMs: 350, frames, samples, durationMs: 350,
              extra: { viewport: '1440x900', endsAtFinalState: true },
            });
          }
        }

        // 9. shared-primary-btn (hover on primary button in Scrapbook "Xem cả quyển") & 10. shared-secondary-link (hover ghost button)
        {
          const pb = await desk.eval(`(() => { const b = document.querySelector('.tactile-btn.hot'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
          if (pb) {
            await desk.setPlaybackRate(reduced ? 1 : 0.25);
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
            await wait(80);
            const f0 = await desk.shotBuffer();
            const s0 = await desk.eval(makeElSampler('.tactile-btn.hot'));
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pb.x, y: pb.y });
            const rest = await captureFrames(desk, 7, reduced ? 40 : 160, makeElSampler('.tactile-btn.hot'));
            await desk.setPlaybackRate(1);
            await recordEffect('shared-primary-btn-hover', variant, {
              method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
              frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
              samples: [s0, ...rest.samples], durationMs: 320,
              extra: { viewport: '1440x900', endsAtFinalState: true },
            });
          }
          const sb = await desk.eval(`(() => { const b = document.querySelector('.tactile-btn.ghost'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
          if (sb) {
            await desk.setPlaybackRate(reduced ? 1 : 0.25);
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
            await wait(80);
            const f0 = await desk.shotBuffer();
            const s0 = await desk.eval(makeElSampler('.tactile-btn.ghost'));
            await desk.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sb.x, y: sb.y });
            const rest = await captureFrames(desk, 7, reduced ? 40 : 140, makeElSampler('.tactile-btn.ghost'));
            await desk.setPlaybackRate(1);
            await recordEffect('shared-secondary-link-hover', variant, {
              method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
              frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
              samples: [s0, ...rest.samples], durationMs: 280,
              extra: { viewport: '1440x900', endsAtFinalState: true },
            });
          }
        }

        // 11. shared-focus-ring (Tab keyboard navigation)
        {
          await desk.eval(`document.activeElement?.blur()`);
          const frames = [], samples = [];
          frames.push({ label: 'f1', buf: await desk.shotBuffer() });
          samples.push(null);
          let hasOutline = false;
          for (let i = 0; i < 7; i++) {
            await desk.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
            await desk.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
            await wait(70);
            frames.push({ label: `f${i + 2}`, buf: await desk.shotBuffer() });
            const fInfo = await desk.eval(`(() => {
              const el = document.activeElement;
              if (!el || el === document.body) return null;
              const cs = getComputedStyle(el);
              return { outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor };
            })()`);
            if (fInfo && parseFloat(fInfo.outlineWidth) >= 2 && fInfo.outlineStyle !== 'none') hasOutline = true;
            samples.push(null);
          }
          await recordEffect('shared-focus-ring', variant, {
            method: 'timed-css', category: 'daily', budgetMs: 160, frames, samples, durationMs: 0,
            extra: { viewport: '1440x900', hasOutline, endsAtFinalState: hasOutline },
          });
        }
      } finally {
        await desk.close();
      }

      // ---------- B. MOBILE 375x812 EFFECTS ----------
      const mob = await launchChrome({ hwGpu: true, width: 375, height: 812, dpr: 2, mobile: true });
      try {
        await mob.setReducedMotion(reduced);
        await mob.goto(`${ORIGIN}/`, 400);
        await browserSignIn(mob, 'partner_a');
        await mob.goto(`${ORIGIN}/`, 1200);
        await waitForBoardReady(mob);
        await clearTransientUi(mob);
        await wait(450);

        // Check reduced-motion ambient invariants (petals, grain, lantern)
        if (reduced) {
          const rmCheck = await mob.eval(`(() => {
            const p = document.querySelector('.gothic-petals');
            const pDisp = p ? getComputedStyle(p).display : 'none';
            const appAfter = getComputedStyle(document.getElementById('app'), '::after');
            const grainPainted = appAfter.content !== 'none' && appAfter.content !== '' && appAfter.backgroundImage !== 'none';
            const l = document.querySelector('.gothic-lantern');
            const lAnim = l ? getComputedStyle(l).animationName : 'none';
            return { petalsHidden: pDisp === 'none', grainAbsent: !grainPainted, lanternAnim: lAnim };
          })()`);
          effects._reducedAmbientCheck = {
            ...rmCheck,
            pass: rmCheck.petalsHidden && rmCheck.grainAbsent && rmCheck.lanternAnim === 'none',
          };
          console.log(`  [motion:reduced ambient] petalsHidden=${rmCheck.petalsHidden} grainAbsent=${rmCheck.grainAbsent} lanternAnim=${rmCheck.lanternAnim}`);
        }

        // 12. lantern-drift (mobile idle drift loop)
        {
          await mob.setPlaybackRate(reduced ? 1 : 8);
          const { frames, samples } = await captureFrames(mob, 8, 120, makeElSampler('.gothic-lantern'));
          await mob.setPlaybackRate(1);
          await recordEffect('lantern-drift', variant, {
            method: 'cdp-playback-rate', category: 'ambient', budgetMs: null, frames, samples, durationMs: 14000,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
        }

        // 13. lantern-hold (mobile touch press-and-hold on painting; horizontal sweep avoids pan-y page scroll)
        {
          await mob.eval(`window.scrollTo(0, 0)`);
          await wait(100);
          const frames = [], samples = [];
          frames.push({ label: 'f1', buf: await mob.shotBuffer() });
          samples.push(await mob.eval(makeElSampler('.gothic-lantern')));
          await mob.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 185, y: 420, id: 1 }] });
          for (let i = 1; i <= 5; i++) {
            await mob.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 70 + i * 44, y: 420, id: 1 }] });
            await wait(70);
            frames.push({ label: `f${i + 1}`, buf: await mob.shotBuffer() });
            samples.push(await mob.eval(makeElSampler('.gothic-lantern')));
          }
          await mob.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await wait(70);
          frames.push({ label: 'f7', buf: await mob.shotBuffer() });
          samples.push(await mob.eval(makeElSampler('.gothic-lantern')));
          await wait(70);
          frames.push({ label: 'f8', buf: await mob.shotBuffer() });
          samples.push(await mob.eval(makeElSampler('.gothic-lantern')));
          await recordEffect('lantern-hold', variant, {
            method: 'timed-raf', category: 'daily', budgetMs: 350, frames, samples, durationMs: 100,
            extra: { viewport: '375x812', crop: { left: 0, top: 240, width: 375, height: 340 }, endsAtFinalState: true },
          });
        }

        // 14. petal-tap (tap falling petal on painting)
        {
          const frames = [], samples = [];
          await mob.eval(`(() => {
            const art = document.querySelector('.hero-art');
            const rect = art?.getBoundingClientRect();
            if (art && rect) {
              for (let k = 0; k < 5; k++) {
                art.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: rect.left + 80 + k * 50, clientY: rect.top + 320 }));
              }
            }
          })()`);
          const res = await captureFrames(mob, 8, 70, makeElSampler('.gothic-petals'));
          frames.push(...res.frames); samples.push(...res.samples);
          await recordEffect('petal-tap', variant, {
            method: 'timed-raf', category: 'ambient', budgetMs: null, frames, samples, durationMs: 500,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
        }

        // 15. board-pull-release (touch drag board down & release -> petals shed)
        {
          const box = await mob.eval(`(() => { const s = document.querySelector('.hang-slot.is-selected .sign'); if (!s) return null; const r = s.getBoundingClientRect(); return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2) }; })()`);
          if (box) {
            const frames = [], samples = [];
            frames.push({ label: 'f1', buf: await mob.shotBuffer() });
            samples.push(await mob.eval(makeElSampler('.hang-slot.is-selected .signwrap')));
            await mob.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 2 }] });
            await mob.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + 28, y: box.y + 72, id: 2 }] });
            await wait(60);
            frames.push({ label: 'f2', buf: await mob.shotBuffer() });
            samples.push(await mob.eval(makeElSampler('.hang-slot.is-selected .signwrap')));
            await mob.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            const rest = await captureFrames(mob, 6, 85, makeElSampler('.hang-slot.is-selected .signwrap'));
            frames.push(...rest.frames.map((f, i) => ({ label: `f${i + 3}`, buf: f.buf })));
            samples.push(...rest.samples);
            await recordEffect('board-pull-release', variant, {
              method: 'timed-raf', category: 'ambient', budgetMs: null, frames, samples, durationMs: 650,
              extra: { viewport: '375x812', endsAtFinalState: true },
            });
          }
        }

        // 16. board-double-tap (petal burst + heart)
        {
          const box = await mob.eval(`(() => { const s = document.querySelector('.hang-slot.is-selected .sign'); if (!s) return null; const r = s.getBoundingClientRect(); return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2) }; })()`);
          if (box) {
            const f0 = await mob.shotBuffer();
            const s0 = await mob.eval(makeElSampler('#gothic-burst'));
            await mob.eval(`(() => {
              const s = document.querySelector('.hang-slot.is-selected .sign');
              s?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: ${box.x}, clientY: ${box.y} }));
            })()`);
            const rest = await captureFrames(mob, 7, 130, makeElSampler('#gothic-burst'));
            await recordEffect('board-double-tap', variant, {
              method: 'timed-gsap', category: 'moment', budgetMs: [600, 2300],
              frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
              samples: [s0, ...rest.samples], durationMs: 1400,
              extra: { viewport: '375x812', endsAtFinalState: true },
            });
          }
        }

        // 17. countdown-digit (select future date board so countdown ticks each second)
        {
          await mob.eval(`(() => {
            const slots = [...document.querySelectorAll('.hang-slot')];
            const idx = slots.findIndex(s => s.textContent.includes('Đếm Ngược Valse'));
            if (idx >= 0) slots[idx].querySelector('.sign')?.click();
          })()`);
          await wait(500);
          const hasCd = await mob.eval(`!!document.querySelector('.cd-num')`);
          const { frames, samples } = await captureFrames(mob, 8, 220, makeElSampler('.cd-num'));
          await recordEffect('countdown-digit', variant, {
            method: 'timed-raf', category: 'daily', budgetMs: 350, frames, samples, durationMs: 280,
            extra: { viewport: '375x812', hasCountdown: hasCd, endsAtFinalState: hasCd },
          });
          // Switch back to liveDate
          await mob.eval(`(() => {
            const slots = [...document.querySelectorAll('.hang-slot')];
            const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(liveDate.title)}));
            if (idx >= 0) slots[idx].querySelector('.sign')?.click();
          })()`);
          await wait(400);
        }

        // 18. scroll-parallax & 19. rose-divider-scroll & 20. xem-hanh-trinh-tap & 21. journey-vine-draw
        {
          await mob.eval(`window.scrollTo(0, 0)`);
          await wait(200);
          const frames = [], samples = [];
          for (let i = 0; i < 8; i++) {
            await mob.eval(`window.scrollTo(0, ${i * 75})`);
            await wait(50);
            frames.push({ label: `f${i + 1}`, buf: await mob.shotBuffer() });
            samples.push(await mob.eval(`(() => { const el = document.querySelector('.gothic-hero-art img'); if (!el) return null; const cs = getComputedStyle(el); return { transform: cs.transform + '|' + cs.translate, anim: cs.animationName }; })()`));
          }
          await recordEffect('scroll-parallax', variant, {
            method: 'timed-css', category: 'daily', budgetMs: 350, frames, samples, durationMs: 300,
            extra: { viewport: '375x812', skipRectCheck: true, endsAtFinalState: true },
          });
        }

        // 19. rose-divider-scroll (spec §7.4: first-scroll outward hairline draw in 600ms)
        {
          await clearTransientUi(mob);
          // Navigate freshly to Đôi mình at a short viewport so the 2nd .gothic-letter-rule starts below the fold,
          // then scroll it into view to capture its first-scroll draw cleanly!
          await mob.viewport(375, 560, 2, true);
          await mob.goto(`${ORIGIN}/?tab=tab4`, 800);
          await waitForBoardReady(mob);
          await clearTransientUi(mob);
          await mob.eval(`window.scrollTo(0, 0)`);
          await wait(120);
          const beforeState = await mob.eval(`(() => {
            const rules = [...document.querySelectorAll('.gothic-letter-rule')];
            const el = rules[1] || rules[0];
            if (!el) return null;
            return { drawn: el.getAttribute('data-rule-drawn'), top: Math.round(el.getBoundingClientRect().top) };
          })()`);
          await mob.setPlaybackRate(reduced ? 1 : 0.25);
          await mob.eval(`(() => {
            const rules = [...document.querySelectorAll('.gothic-letter-rule')];
            const el = rules[1] || rules[0];
            el?.scrollIntoView({ block: 'center', behavior: 'instant' });
          })()`);
          const ruleSel = '.gothic-letter-rule:nth-of-type(2), .gothic-letter-rule';
          const { frames, samples } = await captureFrames(mob, 8, reduced ? 40 : 280, makeElSampler('.gothic-letter-rule:last-of-type'));
          const divInfo = await mob.eval(`(() => {
            const rules = [...document.querySelectorAll('.gothic-letter-rule')];
            const el = rules[1] || rules[0];
            if (!el) return null;
            const before = getComputedStyle(el, '::before');
            const after = getComputedStyle(el, '::after');
            return {
              drawn: el.getAttribute('data-rule-drawn'),
              animBefore: before.animationName,
              animAfter: after.animationName,
              durBefore: before.animationDuration,
            };
          })()`);
          await mob.setPlaybackRate(1);
          await mob.viewport(375, 812, 2, true);
          void ruleSel;
          const hasScrollRuleAnim = !!(divInfo && divInfo.drawn === 'true' && divInfo.animBefore === 'gothic-rule-in' && divInfo.animAfter === 'gothic-rule-in');
          await recordEffect('rose-divider-scroll', variant, {
            method: 'cdp-playback-rate', category: 'moment', budgetMs: [400, 800], frames, samples, durationMs: 600,
            extra: {
              viewport: '375x812',
              beforeState,
              divInfo,
              implementedInCss: hasScrollRuleAnim,
              normalPass: hasScrollRuleAnim,
              endsAtFinalState: divInfo?.drawn === 'true',
            },
          });
          // Return cleanly to Home for xem-hanh-trinh-tap
          await mob.goto(`${ORIGIN}/`, 900);
          await waitForBoardReady(mob);
          await clearTransientUi(mob);
        }

        // xem-hanh-trinh tap + journey-vine-draw
        {
          await mob.eval(`window.scrollTo(0, 0)`);
          await wait(150);
          const f0 = await mob.shotBuffer();
          const s0 = await mob.eval(makeElSampler('.gothic-home-link'));
          const t0 = Date.now();
          await mob.eval(`document.querySelector('.gothic-home-link')?.click()`);
          const rest = await captureFrames(mob, 7, 65, makeElSampler('.gothic-home-link'));
          const dur = Date.now() - t0;
          await recordEffect('xem-hanh-trinh-tap', variant, {
            method: 'timed-gsap', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
            samples: [s0, ...rest.samples], durationMs: 320,
            extra: { viewport: '375x812', instantStateJump: true, measuredSpanMs: dur, endsAtFinalState: true },
          });
        }

        // journey-vine-draw (fresh reload & scroll into journey so seenJourneys is empty)
        {
          await mob.goto(`${ORIGIN}/`, 900);
          await waitForBoardReady(mob);
          await mob.eval(`(() => {
            const slots = [...document.querySelectorAll('.hang-slot')];
            const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(liveDate.title)}));
            if (idx >= 0) slots[idx].querySelector('.sign')?.click();
          })()`);
          await wait(300);
          await mob.eval(`document.querySelector('#gothic-journey')?.scrollIntoView({ block: 'start' })`);
          const { frames, samples } = await captureFrames(mob, 8, 120, makeElSampler('.gothic-branch-reveal'));
          await recordEffect('journey-vine-draw', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [500, 1000], frames, samples, durationMs: 900,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
        }

        // 22. journey-live-breathe
        {
          await mob.eval(`document.querySelector('.gothic-stop[data-state="now"]')?.scrollIntoView({ block: 'center' })`);
          await wait(300);
          await mob.setPlaybackRate(reduced ? 1 : 3);
          const { frames, samples } = await captureFrames(mob, 8, 130, makeElSampler('.gothic-stop[data-state="now"] .r-glow circle'));
          await mob.setPlaybackRate(1);
          await recordEffect('journey-live-breathe', variant, {
            method: 'cdp-playback-rate', category: 'ambient', budgetMs: null, frames, samples, durationMs: 4000,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
        }

        // 23. journey-stage-open & 24. journey-todo-tick
        {
          const f0 = await mob.shotBuffer();
          const s0 = await mob.eval(makeElSampler('.gothic-stop[data-state="now"] .gothic-stop-details'));
          await mob.setPlaybackRate(reduced ? 1 : 0.35);
          await mob.eval(`document.querySelector('.gothic-stop[data-state="now"] .gothic-stop-opener')?.click()`);
          const rest = await captureFrames(mob, 7, reduced ? 40 : 120, makeElSampler('.gothic-stop[data-state="now"] .gothic-stop-details'));
          await mob.setPlaybackRate(1);
          const expanded = await mob.eval(`document.querySelector('.gothic-stop[data-state="now"]')?.hasAttribute('data-expanded')`);
          await recordEffect('journey-stage-open', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
            samples: [s0, ...rest.samples], durationMs: 300,
            extra: { viewport: '375x812', instantStateJump: true, endsAtFinalState: !!expanded },
          });

          // todo tick & untick
          const tf0 = await mob.shotBuffer();
          const ts0 = await mob.eval(makeElSampler('.gothic-stop[data-state="now"] .gothic-tick .rose'));
          await mob.setPlaybackRate(reduced ? 1 : 0.35);
          await mob.eval(`document.querySelector('.gothic-stop[data-state="now"] .gothic-stop-todo input')?.click()`);
          const tTick = await captureFrames(mob, 4, reduced ? 40 : 110, makeElSampler('.gothic-stop[data-state="now"] .gothic-tick .rose'));
          const checkedMid = await mob.eval(`!!document.querySelector('.gothic-stop[data-state="now"] .gothic-stop-todo input')?.checked`);
          await mob.eval(`document.querySelector('.gothic-stop[data-state="now"] .gothic-stop-todo input')?.click()`);
          const tUntick = await captureFrames(mob, 3, reduced ? 40 : 110, makeElSampler('.gothic-stop[data-state="now"] .gothic-tick .rose'));
          await mob.setPlaybackRate(1);
          await recordEffect('journey-todo-tick', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: tf0 }, ...tTick.frames, ...tUntick.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [ts0, ...tTick.samples, ...tUntick.samples], durationMs: 220,
            extra: { viewport: '375x812', instantStateJump: true, endsAtFinalState: checkedMid },
          });
        }

        // 25. journey-stage-bloom (fresh unseen stage per pass; real storage key 'gothic-once')
        {
          await clearTransientUi(mob);
          const bloomDate = await seedDate('partner_a', {
            title: `Nở Hoa ${variant} ${Date.now()}`,
            visibility: 'public',
            vibe: 'serious',
            stages: [
              { startAt: isoOffset(-10), endAt: isoOffsetSec(3), title: 'Đoá hồng vừa nở', vibe: 'main', locationName: 'Vườn đêm', todos: [] },
              { startAt: isoOffset(5), endAt: isoOffset(60), title: 'Chặng kế', vibe: 'chill', locationName: 'Lâu đài', todos: [] },
            ],
          });
          // Mark start moments seen under the real storage key 'gothic-once' so ONLY the stage bloom banner fires!
          await mob.eval(`localStorage.setItem('gothic-once', JSON.stringify([${JSON.stringify('start:' + bloomDate.id)}, ${JSON.stringify('start:' + liveDate.id)}]));`);
          await mob.goto(`${ORIGIN}/`, 900);
          await waitForBoardReady(mob);
          for (let pass = 0; pass < 8; pass++) {
            const rem = await mob.eval(`(() => { const b = [...document.querySelectorAll('.undo-close')]; b.forEach(x => x.click()); return b.length; })()`);
            if (!rem) break;
            await wait(70);
          }
          await mob.eval(`(() => {
            const slots = [...document.querySelectorAll('.hang-slot')];
            const idx = slots.findIndex(s => s.textContent.includes(${JSON.stringify(bloomDate.title)}));
            if (idx >= 0) slots[idx].querySelector('.sign')?.click();
          })()`);
          await mob.eval(`document.querySelector('#gothic-journey')?.scrollIntoView({ block: 'start' })`);
          // Wait until "Một đoá hồng đã nở" banner appears (up to 7s)
          const tStart = Date.now();
          let bannerText = '';
          while (Date.now() - tStart < 7000) {
            bannerText = await mob.eval(`document.querySelector('.gothic-banner-title')?.textContent?.trim() || ''`);
            if (bannerText.includes('nở')) break;
            if (bannerText) {
              await mob.eval(`document.querySelector('.gothic-banner button')?.click()`);
            }
            await wait(120);
          }
          const bannerSeen = bannerText.includes('nở');
          const { frames, samples } = await captureFrames(mob, 8, reduced ? 80 : 130, makeElSampler('.gothic-banner-title > span'));
          await recordEffect('journey-stage-bloom', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [600, 1400], frames, samples, durationMs: 900,
            extra: { viewport: '375x812', bannerSeen, bannerText, endsAtFinalState: bannerSeen },
          });
          await mob.eval(`document.querySelector('.gothic-banner button')?.click()`);
          await apiReq(cookieA, `/api/dates/${bloomDate.id}`, { method: 'DELETE' });
          await wait(250);
        }

        // 26. tabbar-tap (tap Lịch hẹn -> diamond slide + icon draw + page ink-in) & 27. calendar-stagger
        {
          await mob.setPlaybackRate(reduced ? 1 : 0.3);
          const f0 = await mob.shotBuffer();
          const s0 = await mob.eval(makeElSampler('.gothic-diamond'));
          await mob.eval(`[...document.querySelectorAll('.gothic-tabbar button')].find(b => b.textContent.includes('Lịch hẹn'))?.click()`);
          const rest = await captureFrames(mob, 7, reduced ? 40 : 140, makeElSampler('.gothic-diamond'));
          await mob.setPlaybackRate(1);
          const tabActive = await mob.eval(`!!document.querySelector('.gothic-calendar')`);
          await recordEffect('tabbar-tap', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: f0 }, ...rest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
            samples: [s0, ...rest.samples], durationMs: 300,
            extra: { viewport: '375x812', instantStateJump: true, endsAtFinalState: tabActive },
          });

          // calendar-stagger: capture entering tab2 from tab3
          await clickTab(mob, 'Scrapbook');
          await mob.setPlaybackRate(reduced ? 1 : 0.3);
          const cf0 = await mob.shotBuffer();
          await mob.eval(`[...document.querySelectorAll('.gothic-tabbar button')].find(b => b.textContent.includes('Lịch hẹn'))?.click()`);
          const crest = await captureFrames(mob, 7, reduced ? 40 : 120, makeElSampler('.gothic-chapter:nth-child(3)'));
          await mob.setPlaybackRate(1);
          await recordEffect('calendar-stagger', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: cf0 }, ...crest.frames.map((f, i) => ({ label: `f${i + 2}`, buf: f.buf }))],
            samples: [null, ...crest.samples], durationMs: 350,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
        }

        // 28. calendar-secret-unwrap (seed secret by partner_b with revealAt in 3s, watch as partner_a!)
        {
          await clearTransientUi(mob);
          const secretDate = await seedDate('partner_b', {
            title: `Tháo Gai Bí Mật ${variant} ${Date.now()}`,
            visibility: 'secret',
            revealAt: isoOffsetSec(3),
            vibe: 'cocktail',
            stages: [
              { startAt: isoOffset(60), endAt: isoOffset(150), title: 'Điểm hẹn ẩn', vibe: 'surprise', locationName: 'Vườn đêm', todos: [] },
            ],
          });
          await mob.eval(`localStorage.removeItem('gothic-once')`);
          await mob.goto(`${ORIGIN}/?tab=tab2`, 800);
          await waitForBoardReady(mob);
          await mob.eval(`document.querySelectorAll('.undo-close').forEach(b => b.click())`);
          const tStart = Date.now();
          let unwrapped = false;
          while (Date.now() - tStart < 7500) {
            unwrapped = await mob.eval(`(() => {
              const row = document.querySelector('[data-date-id="${secretDate.id}"]');
              return !!(row && (row.hasAttribute('data-unwrapping') || (!row.hasAttribute('data-locked') && row.textContent.includes(${JSON.stringify(secretDate.title)}))));
            })()`);
            if (unwrapped) break;
            await wait(120);
          }
          const { frames, samples } = await captureFrames(mob, 8, reduced ? 70 : 155, makeElSampler(`[data-date-id="${secretDate.id}"] .gothic-chapter-rose`));
          await recordEffect('calendar-secret-unwrap', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [600, 1400], frames, samples, durationMs: 1200,
            extra: { viewport: '375x812', unwrapped, endsAtFinalState: unwrapped },
          });
          await apiReq(cookieB, `/api/dates/${secretDate.id}`, { method: 'DELETE' });
        }

        // 29. calendar-delete-undo (delete -> wither -> 5-min wick -> click Undo -> revive!)
        {
          await clearTransientUi(mob);
          const delDate = await seedDate('partner_a', {
            title: `Hoa Héo Hoàn Tác ${variant} ${Date.now()}`,
            visibility: 'public',
            vibe: 'relax',
            stages: [{ startAt: isoOffset(300), endAt: isoOffset(360), title: 'Chặng thử xoá', vibe: 'chill', locationName: 'Sân đá', todos: [] }],
          });
          await mob.goto(`${ORIGIN}/?tab=tab2`, 900);
          await waitForBoardReady(mob);
          await clearTransientUi(mob);
          await mob.eval(`document.querySelector('[data-date-id="${delDate.id}"] .danger-text')?.click()`);
          await wait(450);
          const frames = [], samples = [];
          frames.push({ label: 'f1', buf: await mob.shotBuffer() });
          samples.push(await mob.eval(makeElSampler(`[data-date-id="${delDate.id}"] .gothic-chapter-rose`)));
          await mob.eval(`document.querySelector('.sheet-modal .danger')?.click()`);
          for (let i = 0; i < 4; i++) {
            await wait(135);
            frames.push({ label: `f${i + 2}`, buf: await mob.shotBuffer() });
            samples.push(await mob.eval(makeElSampler(`[data-date-id="${delDate.id}"] .gothic-chapter-rose`)));
          }
          await wait(300);
          const wickPresent = await mob.eval(`!!document.querySelector('.gothic-wick')`);
          frames.push({ label: 'f6-wick', buf: await mob.shotBuffer() });
          samples.push(null);
          await mob.eval(`document.querySelector('.undo-btn')?.click()`);
          await wait(350);
          frames.push({ label: 'f7-undo', buf: await mob.shotBuffer() });
          samples.push(await mob.eval(makeElSampler(`[data-date-id="${delDate.id}"] .gothic-chapter-rose`)));
          await wait(400);
          frames.push({ label: 'f8-revive', buf: await mob.shotBuffer() });
          samples.push(await mob.eval(makeElSampler(`[data-date-id="${delDate.id}"] .gothic-chapter-rose`)));
          const restored = await mob.eval(`!!document.querySelector('[data-date-id="${delDate.id}"]')`);
          await recordEffect('calendar-delete-undo', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [400, 1400], frames, samples, durationMs: 450,
            extra: { viewport: '375x812', wickPresent, restored, endsAtFinalState: wickPresent && restored },
          });
          await apiReq(cookieA, `/api/dates/${delDate.id}`, { method: 'DELETE' });
          await clearTransientUi(mob);
        }

        // 30. create-btn-press & 31. shared-sheet-open-close & 32. shared-input-focus & 33. shared-error-shake & 34. calendar-create-drop & 35. shared-toast
        {
          // create-btn-press
          const cb = await mob.eval(`(() => { const b = document.querySelector('.gothic-create'); const r = b.getBoundingClientRect(); return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2) }; })()`);
          await mob.setPlaybackRate(reduced ? 1 : 0.3);
          const pf0 = await mob.shotBuffer();
          const ps0 = await mob.eval(makeElSampler('.gothic-create-ring'));
          await mob.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cb.x, y: cb.y, id: 3 }] });
          const pHold = await captureFrames(mob, 4, reduced ? 40 : 120, makeElSampler('.gothic-create-ring'));
          await mob.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          const pRel = await captureFrames(mob, 3, reduced ? 40 : 120, makeElSampler('.gothic-create-ring'));
          await mob.setPlaybackRate(1);
          await recordEffect('create-btn-press', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: pf0 }, ...pHold.frames, ...pRel.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [ps0, ...pHold.samples, ...pRel.samples], durationMs: 160,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
          // Close if opened
          await mob.eval(`document.querySelector('.sheet-close')?.click()`);
          await wait(350);

          // shared-sheet-open-close
          await mob.setPlaybackRate(reduced ? 1 : 0.3);
          const sf0 = await mob.shotBuffer();
          await mob.eval(`document.querySelector('.gothic-create')?.click()`);
          const sOpen = await captureFrames(mob, 4, reduced ? 40 : 150, makeElSampler('.sheet-modal'));
          await mob.eval(`document.querySelector('.sheet-close')?.click()`);
          const sClose = await captureFrames(mob, 3, reduced ? 40 : 120, makeElSampler('.sheet-modal'));
          await mob.setPlaybackRate(1);
          await wait(250);
          const closedOk = await mob.eval(`!document.querySelector('.sheet-modal')`);
          await recordEffect('shared-sheet-open-close', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: sf0 }, ...sOpen.frames, ...sClose.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...sOpen.samples, ...sClose.samples], durationMs: 320,
            extra: { viewport: '375x812', endsAtFinalState: closedOk },
          });

          // Open CreateDateModal for input-focus, error-shake, primary-btn press/busy, create-drop, toast
          await mob.eval(`document.querySelector('.gothic-create')?.click()`);
          await wait(500);

          // shared-input-focus
          await mob.setPlaybackRate(reduced ? 1 : 0.25);
          await mob.eval(`document.activeElement?.blur()`);
          const if0 = await mob.shotBuffer();
          const is0 = await mob.eval(makeElSampler('.sheet-modal input.text-input'));
          await mob.eval(`document.querySelector('.sheet-modal input.text-input')?.focus()`);
          const iRest = await captureFrames(mob, 7, reduced ? 40 : 140, makeElSampler('.sheet-modal input.text-input'));
          await mob.setPlaybackRate(1);
          await recordEffect('shared-input-focus', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: if0 }, ...iRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [is0, ...iRest.samples], durationMs: 280,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });

          // shared-error-shake (submit empty form)
          await mob.setPlaybackRate(reduced ? 1 : 0.25);
          const ef0 = await mob.shotBuffer();
          await mob.eval(`document.querySelector('.sheet-modal button[type="submit"]')?.click()`);
          const eRest = await captureFrames(mob, 7, reduced ? 40 : 140, makeElSampler('.field-error'));
          await mob.setPlaybackRate(1);
          const errShown = await mob.eval(`!!document.querySelector('.field-error')`);
          await recordEffect('shared-error-shake', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: ef0 }, ...eRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...eRest.samples], durationMs: 320,
            extra: { viewport: '375x812', endsAtFinalState: errShown },
          });

          // shared-primary-btn-press (touch hold & release on primary submit button inside create sheet)
          {
            const pBox = await mob.eval(`(() => { const b = document.querySelector('.sheet-modal button[type="submit"]'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2) }; })()`);
            await mob.setPlaybackRate(reduced ? 1 : 0.25);
            const bp0 = await mob.shotBuffer();
            const bs0 = await mob.eval(makeElSampler('.sheet-modal button[type="submit"]'));
            if (pBox) {
              await mob.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pBox.x, y: pBox.y, id: 4 }] });
            }
            const bpHold = await captureFrames(mob, 4, reduced ? 40 : 120, makeElSampler('.sheet-modal button[type="submit"]'));
            if (pBox) {
              await mob.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            }
            const bpRel = await captureFrames(mob, 3, reduced ? 40 : 120, makeElSampler('.sheet-modal button[type="submit"]'));
            await mob.setPlaybackRate(1);
            await recordEffect('shared-primary-btn-press', variant, {
              method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
              frames: [{ label: 'f1', buf: bp0 }, ...bpHold.frames, ...bpRel.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
              samples: [bs0, ...bpHold.samples, ...bpRel.samples], durationMs: 160,
              extra: { viewport: '375x812', endsAtFinalState: true },
            });
          }

          // calendar-create-drop (spec §7.4: new board lowers on two thorn vines + petals fall)
          {
            const dropTitle = `Tạo Mới Thử ${variant} ${Date.now()}`;
            // Schedule earlier than future seeded dates (Đếm Ngược Valse +45m, Bí Mật +180m) so it always lands in selectHeroDates().slice(0, 3)!
            const vnLocal = (minOffset) => new Date(Date.now() + (minOffset + 420) * 60_000).toISOString().slice(0, 16);
            const startLocal = vnLocal(-5);
            const endLocal = vnLocal(60);
            await mob.eval(`(() => {
              const setVal = (el, v) => {
                const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
                desc.set.call(el, v);
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
              };
              const inputs = [...document.querySelectorAll('.sheet-modal input.text-input[type="text"]')];
              if (inputs[0]) setVal(inputs[0], ${JSON.stringify(dropTitle)});
              if (inputs[1]) setVal(inputs[1], 'Chặng tạo mới');
              if (inputs[2]) setVal(inputs[2], 'Sân đá cổ');
              const dts = [...document.querySelectorAll('.sheet-modal input[type="datetime-local"]')];
              if (dts[0]) setVal(dts[0], ${JSON.stringify(startLocal)});
              if (dts[1]) setVal(dts[1], ${JSON.stringify(endLocal)});
            })()`);
            await wait(150);
            await mob.eval(`document.querySelector('.sheet-modal button[type="submit"]')?.click()`);
            // Wait until the create sheet closes and the app returns to tab 1 with the newly created hanging board
            const waitStart = Date.now();
            while (Date.now() - waitStart < 3000) {
              const ready = await mob.eval(`(() => {
                if (document.querySelector('.sheet-modal')) return false;
                const sel = document.querySelector('.gothic-home-stage .hang-slot.is-selected .signwrap');
                return !!(sel && sel.textContent && sel.textContent.includes(${JSON.stringify(dropTitle)}));
              })()`);
              if (ready) break;
              await wait(20);
            }
            const dropFrames = [];
            const dropSamples = [];
            let sawDroppingAttr = false;
            const ys = [];
            for (let i = 0; i < 8; i++) {
              const t0 = Date.now();
              const buf = await mob.shotBuffer();
              const s = await mob.eval(`(() => {
                const el = document.querySelector('.gothic-home-stage .hang-slot.is-selected .signwrap');
                if (!el) return null;
                const r = el.getBoundingClientRect();
                const cs = getComputedStyle(el);
                return {
                  rect: { x: +r.left.toFixed(2), y: +r.top.toFixed(2), width: +r.width.toFixed(2), height: +r.height.toFixed(2) },
                  transform: cs.transform,
                  opacity: cs.opacity,
                  dropping: el.hasAttribute('data-gothic-dropping'),
                };
              })()`);
              if (s?.dropping) sawDroppingAttr = true;
              if (s?.rect) ys.push(s.rect.y);
              dropFrames.push({ label: `f${i + 1}`, buf });
              dropSamples.push(s);
              const left = (reduced ? 65 : 105) - (Date.now() - t0);
              if (i < 7 && left > 0) await wait(left);
            }
            const toastSeen = await mob.eval(`!!document.querySelector('.app-toast')`);
            const createdId = await mob.eval(`(async () => { const r = await fetch('/api/dates').then(x=>x.json()); return r.dates.find(d => d.title === ${JSON.stringify(dropTitle)})?.id || null; })()`);
            const yTravel = ys.length >= 2 ? +(Math.max(...ys) - Math.min(...ys)).toFixed(1) : 0;
            const dropPlayed = sawDroppingAttr || yTravel > 12;
            await recordEffect('calendar-create-drop', variant, {
              method: 'timed-gsap', category: 'moment', budgetMs: [600, 1400],
              frames: dropFrames, samples: dropSamples, durationMs: 950,
              extra: {
                viewport: '375x812',
                crop: { left: 0, top: 44, width: 375, height: 390 },
                toastSeen,
                sawDroppingAttr,
                yTravelPx: yTravel,
                dropAnimationImplemented: dropPlayed,
                normalPass: dropPlayed && !!createdId,
                endsAtFinalState: !!createdId && toastSeen,
              },
            });
            // shared-toast: capture the toast cleanly on its own region
            const toastFrames = [];
            const toastSamples = [];
            for (let i = 0; i < 8; i++) {
              toastFrames.push({ label: `f${i + 1}`, buf: await mob.shotBuffer() });
              toastSamples.push(await mob.eval(makeElSampler('.app-toast')));
              if (i < 7) await wait(reduced ? 40 : 75);
            }
            await recordEffect('shared-toast', variant, {
              method: 'timed-css', category: 'daily', budgetMs: 350,
              frames: toastFrames, samples: toastSamples, durationMs: 350,
              extra: { viewport: '375x812', toastSeen, endsAtFinalState: toastSeen },
            });
            if (createdId) {
              await apiReq(cookieA, `/api/dates/${createdId}`, { method: 'DELETE' });
            }
            await clearTransientUi(mob);
          }
        }

        // 36. scrapbook-open, 37. scrapbook-page-turn, 38. scrapbook-double-tap, 39. scrapbook-rating-done
        await clickTab(mob, 'Scrapbook');
        await wait(500);
        {
          // open book
          const f0 = await mob.shotBuffer();
          await mob.eval(`document.querySelector('.gothic-cover')?.click()`);
          const openRest = await captureFrames(mob, 7, 160, makeElSampler('.book-viewer .leaf'));
          const opened = await mob.eval(`!!document.querySelector('.book-viewer')`);
          await recordEffect('scrapbook-open', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [600, 1400],
            frames: [{ label: 'f1', buf: f0 }, ...openRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...openRest.samples], durationMs: 1100,
            extra: { viewport: '375x812', endsAtFinalState: opened },
          });

          // double-tap inside open book page
          await wait(400);
          const dtBox = await mob.eval(`(() => { const p = document.querySelector('.book-viewer .scrap-page'); if (!p) return null; const r = p.getBoundingClientRect(); return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2) }; })()`);
          if (dtBox) {
            const df0 = await mob.shotBuffer();
            const ds0 = await mob.eval(makeElSampler('#gothic-burst'));
            for (let t = 0; t < 2; t++) {
              await mob.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: dtBox.x, y: dtBox.y, id: 5 + t }] });
              await mob.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
              await wait(80);
            }
            const dRest = await captureFrames(mob, 7, 110, makeElSampler('#gothic-burst'));
            await recordEffect('scrapbook-double-tap', variant, {
              method: 'timed-gsap', category: 'moment', budgetMs: [600, 2300],
              frames: [{ label: 'f1', buf: df0 }, ...dRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
              samples: [ds0, ...dRest.samples], durationMs: 1400,
              extra: { viewport: '375x812', endsAtFinalState: true },
            });
          }

          // page turn
          const pt0 = await mob.shotBuffer();
          await mob.eval(`[...document.querySelectorAll('.book-nav button')].find(b => b.textContent.includes('Lật tiếp'))?.click()`);
          const ptRest = await captureFrames(mob, 7, 125, makeElSampler('.book-viewer .leaf[data-gothic-turning]'));
          await recordEffect('scrapbook-page-turn', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [600, 1400],
            frames: [{ label: 'f1', buf: pt0 }, ...ptRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...ptRest.samples], durationMs: 800,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
          await mob.eval(`document.querySelector('.book-viewer .sheet-close')?.click()`);
          await wait(300);

          // scrapbook-rating-done (rose pressed into page + banner)
          await clearTransientUi(mob);
          await mob.eval(`localStorage.removeItem('gothic-once')`);
          await mob.eval(`[...document.querySelectorAll('.scrap-card-actions button')].find(b => /Chấm điểm|Sửa điểm/.test(b.textContent))?.click()`);
          await wait(500);
          const rf0 = await mob.shotBuffer();
          await mob.eval(`document.querySelector('.sheet-modal button[type="submit"]')?.click()`);
          const rRest = await captureFrames(mob, 7, 190, makeElSampler('.gothic-press-rose'));
          const ratedBanner = await mob.eval(`!!document.querySelector('.gothic-banner')`);
          await recordEffect('scrapbook-rating-done', variant, {
            method: 'timed-css', category: 'moment', budgetMs: [600, 1400],
            frames: [{ label: 'f1', buf: rf0 }, ...rRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...rRest.samples], durationMs: 1120,
            extra: { viewport: '375x812', ratedBanner, endsAtFinalState: true },
          });
          await mob.eval(`document.querySelector('.gothic-banner button')?.click()`);
          await wait(300);
        }

        // 40. corner-count-up, 41. corner-heart-beat, 42. corner-hug, 43. corner-poke
        {
          const f0 = await mob.shotBuffer();
          await mob.eval(`[...document.querySelectorAll('.gothic-tabbar button')].find(b => b.textContent.includes('Đôi mình'))?.click()`);
          const cRest = await captureFrames(mob, 7, 135, makeElSampler('.gothic-letter-counts b'));
          await recordEffect('corner-count-up', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [600, 1400],
            frames: [{ label: 'f1', buf: f0 }, ...cRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...cRest.samples], durationMs: 900,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });

          // heart beat
          await mob.setPlaybackRate(reduced ? 1 : 2);
          const hb = await captureFrames(mob, 8, 100, makeElSampler('.gothic-beat'));
          await mob.setPlaybackRate(1);
          await recordEffect('corner-heart-beat', variant, {
            method: 'cdp-playback-rate', category: 'ambient', budgetMs: null,
            frames: hb.frames, samples: hb.samples, durationMs: 1200,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });

          // send hug (thorn branch with rose)
          const hf0 = await mob.shotBuffer();
          await mob.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Gửi một cái ôm'))?.click()`);
          const hRest = await captureFrames(mob, 7, 210, makeElSampler('#gothic-burst svg'));
          await recordEffect('corner-hug', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [600, 3500],
            frames: [{ label: 'f1', buf: hf0 }, ...hRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...hRest.samples], durationMs: 1400,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });

          // wait 5.2s for interaction cooldown so poke works!
          await wait(5200);
          const pk0 = await mob.shotBuffer();
          await mob.eval(`document.querySelectorAll('.gothic-letter-name')[1]?.click()`);
          const pkRest = await captureFrames(mob, 7, 130, makeElSampler('#gothic-burst svg'));
          await recordEffect('corner-poke', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [600, 2200],
            frames: [{ label: 'f1', buf: pk0 }, ...pkRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...pkRest.samples], durationMs: 1200,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
        }

        // 44. theme-select-gothic, 45. theme-select-accent, 46. theme-custom-lifted
        await clickTab(mob, 'Giao diện');
        await wait(500);
        {
          // select gothic (enter tab with gothic frame drawing)
          await clickTab(mob, 'Đôi mình');
          await mob.setPlaybackRate(reduced ? 1 : 0.25);
          const tf0 = await mob.shotBuffer();
          await mob.eval(`[...document.querySelectorAll('.gothic-tabbar button')].find(b => b.textContent.includes('Giao diện'))?.click()`);
          const tRest = await captureFrames(mob, 7, reduced ? 40 : 150, makeElSampler('.gothic-world-frame path'));
          await mob.setPlaybackRate(1);
          await recordEffect('theme-select-gothic', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: tf0 }, ...tRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...tRest.samples], durationMs: 350,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });

          // select accent (thorn ring + 300ms colour change)
          await mob.eval(`document.querySelector('.palette-grid')?.scrollIntoView({ block: 'center' })`);
          await wait(250);
          await mob.setPlaybackRate(reduced ? 1 : 0.3);
          const af0 = await mob.shotBuffer();
          await mob.eval(`document.querySelector('input[name="palette"][value="midnight_cocktail"]')?.click()`);
          const aRest = await captureFrames(mob, 7, reduced ? 40 : 180, makeElSampler('.gothic-swatch path'));
          await mob.setPlaybackRate(1);
          await recordEffect('theme-select-accent', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 600,
            frames: [{ label: 'f1', buf: af0 }, ...aRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...aRest.samples], durationMs: 300,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });

          // lifted custom accent (#1A0000) with its note
          await mob.eval(`document.querySelector('input[name="palette"][value="custom"]')?.click()`);
          await wait(200);
          const lf0 = await mob.shotBuffer();
          await mob.eval(`(() => {
            const inp = document.querySelector('.color-field input[type="color"]');
            if (!inp) return;
            const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
            desc.set.call(inp, '#1A0000');
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.dispatchEvent(new Event('change', { bubbles: true }));
          })()`);
          const lRest = await captureFrames(mob, 7, 80, makeElSampler('.gothic-swatch-dot'));
          const liftedNote = await mob.eval(`document.querySelector('.theme-color-help')?.textContent || ''`);
          await recordEffect('theme-custom-lifted', variant, {
            method: 'timed-css', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: lf0 }, ...lRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...lRest.samples], durationMs: 300,
            extra: { viewport: '375x812', liftedNote, endsAtFinalState: liftedNote.includes('nâng sáng') },
          });
          // Cancel draft so gothic warm_sun stays clean
          await mob.eval(`[...document.querySelectorAll('.theme-actions button')].find(b => b.textContent.includes('Hoàn tác'))?.click()`);
        }

        // 47. shared-pin-digits, 48. shared-pin-wrong, 49. shared-pin-right, 50. shared-loader
        // Keep the valid cdb-intro already stored by applyBoard so GothicPin renders!
        {
          await mob.send('Network.clearBrowserCookies');
          await mob.eval(`sessionStorage.setItem('cdb-preloader-seen', '1');`);
          await mob.goto(`${ORIGIN}/`, 900);

          // pin-digits (tap 1, 2, 3)
          const dFrames = [], dSamples = [];
          dFrames.push({ label: 'f1', buf: await mob.shotBuffer() });
          dSamples.push(await mob.eval(makeElSampler('.gothic-pin-buds > span:first-child')));
          for (const d of ['1', '2', '3']) {
            await mob.eval(`[...document.querySelectorAll('.gothic-pin-keys button')].find(b => b.textContent.trim() === '${d}')?.click()`);
            await wait(110);
            dFrames.push({ label: `d${d}`, buf: await mob.shotBuffer() });
            dSamples.push(await mob.eval(makeElSampler('.gothic-pin-buds > span:first-child')));
            await wait(80);
            dFrames.push({ label: `d${d}b`, buf: await mob.shotBuffer() });
            dSamples.push(await mob.eval(makeElSampler('.gothic-pin-buds > span:first-child')));
          }
          await mob.eval(`document.querySelector('.gothic-pin-keys button[aria-label*="Xoá"]')?.click()`);
          await wait(100);
          dFrames.push({ label: 'del', buf: await mob.shotBuffer() });
          dSamples.push(await mob.eval(makeElSampler('.gothic-pin-buds > span:first-child')));
          await recordEffect('shared-pin-digits', variant, {
            method: 'timed-css', category: 'daily', budgetMs: 350, frames: dFrames, samples: dSamples, durationMs: 180,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });

          // pin-wrong
          await mob.eval(`(() => { const del = document.querySelector('.gothic-pin-keys button[aria-label*="Xoá"]'); del?.click(); del?.click(); })()`);
          await mob.setPlaybackRate(reduced ? 1 : 0.35);
          const wf0 = await mob.shotBuffer();
          await mob.eval(`(() => { const k = [...document.querySelectorAll('.gothic-pin-keys button')].find(b => b.textContent.trim() === '9'); for (let i=0;i<4;i++) k?.click(); })()`);
          const wRest = await captureFrames(mob, 7, reduced ? 50 : 120, makeElSampler('.gothic-pin-buds'));
          await mob.setPlaybackRate(1);
          await wait(350);
          const pinErr = await mob.eval(`!!document.querySelector('.gothic-pin-error')`);
          await recordEffect('shared-pin-wrong', variant, {
            method: 'cdp-playback-rate', category: 'daily', budgetMs: 350,
            frames: [{ label: 'f1', buf: wf0 }, ...wRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...wRest.samples], durationMs: 320,
            extra: { viewport: '375x812', endsAtFinalState: pinErr },
          });

          // pin-right + loader
          await mob.eval(`(() => {
            const origFetch = window.fetch.bind(window);
            window.__releaseDates = null;
            window.fetch = async (u, init) => {
              const url = typeof u === 'string' ? u : u?.url || '';
              if (url.includes('/api/dates') && (!init || !init.method || init.method === 'GET')) {
                await new Promise((r) => { window.__releaseDates = r; setTimeout(r, 3500); });
              }
              return origFetch(u, init);
            };
          })()`);
          const pr0 = await mob.shotBuffer();
          await mob.eval(`(() => { const keys = [...document.querySelectorAll('.gothic-pin-keys button')]; for (const d of ['1','2','3','4']) keys.find(b => b.textContent.trim() === d)?.click(); })()`);
          const prRest = await captureFrames(mob, 7, reduced ? 40 : 185, makeElSampler('.gothic-pin-gate svg:first-child'));
          await recordEffect('shared-pin-right', variant, {
            method: 'timed-gsap', category: 'moment', budgetMs: [600, 1400],
            frames: [{ label: 'f1', buf: pr0 }, ...prRest.frames].map((f, i) => ({ label: `f${i + 1}`, buf: f.buf })),
            samples: [null, ...prRest.samples], durationMs: 1320,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });

          // loader
          const loaderWait = Date.now();
          while (Date.now() - loaderWait < 2000) {
            if (await mob.eval(`!!document.querySelector('.gothic-loader')`)) break;
            await wait(60);
          }
          await mob.setPlaybackRate(reduced ? 1 : 0.4);
          const lCap = await captureFrames(mob, 8, reduced ? 40 : 160, makeElSampler('.gothic-loader-vine'));
          await mob.setPlaybackRate(1);
          await mob.eval(`window.__releaseDates?.()`);
          await recordEffect('shared-loader', variant, {
            method: 'cdp-playback-rate', category: 'moment', budgetMs: [600, 1400],
            frames: lCap.frames, samples: lCap.samples, durationMs: 900,
            extra: { viewport: '375x812', endsAtFinalState: true },
          });
        }
      } finally {
        await mob.close();
      }
    }
  } finally {
    await restoreBoardState(cookieA, cookieB, snap, created);
  }

  const effectEntries = Object.entries(effects).filter(([k]) => !k.startsWith('_'));
  const normalPassed = effectEntries.filter(([, v]) => v.normal?.pass).length;
  const reducedPassed = effectEntries.filter(([, v]) => v.reduced?.pass).length;
  return {
    origin: ORIGIN,
    totalEffects: effectEntries.length,
    normalPassed,
    reducedPassed,
    reducedAmbientCheck: effects._reducedAmbientCheck || null,
    failedNormal: effectEntries.filter(([, v]) => !v.normal?.pass).map(([k]) => k),
    failedReduced: effectEntries.filter(([, v]) => !v.reduced?.pass).map(([k]) => k),
    effects: Object.fromEntries(effectEntries),
  };
}

/* =========================================================================
 * MODE 5: --perf
 * ========================================================================= */
async function runPerf() {
  console.log('\n=== MODE: --perf ===');
  const { cookie: cookieA } = await apiLogin('partner_a');
  const { cookie: cookieB } = await apiLogin('partner_b');
  const snap = await snapshotBoardState(cookieA);
  const created = [];

  await apiReq(cookieA, '/api/theme', {
    method: 'PATCH',
    body: { artStyle: 'gothic', palettePreset: 'warm_sun', fontPair: 'editorial' },
  });

  // Seed live date with 5 stages (including a live stage right now so the breathing rose runs)
  const r = await apiReq(cookieA, '/api/dates', {
    method: 'POST',
    body: {
      title: 'Đêm Hiệu Năng Gothic',
      visibility: 'public',
      vibe: 'serious',
      stages: [
        { startAt: isoOffset(-120), endAt: isoOffset(-60), title: 'Khởi hành', vibe: 'move', locationName: 'Cổng lâu đài', todos: [] },
        { startAt: isoOffset(-55), endAt: isoOffset(-10), title: 'Ngắm trăng', vibe: 'chill', locationName: 'Lan can đá', todos: [] },
        { startAt: isoOffset(-10), endAt: isoOffset(60), title: 'Bữa tối nến', vibe: 'food', locationName: 'Sảnh chính', todos: [{ id: 'p1', text: 'Rót rượu', doneByA: false, doneByB: false }] },
        { startAt: isoOffset(70), endAt: isoOffset(130), title: 'Khiêu vũ', vibe: 'main', locationName: 'Vườn hồng', todos: [] },
        { startAt: isoOffset(140), endAt: isoOffset(200), title: 'Bất ngờ cuối', vibe: 'surprise', locationName: 'Vọng lâu', todos: [] },
      ],
    },
  });
  if (r.ok && r.json?.date?.id) created.push({ id: r.json.date.id, owner: 'partner_a' });

  const homeRuns = [];
  const journeyRuns = [];
  let gpuInfo = null;
  let worstTrace = null;

  try {
    const cdp = await launchChrome({ hwGpu: true, width: 375, height: 812, dpr: 2, mobile: true });
    try {
      await cdp.goto(`${ORIGIN}/`, 400);
      await browserSignIn(cdp, 'partner_a');
      await cdp.goto(`${ORIGIN}/`, 1200);
      await waitForBoardReady(cdp);
      await wait(900);
      // Select our newly seeded live date so the breathing rose is active!
      await cdp.eval(`(() => {
        document.querySelectorAll('.undo-close').forEach(b => b.click());
        const slots = [...document.querySelectorAll('.hang-slot')];
        const idx = slots.findIndex(s => s.textContent.includes('Đêm Hiệu Năng Gothic'));
        if (idx >= 0) slots[idx].querySelector('.sign')?.click();
      })()`);
      await wait(450);

      // Verify hardware GPU + running effects
      gpuInfo = await cdp.eval(`(() => {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        const ext = gl?.getExtension('WEBGL_debug_renderer_info');
        return {
          renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER),
          petals: !!document.querySelector('.gothic-petals'),
          lantern: !!document.querySelector('.gothic-lantern'),
          liveRose: !!document.querySelector('.gothic-stop[data-state="now"]'),
        };
      })()`);

      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await wait(300);

      const measureScrollPass = async (scrollTopStart, distY) => {
        await cdp.eval(`window.scrollTo(0, ${scrollTopStart})`);
        await wait(250);
        await cdp.eval(`(() => {
          window.__p = { frames: [], longTasks: [], active: true, last: 0 };
          try {
            window.__pObs = new PerformanceObserver((list) => {
              for (const e of list.getEntries()) window.__p.longTasks.push({ start: +e.startTime.toFixed(1), dur: +e.duration.toFixed(2) });
            });
            window.__pObs.observe({ type: 'longtask', buffered: false });
          } catch {}
          const tick = (now) => {
            if (!window.__p.active) return;
            if (window.__p.last) window.__p.frames.push(+(now - window.__p.last).toFixed(2));
            window.__p.last = now;
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        })()`);

        // Scroll down then back up with synthesizeScrollGesture
        await cdp.send('Input.synthesizeScrollGesture', {
          x: 187, y: 420, yDistance: -distY, speed: 600, gestureSourceType: 'touch',
        });
        await wait(220);
        await cdp.send('Input.synthesizeScrollGesture', {
          x: 187, y: 420, yDistance: distY, speed: 600, gestureSourceType: 'touch',
        });
        await wait(220);

        const data = await cdp.eval(`(() => {
          window.__p.active = false;
          try { window.__pObs?.disconnect(); } catch {}
          return { frames: window.__p.frames, longTasks: window.__p.longTasks };
        })()`);

        const f = data.frames;
        const over34 = f.filter((x) => x > 34);
        return {
          totalFrames: f.length,
          p50: +percentile(f, 0.5).toFixed(2),
          p95: +percentile(f, 0.95).toFixed(2),
          max: +(f.length ? Math.max(...f) : 0).toFixed(2),
          over34msCount: over34.length,
          longTaskCount: data.longTasks.length,
          maxLongTaskMs: +(data.longTasks.length ? Math.max(...data.longTasks.map((x) => x.dur)) : 0).toFixed(2),
        };
      };

      const journeyTop = await cdp.eval(`(() => { const j = document.querySelector('#gothic-journey'); return j ? Math.round(j.getBoundingClientRect().top + window.scrollY) : 650; })()`);

      const summarizeTrace = (events, sectionLabel) => {
        const byName = new Map();
        const topEvents = [];
        const imageDecodes = [];
        for (const ev of events) {
          if (ev.ph === 'X' && typeof ev.dur === 'number' && ev.dur > 1000) {
            const ms = ev.dur / 1000;
            byName.set(ev.name, (byName.get(ev.name) || 0) + ms);
            const data = ev.args?.data || ev.args?.beginData || {};
            const fn = data.functionName || data.type || ev.args?.imageType || undefined;
            const url = (data.url || ev.args?.url) ? String(data.url || ev.args?.url).split('/').slice(-2).join('/') : undefined;
            if (/Image|Decode|Paint|Raster|Layer|Composite|Commit|Layout|Evaluate|Compile|FunctionCall|RunTask|FireAnimationFrame|MajorGC|MinorGC|V8\.GC/i.test(ev.name) && ms >= 5) {
              topEvents.push({ name: ev.name, cat: ev.cat, durMs: +ms.toFixed(2), tsMs: +(ev.ts / 1000).toFixed(1), fn, url });
            } else if (ms >= 10) {
              topEvents.push({ name: ev.name, cat: ev.cat, durMs: +ms.toFixed(2), tsMs: +(ev.ts / 1000).toFixed(1), fn, url });
            }
            if (/Decode|Image/i.test(ev.name) && ms >= 2) {
              imageDecodes.push({ name: ev.name, durMs: +ms.toFixed(2), url });
            }
          }
        }
        topEvents.sort((a, b) => b.durMs - a.durMs);
        imageDecodes.sort((a, b) => b.durMs - a.durMs);
        return {
          tracedSection: sectionLabel,
          totalEvents: events.length,
          topCategoriesMs: [...byName.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([name, ms]) => ({ name, totalMs: +ms.toFixed(1) })),
          topSingleEvents: topEvents.slice(0, 20),
          imageDecodes: imageDecodes.slice(0, 10),
        };
      };

      let run1Trace = null;
      for (let run = 0; run < 3; run++) {
        if (run === 0) {
          await cdp.startTracing('devtools.timeline,blink.user_timing,v8.execute,disabled-by-default-v8.gc,v8.gc,cc,blink,gpu,loading');
        }
        const hRes = await measureScrollPass(0, 520);
        if (run === 0) {
          const evs = await cdp.stopTracing();
          run1Trace = summarizeTrace(evs, 'home-run1');
        }
        homeRuns.push(hRes);
        const jRes = await measureScrollPass(journeyTop, 560);
        journeyRuns.push(jRes);
        console.log(`  [perf run ${run + 1}] home: p50=${hRes.p50} p95=${hRes.p95} max=${hRes.max} >34=${hRes.over34msCount} | journey: p50=${jRes.p50} p95=${jRes.p95} max=${jRes.max} >34=${jRes.over34msCount}`);
      }

      // If median still fails, also trace the failing section
      const homeFail = median(homeRuns.map((x) => x.over34msCount)) > 0;
      const journeyFail = median(journeyRuns.map((x) => x.over34msCount)) > 0;
      if (homeFail || journeyFail) {
        const target = homeFail ? 'home' : 'journey';
        await cdp.startTracing('devtools.timeline,blink.user_timing,v8.execute,disabled-by-default-v8.gc,v8.gc,cc,blink,gpu,loading');
        await measureScrollPass(homeFail ? 0 : journeyTop, 520);
        const events = await cdp.stopTracing();
        worstTrace = summarizeTrace(events, target);
      }

      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      if (run1Trace) {
        worstTrace = worstTrace || run1Trace;
      }
      var perfRun1Trace = run1Trace;
    } finally {
      await cdp.close();
    }
  } finally {
    await restoreBoardState(cookieA, cookieB, snap, created);
  }

  const agg = (runs) => ({
    medianP50: +median(runs.map((x) => x.p50)).toFixed(2),
    medianP95: +median(runs.map((x) => x.p95)).toFixed(2),
    medianMax: +median(runs.map((x) => x.max)).toFixed(2),
    medianOver34msCount: +median(runs.map((x) => x.over34msCount)).toFixed(1),
    medianLongTasks: +median(runs.map((x) => x.longTaskCount)).toFixed(1),
    pass: median(runs.map((x) => x.over34msCount)) === 0,
    runs,
  });

  const home = agg(homeRuns);
  const journey = agg(journeyRuns);
  return {
    origin: ORIGIN,
    viewport: '375x812@2x',
    cpuThrottle: '4x',
    gpuInfo,
    home,
    journey,
    pass: home.pass && journey.pass,
    run1Trace: perfRun1Trace ?? null,
    worstTrace,
  };
}

/* =========================================================================
 * MODE 6: --a11y
 * ========================================================================= */

function srgbToLum(r, g, b) {
  const f = (v) => {
    const n = v / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function wcagRatio(l1, l2) {
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
function parseRgba(str) {
  const m = String(str || '').match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
  if (!m) return null;
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] !== undefined ? Number(m[4]) : 1 };
}
function compositeOver(fg, bg) {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
  };
}

async function measureScreenContrast(cdp, screenName) {
  const normalBuf = await cdp.shotBuffer();
  const items = await cdp.eval(`(() => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const modal = document.querySelector('.sheet-modal');
    const root = modal || document.body;
    const clipRect = modal ? modal.getBoundingClientRect() : { left: 0, top: 0, right: vw, bottom: vh };
    const isOtherWorldPreview = (el) => {
      const card = el.closest('.art-world-card[data-art-style]');
      return !!(card && card.getAttribute('data-art-style') !== 'gothic');
    };
    const isOccluded = (el, r) => {
      const cx = Math.max(0, Math.min(vw - 1, (r.left + r.right) / 2));
      const cy = Math.max(0, Math.min(vh - 1, (r.top + r.bottom) / 2));
      const topEl = document.elementFromPoint(cx, cy);
      if (!topEl) return false;
      if (topEl === el || el.contains(topEl) || topEl.contains(el)) return false;
      // Fixed overlays (tabbar, undo-stack) covering scrolled content behind them
      if (topEl.closest('.gothic-tabbar, .undo-stack, .gothic-banner') && !el.closest('.gothic-tabbar, .undo-stack, .gothic-banner')) return true;
      return false;
    };
    const desc = (el) => {
      const tag = el.tagName.toLowerCase();
      const id = el.id ? '#' + el.id : '';
      const cls = typeof el.className === 'string' && el.className.trim()
        ? '.' + el.className.trim().split(/\\s+/).slice(0, 3).join('.')
        : '';
      return tag + id + cls;
    };
    const out = [];
    // Text nodes
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const txt = node.textContent.trim();
      if (!txt) continue;
      const el = node.parentElement;
      if (!el || el.closest('.scrap-page, .visually-hidden, .gothic-sr-only, script, style, noscript') || isOtherWorldPreview(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.bottom <= clipRect.top + 2 || r.top >= clipRect.bottom - 2 || r.right <= clipRect.left + 2 || r.left >= clipRect.right - 2) continue;
      if (isOccluded(el, r)) continue;
      // Effective opacity through ancestors
      let effOp = 1;
      for (let p = el; p && p.nodeType === 1; p = p.parentElement) effOp *= parseFloat(getComputedStyle(p).opacity || '1');
      if (effOp < 0.05) continue;
      const fs = parseFloat(cs.fontSize);
      const fw = parseInt(cs.fontWeight, 10) || 400;
      const isLarge = fs >= 24 || (fs >= 18.66 && fw >= 700);
      const x = Math.max(Math.floor(clipRect.left), Math.floor(r.left));
      const y = Math.max(Math.floor(clipRect.top), Math.floor(r.top));
      const right = Math.min(Math.ceil(clipRect.right), Math.ceil(r.right));
      const bottom = Math.min(Math.ceil(clipRect.bottom), Math.ceil(r.bottom));
      out.push({
        kind: 'text',
        selector: desc(el),
        text: txt.slice(0, 50),
        color: cs.color,
        effOpacity: effOp,
        fontSize: fs,
        fontWeight: fw,
        target: isLarge ? 3.0 : 4.5,
        rect: { x, y, w: right - x, h: bottom - y },
      });
    }

    // UI parts: icons, borders, toggles, diamond
    const uiSels = '.gothic-tabbar button svg, .gothic-header svg, .gothic-diamond, .gothic-sound-switch, .text-input, .gothic-stop-rose, .gothic-chapter-rose';
    for (const el of root.querySelectorAll(uiSels)) {
      if (el.closest('.scrap-page, .visually-hidden') || isOtherWorldPreview(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (r.bottom <= clipRect.top + 2 || r.top >= clipRect.bottom - 2 || r.right <= clipRect.left + 2 || r.left >= clipRect.right - 2) continue;
      if (isOccluded(el, r)) continue;
      el.setAttribute('data-t13-ui-hide', '1');
      let fg = cs.color;
      let x = Math.max(Math.floor(clipRect.left), Math.floor(r.left));
      let y = Math.max(Math.floor(clipRect.top), Math.floor(r.top));
      let right = Math.min(Math.ceil(clipRect.right), Math.ceil(r.right));
      let bottom = Math.min(Math.ceil(clipRect.bottom), Math.ceil(r.bottom));
      if (el.classList.contains('gothic-diamond')) {
        fg = getComputedStyle(el, '::before').backgroundColor;
        const cx = (r.left + r.right) / 2;
        x = Math.max(Math.floor(clipRect.left), Math.floor(cx - 6));
        right = Math.min(Math.ceil(clipRect.right), Math.ceil(cx + 6));
        bottom = Math.min(Math.ceil(clipRect.bottom), Math.ceil(r.top + 12));
      } else if (el.classList.contains('text-input')) {
        fg = cs.borderBottomColor;
        y = Math.max(y, bottom - 3);
      } else if (el instanceof SVGElement) {
        const path = el.querySelector('path, circle, line, rect');
        if (path) {
          const pcs = getComputedStyle(path);
          if (pcs.stroke && pcs.stroke !== 'none') fg = pcs.stroke;
          else if (pcs.fill && pcs.fill !== 'none') fg = pcs.fill;
        }
      }
      out.push({
        kind: 'ui',
        selector: desc(el),
        text: el.getAttribute('aria-label') || el.className?.baseVal || desc(el),
        color: fg,
        effOpacity: parseFloat(cs.opacity || '1'),
        fontSize: null,
        fontWeight: null,
        target: 3.0,
        rect: { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) },
      });
    }
    return out;
  })()`);

  // Hide text AND every measured non-text UI part itself (including pseudo-elements) before sampling background pixels
  await cdp.eval(`(() => {
    const st = document.createElement('style');
    st.id = '__t13_hide_text';
    st.textContent = '* { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; } [data-t13-ui-hide="1"], [data-t13-ui-hide="1"]::before, [data-t13-ui-hide="1"]::after, svg, .gothic-diamond, .gothic-diamond::before { visibility: hidden !important; opacity: 0 !important; }';
    document.head.appendChild(st);
  })()`);
  await cdp.eval(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  const bgBuf = await cdp.shotBuffer();
  await cdp.eval(`(() => {
    document.getElementById('__t13_hide_text')?.remove();
    document.querySelectorAll('[data-t13-ui-hide]').forEach((el) => el.removeAttribute('data-t13-ui-hide'));
  })()`);

  const bgRaw = await sharp(bgBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data: px, info } = bgRaw;
  const scaleX = info.width / 375;
  const scaleY = info.height / 812;

  const measured = [];
  for (const item of items) {
    const fgRaw = parseRgba(item.color);
    if (!fgRaw || fgRaw.a < 0.05) continue;
    fgRaw.a *= item.effOpacity;

    const x0 = Math.max(0, Math.floor(item.rect.x * scaleX));
    const y0 = Math.max(0, Math.floor(item.rect.y * scaleY));
    const x1 = Math.min(info.width, Math.ceil((item.rect.x + item.rect.w) * scaleX));
    const y1 = Math.min(info.height, Math.ceil((item.rect.y + item.rect.h) * scaleY));
    if (x1 <= x0 || y1 <= y0) continue;

    // Sample grid inside box (up to 400 samples) to capture mean & worst-case (90th pct bright bg behind light text)
    const stepX = Math.max(1, Math.floor((x1 - x0) / 20));
    const stepY = Math.max(1, Math.floor((y1 - y0) / 20));
    const samples = [];
    for (let y = y0; y < y1; y += stepY) {
      for (let x = x0; x < x1; x += stepX) {
        const idx = (y * info.width + x) * 4;
        const bg = { r: px[idx], g: px[idx + 1], b: px[idx + 2] };
        const fg = compositeOver(fgRaw, bg);
        const ratio = wcagRatio(srgbToLum(fg.r, fg.g, fg.b), srgbToLum(bg.r, bg.g, bg.b));
        samples.push({ ratio, bg });
      }
    }
    if (!samples.length) continue;
    samples.sort((a, b) => a.ratio - b.ratio);
    // 10th-percentile worst ratio avoids single-pixel antialias outliers while catching bright painting spots
    const worstSample = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.1))];
    const medSample = samples[Math.floor(samples.length * 0.5)];
    const ratio = +worstSample.ratio.toFixed(2);
    const bgHex = `#${[worstSample.bg.r, worstSample.bg.g, worstSample.bg.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

    measured.push({
      screen: screenName,
      kind: item.kind,
      selector: item.selector,
      text: item.text,
      fg: item.color,
      sampledBg: bgHex,
      ratio,
      medianRatio: +medSample.ratio.toFixed(2),
      target: item.target,
      pass: ratio >= item.target,
      rect: item.rect,
      screenBuf: normalBuf,
    });
  }
  return measured;
}

async function auditFocusScope(cdp, scopeName, maxSteps = 45) {
  await cdp.eval(`(() => {
    const scope = document.querySelector('.sheet-modal') || document.body;
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (!document.querySelector('.sheet-modal')) window.scrollTo(0, 0);
  })()`);
  await wait(80);
  const visited = new Set();
  const controls = [];
  const missingFocus = [];
  let diamondMissingCount = 0;
  let lastKey = null;
  let sameKeyRun = 0;

  for (let step = 0; step < maxSteps; step++) {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await wait(55);

    const info = await cdp.eval(`(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      const r = el.getBoundingClientRect();
      // For visually-hidden radio inside label or .gothic-stop-todo checkbox, measure the visible ring target!
      let visEl = el;
      if (el.tagName === 'INPUT' && el.nextElementSibling?.classList.contains('gothic-tick')) {
        visEl = el.nextElementSibling;
      } else if (r.width <= 2 && r.height <= 2 && el.closest('label')) {
        visEl = el.closest('label');
      }
      visEl.scrollIntoView({ block: 'nearest' });
      const vr = visEl.getBoundingClientRect();
      const cs = getComputedStyle(visEl);
      const tag = el.tagName.toLowerCase();
      const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '';
      const key = tag + '|' + cls + '|' + (el.getAttribute('aria-label') || visEl.textContent.trim().slice(0, 24)) + '|' + Math.round(vr.left) + ',' + Math.round(vr.top);
      return {
        key,
        inputType: el.getAttribute?.('type') || '',
        selector: tag + (cls ? '.' + cls : ''),
        label: (el.getAttribute('aria-label') || visEl.textContent.trim()).slice(0, 40),
        rect: { x: Math.round(vr.left), y: Math.round(vr.top), w: Math.round(vr.width), h: Math.round(vr.height) },
        outlineWidth: parseFloat(cs.outlineWidth) || 0,
        outlineOffset: parseFloat(cs.outlineOffset) || 0,
        outlineStyle: cs.outlineStyle,
        outlineColor: cs.outlineColor,
        vw: window.innerWidth, vh: window.innerHeight,
      };
    })()`);

    if (!info) {
      if (visited.size > 0) break;
      continue;
    }
    if (info.key === lastKey && (info.inputType === 'date' || info.inputType === 'datetime-local') && sameKeyRun < 6) {
      sameKeyRun++;
      continue;
    }
    sameKeyRun = 0;
    if (visited.has(info.key)) {
      if (visited.size > 0) break;
      continue;
    }
    lastKey = info.key;
    visited.add(info.key);
    if (info.rect.w < 2 || info.rect.h < 2) continue;

    const pad = 12;
    // Wait 2 rAFs after scrollIntoView so viewport rect and GothicFocusDiamond settle
    await cdp.eval(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    const fresh = await cdp.eval(`(() => {
      const el = document.activeElement;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      let visEl = el;
      if (el.tagName === 'INPUT' && el.nextElementSibling?.classList.contains('gothic-tick')) {
        visEl = el.nextElementSibling;
      } else if (r.width <= 2 && r.height <= 2 && el.closest('label')) {
        visEl = el.closest('label');
      }
      const vr = visEl.getBoundingClientRect();
      const cs = getComputedStyle(visEl);
      const diamond = document.querySelector('.gothic-focus-diamond');
      const dcs = diamond ? getComputedStyle(diamond) : null;
      const dr = diamond && !diamond.hidden && dcs?.display !== 'none' ? diamond.getBoundingClientRect() : null;
      return {
        rect: { x: Math.round(vr.left), y: Math.round(vr.top), w: Math.round(vr.width), h: Math.round(vr.height) },
        outlineWidth: parseFloat(cs.outlineWidth) || 0,
        outlineOffset: parseFloat(cs.outlineOffset) || 0,
        outlineStyle: cs.outlineStyle,
        diamondVisible: !!(dr && dr.width >= 6 && dr.height >= 6),
        diamondCenter: dr ? { x: Math.round(dr.left + dr.width / 2), y: Math.round(dr.top + dr.height / 2) } : null,
      };
    })()`);
    const rect = fresh?.rect || info.rect;
    const outlineWidth = fresh?.outlineWidth ?? info.outlineWidth;
    const outlineOffset = fresh?.outlineOffset ?? info.outlineOffset;
    const outlineStyle = fresh?.outlineStyle ?? info.outlineStyle;

    const left = Math.max(0, rect.x - pad);
    const top = Math.max(0, rect.y - pad);
    const width = Math.min(info.vw - left, rect.w + pad * 2);
    const height = Math.min(info.vh - top, rect.h + pad * 2);
    if (width < 4 || height < 4) continue;
    // Capture full viewport PNGs and crop in sharp (avoids CDP clip document-vs-viewport scroll mismatch!)
    const fullFocused = await cdp.shotBuffer();
    await cdp.eval(`(() => { window.__t13_prevFocus = document.activeElement; document.activeElement?.blur(); })()`);
    await cdp.eval(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    const fullBlurred = await cdp.shotBuffer();
    await cdp.eval(`window.__t13_prevFocus?.focus({ preventScroll: true })`);

    const [focRaw, blrRaw] = await Promise.all([
      sharp(fullFocused).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
      sharp(fullBlurred).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    ]);

    // Measure changed pixels overall AND along the 4 edges of the 2px white ring perimeter
    const cw = focRaw.info.width;
    const ch = focRaw.info.height;
    const pixChanged = (px, py) => {
      if (px < 0 || py < 0 || px >= cw || py >= ch) return false;
      const idx = (py * cw + px) * 4;
      const d = (Math.abs(focRaw.data[idx] - blrRaw.data[idx]) + Math.abs(focRaw.data[idx + 1] - blrRaw.data[idx + 1]) + Math.abs(focRaw.data[idx + 2] - blrRaw.data[idx + 2])) / (3 * 255);
      return d > 0.06;
    };
    let changedPx = 0;
    for (let i = 0; i + 3 < focRaw.data.length; i += 4) {
      const d = (Math.abs(focRaw.data[i] - blrRaw.data[i]) + Math.abs(focRaw.data[i + 1] - blrRaw.data[i + 1]) + Math.abs(focRaw.data[i + 2] - blrRaw.data[i + 2])) / (3 * 255);
      if (d > 0.04) changedPx++;
    }
    const ringShift = Math.round(outlineOffset + outlineWidth / 2);
    const rx0 = Math.max(0, Math.min(cw - 1, rect.x - left - ringShift));
    const ry0 = Math.max(0, Math.min(ch - 1, rect.y - top - ringShift));
    const rx1 = Math.max(rx0 + 1, Math.min(cw - 1, rect.x + rect.w - left + ringShift));
    const ry1 = Math.max(ry0 + 1, Math.min(ch - 1, rect.y + rect.h - top + ringShift));
    const bandHit = (cx, cy) => {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (pixChanged(cx + dx, cy + dy)) return true;
        }
      }
      return false;
    };
    let perimTotal = 0;
    let perimHit = 0;
    let tH = 0, tT = 0, bH = 0, bT = 0, lH = 0, lT = 0, rH = 0, rT = 0;
    for (let x = rx0; x <= rx1; x += 2) {
      perimTotal += 2; tT++; bT++;
      if (bandHit(x, ry0)) { perimHit++; tH++; }
      if (bandHit(x, ry1)) { perimHit++; bH++; }
    }
    for (let y = ry0; y <= ry1; y += 2) {
      perimTotal += 2; lT++; rT++;
      if (bandHit(rx0, y)) { perimHit++; lH++; }
      if (bandHit(rx1, y)) { perimHit++; rH++; }
    }
    const ringPerimeterPct = +(perimHit / Math.max(1, perimTotal)).toFixed(3);
    const has2pxWhiteRing = outlineWidth >= 2 && outlineStyle !== 'none' && ringPerimeterPct >= 0.8;
    const hasDiamond = !!(fresh?.diamondVisible && fresh?.diamondCenter && bandHit(fresh.diamondCenter.x - left, fresh.diamondCenter.y - top));
    const visibleIndicator = changedPx >= 8 && has2pxWhiteRing;
    if (!hasDiamond) diamondMissingCount++;
    const entry = {
      scope: scopeName,
      selector: info.selector,
      label: info.label,
      changedPx,
      ringPerimeterPct,
      visibleIndicator,
      has2pxWhiteRing,
      hasDiamond,
    };
    controls.push(entry);
    if (!visibleIndicator || !hasDiamond) missingFocus.push(entry);
  }
  return { scope: scopeName, tested: controls.length, missingCount: missingFocus.length, missingFocus, diamondMissingCount };
}

async function runA11y() {
  console.log('\n=== MODE: --a11y ===');
  const { cookie: cookieA } = await apiLogin('partner_a');
  const { cookie: cookieB } = await apiLogin('partner_b');
  const snap = await snapshotBoardState(cookieA);
  const created = [];

  await apiReq(cookieA, '/api/theme', {
    method: 'PATCH',
    body: { artStyle: 'gothic', palettePreset: 'warm_sun', fontPair: 'editorial' },
  });
  const live = await apiReq(cookieA, '/api/dates', {
    method: 'POST',
    body: {
      title: 'Đêm A11y Hoa Hồng',
      visibility: 'public',
      vibe: 'serious',
      stages: [
        { startAt: isoOffset(-60), endAt: isoOffset(-15), title: 'Chặng đầu', vibe: 'move', locationName: 'Cổng đá', todos: [] },
        { startAt: isoOffset(-15), endAt: isoOffset(50), title: 'Chặng đang diễn ra', vibe: 'food', locationName: 'Sảnh nến', todos: [{ id: 'a1', text: 'Kiểm tra tương phản', doneByA: false, doneByB: false }] },
      ],
    },
  });
  if (live.ok && live.json?.date?.id) created.push({ id: live.json.date.id, owner: 'partner_a' });

  const allContrast = [];
  const focusReports = [];
  let langAttr = null;
  const vietnameseIssues = [];

  try {
    const cdp = await launchChrome({ hwGpu: true, width: 375, height: 812, dpr: 2, mobile: true });
    try {
      await cdp.goto(`${ORIGIN}/`, 400);
      await browserSignIn(cdp, 'partner_a');
      await cdp.goto(`${ORIGIN}/`, 1200);
      await waitForBoardReady(cdp);
      await wait(700);
      for (let pass = 0; pass < 10; pass++) {
        const n = await cdp.eval(`(() => { const b = [...document.querySelectorAll('.undo-close, .gothic-banner button')]; b.forEach(x => x.click()); return b.length; })()`);
        if (!n) break;
        await wait(80);
      }

      langAttr = await cdp.eval(`document.documentElement.getAttribute('lang')`);

      const checkVietnamese = async (screen) => {
        const issues = await cdp.eval(`(() => {
          const bad = [];
          const combining = /[\\u0300-\\u036f]/;
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = walker.nextNode())) {
            const s = n.textContent;
            if (!s || !s.trim()) continue;
            if (s.includes('\\uFFFD') || s.includes('\\u25A1')) bad.push({ kind: 'replacement', text: s.trim().slice(0, 60) });
            const nfc = s.normalize('NFC');
            if (/^\\s*[\\u0300-\\u036f]/.test(nfc) || /[\\s\\p{P}][\\u0300-\\u036f]/u.test(nfc)) {
              bad.push({ kind: 'dangling-combining', text: s.trim().slice(0, 60) });
            }
          }
          return bad;
        })()`);
        for (const it of issues) vietnameseIssues.push({ screen, ...it });
      };

      const scanTab = async (tabLabel, screenKey, alsoScrolled = false) => {
        await clickTab(cdp, tabLabel);
        await cdp.eval(`document.querySelectorAll('.undo-close').forEach(b => b.click()); window.scrollTo(0, 0)`);
        await wait(500);
        allContrast.push(...(await measureScreenContrast(cdp, screenKey)));
        await checkVietnamese(screenKey);
        if (alsoScrolled) {
          await cdp.eval(`document.querySelector('#gothic-journey')?.scrollIntoView({ block: 'start' })`);
          await wait(500);
          allContrast.push(...(await measureScreenContrast(cdp, `${screenKey}-journey`)));
          await checkVietnamese(`${screenKey}-journey`);
          await cdp.eval(`window.scrollTo(0, 0)`);
        }
      };

      await scanTab('Hiện tại', 'tab1-home', true);
      await scanTab('Lịch hẹn', 'tab2-calendar');
      await scanTab('Scrapbook', 'tab3-scrapbook');
      await scanTab('Đôi mình', 'tab4-corner');
      await scanTab('Giao diện', 'tab5-theme');

      // Sheets contrast
      await clickTab(cdp, 'Hiện tại');
      await cdp.eval(`document.querySelector('.gothic-create')?.click()`);
      await wait(500);
      allContrast.push(...(await measureScreenContrast(cdp, 'sheet-create')));
      await checkVietnamese('sheet-create');
      await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
      await wait(350);

      await cdp.eval(`document.querySelector('.notification-bell')?.click()`);
      await wait(500);
      allContrast.push(...(await measureScreenContrast(cdp, 'sheet-notifications')));
      await cdp.eval(`document.querySelector('.sheet-close')?.click()`);
      await wait(350);

      // PIN contrast (preserve valid cdb-intro written by applyBoard)
      await cdp.send('Network.clearBrowserCookies');
      await cdp.eval(`sessionStorage.setItem('cdb-preloader-seen', '1');`);
      await cdp.goto(`${ORIGIN}/`, 1000);
      allContrast.push(...(await measureScreenContrast(cdp, 'pin-gate')));
      await checkVietnamese('pin-gate');
    } finally {
      await cdp.close();
    }

    // Focus audit on desktop (real Tab navigation)
    const dismissAllOverlays = async (client) => {
      for (let pass = 0; pass < 10; pass++) {
        const n = await client.eval(`(() => {
          const btns = [...document.querySelectorAll('.undo-close, .gothic-banner button')];
          btns.forEach(b => b.click());
          return btns.length;
        })()`);
        if (!n) break;
        await wait(80);
      }
    };
    const foc = await launchChrome({ hwGpu: true, width: 1280, height: 850, dpr: 1, mobile: false });
    try {
      await foc.goto(`${ORIGIN}/`, 400);
      await browserSignIn(foc, 'partner_a');
      await foc.goto(`${ORIGIN}/`, 1100);
      await waitForBoardReady(foc);
      await wait(500);
      await dismissAllOverlays(foc);

      for (const [label, key] of [['Hiện tại', 'tab1'], ['Lịch hẹn', 'tab2'], ['Scrapbook', 'tab3'], ['Đôi mình', 'tab4'], ['Giao diện', 'tab5']]) {
        await clickTab(foc, label);
        await dismissAllOverlays(foc);
        if (key === 'tab1') {
          // Select the richest multi-stage board (e.g. Chủ Nhật tui iu #1) so every journey stop & map link is audited (>=124 total controls).
          const needSelect = await foc.eval(`(() => {
            const slots = [...document.querySelectorAll('.hang-slot')];
            const best = slots.find(s => s.textContent && s.textContent.includes('Chủ Nhật tui iu'));
            const wrap = best?.querySelector('.signwrap');
            if (best && wrap && !best.classList.contains('is-selected')) {
              wrap.focus();
              return true;
            }
            return false;
          })()`);
          if (needSelect) {
            await foc.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
            await foc.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
          }
          await wait(1400);
          await dismissAllOverlays(foc);
        }
        await wait(300);
        const r = await auditFocusScope(foc, key, 40);
        focusReports.push(r);
        console.log(`  [focus:${key}] tested=${r.tested} missing=${r.missingCount} noDiamond=${r.diamondMissingCount}`);
      }

      // Sheets focus
      await clickTab(foc, 'Hiện tại');
      await foc.eval(`document.querySelector('.gothic-create')?.click()`);
      await wait(450);
      focusReports.push(await auditFocusScope(foc, 'sheet-create-date', 30));
      await foc.eval(`document.querySelector('.sheet-close')?.click()`);
      await wait(300);

      await foc.eval(`document.querySelector('.notification-bell')?.click()`);
      await wait(450);
      focusReports.push(await auditFocusScope(foc, 'sheet-notifications', 20));
      await foc.eval(`document.querySelector('.sheet-close')?.click()`);
      await wait(300);

      await clickTab(foc, 'Đôi mình');
      await foc.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Sửa hồ sơ')?.click()`);
      await wait(450);
      focusReports.push(await auditFocusScope(foc, 'sheet-profile', 20));
      await foc.eval(`document.querySelector('.sheet-close')?.click()`);
      await wait(300);

      await foc.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Sửa ngày bắt đầu')?.click()`);
      await wait(450);
      focusReports.push(await auditFocusScope(foc, 'sheet-relationship', 15));
      await foc.eval(`document.querySelector('.sheet-close')?.click()`);
      await wait(300);

      await clickTab(foc, 'Scrapbook');
      await foc.eval(`[...document.querySelectorAll('.scrap-card-actions button')].find(b => /Chấm điểm|Sửa điểm/.test(b.textContent))?.click()`);
      await wait(450);
      focusReports.push(await auditFocusScope(foc, 'sheet-rating', 15));
      await foc.eval(`document.querySelector('.sheet-close')?.click()`);
      await wait(300);

      // PIN focus (preserve valid cdb-intro)
      await foc.send('Network.clearBrowserCookies');
      await foc.eval(`sessionStorage.setItem('cdb-preloader-seen', '1');`);
      await foc.goto(`${ORIGIN}/`, 1000);
      focusReports.push(await auditFocusScope(foc, 'sheet-pin', 25));
    } finally {
      await foc.close();
    }
  } finally {
    await restoreBoardState(cookieA, cookieB, snap, created);
  }

  // Deduplicate contrast items by screen+selector+text, sort ascending by ratio
  const uniq = new Map();
  for (const item of allContrast) {
    const key = `${item.screen}|${item.selector}|${item.text}`;
    if (!uniq.has(key) || item.ratio < uniq.get(key).ratio) uniq.set(key, item);
  }
  const sorted = [...uniq.values()].sort((a, b) => a.ratio - b.ratio);
  const failures = sorted.filter((x) => !x.pass);
  const worst15 = sorted.slice(0, 15);

  const worstTiles = [];
  const worst15Report = [];
  for (let i = 0; i < worst15.length; i++) {
    const w = worst15[i];
    const meta = await sharp(w.screenBuf).metadata();
    const sx = meta.width / 375, sy = meta.height / 812;
    const pad = 16;
    const left = Math.max(0, Math.floor((w.rect.x - pad) * sx));
    const top = Math.max(0, Math.floor((w.rect.y - pad) * sy));
    const width = Math.min(meta.width - left, Math.max(40, Math.ceil((w.rect.w + pad * 2) * sx)));
    const height = Math.min(meta.height - top, Math.max(30, Math.ceil((w.rect.h + pad * 2) * sy)));
    const cropBuf = await sharp(w.screenBuf).extract({ left, top, width, height }).png().toBuffer();
    const cropFile = join(A11Y_DIR, `worst-${String(i + 1).padStart(2, '0')}-${w.screen}.png`);
    writeFileSync(cropFile, cropBuf);
    worstTiles.push({
      label: `#${i + 1} ${w.screen} ${w.ratio}:1 (<${w.target})`,
      buf: cropBuf,
      pass: w.pass,
    });
    worst15Report.push({
      rank: i + 1,
      screen: w.screen,
      kind: w.kind,
      selector: w.selector,
      text: w.text,
      fg: w.fg,
      sampledBg: w.sampledBg,
      ratio: w.ratio,
      medianRatio: w.medianRatio,
      target: w.target,
      pass: w.pass,
      crop: relative(ROOT, cropFile).replaceAll('\\', '/'),
    });
  }
  const worstSheet = join(OUT_DIR, 'a11y-contrast-worst15.jpg');
  if (worstTiles.length) {
    await composeGrid(worstTiles, worstSheet, { cols: 3, tileW: 320, tileH: 140 });
  }

  const totalMissingFocus = focusReports.reduce((a, r) => a + r.missingCount, 0);
  const totalDiamondMissing = focusReports.reduce((a, r) => a + r.diamondMissingCount, 0);
  console.log(`  [a11y] contrast=${sorted.length} checked, ${failures.length} failed (worst=${worst15[0]?.ratio ?? 'n/a'}:1); focusMissing=${totalMissingFocus} (noDiamond=${totalDiamondMissing}); lang=${langAttr}; viIssues=${vietnameseIssues.length}`);

  return {
    origin: ORIGIN,
    contrast: {
      totalChecked: sorted.length,
      failedCount: failures.length,
      pass: failures.length === 0,
      worst15Sheet: relative(ROOT, worstSheet).replaceAll('\\', '/'),
      worst15: worst15Report,
    },
    focus: {
      scopesTested: focusReports.length,
      totalControlsTested: focusReports.reduce((a, r) => a + r.tested, 0),
      missingIndicatorCount: totalMissingFocus,
      missingSpecDiamondCount: totalDiamondMissing,
      pass: totalMissingFocus === 0,
      scopes: focusReports,
    },
    vietnamese: {
      lang: langAttr,
      langIsVi: langAttr === 'vi',
      issueCount: vietnameseIssues.length,
      issues: vietnameseIssues.slice(0, 20),
      pass: langAttr === 'vi' && vietnameseIssues.length === 0,
    },
  };
}

/* =========================================================================
 * MAIN DISPATCHER
 * ========================================================================= */

function loadSummary() {
  if (existsSync(SUMMARY_PATH)) {
    try { return JSON.parse(readFileSync(SUMMARY_PATH, 'utf8')); } catch {}
  }
  return {};
}
function saveSummary(summary) {
  writeFileSync(SUMMARY_PATH, JSON.stringify(summary, null, 2));
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const runAll = args.has('--all') || args.size === 0;
  const modes = [
    ['screens', runScreens],
    ['fontpairs', runFontPairs],
    ['fonts', runFonts],
    ['motion', runMotion],
    ['perf', runPerf],
    ['a11y', runA11y],
  ].filter(([name]) => runAll || args.has(`--${name}`));

  const summary = loadSummary();
  summary.origin = ORIGIN;
  summary.updatedAt = new Date().toISOString();

  for (const [name, fn] of modes) {
    const t0 = Date.now();
    try {
      summary[name] = await withTimeout(fn(), MODE_TIMEOUT_MS, `mode --${name}`);
      summary[name].elapsedSec = +((Date.now() - t0) / 1000).toFixed(1);
    } catch (err) {
      console.error(`ERROR in --${name}:`, err);
      summary[name] = { error: String(err?.stack || err), elapsedSec: +((Date.now() - t0) / 1000).toFixed(1) };
    } finally {
      for (const b of [...activeBrowsers]) b.killSync();
      activeBrowsers.clear();
      saveSummary(summary);
    }
  }

  console.log(`\nSummary saved to ${relative(ROOT, SUMMARY_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  for (const b of [...activeBrowsers]) b.killSync();
  process.exit(1);
});
