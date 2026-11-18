# Manga Page Grammar Implementation Plan

> **Execution:** Codex (`gpt-6.2-sol`, effort `xhigh`) is the lead engineer and implements each task. Claude orchestrates and art-directs: it writes the brief, reviews the diff and the screenshots, runs verification, and commits. Codex never commits, pushes or rewrites git history. It leaves its work uncommitted for review.

**Goal:** Make the anime world's home screen read as a printed manga page (mock 4), keeping DateBoard's hanging board as the hero.

**Architecture:**
- A pure, seeded ink library (`src/lib/manga-ink.ts`) generates SVG path data: effect lines, screentone, balloons, bursts and swing arcs.
- A few React primitives render that data at measured sizes: `MangaInk`, `Kakimoji` and `InkBalloon`.
- The anime world uses these primitives through its world pack and skin. The other worlds are untouched.

**Tech stack:** Next.js 15 App Router, React 19, TypeScript, Vitest 2 (node environment with the existing hook/DOM fakes), and sharp for assets. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-18-manga-page-grammar-design.md`. It amends `2026-11-17-manga-world-design.md`.

**Visual target:** `docs/superpowers/mocks/2026-11-18-manga-page/`. Open `index.html` in a browser; `m4-top.jpg` and `m4-full.jpg` show the approved look. The mock's inline `<script>` holds working generators to port: `focus`, `flow`, `uni`, `tone`, `burstPath`, `roundPath`, `cloud`, `boardFx` and `hangBoards`. The one exception is the mock's blue-pencil future panels, which the spec §4.3 replaces with fully inked panels.

## Global Constraints

- **Visual scope:** only the anime world (`artStyle: 'anime'`) changes visually. Every other world's rendering and every existing test for it stays as is.
- **Two-colour print:** ink plus one spot colour. In anime, a palette preset or a custom palette may only change the spot colour (`--hot`). Paper and ink come from the world.
- **No flat greys:** greys are dot screentone (dots grow with value) or hatching.
- **No candy chrome:** no chips, bars or skewed labels.
- **Loaded symbols:** never red radial rays. Focus lines are always black ink.
- **Decorative ink is hidden from assistive tech:** all ink, kakimoji and Japanese decoration is `aria-hidden`. Any meaning they carry (status, vibe) also exists as Vietnamese text or an accessible name.
- **Legibility:** the mock is a visual target, not a type scale. Some of its labels are 8.5–10.5 px; in the app:
  - Functional or content text is ≥ 11 px. That covers tab labels, captions, role labels, times and places.
  - Only `aria-hidden` Japanese decoration may be smaller.
  - All text meets WCAG AA contrast against the actual surface it sits on (paper, tone or ink).
- **Reduced motion:** with `prefers-reduced-motion: reduce`, nothing animates. Swing lines are hidden.
- **Ink rendering cost:** ink is generated once per (kind, seed, size) and memoised, never per animation frame. Cap path counts so that one generated SVG stays under 150 KB.
- **Copy:** Vietnamese copy is exactly as in the spec and mock. Japanese strings are exactly as in the spec.
- **Fonts:**
  - Noto Serif (Vietnamese subset, weights 800 and 900) for headings and captions;
  - Be Vietnam Pro for body text;
  - Noto Serif JP as a self-hosted subset of only the glyphs used;
  - Dela Gothic One for numerals and the logo;
  - Patrick Hand for handwritten notes.
  - Yomogi is no longer a body font.
- **Tests:** TDD for every piece of logic (write the test, watch it fail, then implement). `npx vitest run` and `npx tsc --noEmit` must be green at the end of each task.
- **Git:** never commit, push, reset or check out over changes.

## Review Focus

1. **Long and odd data:** long titles (Vietnamese diacritics, 40+ characters), long place names, a stage with no place or no note, 0 stages, 1 stage and 12 stages. Nothing overflows its caption or balloon, and no SFX covers text.
2. **Every board state:** before, during, gap, after and secret-locked. Also a date with no stages and several hero dates in the carousel. Each state shows the right stamp and the right face content.
3. **User palettes:** any palette preset or custom colour (including a very light or very dark spot) must keep paper and ink, and must keep いま!! and the stamps legible. Spot-coloured text is only allowed for large SFX and stamps.
4. **Desktop (≥900 px):** the page becomes a two-page spread (見開き) without stretched panels. The board stays centred and swingable.
5. **Interaction regressions:** the hanging board still drags and swings, and the carousel still selects. In the timeline, todo toggles, map links and stage expand all keep working, and keyboard focus stays visible on ink panels.

---

### Task 1: Accent-only palette and manga fonts

**Files:**
- `src/lib/theme.ts`
- `src/worlds/types.ts`
- `src/worlds/anime/world.ts`
- `src/app/fonts.ts`
- `src/styles/fonts.css`
- `src/worlds/fonts-vi.ts`
- the font-subset script under `scripts/` (or a new one)
- tests under `tests/`

**Produces:**
- `WorldPack.paletteScope?: 'all' | 'accent'` (default `'all'`).
- With `'accent'`, `resolveThemeVariables` keeps all of `world.vars` and takes only `--hot` (and any accent alias the app uses) from the preset or the custom palette.
- Anime sets `paletteScope: 'accent'`, paper `#FCFBF8` and ink `#121012`.
- Font tokens for anime: `--font-display` (Noto Serif 900), `--font-sans` (Be Vietnam Pro), `--font-jp` (Noto Serif JP subset), `--font-num` (Dela Gothic One) and `--font-hand` (Patrick Hand).

