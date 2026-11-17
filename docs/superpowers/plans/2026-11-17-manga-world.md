# Manga World Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Anime world fully hand-drawn manga: ink UI, Minthư & Jue mascots, a panel-by-panel intro, and the day's schedule as a manga page.

**Architecture:**
- The UI comes from `src/worlds/anime/skin.css`, scoped to `:root[data-art-style='anime']`.
  - Ink frames are SVG `border-image` files, produced by a seeded generator script.
  - Screentone is a CSS gradient.
- The mascot art and the intro panels come from Gemini 4 Hydrogen through `agy`.
  - A verification script checks every file before it is installed.
- The intro gains an opt-in `introScript: 'manga'` per world.
  - It keeps the shared shell: lease, skip, flight to the hero, ribbon.
  - It replaces beats 1–4 with four panels.
- Timeline A is a CSS grid over the existing `LiveTimeline`. Each panel's size comes from a pure `timelinePanels()` helper.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Vitest 2, WAAPI, sharp, `agy` CLI (`gemini-4-hydrogen-xhigh`).

**Spec:** `docs/superpowers/specs/2026-11-17-manga-world-design.md`

## Global Constraints

- Scope: anime world only. Other worlds must render exactly as before; their skin tests stay green.
- Paper `--bg #F5F1E8`, card `--card #FFFCF5`, ink `--ink #1E1A1C`, the only accent `--hot #A63748`. The user palette replaces only the accent.
- Fonts: Dela Gothic One (titles and SFX), Yomogi (body and dialogue). Both must have Vietnamese glyphs. The Japanese SFX glyphs are self-hosted as a subset.
- Japanese SFX and dialogue are decorative: `aria-hidden="true"`, and never baked into art (they are HTML/SVG on top of it).
- No `filter: url(...)` on anything that scrolls. Only the static hero sign may use a displacement filter.
- Focus and invalid states keep their visible `box-shadow` (contrast ≥ 3:1 on paper).
- Mascot art:
  - 12 `ArtKey` images, 640×640, transparent background, `mascotSize: 640`.
  - No opaque pixel on any edge, and alpha 0 in all four corners.
