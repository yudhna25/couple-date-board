# World Skin Packs and New Preloader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every art style re-skins the whole app (type, shape, depth, surface, motion, icons, frames). Styles are self-contained packs that can be added with one command. The preloader is rebuilt as "count the days, tie the ribbon, pull it open", skinned per style.

**Architecture:**
- **Data:** each world is a data pack (`src/worlds/<id>/world.ts`) listed in one registry.
- **Theme:** `resolveThemeVariables` turns the active pack into CSS custom properties on `:root`. All component CSS reads only those tokens.
- **Per-world CSS:** decoration lives in `src/worlds/<id>/skin.css`, scoped by `:root[data-art-style='<id>']`.
- **UI-only pieces:** icons, frames and the preloader's bow come from a second, client-only registry (`src/worlds/ui.tsx`).
- **Preloader:** one GSAP timeline built from pure helpers (layout, memory, controller) plus per-world counter and curtain variants.

**Tech Stack:** Next.js 15.5 App Router, React 19, TypeScript, GSAP 3.13, Vitest 2 (node environment, no DOM), `next/font/google`, Supabase Postgres.

**Spec:** `docs/superpowers/specs/2026-11-09-world-skins-and-preloader-design.md`

## Global Constraints

**Fonts**
- Every display and body font must have the Google Fonts `vietnamese` subset. Approved: Patrick Hand, Manrope, Dela Gothic One, Tektur, Chakra Petch, Bungee, Plus Jakarta Sans, Baloo 2, Nunito, Tiny5, VT323, Fraunces.
- Pixel body text uses `--font-body-scale: 1.15`.

**Readability**
- Body text (`--ink`) on `--bg` and on `--card` must have contrast ≥ 4.5:1 for every world's default palette.
- Decoration (patterns, HUD ticks, speed lines, scanlines) is never painted under or over body text.

**Motion and performance**
- `prefers-reduced-motion: reduce` disables glitch, steps and bounce. Only fades of 0.4 s or less remain.
- Added CSS ≤ 30 KB gzip compared with commit `6d38d73`.
- The Current tab keeps 60 fps with no long frames on a 375×812 viewport.
- Each session downloads only the font files of the active world. The Theme tab is the exception.

**Identifiers and storage keys**
- World id format: `^[a-z][a-z0-9-]{1,31}$`.
- The registry decides whether an id exists. The database only checks the format.
- Device-local keys, all read and written inside try/catch:
  - `cdb-intro` = `{ artStyle, startIso, vars }`
  - `cdb-readable-body` = `'1'`
  - `cdb-preloader-seen` (session, already exists)
- No new data is exposed by `/api/auth/pin` GET or any other unauthenticated route.

**Preloader**
- About 6 s with the counter; about 4.5 s when there is no memory or no valid day count.
- Skippable with the Skip button, Esc, or a 10 s watchdog. It pauses while the tab is hidden.
- `onComplete` runs exactly once. It plays once per session; "Xem lại intro" keeps working.
- The board is `min(86vw, 520px)` wide with no camera zoom.
- Fonts and mascot are awaited for at most 600 ms.

**Housekeeping**
- Illustration must look unchanged after Tasks 1–5 (compare screenshots before and after).
- All existing tests keep passing, except `tests/intro-ribbon.test.ts`, which is deleted together with `src/lib/intro-ribbon.ts` in Task 14.
- Copy shown in the UI is Vietnamese.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A saved theme whose `artStyle` is not registered** (a removed pack, or a string written before the CHECK change) is shown as Illustration everywhere: theme vars, mascots, boot script, preloader. Nothing throws. Tests: Task 1 and Task 13.
2. **A corrupt or hostile `cdb-intro`** (bad JSON, an array, a non-`--` key, a value with `;`/`{`/`url(`, more than 160 keys, an unknown style) is ignored without throwing and falls back to Illustration with no counter. Test: Task 13.
3. **A start date in the future, missing, or today.** Future or missing means no counter (`introDays` returns `null`). Today shows 1. Test: Task 13.
4. **The preloader remembers only the effective saved theme.** A local "only on my device" theme wins over the shared one. An unsaved Theme-tab preview never overwrites `cdb-intro`. Test: Task 13.
5. **Short or narrow screens** (320×568, landscape 812×375) and a 48-character Vietnamese `ribbonText`. Board, mascot and Skip button stay on screen, and the mascot box does not overlap the title box. Test: Task 14.

---

## File Structure

```
src/worlds/
  types.ts            WorldPack, token key lists, PreloaderSkin, WorldMotion types (no React)
  defaults.ts         DEFAULT_TOKENS (Illustration values), DEFAULT_PRELOADER
  index.ts            registry: WORLD_PACKS, getWorldPack, isRegisteredWorld; markers for world:new
  fonts-vi.ts         VI_FONTS allowlist (family names with a vietnamese subset)
  motion.ts           worldMotion(style)
  skins.css           @import of every <id>/skin.css (markers for world:new)
  ui.tsx              client registry: icon sets, frames, bows per world
  <id>/world.ts       one per world (illustration, anime, cyberpunk, retro, lollipop, pixel)
  <id>/skin.css
  <id>/icons.tsx      (illustration complete; others partial allowed)
  <id>/frame.tsx      (optional)
  <id>/bow.tsx        preloader bow
src/lib/art-worlds.ts         becomes a thin re-export over src/worlds (old names kept)
src/lib/pixel-icon.ts         pixelIcon(rows) → SVG rect list
src/lib/intro-memory.ts       read/write/days for cdb-intro, bootIntro()
src/lib/intro-layout.ts       pure layout of board/ribbons/mascot for a viewport
src/lib/intro-controller.ts   finish-once controller (skip, watchdog, visibility)
src/components/Icon.tsx
src/components/WorldFrame.tsx
src/components/preloader/Preloader.tsx      (replaces src/components/Preloader.tsx)
src/components/preloader/timeline.ts        buildIntroTimeline()
src/components/preloader/variants.ts        counter + curtain tween builders
src/app/fonts.ts              next/font declarations
src/styles/intro.css          rewritten
scripts/world-scaffold.mjs    pure helpers (validateWorldId, insertRegistryEntry, insertSkinImport)
scripts/world-new.mjs         CLI wrapper
scripts/world-template/*.tpl  pack template files
supabase/migrations/20261109120000_open_art_style.sql
docs/art-worlds/them-style-moi.md
tests/world-packs.test.ts, tests/css-tokens.test.ts, tests/world-scaffold.test.ts,
tests/icons.test.ts, tests/intro-memory.test.ts, tests/intro-layout.test.ts, tests/intro-controller.test.ts
```

---

### Task 1: World pack registry and the six packs