**Tests (write first):**
- Anime with every preset and with a custom palette: `--bg`, `--card`, `--ink` and `--border` equal the world's values, and `--hot` equals the preset's or the custom value.
- Every other world's resolved vars are unchanged (snapshot them before the change).
- The Theme Studio preview uses the same resolver.

### Task 2: Ink library, kakimoji and SFX assets

**Files:**
- `src/lib/manga-ink.ts` (pure)
- `src/components/manga/MangaInk.tsx`
- `src/components/manga/Kakimoji.tsx`
- `src/components/manga/InkBalloon.tsx`
- `public/worlds/anime/sfx/*.webp`
- tests

**Produces:**
- Seeded pure functions, each returning SVG path data or markup for a given `w`, `h`, options and seed:
  - `focusLines`, `flowLines`, `uniFlash`, `dotTone`, `burstPath`, `roundBalloonPath`, `cloudBalloon`, `swingArcs`, `sparkles`.
- `<MangaInk kind seed options/>`: measures its box (ResizeObserver), renders an absolutely positioned `aria-hidden` SVG, and memoises by size.
- `<Kakimoji name color rotate/>`: renders a mask image of `/worlds/anime/sfx/<name>.webp` in `currentColor`, with a paper halo made from `drop-shadow`s.
- **Assets:** convert the approved lettering in `C:/Users/Admin/AppData/Local/Temp/claude/a7993c0f80c0bf8d/3e2532bc-ccea-4041-967a-3782bfde165e/scratchpad/art/sfx/alpha/*.png` to WebP (alpha kept, under 40 KB each).
  - Names: `yura`, `ima`, `tatata`, `mogumogu`, `howa`, `don`, `kyun`, `gogogo`, `puran`.
  - Skip `dokidoki`: it is malformed and is being redrawn.

**Tests:**
- The same seed gives the same output, and a different seed gives different output.
- `dotTone` dot radius grows monotonically with value, and a value of 0 draws nothing.
- `focusLines` never enters the clear ellipse.
- No NaN in any output, and output size stays within the cap.
- The kakimoji names map to existing files.

### Task 3: The hanging board as a manga title page (anime)

**Files:**
- `src/components/tab1-current/HangingSignsHero.tsx` (anime-only branches, or world-provided decorations)
- `src/worlds/anime/skin.css`
- `src/styles/art-worlds.css` as needed
- tests

**Behaviour:** spec §3 exactly. In detail:
- **Splash panel:** bleed panel, diagonal bottom, focus lines converging on the board, bottom tone.
- **Board:** drawn as an object (thickness, toned shadow, double inner frame, grommets). Strings are nailed to the panel rule.
- **Motion:**
  - Swing lines and ゆらっ fade in with the spring's angular speed and fade out at rest.
  - The existing spring, drag, carousel and keyboard behaviour stays identical.
- **Burst stamp:** 連載中 / 予告 / 完 / 秘 by state.
- **Chapter number:** `第N話`, where N is the date's chronological index among the couple's dates, or hidden if that is not available. The Vietnamese date kind follows it.
- **Credit:** `作・{partnerA} × {partnerB}`.
- **Face content by state:**
  - **During:** the current stage, its % and the ruler.
  - **Before:** a manga countdown.
  - **Secret:** a black board with the 秘 stamp.
- **Couple:** the large bust from `pickHeroArt` under the board, with character labels, a vertical JP balloon, きゅん♡, ゴゴゴ and sparkles.
- **Hint:** "↑ kéo thử đi, bảng đung đưa đó~", plus "· vuốt ngang xem 第N話 →" when more boards exist.

**Tests:**
- Stamp text per state.
- Chapter-number derivation.
- Credit uses the partner names.
- Decorations are `aria-hidden`.
- Swing-line opacity is 0 at rest and when motion is reduced.
- Existing hero tests stay green.