- Run `agy` only as `agy --model gemini-4-hydrogen-xhigh --mode accept-edits --sandbox -p …`, inside a scratch folder. Never pass `--dangerously-skip-permissions`.
- Every Gemini output is verified by script and by eye before it is installed. Jue approves the mascot sketch sheet, the final mascots and the intro on screen.
- Nothing is pushed or released. Commits stay on `feat/world-skins`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Long Vietnamese stage titles and to-dos in Yomogi at 375 px:** they must wrap inside their panel. No horizontal page scroll; ink borders are not clipped. Covered by Task 8.
2. **A custom accent with low contrast on ivory** (for example a pale yellow): the live panel and the primary button must still be distinguishable. Covered by Task 3 with an outline that does not depend on the accent.
3. **Intro with no hero sign to land on** (guest path, no lease): the board must still leave the screen upward after the panels, as the shared intro does. Covered by Task 7.
4. **Switching away from anime at runtime:** no anime `border-image`, font or timeline grid may stay on other worlds. Covered by Task 3 and Task 8.
5. **Timeline with 1 stage, an odd number of stages, and 9+ stages:** no empty grid holes, and the live stage is always wide. Covered by Task 8.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/app/fonts.ts` | Add Yomogi via `next/font/google` (`latin`, `vietnamese`), var `--ff-yomogi` |
| `src/styles/fonts.css` | `@font-face` for the self-hosted Japanese SFX subsets |
| `public/fonts/manga-sfx-dela.woff2`, `public/fonts/manga-sfx-yomogi.woff2` | Subsets limited to `MANGA_SFX_GLYPHS` |
| `scripts/ink-borders.mjs` | Seeded generator for the ink frame SVGs |
| `public/worlds/anime/ink/{card,button,field,bubble,tab}.svg` | 9-slice ink frames |
| `src/worlds/anime/world.ts` | Colors, fonts, `introScript: 'manga'`, description |
| `src/worlds/anime/skin.css` | Whole anime UI |
| `src/worlds/anime/icons.tsx` | All 25 `ICON_NAMES` as hand-inked paths |
| `src/worlds/art-worlds.ts` | Drop the Nagumo/Osaragi alt rewrite |
| `scripts/verify-art.mjs` | Verifies and installs Gemini output (generalises the scratch `install-art.cjs`) |
| `docs/superpowers/art/manga-mascots-brief.md` | The artist brief, kept for reruns |
| `public/chars/worlds/anime/*.webp` + `assets.json` | 12 mascots |
| `public/chars/worlds/anime/intro/panel-{1..4}.webp` | 4 intro panels |
| `src/worlds/types.ts` | `introScript?: 'manga'` |
| `src/components/intro/sequence.ts` | `introBeats(script)` |
| `src/components/intro/manga/script.ts` | `MANGA_SCRIPT`, `mangaPage()`, `panelActs()` |
| `src/components/intro/manga/MangaPanels.tsx` | Panel markup |
| `src/components/intro/Intro.tsx` | Branch on `pack.introScript` |
| `src/lib/timeline-panels.ts` | `timelinePanels()` |
| `src/components/tab1-current/LiveTimeline.tsx` | `data-panel` attributes and pose thumbnails |

---

### Task 1: Manga fonts

**Files:**
- Modify: `src/app/fonts.ts`
- Modify: `src/styles/fonts.css`
- Modify: `src/worlds/anime/world.ts`
- Create: `public/fonts/manga-sfx-dela.woff2`
- Create: `public/fonts/manga-sfx-yomogi.woff2`
- Create: `src/components/intro/manga/glyphs.ts`
- Test: `tests/anime-skin.test.ts`

**Interfaces:**
- Produces:
  - `MANGA_SFX_GLYPHS: string` in `glyphs.ts`. It must contain every character used in `MANGA_SCRIPT` (Task 6) and the `いま！` used by the timeline (Task 8).
  - CSS font families `'Manga SFX'` (Dela subset) and `'Manga Hand JP'` (Yomogi subset).
  - Anime tokens `--font-display: var(--ff-dela), 'Manga SFX', 'Dela Gothic One', sans-serif` and `--font-sans: var(--ff-yomogi), 'Manga Hand JP', 'Yomogi', sans-serif`.

- [ ] **Step 1: Write failing tests** in `tests/anime-skin.test.ts`:
  - `it('uses Dela Gothic One and Yomogi with Japanese SFX subsets')`:
    - `animeWorld.fonts` equals `{ display: 'Dela Gothic One', body: 'Yomogi' }`.
    - `animeWorld.tokens['--font-sans']` contains `--ff-yomogi` and `'Manga Hand JP'`.
    - `fonts.css` contains `font-family: 'Manga SFX'` with `url('/fonts/manga-sfx-dela.woff2')`.
    - Both woff2 files exist and are under 40 KB.
    - `MANGA_SFX_GLYPHS` contains `チラッ…ん？ドキッ♡見た？きゅんいま！`.
- [ ] **Step 2: Run** `npx vitest run tests/anime-skin.test.ts`. Expected: FAIL on fonts.
- [ ] **Step 3: Implement.**
  - Download each subset with `curl` from `https://fonts.googleapis.com/css2?family=<Family>&text=<urlencoded MANGA_SFX_GLYPHS>`, using a Chrome user agent, then fetch the woff2 URL that comes back.
  - Add Yomogi to `fonts.ts` following the Manrope pattern.
  - Add the two `@font-face` rules beside the existing Dela block.
  - Update `world.ts`: fonts, tokens, and `description: 'Minthư × Jue, giấy ngà và nét mực manga.'`.
- [ ] **Step 4: Run** `npx vitest run tests/anime-skin.test.ts tests/world-packs.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: manga fonts — Dela Gothic One + Yomogi with Japanese SFX subsets`.

### Task 2: Ink frame generator

**Files:**
- Create: `scripts/ink-borders.mjs`
- Create: `public/worlds/anime/ink/*.svg` (5 files)
- Test: `tests/ink-borders.test.ts`

**Interfaces:**
- Produces:
  - `inkFrame({ w, h, slice, seed, wobble, weight }): string` (SVG markup), exported from `scripts/ink-borders.mjs`.
  - The five files `card.svg` (slice 14), `button.svg` (10), `field.svg` (8), `bubble.svg` (16, with a tail), `tab.svg` (10).
  - CSS consumes them as `border-image: url('/worlds/anime/ink/<name>.svg') <slice> / <width> round`.

- [ ] **Step 1: Write failing tests** in `tests/ink-borders.test.ts`:
  - `inkFrame` is deterministic for the same `seed`, and produces different `d` for a different seed.
  - Every point stays within `[0, w] × [0, h]`.
  - The output has no `fill` other than `none`, so the 9-slice centre stays transparent.
  - Stroke colour is `#1E1A1C`.
  - Each committed file in `public/worlds/anime/ink/` equals `inkFrame()` with its recorded params. Store the params in the file as a `data-params` attribute.
- [ ] **Step 2: Run** `npx vitest run tests/ink-borders.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `inkFrame`.**
  - Algorithm: walk the rectangle perimeter in segments of 6–10 px, offsetting each point by `wobble × (seededRandom − 0.5)` perpendicular to the edge.
  - Draw two passes, the second with ±0.6 px offset and 70 % width, so the line weight varies.
  - Overshoot the corners by 2–4 px, so they read as hand-drawn.
  - Add `node scripts/ink-borders.mjs` to write the 5 files.
- [ ] **Step 4: Run** the script, then the tests. Expected: PASS. Open `card.svg` in the browser pane: the lines should look hand-drawn, not like a straight rectangle.
- [ ] **Step 5: Commit** `feat: seeded ink frame generator and anime frame SVGs`.

### Task 3: Anime skin: the whole UI in ink

**Files:**
- Modify: `src/worlds/anime/skin.css` (rewrite)
- Modify: `src/worlds/anime/world.ts` (colors)
- Test: `tests/anime-skin.test.ts`

**Interfaces:**
- Consumes:
  - The Task 1 font tokens.
  - The Task 2 SVGs at `/worlds/anime/ink/*.svg`.
- Produces:
  - Tokens `--tone-light` (18 % ink dots, 4 px cell), `--tone-mid` (30 %, 5 px) and `--tone-dark` (30 %, 6 px over 10 % ink), as `radial-gradient` values.
  - Task 8 uses them.

- [ ] **Step 1: Update the tests** in `tests/anime-skin.test.ts`:
  - Replace the old ban on `border-image` with these assertions:
    - Every `border-image` points to `url('/worlds/anime/ink/` (no `data:image`, no hex in the CSS).
    - Each selector in the existing list gets an ink frame or `--tone-*`.
    - `filter: url(` appears only in rules whose selector includes `.sign`.
  - Add the 25 icon names to the coverage check. The icons are drawn in Task 4.
  - `it('keeps live and primary visible without relying on the accent')`: `.st.now` and `.tactile-btn.primary` each have an ink outline in `box-shadow` built from `var(--ink)`.
  - `it('scopes every rule to the anime world')`: every selector in `skin.css` starts with `:root[data-art-style='anime']`. This covers Review Focus 4.
  - Colors: `--bg #F5F1E8`, `--card #FFFCF5`, `--ink #1E1A1C`, `--hot #A63748`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Rewrite `skin.css`** to cover every component in spec §2.2. Rules:
  - Cards, sheets and the tabbar use `card.svg`. Buttons, chips and tool buttons use `button.svg`. Fields use `field.svg`. Toasts, the notification sheet head and tooltips use `bubble.svg`. Tab buttons use `tab.svg`.
  - Shadows become offset screentone (a `::before` with `--tone-mid`, shifted 3 px), not blur.
  - Press state: shift 2 px plus speed lines (the existing `repeating-conic-gradient` burst, still gated by `prefers-reduced-motion: no-preference`).
  - Past states use `--tone-light`.
  - The hero sign gets `filter: url(#ink-wobble)`. Add that SVG filter once in `anime/frame.tsx` (`feTurbulence baseFrequency 0.02`, `feDisplacementMap scale 2`).
  - Keep the focus and invalid `box-shadow` rules.
- [ ] **Step 4: Run** `npx vitest run`. Expected: all skin tests PASS, including the other worlds' tests (they are unchanged).
- [ ] **Step 5: Check visually.**
  - Build and record all 5 tabs plus the create sheet, the notification sheet, the PIN gate and the book viewer, at 375×812 and 1440×900, with the CDP recorder (`scratchpad/rec*.mjs`, art style set to anime).
  - Fix anything that still looks rounded, blurred or straight-ruled.
  - Then switch the theme to pixel at runtime and check nothing from anime stays.
- [ ] **Step 6: Commit** `feat: anime world UI in hand-drawn manga ink`.

### Task 4: Hand-inked icons

**Files:**
- Modify: `src/worlds/anime/icons.tsx`
- Test: `tests/anime-skin.test.ts`

**Interfaces:**
- Consumes: `IconName` and `ICON_NAMES` from `src/worlds/ui.ts`.

- [ ] **Step 1: Write a failing test.** Every name in `ICON_NAMES` has an anime icon, with `strokeWidth` ≥ 2.5. Each icon has at least one path with ≥ 3 curve commands (`c`, `q` or `s`), so the icons are drawn and not straight ruled lines.
- [ ] **Step 2: Run.** Expected: FAIL (16 missing).
- [ ] **Step 3: Draw all 25.** Draw on a 24-unit grid with slightly uneven curves and stroke ends that taper (a second stroke at 60 % width on the main stroke). Keep `fill="none"` and `stroke="currentColor"`.
- [ ] **Step 4: Run.** Expected: PASS. Look at the tabbar in the browser pane at 375 px.
- [ ] **Step 5: Commit** `feat: hand-inked anime icons`.

### Task 5: Minthư & Jue manga mascots (human gates)

**Files:**
- Create: `docs/superpowers/art/manga-mascots-brief.md`
- Create: `scripts/verify-art.mjs`
- Create: `public/chars/worlds/anime/*.webp` (12 files) and update `assets.json`
- Modify: `src/worlds/art-worlds.ts`
- Test: `tests/world-art-edges.test.ts`

**Interfaces:**
- Produces:
  - `node scripts/verify-art.mjs <png> --size 640 --out <webp>`. It exits non-zero unless: the file exists, it is the given size, all 4 corners have alpha 0, and no opaque pixel (alpha > 40) is on any edge. It writes a `compare.png` on a grey background.
  - Final art lives at `/chars/worlds/anime/<key>.webp`.

- [ ] **Step 1: Write failing tests** in `world-art-edges.test.ts`:
  - For anime, all 12 keys exist, are 640×640, have alpha 0 in all four corners, and no opaque pixel on any of the four edges. Not only the top edge, and not only for girl and boy.
  - `art-worlds` alt text for anime contains `Minthư` and never `Nagumo` or `Osaragi`.
- [ ] **Step 2: Run.** Expected: FAIL (size 512 / old art / old alt).
- [ ] **Step 3: Write the brief.** Copy these from spec §3: the look of each person, the colour rule (only the bow and blush in wine red), and the pose per key (`selfie` = both resting a fist on the cheek, `hug` = Jue hugging her from behind). Also state the meaning of each photo: 1–2 are the couple, 6 is Jue, 3–5 are Minthư with different makeup.
- [ ] **Step 4: Sketch sheet.** In `scratchpad/art/manga/`, copy the 6 photos (from `scratchpad/../images/3.webp`–`8.webp`) and the 2 manga style references (`1.webp`, `2.webp`). Run `agy` (see Global Constraints) to produce `sketch-sheet.png` with the 12 poses. Check that the file exists and look at it. Send it to Jue with SendUserFile. **STOP until Jue approves it or asks for changes.**
- [ ] **Step 5: Final art.** For each key, run `agy` to produce `<key>.png` at 640, then run `verify-art.mjs` and look at each `compare.png`. Re-run any key that fails a check or whose line style drifts from the others. Send the 12 to Jue. **STOP until Jue approves.**
- [ ] **Step 6: Install and fix alt text.** Install the webp files, update `assets.json`, and remove the Nagumo/Osaragi rewrite in `art-worlds.ts`, so anime uses the default `Minthư và Jue` alt.
- [ ] **Step 7: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 8: Commit** `feat: Minthư & Jue manga mascots for the anime world` (art plus brief plus script).

### Task 6: Intro script plumbing and manga timing

**Files:**
- Modify: `src/worlds/types.ts`
- Modify: `src/worlds/anime/world.ts`
- Modify: `src/components/intro/sequence.ts`
- Create: `src/components/intro/manga/script.ts`
- Test: `tests/intro-sequence.test.ts`
- Test: `tests/intro-manga.test.ts`

**Interfaces:**
- Produces:
  - `WorldPack.introScript?: 'manga'`.
  - `introBeats(script?: 'manga'): { land: number; ribbon: number } & Partial<typeof INTRO_BEATS>`. Default: `INTRO_BEATS`. Manga: `{ land: 4.2, ribbon: 5.9 }`.
  - `introDuration({ desktop, ribbon, script })`.
  - `MANGA_SCRIPT: readonly { panel: 1 | 2 | 3 | 4; at: number; until: number; sfx: { text: string; kind: 'sfx' | 'line'; at: number }[] }[]`, with values from spec §4.1:
    - Panel 1: 0–1.0, SFX `チラッ` at 0.45.
    - Panel 2: 1.0–2.0, line `…ん？` at 1.5.
    - Panel 3: 2.0–3.0, SFX `ドキッ♡` at 2.4, line `…見た？` at 2.65.
    - Panel 4: 3.0–4.2, SFX `きゅん♡` at 3.6.
  - `panelActs(entry, sig): { border: Act; art: Act; sfx: Act[] }`:
    - The border draws via `stroke-dashoffset`, 180 ms.
    - The art reveals right to left via `clip-path: inset(0 0 0 100%) → inset(0)` with `steps(3)`, 360 ms, starting at border end.
    - Each SFX is a pop under 250 ms.

- [ ] **Step 1: Write failing tests.**
  - `introBeats()` deep-equals `INTRO_BEATS`. `introBeats('manga').land === 4.2` and `.ribbon === 5.9`.
  - `introDuration({ desktop: false, ribbon: true, script: 'manga' }) === 6.9`.
  - `animeWorld.introScript === 'manga'`, and no other pack has it.
  - In `MANGA_SCRIPT`, panels are back to back with no gaps (each `at` equals the previous `until`), the last `until` equals `introBeats('manga').land`, and every SFX `at` falls inside its panel.
  - Every SFX act lasts under 250 ms. Every border act lasts 180 ms. Every art act starts at border end and uses `steps(3)`.
  - Every character of every SFX and line is in `MANGA_SFX_GLYPHS`.
- [ ] **Step 2: Run** `npx vitest run tests/intro-sequence.test.ts tests/intro-manga.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `types.ts`, `world.ts`, `sequence.ts` and `script.ts` with the values above.
- [ ] **Step 4: Run.** Expected: PASS, and existing intro tests unchanged.
- [ ] **Step 5: Commit** `feat: per-world intro scripts; manga panel timing`.

### Task 7: Manga intro on screen (panels, layout, transition)

**Files:**
- Modify: `src/components/intro/manga/script.ts` (`mangaPage`)
- Create: `src/components/intro/manga/MangaPanels.tsx`
- Modify: `src/components/intro/Intro.tsx`
- Modify: `src/styles/intro.css`
- Create: `public/chars/worlds/anime/intro/panel-{1..4}.webp`
- Test: `tests/intro-manga.test.ts`
- Test: `tests/intro-component.test.ts`

**Interfaces:**
- Consumes:
  - `IntroStage` (`stage.board`, `stage.vw`, `stage.vh`, `stage.desktop`).
  - `MANGA_SCRIPT`, `panelActs` and `introBeats` from Task 6.
- Produces: `mangaPage(stage: IntroStage): { panels: [Box, Box, Box, Box]; boardSlot: Box }`.
  - **Phone:** panels 1–3 stack above, panel 4 below. Panel 4 contains `stage.board` plus the couple area under it.
  - **Desktop:** a centred double page, 1–2 on the left, 3–4 on the right.
  - Gutters are ≥ 8 px. Every panel is inside the viewport with ≥ 8 px margin.

- [ ] **Step 1: Write failing tests.**
  - For stages built with `introStage()` at 375×812, 390×844 and 1440×900:
    - Panel 4 contains `stage.board`.
    - Panels do not overlap and keep ≥ 8 px gutters.
    - Panels stay inside the viewport.
  - Component test (existing hook harness in `intro-component.test.ts`):
    - With the anime pack, 4 `.manga-panel` and the board render, and there is no `.intro-char`.
    - Every SFX and line node has `aria-hidden="true"`.
    - After the land timer, the existing flight act runs on the board ref.
  - With no lease (guest path), the board still gets the upward exit flight. This covers Review Focus 3.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `mangaPage` follows the layouts above.
  - `MangaPanels` renders each panel:
    - An SVG border `rect` with `pathLength=1` for the dash draw.
    - An `<img>` with `object-fit: cover`.
    - SFX spans in `'Manga SFX'` and lines in a bubble using `bubble.svg`.
  - `Intro.tsx`: when `pack.introScript === 'manga'`, skip beats 1–4 (board pop, title, couple, toss). Run `panelActs` per `MANGA_SCRIPT` instead. Show the board with its title already set inside `boardSlot` at panel 4's `at`. Use `introBeats('manga')` for land and ribbon.
  - Transition at `land`:
    - Panels 1–3 and the gutters fade in 300 ms.
    - The page scales 1 → 1.12 about the board centre in 400 ms.
    - The existing flight takes the board to the hero.
  - Reduced motion and tap to skip behave as now.
- [ ] **Step 4: Panel art.** Write 4 panel briefs from spec §4.1. Panel 4 leaves the board area as plain paper. The couple sits in the lower 55 %. Run `agy` for each panel in `scratchpad/art/manga-intro/` and verify each file exists. Panels are opaque paper, so the edge check does not apply. Check the size (≥ 1200 px on the long side) and that the art matches the mascots' line style. Convert to webp, under 200 KB each.
- [ ] **Step 5: Run** `npx vitest run`, then build and record the anime intro at 375×812 and 1440×900 with `recfx.mjs`.
  - Check each panel's draw-in, the SFX timing, and that the zoom flows straight into the hero landing.
  - Check there are no frames over 34 ms during the panels.
- [ ] **Step 6: Send Jue the frames.** **STOP until Jue has seen the intro.** Apply any script tweaks to `MANGA_SCRIPT` only.
- [ ] **Step 7: Commit** `feat: manga panel intro for the anime world`.

### Task 8: Timeline A: the day as a manga page (anime)

**Files:**
- Create: `src/lib/timeline-panels.ts`
- Modify: `src/components/tab1-current/LiveTimeline.tsx`
- Modify: `src/worlds/anime/skin.css`
- Test: `tests/timeline-panels.test.ts`
- Test: `tests/stage-card.test.ts`

**Interfaces:**
- Consumes:
  - `DateStage`.
  - The live stage id from `resolveDateState(...).activeStage?.id`.
  - `--tone-*` from Task 3.
- Produces, both in `src/lib/timeline-panels.ts`:
  - `timelinePanels(stages: DateStage[], liveId: string | null): ('wide' | 'narrow')[]`.
  - `poseForVibe(vibe: StageVibe): ArtKey`, re-created after Day story's removal: `food→cheers`, `move→adventure`, `main→selfie`, `chill→hug`, `surprise→love`, fallback `selfie`.

- [ ] **Step 1: Write failing tests** for `timelinePanels`:
  - `main` and live stages are always `'wide'`.
  - The other stages pair up as `'narrow'` in runs between wide ones, and a leftover single one becomes `'wide'`. So in a 2-column grid there are never holes.
  - Cases (`l` = live):
    - `[]` → `[]`.
    - 1 stage → `['wide']`.
    - `[food, move]` → `['narrow','narrow']`.
    - `[food, main, move]` → `['wide','wide','wide']`.
    - `[food, move, chill, main]` → `['narrow','narrow','wide','wide']`.
    - `[food(l), move, chill]` → `['wide','narrow','narrow']`.
    - 9 mixed stages, the count of `'narrow'` between any two `'wide'` is even.

  LiveTimeline render tests:
  - Each stage wrapper has `data-panel`.
  - A `.tl-pose` img has `alt=""`, `loading="lazy"` and the pose for the vibe.
  - Long titles do not change `data-panel`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `timelinePanels`.
  - In `LiveTimeline`, wrap each `StageCard` in `<div className="tl-panel" data-panel=…>` with a `.tl-pose` img.
  - Base CSS (`globals.css`): `.tl-pose { display: none }`, so other worlds are unchanged.
  - Anime `skin.css`:
    - `.tl` becomes a 2-column grid with a 10 px gutter on paper; `[data-panel='wide']` spans 2.
    - `.st` gets the card ink frame. `.st.past` gets `--tone-light`.
    - `.st.now` gets the wine-red accent plus an ink outline, and a `::after` `いま！` in `'Manga SFX'`, `aria-hidden` through `content` alt (`content: 'いま！' / ''`).
    - `.tl-pose` shows at ≥ 600 px only.
    - Text wraps (`overflow-wrap: anywhere`).
- [ ] **Step 4: Run** `npx vitest run`, then record tab "Hiện tại" in anime at 375 and 1440 with 1, 4 and 9 stages, and with a 60-character title. Expected: no holes, no horizontal scroll. Switch to the illustration world: the list looks as before.
- [ ] **Step 5: Commit** `feat: anime timeline as a manga page`.

### Task 9: Whole-world verification

- [ ] **Step 1:** Run `npx vitest run`, `npx tsc --noEmit` and `npm run build`. Expected: all pass.
- [ ] **Step 2:** In the anime world, record a scroll through each tab at 375×812 and 1440×900. Expected: no frame over 34 ms. Send Jue the frames.
- [ ] **Step 3:** Run the final whole-branch review (executing-plans "Final Review"). Fix Critical and Important findings with TDD, list minors. Do **not** push. Release happens later with Jue's confirmation, after the other worlds' intros.