**Files:**
- Create: `src/worlds/types.ts`, `src/worlds/defaults.ts`, `src/worlds/index.ts`, `src/worlds/fonts-vi.ts`, `src/worlds/{illustration,anime,cyberpunk,retro,lollipop,pixel}/world.ts`, `src/worlds/{id}/skin.css` (empty, with a header comment), `src/worlds/skins.css`
- Modify: `src/lib/art-worlds.ts` (re-export only), `src/types/domain.ts:12`, `src/lib/theme.ts` (`validateThemePatch` enum), `src/app/layout.tsx` (import `@/worlds/skins.css` after the other global CSS)
- Test: `tests/world-packs.test.ts` (new), `tests/art-worlds.test.ts` (must still pass unchanged)

**Interfaces:**
- Produces:
  - `type ArtStyle = string` in `domain.ts`. Validated ids only, through `resolveArtStyle`.
  - `interface WorldPack { id: string; label: string; description: string; paletteLabel: string; fontPair: FontPair; fonts: { display: string; body: string }; colors: Record<ArtColorToken, string>; tokens?: Partial<Record<WorldTokenKey, string>>; mascots: 'illustration' | 'pack'; mascotSize?: number; preloader?: Partial<PreloaderSkin> }`. `fonts` holds bare family names, used for the VI check.
  - `ARTWORLD_TOKEN_KEYS: readonly WorldTokenKey[]` in `types.ts`. This task lists only the keys that already exist; Task 4 extends it.
  - `WORLD_PACKS: readonly WorldPack[]` (order = picker order), `getWorldPack(id: unknown): WorldPack` (unknown id → Illustration), `isRegisteredWorld(id: unknown): id is string`.
  - `VI_FONTS: ReadonlySet<string>`.
  - `src/lib/art-worlds.ts` keeps exporting `ART_STYLES`, `ART_WORLDS`, `DEFAULT_ART_STYLE`, `resolveArtStyle`, `getArtWorld`, `resolveArtAsset`, `ILLUSTRATION_ART`, `softShadows` and the types, computed from the registry. `ArtWorld.vars` is built from `DEFAULT_TOKENS` merged with `pack.tokens`, then the colors, then shadows, then `--font-display`/`--font-sans`.

- [ ] **Step 1: Write the failing test** `tests/world-packs.test.ts`. `legacyTheme` is the `legacy` fixture copied from `tests/art-worlds.test.ts`.

```ts
it('registers the six worlds in picker order', () =>
  expect(WORLD_PACKS.map(w => w.id)).toEqual(['illustration','anime','cyberpunk','retro','lollipop','pixel']));
it.each(WORLD_PACKS.map(w => [w.id, w]))('%s has every token after merge', (_id, w) => {
  const vars = getArtWorld(w.id).vars;
  for (const key of ARTWORLD_TOKEN_KEYS) expect(vars[key], key).toBeTruthy();
});
it.each(WORLD_PACKS.map(w => [w.id, w]))('%s uses fonts with Vietnamese', (_id, w) => {
  expect(VI_FONTS.has(w.fonts.display)).toBe(true); expect(VI_FONTS.has(w.fonts.body)).toBe(true);
});
it.each(WORLD_PACKS.map(w => [w.id, w]))('%s has all 12 mascots on disk', (_id, w) => {
  for (const key of Object.keys(ILLUSTRATION_ART)) expect(existsSync(join('public', resolveArtAsset(w.id, key as ArtKey).src))).toBe(true);
});
it.each(WORLD_PACKS.map(w => [w.id, w]))('%s body text passes AA on bg and card', (_id, w) => {
  const v = resolveThemeVariables({ ...legacyTheme, artStyle: w.id });
  expect(contrastRatio(v['--ink'], v['--bg'])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(v['--ink'], v['--card'])).toBeGreaterThanOrEqual(4.5);
});
it.each(WORLD_PACKS.map(w => [w.id]))('%s skin.css only targets its own world', (id) => {
  const css = readFileSync(`src/worlds/${id}/skin.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const sel of css.match(/(^|})\s*([^{}@]+)\{/g) ?? [])
    for (const part of sel.replace(/^}?\s*/, '').slice(0, -1).split(','))
      expect(part.trim().startsWith(`:root[data-art-style='${id}']`), part).toBe(true);
});
it('rejects unregistered styles on write and resolves them to Illustration on read', () => {
  expect(validateThemePatch({ artStyle: 'vaporwave' }, legacyTheme).ok).toBe(false);
  expect(resolveArtStyle('vaporwave')).toBe('illustration');
  expect(getWorldPack('__proto__').id).toBe('illustration');
});
```

- [ ] **Step 2: Run** `npx vitest run tests/world-packs.test.ts`. Expected: FAIL, module `@/worlds` not found.
- [ ] **Step 3: Implement the packs and registry.** Copy every value from the current `ART_WORLDS` in `src/lib/art-worlds.ts` into the six `world.ts` files, unchanged:
  - Each world's `colors` and the `material` overrides go into `tokens`.
  - The display/sans stacks go into `tokens['--font-display']` / `['--font-sans']`.
  - `fonts` holds the first family of each stack.
  - The `paper` defaults go into `DEFAULT_TOKENS`.
  - The mascot path rule stays as it is: Illustration → `/chars/*.webp`, the others → `/chars/worlds/<id>/<key>.webp`, sized 640 for anime and 512 for the rest (`mascotSize`).
  - Pixel's display font stays `'Courier New'` for now. Task 5 changes it, so give Pixel `fonts: { display: 'VT323', body: 'Manrope' }` already, so the VI test pins the target.
  - `validateThemePatch` uses `isRegisteredWorld` for `artStyle` instead of the `ART_STYLES` enum.
- [ ] **Step 4: Run** `npx vitest run`. Expected: all pass, including the untouched `tests/art-worlds.test.ts`.
- [ ] **Step 5: Run** `npx tsc --noEmit`. Expected: no errors.
- [ ] **Step 6: Commit** `refactor: art worlds become registered packs`.

### Task 2: Open the database art_style check

**Files:**
- Create: `supabase/migrations/20261109120000_open_art_style.sql`
- Modify: `supabase/setup.sql`. It is the generated fresh-install bundle, so append a `-- ===== 20261109120000_open_art_style.sql =====` section with the same SQL at the end, the way earlier migrations were appended.
- Test: `tests/database-transaction.test.ts`. Its `beforeAll` already runs every file in `supabase/migrations` in order, so the new migration is picked up automatically.

**Interfaces:**
- Consumes: nothing.
- Produces: column `public.theme_settings.art_style` accepts any id matching `^[a-z][a-z0-9-]{1,31}$`.

- [ ] **Step 1: Write the failing test** in `tests/database-transaction.test.ts`:
  - `UPDATE public.theme_settings SET art_style = 'vaporwave' WHERE id = 'global'` succeeds.
  - The same update with `'Bad Id'` rejects with a check violation.
- [ ] **Step 2: Run** `npx vitest run tests/database-transaction.test.ts`. Expected: FAIL on `'vaporwave'`.
- [ ] **Step 3: Implement.** The migration drops the existing check constraint and adds a new one; it is idempotent, so it must work whatever name Postgres gave the old constraint. Use this body:

```sql
DO $$ DECLARE c text; BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid = 'public.theme_settings'::regclass AND contype = 'c'
           AND pg_get_constraintdef(oid) ILIKE '%art_style%' LOOP
    EXECUTE format('ALTER TABLE public.theme_settings DROP CONSTRAINT %I', c);
  END LOOP;
END $$;
ALTER TABLE public.theme_settings ADD CONSTRAINT theme_art_style_format CHECK (art_style ~ '^[a-z][a-z0-9-]{1,31}$');
```

- [ ] **Step 4: Run** the same test. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): art_style accepts any well-formed world id`.

### Task 3: `world:new` scaffold and the guide

**Files:**
- Create: `scripts/world-scaffold.mjs`, `scripts/world-new.mjs`, `scripts/world-template/world.ts.tpl`, `scripts/world-template/skin.css.tpl`, `scripts/world-template/icons.tsx.tpl`, `scripts/world-template/bow.tsx.tpl`, `docs/art-worlds/them-style-moi.md`
- Modify: `package.json` (`"world:new": "node scripts/world-new.mjs"`), `src/worlds/index.ts` and `src/worlds/ui.tsx` (marker comments `// @world-imports` and `// @world-list`), `src/worlds/skins.css` (`/* @world-skins */`)
- Test: `tests/world-scaffold.test.ts`

**Interfaces:**
- Consumes: the registry markers from Task 1. `ui.tsx` is created in Task 6, so the scaffold must skip a missing file with a printed note.
- Produces:
  - `validateWorldId(id: string, existing: string[]): string | null` returns a Vietnamese error message or `null`.
  - `insertRegistryEntry(source: string, id: string): string` adds `import <camel> from './<id>/world';` above `// @world-imports` and `<camel>,` above `// @world-list`. It throws if a marker is missing.
  - `insertSkinImport(source: string, id: string): string` adds `@import './<id>/skin.css';` above `/* @world-skins */`.