### Task 4: The day as an inked manga page (anime)

**Files:**
- `src/components/tab1-current/LiveTimeline.tsx`
- `src/components/tab1-current/StageCard.tsx` (anime presentation)
- `src/lib/timeline-panels.ts`
- `src/worlds/anime/skin.css`
- tests

**Behaviour:** spec §4, with §4.3 applied: upcoming stages are fully inked panels, never pencil.
- **Page:** opens with the caption "Lịch trình hôm nay — N chặng 本日の予定". Panels have slanted gutters (clip-path) with the ink border drawn on top.
- **Captions:** time and place in caption boxes.
- **Note:** a balloon. **Todos:** a cloud, with toggles still working.
- **Vibe kakimoji:** food もぐもぐ, move タタタッ, main ドン!!, chill ほわ〜, surprise きゅん♡. Each also has its Vietnamese label for assistive tech.
- **Past:** tone and a 済 hanko.
- **Live:**
  - focus lines, uni-flash and いま!! in the spot colour;
  - the pose art breaks the frame;
  - the ruler shows time left.
- **End of page:** a "KỲ SAU ▶ 第N話「…」" box for the next date, and つづく.
- **Margins:** hashira and nombre.
- **Desktop:** a two-page spread.

**Tests:**
- The panel-state mapping (past, live, future).
- The vibe → kakimoji mapping.
- The next-date box appears only when a next date exists.
- Interactions keep working: todo toggle, map link, expand.

### Task 5: App chrome

**Files:**
- `src/components/NavigationShell.tsx` (anime presentation)
- `src/worlds/anime/skin.css`
- tests

**Behaviour:**
- **Masthead:** the logo "Date♥Board" (heart in the spot colour) with デート・ボード under it.
- **Tab bar:** a row of small panels; the active one is solid black with a spot dot.
- **FAB:** a spiky burst balloon with ＋.
- **Pages:** paper sheets separated by a light gutter.
- Focus rings are visible on everything above.

### Task 6: Verification and review (Claude)

- `npx vitest run`, `npx tsc --noEmit` and `npm run build` are all green.
- Browser screenshots at 390×844 and 1440×900 match mock 4, plus every hero state. Scroll recordings show no frame over 34 ms.
- A fresh-context whole-branch review, then one fix pass.
- Send screenshots to Jue.

---

## Phase 2: scenes, panel library, real photos (Jue approved mock 5, 18/11)

**Why:** Jue rejected Task 4's stage panels because one recipe repeated with reused poses.

**Spec:** §4bis covers scene grammar; §4ter covers art for any stage, real photos and Jue-added sets.

**Visual target:** mock 5.
- `scratchpad/mock5/index.html`, built by `build5.cjs` from `page2v5.html`. It will be copied to `docs/superpowers/mocks/2026-11-18-manga-page/mock5/` with its images.
- **Library list:** `docs/superpowers/art/panel-library.md`.

**Team:**
- **Codex** (lead engineer and only artist) owns Tasks 7, 10 and 11.
- **Gemini** (senior coder via `agy`; no art) owns Tasks 8 and 9 and cross-reviews Codex's Task 7/10 diffs.
- Their files never overlap.

**Manifest schema** (`src/worlds/anime/panels.manifest.json`; images in `public/worlds/anime/panels/<set>/<name>.webp`):

```json
{ "version": 1, "sets": [ {
  "id": "beach", "label": "Biển",
  "keywords": ["bien", "vung tau"],
  "stageVibes": ["move", "chill"],
  "dateVibes": null,
  "shots": {
    "wide":   [{ "src": "beach/wide-1.webp", "w": 1536, "h": 1024, "focus": [0.6, 0.7], "safe": [0, 0, 0.4, 0.35] }],
    "insert": [], "close": [], "tall": []
  }
} ] }
```

**Field rules:**
- `keywords`: lowercase with diacritics removed.
- `dateVibes`:
  - `null` means the set is allowed for any date.
  - A list means only those dates; `romance` has `["spicy_30"]`.
- `safe`: `[x, y, w, h]` as fractions of the image (the quiet area for lettering).
- `focus`: the `object-position` point.
- The set `emotion` is the shared fallback.

### Task 7 (Codex): classifier and storyboard director (pure)

**Files:**
- `src/lib/manga-storyboard.ts`
- `src/worlds/anime/panels.manifest.json`, seeded with the approved mock-5 images converted to WebP
- `public/worlds/anime/panels/**`
- tests

**Behaviour:**
- `classifyStage(stage, dateVibe, manifest)` returns a set id.
  - Match normalised keywords in the title, then in the location.
  - Fall back to the stage vibe's default set; if nothing fits, use `emotion`.
  - Respect `dateVibes` gating.
- `directScenes({ stages, states, dateVibe, seed, manifest, photos })` returns a list of `Scene { stageId, rows: Row[] }`.
  - `Row = { split, panels: Panel[] }`.
  - `Panel = { shot, image | photo, slots }`, where `slots` holds caption, kakimoji, balloon and cloud placed inside the image's `safe` rect.
- **Grammar rules (spec §4bis):**
  - 2–3 panels per stage, and 3 for live.
  - Never 3 panels in a row with the same shot.
  - Consecutive scenes open with different shots.
  - Row splits never repeat back to back (`full`, `55/45`, `40/60`, `50/50-diagonal`, `64/36`, `inset`).
  - The live stage gets a `tall` 大ゴマ bleed when the set has one.
  - Move uses diagonal gutters; chill uses straight gutters.
- **Images:**
  - No image repeats within a day.
  - If a set runs short, pick from `emotion`.
  - Output is deterministic for a given seed and stable when the clock ticks.

**Tests:**
- Every rule above.
- Gating: romance never appears outside `spicy_30`.
- Vietnamese diacritics in the title ("Đi biển Vũng Tàu" → `beach`).
- 0, 1 and 12 stages.

### Task 8 (Gemini): real photos as manga panels

**Files:**
- `src/lib/manga-photo.ts`
- `src/components/manga/MangaPhoto.tsx`
- tests

**Behaviour:**
- `matchStagePhotos(date, stages, eventLogs)` returns a map from stage id to photo URLs.
  - It takes event logs with `mediaUrl` whose `completedAt` falls inside the stage window.
  - It only uses stages that are over.
  - It never uses a date that is secret-locked for the viewer.
- `mangaFilter(pixels, w, h)` is pure and works on a `Uint8ClampedArray`:
  1. Convert to luminance with a levels stretch.
  2. Ink the edges (Sobel threshold).
  3. Render solids black.
  4. Render midtones as a 45° dot screen whose dot radius grows with darkness.
  5. Leave highlights as paper.
- `<MangaPhoto src/>` decodes lazily, filters once onto a canvas, and caches the result.
  - The photo never leaves the browser.
  - It is `alt=""` with a Vietnamese label on its panel.

**Tests:**
- Window matching, including edges.
- Secret guard.
- Filter determinism.
- Black, white and grey input map to ink, paper and dots.

### Task 9 (Gemini): Jue adds art sets himself

**Files:**
- `scripts/add-panel-set.mjs`
- `docs/superpowers/art/add-panel-set.md` (Vietnamese guide, plus a brief template for asking Codex to draw a new set)
- tests for its pure helpers

**Behaviour:**
- `node scripts/add-panel-set.mjs <folder> --id beach --label "Biển" --keywords "biển, vũng tàu" [--date-vibes spicy_30]`:
  1. Read the images named `wide-*`, `insert-*`, `close-*` and `tall-*`.
  2. Check their sizes and that they are opaque and full-bleed.
  3. Convert them to WebP (≤ 200 KB) into `public/worlds/anime/panels/<id>/`.
  4. Default `focus` and `safe` per shot, or read them from an optional `meta.json`.
  5. Append to or merge into the manifest with keywords normalised.
- Re-running the script is idempotent.

### Task 10 (Codex, after 7 and 8): render scenes

**Files:**
- `src/components/tab1-current/MangaDay.tsx`
- `src/components/tab1-current/MangaStageCard.tsx` (becomes `MangaScene`)
- `src/worlds/anime/skin.css`
- tests

**Behaviour:** render `directScenes` output exactly like mock 5:
- Rows with their splits, bleed for the 大ゴマ, and inset panels with a paper keyline.
- 回想 black gutters behind past scenes, plus 済.
- Slot placement: no lettering over faces.
- `MangaPhoto` for past stages that have photos.
- Every interaction is kept (todos, map, expand, focus). The desktop spread is kept.

### Task 11 (Codex art and Claude): library batches 2–4

- Follow `panel-library.md`, at most 12 images per batch.
- Claude reviews every image, checking faces, hand anatomy and safe areas.
- Approved images are installed with Task 9's script.

### Task 12: verification and cross review

- Run Phase 1's Task 6 checks.
- Gemini reviews Codex's Task 7/10 diffs, and Codex reviews Gemini's Task 8/9 diffs.
- Claude gates the fixes.
- Screenshots go to Jue.

## Art track (parallel, scratchpad only)

- **Codex (main artist):** redraw ドキドキ (the ド strokes were malformed), and add ワクワク and !? as candidates.
- **Gemini (second artist, via `agy`):** draw an alternative ドキドキ. Claude picks the better one.
- Approved art is installed into `public/worlds/anime/sfx/` by the next engineering task.