- [ ] **Step 1: Write failing tests:**
  - `validateWorldId('Neon', [])` → error; `('pixel', ['pixel'])` → error; `('neon-noir', [])` → `null`.
  - `insertRegistryEntry` on a fixture containing both markers adds `import neonNoir from './neon-noir/world';` and `neonNoir,`, and running it twice throws a duplicate error.
  - `insertSkinImport` adds exactly one `@import` line.
- [ ] **Step 2: Run** `npx vitest run tests/world-scaffold.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the scaffold.**
  - `world-new.mjs` reads the id from argv and validates it against the folder names in `src/worlds`.
  - It copies the templates into `src/worlds/<id>/` with `__ID__` and `__LABEL__` replaced, creates `public/chars/worlds/<id>/` with a `README.md` that lists the 12 required file names, and applies the three inserts.
  - It prints the next steps in Vietnamese.
  - The templates are a copy of Illustration's pack with a Vietnamese comment on every field to change.
- [ ] **Step 4: Write the guide.** `docs/art-worlds/them-style-moi.md` covers, in Vietnamese:
  - the command
  - what each file does
  - the mandatory rules from the spec §1 (VI fonts, AA, no decoration over text, reduced motion, selector prefix)
  - how fallbacks behave
  - that the database migration of Task 2 must have been run
  - how to check the result with `npx vitest run tests/world-packs.test.ts`
- [ ] **Step 5: Smoke test.** Run `npm run world:new -- neon-test`, then `npx vitest run tests/world-packs.test.ts`. Expected: only the `neon-test` mascot check fails. Then preview `neon-test` in the Theme tab on the dev server and check that:
  - the mascots show the Illustration pair, through the existing `CoupleArt` `onError` fallback. Confirm the fallback swaps to `ILLUSTRATION_ART[art]`; if it only hides the image, make it fall back.
  - icons fall back to Illustration's.
  - the console shows no errors.

  Then delete `src/worlds/neon-test`, `public/chars/worlds/neon-test` and the three inserted lines (`git checkout` those files).
- [ ] **Step 6: Commit** `feat: npm run world:new scaffolds a world pack`.

### Task 4: Full token set, worldMotion, CSS audit

**Files:**
- Modify: `src/worlds/types.ts`, `src/worlds/defaults.ts`, the six `world.ts` files, `src/app/globals.css`, `src/styles/art-worlds.css`, `src/styles/couple-details.css`, `src/styles/notifications.css`, `src/components/tab1-current/HangingSignsHero.tsx` and any GSAP call site that hard-codes an ease (`rg "ease:" src/components`)
- Create: `src/worlds/motion.ts`
- Test: `tests/css-tokens.test.ts` (new), `tests/world-packs.test.ts` (key list grows automatically)

**Interfaces:**
- Produces: `ARTWORLD_TOKEN_KEYS` adds the keys below. Default values are Illustration's current look.

| Key | Default |
|---|---|
| `--font-body-scale` | `1` |
| `--world-sheet-radius` | `28px` |
| `--world-field-radius` | `14px` |
| `--world-chip-radius` | `999px` |
| `--world-tab-radius` | `999px` |
| `--world-corner` | `round` |
| `--world-press-shadow` | `var(--shadow-sm)` |
| `--world-press-offset` | `1px` |
| `--motion-ease` | `cubic-bezier(.2,.8,.2,1)` |
| `--motion-ease-pop` | `cubic-bezier(.34,1.56,.64,1)` |
| `--motion-dur-fast` | `140ms` |
| `--motion-dur-base` | `220ms` |
| `--motion-dur-slow` | `420ms` |
| `--motion-steps` | `0` |

  Before keeping these defaults, read the matching radius and duration values in `globals.css` and use those instead wherever they differ. Unchanged Illustration is the rule.

- Produces: `worldMotion(style: unknown): WorldMotion`, where `interface WorldMotion { ease: string; popEase: string; fast: number; base: number; slow: number; steps: number }` and the durations are in seconds.
  - `ease` and `popEase` are GSAP ease strings (`'power2.out'`, `'back.out(1.6)'`, `'elastic.out(1,0.45)'`, `'steps(4)'`).
  - When `steps > 0`, both eases are `steps(<n>)`.
  - Under reduced motion the caller passes `reduced: true` as a second argument and receives `{ ease: 'none', popEase: 'none', fast: 0, base: 0.2, slow: 0.4, steps: 0 }`.

- [ ] **Step 1: Write the failing test** `tests/css-tokens.test.ts`. It scans the four stylesheets (comments stripped) and asserts that:
  - every `border-radius` value is `var(--…)`, `50%`, `0` or `inherit`;
  - every `font-family` uses `var(--font-`;
  - every `box-shadow` value is `none`, `inherit`, or contains `var(--shadow` or `var(--world-press-shadow`;
  - no `transition` or `animation` declaration contains a raw `cubic-bezier(`.

  It also asserts `worldMotion('pixel').ease === 'steps(4)'`, that `worldMotion('lollipop').popEase` starts with `'elastic'`, and that `worldMotion('x', true).fast === 0`.
- [ ] **Step 2: Run** `npx vitest run tests/css-tokens.test.ts`. Expected: FAIL, listing the offending declarations.
- [ ] **Step 3: Implement.** Replace each offender with the matching token: cards → card radius, sheets → sheet radius, inputs/selects/textareas → field radius, chips → chip radius, tab bar → tab radius, `.tactile-btn` → button radius. Set each world's motion values from the table below. Each cell gives the CSS token value, then the GSAP ease used by `worldMotion`.

| World | `--motion-ease` / `ease` | `--motion-ease-pop` / `popEase` | fast / base / slow (ms) | steps |
|---|---|---|---|---|
| illustration | `cubic-bezier(.2,.8,.2,1)` / `power2.out` | `cubic-bezier(.34,1.56,.64,1)` / `back.out(1.6)` | 140 / 220 / 420 | 0 |
| anime | `cubic-bezier(.16,1,.3,1)` / `expo.out` | `cubic-bezier(.7,0,.2,1)` / `power4.inOut` | 90 / 160 / 320 | 0 |
| cyberpunk | `cubic-bezier(.22,1,.36,1)` / `power3.out` | same / `power3.out` | 100 / 180 / 360 | 0 |
| retro | `cubic-bezier(.45,0,.55,1)` / `sine.inOut` | `cubic-bezier(.34,1.3,.64,1)` / `back.out(1.2)` | 180 / 300 / 520 | 0 |
| lollipop | `cubic-bezier(.2,.8,.2,1)` / `power2.out` | `cubic-bezier(.5,1.8,.5,.8)` / `elastic.out(1,0.45)` | 160 / 260 / 480 | 0 |
| pixel | `steps(4)` / `steps(4)` | `steps(4)` / `steps(4)` | 120 / 200 / 400 | 4 |

  - Body text sizes multiply by `var(--font-body-scale)`, using `font-size: calc(<old> * var(--font-body-scale))` on `body` only.
  - GSAP call sites read `worldMotion(useArtStyle(), reducedMotion)`.
- [ ] **Step 4: Run** `npx vitest run`. Expected: all pass.
- [ ] **Step 5: Visual parity.** Run `npm run build`, then start `couple-board-prod` and capture Illustration at 375×812 and 1440×900 on the Current, Calendar, Scrapbook, Couple and Theme tabs, and the create-date sheet. Compare with the same captures from commit `6d38d73`. Expected: no visible change.
- [ ] **Step 6: Commit** `refactor: every component reads world tokens`.

### Task 5: Self-hosted Vietnamese fonts and the readable-body toggle

**Files:**
- Create: `src/app/fonts.ts`
- Modify: `src/app/layout.tsx` (remove the Google Fonts `<link>`s; put the font variable classes on `<html>`), the six `world.ts` files (stacks via variables), `src/lib/theme.ts` (`FONT_PAIRS` stacks via variables), `src/components/tab5-theme/ThemeStudioView.tsx` (toggle), `src/styles/art-worlds.css`, `src/worlds/fonts-vi.ts`
- Test: `tests/world-packs.test.ts`, `tests/theme-and-auth.test.ts`

**Interfaces:**
- Produces:
  - CSS variables `--ff-patrick`, `--ff-manrope`, `--ff-dela`, `--ff-tektur`, `--ff-chakra`, `--ff-bungee`, `--ff-jakarta`, `--ff-baloo`, `--ff-tiny5`, `--ff-vt323`, `--ff-fraunces`. Nunito stays on its existing `@font-face`.
  - World stacks become, for example, `var(--ff-tektur), 'Tektur', sans-serif`.
  - Pixel becomes `fonts: { display: 'Tiny5', body: 'VT323' }` with `--font-body-scale: 1.15`.
  - `data-readable-body="1"` on `<html>` sets `--font-sans: var(--ff-manrope), sans-serif` and `--font-body-scale: 1`.
  - `WorldPack.readableToggle?: boolean`, set to `true` for Pixel only.

- [ ] **Step 1: Write failing tests:**
  - Pixel `fonts` equals `{ display: 'Tiny5', body: 'VT323' }`.
  - Every world's `--font-display` and `--font-sans` contain `var(--ff-` or `'Nunito'`.
  - Every `FONT_PAIRS` stack contains `var(--ff-` or `'Nunito'`.
  - `readableToggle` is truthy only for Pixel.
- [ ] **Step 2: Run** the two test files. Expected: FAIL.
- [ ] **Step 3: Implement** with `next/font/google`, `subsets: ['latin', 'vietnamese']`, `display: 'swap'`, `preload: false` for everything except Manrope and Patrick Hand.
  - If a family is missing from `next/font`'s list at build time, download its latin and vietnamese woff2 into `public/fonts/<family>/` and declare it in `src/styles/fonts.css`, the same way Nunito is done.
  - The toggle in ThemeStudioView:
    - is a checkbox "Chữ nội dung dễ đọc", shown only when the selected world has `readableToggle`;
    - writes `localStorage['cdb-readable-body']` (try/catch) and sets or removes the attribute immediately;
    - is restored on mount from `page.tsx`.
  - **Font picker:**
    - The card whose `fontPair` equals the selected world's `fontPair` is labelled "Font của style", shows the world's display family, and is rendered first; the other two pairs follow.
    - There is no data change: choosing it stores `world.fontPair`, which `resolveThemeVariables` already maps to the world's own fonts.
    - Add a `renderToStaticMarkup` assertion to `tests/art-worlds.test.ts`: for `artStyle: 'pixel'`, the first font card's text contains "Font của style".
- [ ] **Step 4: Run** `npx vitest run`, then `npm run build`. Expected: pass, and the build is clean.
- [ ] **Step 5: Network check.** On the prod build with Illustration selected, load the Current tab and confirm in the Network panel that the only woff2 files requested are Manrope and Patrick Hand.
- [ ] **Step 6: Commit** `feat: self-hosted Vietnamese fonts per world, readable body for Pixel`.

### Task 6: Icon and WorldFrame slots

**Files:**
- Create: `src/worlds/ui.tsx`, `src/worlds/illustration/icons.tsx`, `src/components/Icon.tsx`, `src/components/WorldFrame.tsx`
- Modify: the inline UI icons in `NavigationShell.tsx` (7), `CreateDateModal.tsx` (6), `Sheet.tsx`, `UndoDeleteBar.tsx`, `ActivityToasts.tsx`, `BellIcon.tsx`, `LiveTimeline.tsx`, `ProfileSheet.tsx`, `BookViewer.tsx`. `Doodle.tsx` and the hero's ribbon/strings are artwork, not icons, so leave them.
- Test: `tests/icons.test.ts`

**Interfaces:**
- Produces:
  - `ICON_NAMES = ['tab-now','tab-calendar','tab-scrapbook','tab-couple','tab-theme','plus','close','check','bell','arrow-up','arrow-down','chevron-right','trash','edit','eye','undo','heart','star','clock','pin','camera','dice','lock','sparkle','replay'] as const` and `type IconName`.
  - `WORLD_UI: Record<string, { icons?: Partial<Record<IconName, () => JSX.Element>>; frames?: Partial<Record<FramePart, () => JSX.Element>>; bow?: () => JSX.Element }>` and `type FramePart = 'sign' | 'sheet-head'`.
  - `<Icon name size? label? />` renders the active world's icon, falling back to Illustration's. It is `aria-hidden` unless `label` is given. The icon is an `<svg viewBox="0 0 24 24">` returned by the set, and Icon adds the `width`, `height` and `className="ui-icon"`.
  - `<WorldFrame part />` renders the world's frame or `null`, wrapped in `<span className="world-frame world-frame-<part>" aria-hidden="true">` with `pointer-events: none`.
  - `missingIcons(id: string): IconName[]`.

- [ ] **Step 1: Write failing tests** (`renderToStaticMarkup` inside `ArtWorldProvider`):
  - Illustration has all `ICON_NAMES` (`missingIcons('illustration')` is `[]`).
  - Under `artStyle="pixel"` with no pixel set yet, `<Icon name="close" />` renders Illustration's close path.
  - `<Icon name="bell" label="Thông báo" />` has `role="img"` and `aria-label`, while without a label it has `aria-hidden="true"`.
  - `<WorldFrame part="sign" />` renders an empty string for Illustration.
  - A `console.warn`-free test lists `missingIcons` for every registered world. It warns and does not fail, per the spec §2.6.
- [ ] **Step 2: Run** `npx vitest run tests/icons.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Move each existing SVG's paths into `illustration/icons.tsx` under the closest name, and draw the names nobody uses yet in the same stroke style (2px round caps). Replace each inline SVG with `<Icon>`, keeping every existing `aria-label` on the button.
- [ ] **Step 4: Run** `npx vitest run`. Expected: pass. Spot-check the tab bar and the create sheet for visual parity at 375×812.
- [ ] **Step 5: Commit** `feat: world-aware Icon and WorldFrame`.

### World skin recipe (Tasks 7–12)

Each world task does the following, using the spec §1 row for that world:

1. Set the world's token values in `world.ts`: shape, depth, surface, motion, press offset and shadow.
2. Write `skin.css` for the decoration that tokens cannot express. Every selector starts with `:root[data-art-style='<id>']`, and every motion inside `@media (prefers-reduced-motion: no-preference)`.
3. Add an `icons.tsx` set covering at least the 5 tab icons plus `close`, `plus`, `check` and `bell`. Other names may fall back.
4. Add `frame.tsx` where the row calls for a frame.
5. Register both in `ui.tsx`.

Cover every component group, with these class roots:

| Group | Class roots |
|---|---|
| Buttons and chips | `.tactile-btn`, `.chip`, `.tool-btn` |
| Fields | `input`, `select`, `textarea` |
| Cards and signs | `.tactile-card`, `.sign`, `.mini-sign` |
| Sheets and modals | `.sheet` |
| Navigation | the tab bar from `NavigationShell` |
| Notifications | the toast, `.undo-bar` |
| Date content | the timeline in `LiveTimeline`, the event card in `RandomEventBanner` |
| Scrapbook | the frame in `BookViewer` |
| Sign-in | the PIN gate in `AuthPinGate` |

Before writing selectors, confirm the class names by reading each component.

**Verification for every world task:**
1. Run `npx vitest run` and expect it to pass.
2. Run `npm run build` and expect a clean build.
3. Capture screenshots in that world at 375×812 and 1440×900: the Current tab, Calendar tab, Scrapbook tab (with the book open), Couple tab, Theme tab, the create-date sheet, the PIN gate (logged out), a toast, and the undo bar (delete a test date on localhost, test PIN `1234`). Check each screenshot for:
   - body text that is clipped or unreadable;
   - decoration over text;
   - horizontal scroll.
4. Run the reduced-motion check: emulate `prefers-reduced-motion: reduce`, press a button, open a sheet, and expect no glitch, steps or bounce.

### Task 7: Pixel skin — CHECKPOINT 1

**Files:**
- Create: `src/lib/pixel-icon.ts`, `src/worlds/pixel/icons.tsx`, `src/worlds/pixel/frame.tsx`
- Modify: `src/worlds/pixel/world.ts`, `src/worlds/pixel/skin.css`, `src/worlds/ui.tsx`
- Test: `tests/icons.test.ts`

**Interfaces:**
- Produces: `pixelIcon(rows: readonly string[]): JSX.Element`.
  - `rows` is 16 strings of length 16, where `#` is a filled pixel and `.` is empty.
  - It returns `<svg viewBox="0 0 16 16" shapeRendering="crispEdges">` containing one `<path>`, whose `d` merges horizontal runs into `M x y h n v1 h-n z` segments.
  - It throws on the wrong row count or length.

- [ ] **Step 1: Write failing tests:**
  - `pixelIcon` throws for 15 rows.
  - A row `'##..'` padded to 16 produces a `d` that contains `M0 0h2v1h-2z`.
  - `missingIcons('pixel')` contains none of the 9 required names.
- [ ] **Step 2: Run** `npx vitest run tests/icons.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Tokens:** every radius is `0`; `--world-corner: step`; `--world-press-offset: 2px`; `--world-press-shadow: 3px 3px 0 var(--border)`; `--motion-steps: 4`.
  - **Frames:** `skin.css` draws the stepped 9-slice frame with `border-image` using an inline SVG data URI (a 6×6 grid, corner pixels cut, slice 2), applied to cards, sheets, signs, fields and buttons.
  - **Buttons:** on `:active`, translate by `--world-press-offset` and drop the shadow.
  - **Tab bar:** square tiles.
  - **Images:** `image-rendering: pixelated` on `.couple-art` and `.ui-icon`.
  - **Icons:** draw the 9 required names (and more if time allows) with `pixelIcon`.
- [ ] **Step 4: Verify** with the recipe's verification list in the Pixel world.
- [ ] **Step 5: Commit** `feat: pixel world skin`.
- [ ] **Step 6: CHECKPOINT 1.** Send the Pixel screenshots to the user (SendUserFile) and stop. Continue only after the user approves. Apply the requested changes first.

### Tasks 8–11: Cyberpunk, Anime, Retro, Lollipop skins

Make one task and one commit per world, in this order, following the World skin recipe. Each world's required decoration:

**Task 8, Cyberpunk** (`feat: cyberpunk world skin`)
- 45° corner cut via `clip-path: polygon(...)` on cards, buttons and sheets, using a `--cut: 10px` token in `skin.css`.
- 1px neon border in `--water`.
- HUD corner ticks via `::before` / `::after` on `.tactile-card`.
- Hover light sweep: a `background-position` animation on `.tactile-btn`, 1 run per hover.
- State-change glitch: a 120 ms `@keyframes` with `transform` + `clip-path` only, on `.chip.is-on` and the tab bar's active item.
- Thin square icons.

**Task 9, Anime** (`feat: anime world skin`)
- Panel frames: a thick ink border, one clipped corner per card (`clip-path`), and a screentone `--world-pattern` limited to the card's header and decor areas, never behind paragraph text.
- Speed lines: on `.tactile-btn:active`, a `::after` repeating-conic-gradient burst at 0.25 opacity, 160 ms.
- Smear motion: `--motion-ease-pop` is a sharp snap with no overshoot.
- Bold ink icons, plus a `sheet-head` frame shaped like a speech bubble.

**Task 10, Retro** (`feat: retro world skin`)
- CRT-rounded cards: radius around `18px/22px` and an inset vignette made with `box-shadow: inset`, which is allowed through a token.
- A sunset stripe band on `.tactile-card::before` (top 6px, three bands `--hot`, `--sun`, `--water`).
- Cassette-key buttons: a 3px bottom block shadow that collapses on press.
- Slow roll motion.
- Thick, flat-capped icons.

**Task 11, Lollipop** (`feat: lollipop world skin`)
- Every radius 24–999px.
- Double "candy wrapper" border: `outline` plus a 3px offset in `--hot` at 0.35 mix.
- Polka-dot pattern on surfaces only.
- Jelly press: squash `scale(1.06, .92)`, then elastic return using `--motion-ease-pop`.
- Plump rounded icons.

- [ ] **Each task, Step 1:** confirm the class names by reading the components.
- [ ] **Step 2:** implement the world's tokens, skin, icons and frame.
- [ ] **Step 3:** run the recipe's verification in that world.
- [ ] **Step 4:** commit.

### Task 12: Illustration polish

**Files:** `src/worlds/illustration/world.ts`, `src/worlds/illustration/skin.css`, `src/worlds/illustration/frame.tsx`, `src/worlds/ui.tsx`

- [ ] **Step 1: Add the frame.** Draw a `sign` frame of hand-inked corner flourishes as an SVG overlay, and give it a slightly irregular `--world-card-radius` (for example `24px 26px 23px 25px`). Keep everything else as the original look.
- [ ] **Step 2: Verify** with the recipe in Illustration.
- [ ] **Step 3: Commit** `feat: illustration frame flourishes`.

### Task 13: Intro memory, boot script, provider fix

**Files:**
- Create: `src/lib/intro-memory.ts`
- Modify: `src/app/layout.tsx` (inline boot script first in `<head>`), `src/app/page.tsx` (`previewStyle` initial value; write memory inside `applyBoard` and after a successful theme save; restore the readable-body attribute), `src/components/ArtWorldProvider.tsx`
- Test: `tests/intro-memory.test.ts`

**Interfaces:**
- Consumes: `daysTogether(start, nowMs)` from `src/lib/relationship.ts`, `resolveThemeVariables`, `isRegisteredWorld`.
- Produces:
  - `type IntroMemory = { artStyle: string; startIso: string | null; vars: Record<string, string> }`.
  - `parseIntroMemory(raw: string | null): IntroMemory | null`. It rejects a non-object, an unregistered `artStyle`, more than 160 vars, keys not matching `^--[a-z0-9-]{1,40}$`, and values longer than 200 characters or containing `;`, `{`, `}`, `url(`, `<` or `expression`.
  - `serializeIntroMemory(theme: ThemeConfig, startIso: string | null): string` builds `vars` with `resolveThemeVariables(theme)`.
  - `introDays(memory: IntroMemory | null, nowMs: number): number | null` returns `null` when there is no memory, no start date, an unparsable start, or a start after today in GMT+7. Otherwise it returns `daysTogether`.
  - `bootIntro(root: { setAttribute(n: string, v: string): void; style: { setProperty(n: string, v: string): void } }, raw: string | null, ids: readonly string[]): void` applies `data-art-style` and the vars for a valid memory and does nothing otherwise. It must be self-contained, with no imports used at run time: the layout inlines `(${bootIntro.toString()})(document.documentElement, localStorage.getItem('cdb-intro'))` inside try/catch. The layout passes `ids` as `JSON.stringify(ART_STYLES)`. For that reason the validation it needs is duplicated inline, and the test asserts that both parsers agree on every case below.
  - `ArtWorldProvider` writes `data-art-style` only when its `artStyle` prop is defined. `page.tsx` starts `previewStyle` as `undefined` and, in a mount effect, sets it from `parseIntroMemory` when no board has loaded yet.

- [ ] **Step 1: Write failing tests:**
  - `parseIntroMemory` returns `null` for `'{'`, `'[]'`, `'{"artStyle":"vaporwave","startIso":null,"vars":{}}'`, a var key `'color'`, a value `'red;}body{x:y'`, and 161 vars.
  - It returns a value for a valid memory.
  - `bootIntro` on a recording fake root sets nothing for the bad inputs and sets `data-art-style=pixel` plus each var for a valid one.
  - `introDays`: start `'2026-11-09'` with `now = Date.parse('2026-11-09T10:00:00+07:00')` gives `1`; a start of tomorrow gives `null`; `null` memory gives `null`; `'2025-11-09'` gives `366`. Around midnight: start `'2026-11-09'` gives `1` at `'2026-11-09T23:59:00+07:00'` and `2` at `'2026-11-10T00:00:00+07:00'`.
  - `serializeIntroMemory` uses the local theme when given the local theme. Assert `artStyle` comes from the argument; the caller passes the effective theme.
  - A static `renderToStaticMarkup(<ArtWorldProvider>{…}</ArtWorldProvider>)` with no `artStyle` still provides `'illustration'` to `useArtStyle`.
- [ ] **Step 2: Run** `npx vitest run tests/intro-memory.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** In `page.tsx`, write `cdb-intro` only in `applyBoard`, using the effective `next` theme after the local override, and in the save handler after the server confirms. Never write it from `applyThemeToDom`, which also runs for unsaved previews.
- [ ] **Step 4: Run** `npx vitest run`, then `npm run build`. Expected: pass; the build has no hydration warnings in the console when the app loads with Pixel remembered.
- [ ] **Step 5: Manual check.** On the prod build, log in with Pixel saved, reload, and confirm the PIN gate and the first paint are already Pixel colors with no Illustration flash.
- [ ] **Step 6: Commit** `feat: remember style and start date on this device for the intro`.

### Task 14: Preloader engine with the Illustration skin

**Files:**
- Create: `src/lib/intro-layout.ts`, `src/lib/intro-controller.ts`, `src/components/preloader/Preloader.tsx`, `src/components/preloader/timeline.ts`, `src/components/preloader/variants.ts`, `src/worlds/illustration/bow.tsx`
- Modify: `src/styles/intro.css` (rewrite), `src/app/page.tsx` (import path; pass `ribbonText`), `src/worlds/types.ts` (`PreloaderSkin`), `src/worlds/defaults.ts` (`DEFAULT_PRELOADER`)
- Delete: `src/components/Preloader.tsx`, `src/lib/intro-ribbon.ts`, `tests/intro-ribbon.test.ts`
- Test: `tests/intro-layout.test.ts`, `tests/intro-controller.test.ts`, `tests/world-packs.test.ts`

**Interfaces:**
- Consumes: `parseIntroMemory`, `introDays` (Task 13), `worldMotion` (Task 4), `WORLD_UI[id].bow` (Task 6), `getWorldPack`.
- Produces:
  - `interface PreloaderSkin { counter: 'roll' | 'glitch' | 'flip' | 'jelly' | 'step' | 'ink'; curtain: 'tear' | 'slash' | 'scan' | 'crt' | 'drip' | 'blocks'; ribbonClass: string }`. `DEFAULT_PRELOADER = { counter: 'ink', curtain: 'tear', ribbonClass: 'ribbon-fabric' }`. `getPreloaderSkin(id: unknown): PreloaderSkin` in `src/worlds/index.ts` merges `getWorldPack(id).preloader` over it.
  - `type Box = { x: number; y: number; w: number; h: number }`.
  - `introLayout(vw: number, vh: number): { board: Box; title: Box; ribbonH: Box; ribbonV: Box; bow: Box; mascot: Box; skip: Box }`. The board width is `min(0.86 * vw, 520)`; the board is centred; the mascot is tucked at the board's lower right and shrinks to fit.
  - `createIntroController(opts: { onComplete: () => void; setTimer: (fn: () => void, ms: number) => unknown; clearTimer: (h: unknown) => void; watchdogMs?: number }): { finish(): void; armWatchdog(): void; pause(): void; resume(): void; readonly finished: boolean }`. The watchdog defaults to 10000 ms.
  - `buildIntroTimeline(root: HTMLElement, opts: { days: number | null; skin: PreloaderSkin; motion: WorldMotion; onDone: () => void }): gsap.core.Timeline`. The beats follow the spec §3.1 with these labels: `counter` 0.2 s, `title` 1.8 s, `ribbon` 2.6 s, `mascot` 3.8 s, `open` 4.8 s, and a total of about 6 s. When `days === null`, the counter beat is skipped and the later labels shift 1.6 s earlier.
  - `COUNTERS: Record<PreloaderSkin['counter'], (el: HTMLElement, days: number, m: WorldMotion) => gsap.core.Timeline>` and `CURTAINS: Record<PreloaderSkin['curtain'], (root: HTMLElement, m: WorldMotion) => gsap.core.Timeline>`. This task implements `ink` and `tear`. For the other keys, map to `ink`/`tear` until Task 15.

- [ ] **Step 1: Write failing tests.**
  - **Layout** (`intro-layout.test.ts`): `it.each([[320,568],[375,812],[768,1024],[1440,900],[812,375]])` asserting:
    - every box lies inside `[0,vw]×[0,vh]`;
    - `board.w <= Math.min(vw*0.86, 520) + 0.5`;
    - the mascot box does not intersect the title box;
    - the skip box is inside the viewport with at least 12px margins.
  - **Ribbon text:** a separate case asserts `ribbonH.w >= board.w`.
  - **Controller** (`intro-controller.test.ts`), with fake timers:
    - `finish()` twice calls `onComplete` once;
    - the watchdog fires `onComplete` after 10000 ms;
    - `pause()` clears the watchdog, so nothing fires at 20000 ms;
    - `resume()` re-arms it.
  - **World packs:** every registered world's `getPreloaderSkin(id)` has keys that exist in `COUNTERS` and `CURTAINS`.
- [ ] **Step 2: Run** the three files. Expected: FAIL.
- [ ] **Step 3: Implement the preloader component.**
  - **First frame:** `Preloader.tsx` renders it on the server: the world background, `<span class="intro-count">0</span>`, "ngày bên nhau", the title "Our Date Board" already present but masked, and the Skip button. It is a dialog with `aria-modal` and `aria-label="Our Date Board"`.
  - **Mount (layout effect):**
    - read the memory and days;
    - pick the skin from the memory's `artStyle`;
    - render the mascot `CoupleArt art="greet"` with that style;
    - lock scroll;
    - wait `Promise.race([fonts.ready + image.decode(), 600 ms])`;
    - build the timeline;
    - play.
  - **Controls and cleanup:**
    - The Skip button and Esc call `controller.finish`, which kills the timeline.
    - The `visibilitychange` handler pauses and resumes the controller.
    - Reduced motion means a 0.4 s fade from the final frame.
    - Cleanup restores scroll and focus.
    - `sessionStorage['cdb-preloader-seen']` behaves as before, and `replay` bypasses it.
  - **Ribbon:** `.intro-ribbon-h` and `.intro-ribbon-v` are absolutely positioned from `introLayout`. They animate `scaleX`/`scaleY` from the centre, and the text is a duplicated span marquee animated with `xPercent`.
  - **Bow:** comes from `WORLD_UI[style].bow`, falling back to Illustration's.
  - **Curtain:** two halves of the board, clipped with `clip-path: inset(...)`, translate apart. Then the root fades and `onComplete` runs.
  - **Allowed properties:** only `transform`, `opacity` and `clip-path` are animated.
  - **Rotation and resize:** a `ResizeObserver` on the root re-applies `introLayout`, throttled to one call per animation frame, so turning the phone mid-intro keeps everything in place.
- [ ] **Step 4: Run** `npx vitest run` and `npm run build`. Expected: pass.
- [ ] **Step 5: Browser check.** On the prod build, clear `sessionStorage` and capture frames at 0.3, 1.5, 2.3, 3.2, 4.3 and 5.3 s, at 375×812, 320×568 and 812×375 (landscape), and at 1440×900. Then check:
  - no blank first frame;
  - nothing clipped;
  - the ribbon is continuous;
  - the ribbon text is readable;
  - Skip works mid-way;
  - "Xem lại intro" replays;
  - reduced motion gives a short fade;
  - the Performance panel shows no frame over 50 ms after play starts.
- [ ] **Step 6: Commit** `feat: new preloader — day counter, ribbon and bow, curtain open`.

### Task 15: Preloader skins for the other five worlds — CHECKPOINT 2

**Files:** `src/components/preloader/variants.ts`, `src/worlds/{anime,cyberpunk,retro,lollipop,pixel}/world.ts` (`preloader`), `src/worlds/{…}/bow.tsx`, `src/worlds/ui.tsx`, `src/styles/intro.css`

- [ ] **Step 1: Implement the counters.**
  - `roll`: each digit column translates through a 0–9 strip.
  - `glitch`: random digits for 0.6 s, then lock, with an RGB-offset `text-shadow` pulse in 2 frames.
  - `flip`: split-flap halves rotate `rotationX`.
  - `jelly`: `scaleX`/`scaleY` squash per change.
  - `step`: integer jumps with a `steps()` ease.
- [ ] **Step 2: Implement the curtains.**
  - `slash`: a diagonal `clip-path` polygon split.
  - `scan`: a horizontal light bar sweeps, then the halves part vertically.
  - `crt`: `scaleY` to 0.01, then `scaleX` to 0, with a white flash.
  - `drip`: the bottom-edge `clip-path` path animates downward in 3 bumps.
  - `blocks`: a 10×N grid of squares fades out with stagger `{ grid: 'auto', from: 'random' }`, at most 120 cells.
- [ ] **Step 3: Set each world's skin and bow.**

| World | Counter | Curtain | Ribbon class | Bow |
|---|---|---|---|---|
| anime | `ink` + speed lines | `slash` | `ribbon-ink` (screentone) | inked |
| cyberpunk | `glitch` | `scan` | `ribbon-neon` | wireframe |
| retro | `flip` | `crt` | `ribbon-tape` | tape loop |
| lollipop | `jelly` | `drip` | `ribbon-candy` (twisted stripes) | candy |
| pixel | `step` | `blocks` | `ribbon-pixel` | `pixelIcon`-style 16×16 |

   Illustration keeps `ink`, `tear` and `ribbon-fabric`. The Task 14 test already pins the variant keys.
- [ ] **Step 4: Verify.** Run `npx vitest run` and `npm run build`. Repeat Task 14 Step 5 for each world at 375×812, and once at 1440×900.
- [ ] **Step 5: Commit** `feat: preloader skins for every world`.
- [ ] **Step 6: CHECKPOINT 2.** Send the user the preloader frames, or a short screen recording per world on the phone viewport, and stop until they approve.

### Task 16: Final verification and release

- [ ] **Step 1: Run the tests.** `npx vitest run`. Expected: every test passes; report the count.
- [ ] **Step 2: Build.** `npm run build`. Expected: clean.
- [ ] **Step 3: CSS budget.** Compare gzip sizes of `.next/static/css/*.css` against a build of `6d38d73`. Expected: an increase of 30 KB or less.

   ```bash
   for f in .next/static/css/*.css; do gzip -c "$f" | wc -c; done | paste -sd+ | bc
   ```

- [ ] **Step 4: Full screenshot matrix.** Six worlds × the recipe screens × 375×812 and 1440×900, saved under the scratchpad. Send a contact sheet to the user.
- [ ] **Step 5: Performance.** On the Current tab at 375×812 in Pixel and in Cyberpunk, record 5 s: 60 fps and no long frames. Check that only the active world's fonts are requested.
- [ ] **Step 6: Release.** Push with `git push origin master:main`. Wait for the Vercel deploy, then load the live URL logged out: the preloader plays, and the PIN gate appears.
- [ ] **Step 7: Hand over.** Tell the user, in Vietnamese, to run `supabase/migrations/20261109120000_open_art_style.sql` in the Supabase SQL editor before saving a newly added world, and that the six existing worlds work without it.


---

## Preloader v2 — silk gift wrap (spec §3B)

Executor: GPT 6.1 Sol (high). Tasks 17–20 replace the visual story of Tasks 14–15. They keep the engine pieces from those tasks:
- the controller
- intro memory
- counter variants
- layout tests
- reduced motion
- skip and replay

Task 21 is the final fix wave. Task 16 (verification and release) runs last.

### Task 17: Shared WebGL silk ribbon
**Files:**
- Create `src/lib/silk-ribbon.ts`: pure geometry (strip vertices, normals and uv along a 3D Catmull-Rom path with twist) plus the text-texture layout.
- Create `src/components/silk/SilkRibbon.tsx`: the three.js renderer, exposing an imperative handle `setPath(points3d)` and `setProgress`.
- Create `src/components/silk/useSilkSupport.ts`: decides between silk and fallback (WebGL support, reduced motion, frame time).
- Add `silk` material params to `WorldPack` and to each `world.ts`.
- Add tests in `tests/silk-ribbon.test.ts`.

**Interfaces:**
- `buildStrip(points: [number,number,number][], opts: { width: number; twist: number; segments: number })` returns `{ positions: Float32Array; normals: Float32Array; uvs: Float32Array; indices: Uint16Array }`.
- `SilkMaterial = { kind: 'satin'|'toon'|'neon'|'matte-stripe'|'candy'|'pixel'; base: string; edge: string; stripe?: string; sheen: number; steps?: number }`. Colours are CSS-token names resolved at runtime.
- `shouldUseSilk(env)` returns a boolean.

**Tests:**
- The strip has (segments+1)*2 vertices.
- Normals are unit length.
- Twist rotates the normals by the requested angle over the length.
- uv.x is monotonic.
- Every registered world has a `silk` material whose colours are tokens only.
- The fallback decision covers no WebGL, reduced motion and slow frames.
- The text texture reaches contrast ≥ 4.5:1 for each world's default palette.

### Task 18: Hero ribbon becomes silk
**Files:** `src/components/tab1-current/HangingSignsHero.tsx` and its CSS.

**Behaviour:**
- The physics path from `ribbonPoints` drives `SilkRibbon.setPath`.
- The SVG ribbon stays as the fallback and as the reduced-motion version.
- The selected sign's rect and the ribbon's current path are exposed for the intro handoff (a small module-level registry or `data-` attributes).
- Lite mode, the scroll pause and the offscreen pause all keep working.

**Tests:**
- The fallback path renders the SVG ribbon.
- The handoff registry returns the sign rect and path.

### Task 19: Intro v2 — gift wrap, tug, unwrap into the page
**Files:** `src/components/preloader/*`, `src/lib/intro-layout.ts`, `src/styles/intro.css`.

**Timeline:** follows §3B.3, about 9.5 s. Labels are exported and tested.

**Behaviour:**
- The intro owns its own `SilkRibbon`.
- The wrap path wraps the board twice and ends at the bow. The bow stays per world.
- The unwrap morphs the path into the hero's registered path.
- The board FLIPs into the selected hero sign's rect.
- The root background fades to reveal the page and hands off to the hero ribbon, with the same material and path.
- Guest path: the ribbon drifts behind and the board shrinks into the PIN card.
- The curtain variants are replaced; the counter variants are kept.

**Tests:** extend the layout tests to the new beats. The title and the days line are never covered at the five viewports.

### Task 20: Per-world atmosphere
**Files:** `src/worlds/<id>/atmosphere.tsx`, registered as `WORLD_UI[id].atmosphere`, plus the intro CSS.

**Behaviour:** follows §3B.4.
- Only transform and opacity are animated.
- It is off under reduced motion.
- Colours come from palette tokens.
- It never sits under text.
- It fades into the page background at the handoff.

**Tests:**
- Every world provides an atmosphere.
- No fixed hex values.

### Task 21: Final fix wave
Covers every ledger item marked `minor (deferred → final fix wave)` and every checkpoint observation:
- the Illustration sign flourish (eyelets, non-scaling stroke)
- the Anime card shadow being clipped
- the Lollipop disabled and press shadows, and the polka rings
- anything the Task 17–20 reviews defer
