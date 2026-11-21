# Gothic World Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Execution:** Codex (`gpt-6.2-sol`, effort `xhigh`) is the lead engineer and implements each task. Claude orchestrates and art-directs: it writes the brief, reviews the diff and the screenshots, runs verification, and commits.
>
> **Codex never:**
> - commits, pushes, resets, checks out or stashes;
> - runs `npm run build`, or a Next server on the shared `.next`. For a running app it uses an isolated `distDir` server on port 3001, as in `.superpowers/sdd/2026-11-19-world-intros/wi-dev.cjs` (copy it into `.superpowers/sdd/2026-11-21-gothic-world/` as `gw-dev.cjs` with its own distDir).
>
> It leaves its work uncommitted for review.

**Goal:** Ship the seventh world, **Gothic · Hoa hồng và gai**, in a faceless black-and-white ink world across every screen, with its own motion, sound, art and intro, exactly as approved in mock v2.

**Architecture:**
- **Approach A** (spec §10), as the anime world was built:
  - a world pack under `src/worlds/gothic/`, registered at the scaffold's markers;
  - one `useArtStyle() === 'gothic'` branch at each place where anime already branches;
  - all gothic-only parts under `src/components/gothic/`;
  - every CSS rule scoped to `:root[data-art-style='gothic']`.
- **The mock is the reference implementation.** `docs/superpowers/mocks/2026-11-20-gothic-v2/gothic.js` and `gothic.css` already hold working code for:
  - the thorn geometry and the rose states;
  - bloom, wither and revive;
  - the lantern, the petals canvas, the sign spring, the undo wick;
  - the book, the hug vine, the PIN gate and the intro;
  - the full sound engine.

  Port it to TypeScript and React. Do not reinvent it.

**Tech stack:** Next.js 15 App Router, React 19, TypeScript, GSAP 3 (already a dependency), Web Audio, and Vitest 2 in the **node** environment: static render with `renderToStaticMarkup`, plus the DOM and timer fakes used by `tests/intro-component.test.ts` and `tests/hearts-motion.test.ts`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-20-gothic-world-design.md`. Read §3–§12 before any task.

**References:**
- **Mock v2:** `docs/superpowers/mocks/2026-11-20-gothic-v2/`. It is published at https://claude.ai/artifact/CaAn8njMZNN5tJio2gqCVw.
  - To run it locally, serve the repo root (`python -m http.server 4100 --bind 127.0.0.1`) and open `/docs/superpowers/mocks/2026-11-20-gothic-v2/index.html`.
  - `tong-quan.jpg` is the overview of 8 screens.
- **Approved art:**
  - 12 mascots in `docs/superpowers/art/gothic-mascots-v3/*.webp` (1024²);
  - 7 scenes in `docs/superpowers/art/gothic-scenes/*.webp`;
  - 10 sounds in the mock's `sounds/` folder, with `CREDITS.md`.
- **Art briefs:** `docs/superpowers/art/gothic-mascots-brief.md` (v3) and `gothic-scenes-brief.md`.

## Global Constraints

- **Release:** no push and no release until Jue says so (spec §13).
- **World id:** `gothic`, label `Gothic`, palette label `Mực & hoa hồng`. No database migration: `art_style` already accepts `^[a-z][a-z0-9-]{1,31}$`.
- **Colours** (spec §4):
  - background `#000`, shade `#0F0F0F`;
  - text `#F2F2F2` (main), `#BDBDBD` (secondary), `#9C9C9C` (muted);
  - corner radius 0, no blurred drop shadows.
- **One spot colour,** `paletteScope: 'accent'`, used only at four places: the live stage, the selected tab, the primary button, and the heart. Every accent preset reads ≥ 3:1 on `#000` and on `#0F0F0F`. A darker custom accent is lifted until it reads ≥ 3:1, with a one-line note in the Theme tab.
- **Fonts** (spec §4.1), all with Vietnamese glyphs, loaded with `next/font` as `--ff-*` variables, and added to `VI_FONTS`:

  | Font | Weight | Role |
  |---|---|---|
  | Grenze Gotisch | 800 | titles and big banners |
  | Imperial Script | 400 | the couple's names |
  | Grenze | 700 | stage names |
  | Spectral SC | 600 | times, labels, Roman numerals, tab bar |
  | Spectral | 400 regular and italic | body, places, lore |

  Grenze Gotisch is never used for Roman numerals or for text under 20 px.
- **Motion** (spec §7):
  - in: `cubic-bezier(0.16, 1, 0.3, 1)`; out: `cubic-bezier(0.7, 0, 0.84, 0)`;
  - tiers: 100–160 ms, 200–350 ms, 600–1400 ms;
  - nothing repeated daily (tab switch, tick, scroll, sheet) exceeds 350 ms;
  - no bounce or elastic easing.
- **Reduced motion** (`prefers-reduced-motion`): no spatial motion, petals or grain; the lantern stands still; every effect ends in its final state at once; the banner shows as a still toast. Sound does not depend on reduced motion.
- **Hover:** every hover effect has a press-and-hold twin. Mouse-only rules sit inside `@media (hover: hover) and (pointer: fine)`. Android vibrates on tick, bloom, hug and wrong PIN.
- **Rendering only:** gothic changes how things look, never who sees what. Secret dates, tab filtering and scrapbook page content behave exactly as in the other worlds (spec §3.7, §3.9).
- **Art:**
  - faceless, strictly neutral pixels;
  - mascots are 640² WebP whose edges are feathered to transparent (spec §8);
  - scenes live in `public/worlds/gothic/`;
  - sounds live in `public/sounds/gothic/` with `CREDITS.md`.
- **Forbidden motifs** in any new SVG: crosses (including crossed lines), runes, halos, religious symbols, skulls. Only roses and thorns are used as ornament.
- **Sound:**
  - "Âm thanh" is on by default; "Nhạc nền" is off by default; both are stored per device;
  - nothing plays before the first gesture;
  - `navigator.audioSession.type = 'ambient'` where it exists;
  - everything stops while the tab is hidden.
- **Tests:** `npx vitest run --maxWorkers=2 --minWorkers=1` and `npx tsc --noEmit` stay green after every task.

## Review Focus

1. **The app reopened late, or reloaded.** A stage bloom, a secret unwrap or a moment banner runs at most once per item per device. Nothing queues or replays. With `localStorage` unavailable (private mode), nothing throws; the effect plays without being remembered. *Test: Task 6 `gothic-once` with a throwing storage, and Task 7's late-open table.*
2. **Long Vietnamese titles and names at 375 px.** In Imperial Script, Grenze and Spectral SC, they wrap without horizontal overflow or clipped diacritics. *Test: Task 13 capture at 375×812, with a 60-character title and the names "Nguyễn Thị Minh Thư & Trần Đức Duy".*
3. **A near-black custom accent** (`#1A0000`) is lifted to ≥ 3:1 on both surfaces; a near-white one (`#FFF0F0`) passes unchanged. *Test: Task 1.*
4. **Audio that cannot start:** no `AudioContext` (old browsers), autoplay blocked, or the tab hidden mid-music. No errors; music resumes when the tab returns; turning sound off stops the wick loop. *Test: Task 5 with a fake context.*
5. **Dates without stages, and secret dates for the creator versus the partner.** In every gothic tab, a date with zero stages renders its brief. A locked secret hides its name only from the non-creator before `revealAt`. *Test: Tasks 9 and 10 render parity against the default world.*

---

### Task 1: Register the world (pack, tokens, fonts, accents)

**Files:**
- Create (with `npm run world:new -- gothic`, then edit): `src/worlds/gothic/world.ts`, `skin.css`, `ui.tsx`, `icons.tsx`
- Modify:
  - `src/app/fonts.ts`
  - `src/worlds/fonts-vi.ts`
  - `src/types/domain.ts`, but only if `ArtStyle` is a closed union (check first)
  - `tests/world-packs.test.ts`: add a `gothic` entry to `EXPECTED_INTRO_SIGNATURES`
- Test: `tests/gothic-world.test.ts`

**Interfaces:**
- Produces:
  - `gothicWorld: WorldPack`, exported from `src/worlds/gothic/world.ts`;
  - the next/font variables `--ff-grenze-gotisch`, `--ff-grenze`, `--ff-imperial-script`, `--ff-spectral`, `--ff-spectral-sc`.

- [ ] **Step 1: Write the failing test** `tests/gothic-world.test.ts`

```ts
it('registers gothic as the seventh world', () => {
  expect(isRegisteredWorld('gothic')).toBe(true);
  expect(WORLD_PACKS.map((w) => w.id)[6]).toBe('gothic');
  expect(validateThemePatch({ artStyle: 'gothic' }, legacyTheme).ok).toBe(true);
});
it('uses the spec colours and fonts', () => {
  const v = getArtWorld('gothic').vars;
  expect([v['--bg'], v['--card'], v['--ink'], v['--muted']]).toEqual(['#000000', '#0F0F0F', '#F2F2F2', '#BDBDBD']);
  expect(getWorldPack('gothic').fonts).toEqual({ display: 'Grenze Gotisch', body: 'Spectral' });
  for (const f of ['Grenze Gotisch', 'Grenze', 'Imperial Script', 'Spectral', 'Spectral SC']) expect(VI_FONTS.has(f), f).toBe(true);
});
it('keeps every spot colour readable on black and shade', () => {
  for (const preset of ['warm_sun', 'romantic_rose', 'midnight_cocktail', 'ocean_breeze'] as const) {
    const vars = resolveThemeVariables({ ...legacyTheme, artStyle: 'gothic', palettePreset: preset });
    expect(contrastRatio(vars['--hot'], '#000000'), preset).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(vars['--hot'], '#0F0F0F'), preset).toBeGreaterThanOrEqual(3);
  }
});
it('lifts a near-black custom spot and keeps a light one', () => {
  const dark = resolveThemeVariables({ ...legacyTheme, artStyle: 'gothic', palettePreset: 'custom', customVars: { '--hot': '#1A0000' } });
  expect(contrastRatio(dark['--hot'], '#0F0F0F')).toBeGreaterThanOrEqual(3);
  const light = resolveThemeVariables({ ...legacyTheme, artStyle: 'gothic', palettePreset: 'custom', customVars: { '--hot': '#FFF0F0' } });
  expect(light['--hot']).toBe('#FFF0F0');
});
it('sets radius 0 and no blurred shadows', () => {
  const v = getArtWorld('gothic').vars;
  for (const key of ARTWORLD_TOKEN_KEYS.filter((k) => k.includes('radius'))) expect(v[key], key).toBe('0');
  for (const key of ['--shadow-sm', '--shadow-md', '--shadow-lg'] as const) expect(v[key]).toBe('none');
});
```

- [ ] **Step 2: Run it.** `npx vitest run tests/gothic-world.test.ts`. Expected: FAIL (`gothic` is not registered).

- [ ] **Step 3: Implement.** Run `npm run world:new -- gothic`, then fill `gothicWorld`:
  - **Identity:** `id: 'gothic'`, `label: 'Gothic'`, `paletteLabel: 'Mực & hoa hồng'`, `description: 'Minthư × Jue, mực đen trắng, hoa hồng và gai.'`, `fontPair: 'editorial'`.
  - **`paletteScope: 'accent'`** with these presets:
    - `warm_sun`: Đỏ máu `#CC4E63`;
    - `romantic_rose`: Hồng tro `#E08FA8`;
    - `midnight_cocktail`: Tím đêm `#A58BE0`;
    - `ocean_breeze`: Vàng đồng `#C9A15A`.
  - **`colors`:**
    - `--bg #000000`, `--card #0F0F0F`, `--ink #F2F2F2`, `--muted #BDBDBD`;
    - `--sun #0F0F0F`, `--hot #CC4E63`, `--violet #F2F2F2`, `--earth #9C9C9C`, `--water #BDBDBD`;
    - `--border #F2F2F2`, `--danger #CC4E63`, `--danger-ink #FF8A84`.
  - **`tokens`:**
    - every radius `0`;
    - `--shadow-*` `none`;
    - the motion eases from Global Constraints;
    - `--font-display: var(--ff-grenze-gotisch), 'Grenze Gotisch', serif`;
    - `--font-sans: var(--ff-spectral), 'Spectral', serif`;
    - `--font-hand: var(--ff-imperial-script), 'Imperial Script', cursive`.
  - **Intro and mascots:** `introScript: 'scene'`, `mascots: 'pack'`, `mascotSize: 640`.
  - **`intro` signature:** `{ board: 'drop', enter: 'step', toss: 'step', run: 'glide', particle: 'petal', overshoot: 0, squash: 0, steps: 0 }`.
  - **`silk`:** the builder's choice (spec §14), a black satin ribbon with a white edge.

  The shared `resolveThemeVariables` accent lift already mixes toward `--ink` (white here), so a dark spot brightens. No change to `theme.ts` is needed unless the light-accent test fails. If it fails, fix it there and note it as a Ruling.

- [ ] **Step 4: Run the full suite and `npx tsc --noEmit`.** Expected: PASS. This includes the existing scope test in `world-packs.test.ts`, which checks that every `skin.css` selector starts with the world's root.

- [ ] **Step 5: Commit** (Claude): `feat(gothic): register the gothic world pack, fonts and spot colours`.

---

### Task 2: Install the approved art and sounds

**Files:**
- Create:
  - `scripts/prepare-gothic-art.mjs`
  - `public/chars/worlds/gothic/{12 keys}.webp` and `assets.json`
  - `public/worlds/gothic/{home,journey,vibe-food,vibe-move,vibe-main,vibe-chill,vibe-surprise}.webp`
  - `public/sounds/gothic/*.mp3` and `CREDITS.md`, copied from the mock's `sounds/`
- Modify:
  - `src/worlds/types.ts`: add `mascotAlts?: Partial<Record<ArtKey, string>>` to `WorldPack`
  - `src/worlds/art-worlds.ts`: `defineWorld` uses `pack.mascotAlts?.[key]` before its current replacement logic
  - `src/worlds/gothic/world.ts`: add `mascotAlts`
- Test: `tests/gothic-art.test.ts`

**Interfaces:**
- Consumes: `gothicWorld` (Task 1); `checkArt` from `scripts/verify-art.mjs`.
- Produces:
  - asset URLs `/chars/worlds/gothic/<key>.webp`, `/worlds/gothic/<name>.webp` and `/sounds/gothic/<name>.mp3`;
  - `GOTHIC_SCENES = { home, journey, vibe: Record<StageVibe, string> }`, exported from `src/worlds/gothic/world.ts`, with these URLs.

- [ ] **Step 1: Write the failing test.**

```ts
const KEYS = ['greet','hug','love','shy','sulk','selfie','cheers','adventure','girl','boy','girlFace','boyFace'];
it.each(KEYS)('%s is 640², transparent at every edge, and neutral', async (key) => {
  const file = `public/chars/worlds/gothic/${key}.webp`;
  expect(await checkArt(file)).toMatchObject({ ok: true, width: 640, height: 640 });
  const { data } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0) expect(Math.max(data[i], data[i+1], data[i+2]) - Math.min(data[i], data[i+1], data[i+2])).toBeLessThanOrEqual(2);
});
it('describes the new poses by name', () => {
  expect(resolveArtAsset('gothic', 'shy').alt).toMatch(/mặt nạ/);
  expect(resolveArtAsset('gothic', 'sulk').alt).toMatch(/chiếc ô/);
  expect(resolveArtAsset('gothic', 'hug').alt).toContain('Minthư');
  expect(resolveArtAsset('pixel', 'hug').alt).toBe('Cặp đôi ôm nhau bay lơ lửng · Pixel'); // untouched
});
it('ships every scene painting and credits every sound', () => {
  for (const url of [GOTHIC_SCENES.home, GOTHIC_SCENES.journey, ...Object.values(GOTHIC_SCENES.vibe)]) expect(existsSync(`public${url}`), url).toBe(true);
  const credits = readFileSync('public/sounds/gothic/CREDITS.md', 'utf8');
  for (const mp3 of readdirSync('public/sounds/gothic').filter((f) => f.endsWith('.mp3'))) expect(credits, mp3).toContain(`\`${mp3}\``);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL (the files are missing).

- [ ] **Step 3: Implement `scripts/prepare-gothic-art.mjs [srcDir=docs/superpowers/art/gothic-mascots-v3]`.** For each key:
  - resize to 640²;
  - multiply alpha by a feather that ramps from 0 at the image border to 1 at 7% inset (`smoothstep`), so the corners and all four edges become alpha 0 and the black ground melts into the app's black (spec §8, ruling 1);
  - write WebP (q 88, alphaQuality 100);
  - run `checkArt`;
  - write `assets.json` as `{ style: 'gothic', source, assets: [{ art, width, height, bytes }] }`.

  Then:
  - copy the 7 scene WebPs and the sounds folder;
  - add the 12 `mascotAlts`, all in Vietnamese and naming Minthư and Jue, from the pose table in the mascot brief. For example, `shy`: "Minthư che mặt bằng mặt nạ dạ hội, Jue đứng sát sau lưng".

- [ ] **Step 4: Run the full suite.** `world-art-edges.test.ts` now also checks gothic `girl` and `boy`. Expected: PASS.

- [ ] **Step 5: Commit** (Claude): `feat(gothic): install the faceless mascots, scene paintings and CC0 sounds`.

---

### Task 3: Thorns, roses, icons and frames (and the intro scene, moved up from Task 12)

> **Execution ruling (21/11):** registering `gothic` in Task 1 makes two existing suites demand its parts at once:
> - `world-packs` wants 12 mascots on disk;
> - `intro-scenes` wants a scene loader for every `introScript: 'scene'` world.
>
> So Tasks 1–3 commit together as the first green checkpoint, and the **intro scene part of Task 12 is done here**, since it uses this task's thorn geometry. Its spec, test and implementation are the ones written under Task 12.

**Files:**
- Create:
  - `src/components/gothic/thorns.ts`
  - `src/components/gothic/Rose.tsx`
  - `src/worlds/gothic/frame.tsx`
- Modify: `src/worlds/gothic/icons.tsx`, `src/worlds/gothic/ui.tsx`
- Test: `tests/gothic-ornament.test.ts`

**Interfaces:**
- Produces, ported from the mock's `gothic.js`:

  ```ts
  export type Pt = [number, number]; export type Shape = (t: number) => Pt;
  export function thornPath(shape: Shape, o: { steps: number; every: number; len: number; start?: number }): string; // ONE continuous path ("M" once), spikes drawn as "L tip L p"
  export const wave: (a: Pt, b: Pt, amp: number, cycles: number, phase?: number) => Shape;
  export const arch: (cx: number, by: number, w: number, h: number) => Shape;
  export const circ: (cx: number, cy: number, r: number) => Shape;
  export const coil: (cx: number, cy: number, r: number, turns: number, rise: number) => Shape;
  export const quad: (a: Pt, c: Pt, b: Pt) => Shape;
  export const rectLoop: (w: number, h: number, inset: number) => Shape;
  export type RoseState = 'bud' | 'bud-lit' | 'open' | 'now' | 'black';
  export function Rose(props: { state: RoseState; stem?: boolean; className?: string }): JSX.Element; // svg.rose[data-state] with .r-glow .stem .r-bud .r-open(.ring-o 5 petals, .ring-m 3, .ring-i, .r-core)
  ```

- [ ] **Step 1: Write the failing test.**

```ts
it('draws thorns as one continuous path', () => {
  const d = thornPath(circ(0, 0, 19), { steps: 48, every: 4, len: 3.4, start: 2 });
  expect(d.match(/M/g)).toHaveLength(1);
});
it('gives gothic all 25 icons in a 1.25 px round line, and both frames', () => {
  expect(missingIcons('gothic')).toEqual([]);
  for (const name of ICON_NAMES) {
    const el = WORLD_UI.gothic.icons![name]!();
    expect(el.props.strokeWidth, name).toBe(1.25);
    expect(el.props.strokeLinecap, name).toBe('round');
  }
  expect(WORLD_UI.gothic.frames?.sign && WORLD_UI.gothic.frames?.['sheet-head']).toBeTruthy();
});
it('renders each rose state', () => {
  for (const s of ['bud', 'bud-lit', 'open', 'now', 'black'] as const)
    expect(renderToStaticMarkup(<Rose state={s} />)).toContain(`data-state="${s}"`);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement** by porting `thornPath`, the shape functions, `roseInner`, `frameMarkup` (the corner thorns of the sign) and the 25 icons, from the mock and its tab-bar SVGs. The sheet-head frame is a 1 px rule that fades at both ends, with a small rose at its centre.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): thorn geometry, rose, 25 line icons and frames`.

---

### Task 4: Motion library

**Files:**
- Create: `src/components/gothic/motion.ts`
- Test: `tests/gothic-motion.test.ts`

**Interfaces:**
- Consumes: `Rose` markup classes (Task 3), and `gsap`.
- Produces:

  ```ts
  export const EASE_IN = 'cubic-bezier(0.16,1,0.3,1)', EASE_OUT = 'cubic-bezier(0.7,0,0.84,0)';
  export function reducedMotion(): boolean;               // matchMedia + html.rm, false on the server
  export function drawIn(path: SVGPathElement, sec?: number, delaySec?: number): Promise<void>;
  export function drawOut(path: SVGPathElement, sec?: number): Promise<void>;
  export function bloom(rose: SVGElement, to?: 'open' | 'now'): Promise<void>; // ~900 ms layered petals
  export function wither(rose: SVGElement): Promise<void>;  // 450 ms
  export function revive(rose: SVGElement): Promise<void>;
  export function inkIn(el: Element, sec?: number): Promise<void>; // blur 6px → 0 + fade
  export function petalBurst(x: number, y: number, o?: { n?: number; heart?: boolean; power?: number }): Promise<void>;
  export function vineBetween(from: Element, to: Element): Promise<void>; // thorn vine + bloom at the end, petals along it
  export function buzz(pattern: number | number[]): void;  // navigator.vibrate if present
  ```

- [ ] **Step 1: Write the failing test.** Use a fake element `{ dataset: {}, style: {}, setAttribute(){}, getTotalLength: () => 100, querySelectorAll: () => [] }` and stub `matchMedia` to return `matches: true`.

```ts
it('ends every effect in its final state at once when motion is reduced', async () => {
  const rose = fakeSvg({ state: 'bud' });
  await bloom(rose as never, 'open');
  expect(rose.dataset.state).toBe('open');
  const path = fakePath();
  await drawIn(path as never, 1);
  expect(path.style.strokeDashoffset).toBe('0');
  await expect(petalBurst(10, 10)).resolves.toBeUndefined(); // no particles, no timers
});
it('uses the spec curves', () => { expect(EASE_IN).toBe('cubic-bezier(0.16,1,0.3,1)'); expect(EASE_OUT).toBe('cubic-bezier(0.7,0,0.84,0)'); });
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement** by porting `prime`, `drawIn`, `drawOut`, `bloom`, `wither`, `revive` and `petalBurst` from the mock.
  - Use `transformOrigin: '50% 50%', smoothOrigin: false` everywhere: `svgOrigin` left translation residue in the mock.
  - Every function resolves its promise when its timeline completes. Under `reducedMotion()` it `gsap.set`s the final state and resolves immediately.
  - The `petalBurst` layer is a fixed `#gothic-burst` element created on first use.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): motion library ported from mock v2`.

---

### Task 5: Sound engine and preferences

**Files:**
- Create: `src/components/gothic/sound.ts`
- Test: `tests/gothic-sound.test.ts`

**Interfaces:**
- Produces:

  ```ts
  export type GothicSoundEvent = 'pinKey' | 'pinOk' | 'pinBad' | 'error' | 'banner' | 'bloom' | 'reveal' | 'del' | 'snuff' | 'undo' | 'create'
    | 'bookOpen' | 'page' | 'press' | 'creak' | 'leaves' | 'dbl' | 'hug' | 'poke' | 'petal' | 'tab' | 'cloth' | 'tick' | 'swatch' | 'intro';
  export interface SoundPrefs { sound: boolean; music: boolean }
  export function readSoundPrefs(): SoundPrefs;            // localStorage 'gothic-sound-prefs'; default { sound: true, music: false }; never throws
  export function writeSoundPrefs(p: SoundPrefs): void;     // never throws
  export const gothicSound: {
    play(e: GothicSoundEvent, ...args: number[]): { stop(at?: number): void } | null;
    setEnabled(on: boolean): void; setMusic(on: boolean): void; unlock(): void; // unlock on first gesture
  };
  ```

- [ ] **Step 1: Write the failing test.** Use a fake `AudioContext` class that counts constructions and node creations, plus a fake `document` with `hidden` and `visibilitychange` listeners.

```ts
it('stays silent and builds no audio graph while sound is off', () => {
  writeSoundPrefs({ sound: false, music: false }); gothicSound.setEnabled(false);
  expect(gothicSound.play('bloom')).toBeNull();
  expect(FakeAudioContext.instances).toBe(0);
});
it('defaults to sound on and music off, and survives a throwing storage', () => {
  storage.throwing = true; expect(readSoundPrefs()).toEqual({ sound: true, music: false });
});
it('suspends while hidden and resumes when visible again', () => {
  gothicSound.setEnabled(true); gothicSound.unlock(); gothicSound.setMusic(true);
  fakeDoc.setHidden(true); expect(ctx().state).toBe('suspended');
  fakeDoc.setHidden(false); expect(ctx().state).toBe('running');
});
it('does nothing, without throwing, where AudioContext is missing', () => {
  delete (globalThis as any).AudioContext; expect(() => gothicSound.play('pinKey', 0)).not.toThrow();
});
it('stops the wick loop when sound is turned off', () => {
  const wick = gothicSound.play('del'); gothicSound.setEnabled(false); expect(FakeAudioContext.last.stoppedSources).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement** by porting the mock's `Sound` object exactly:
  - `NOTE`, `box`, `bell`, `hall`, `noise`, `grains`, `thud`, the `fake` stand-ins, `foley` with `FOLEY_GAIN`, every `ev` handler, `startMusic` and `stopMusic`;
  - the 60 ms repeat guard and the `DynamicsCompressor`;
  - foley loads lazily from `/sounds/gothic/<name>.mp3`, only after `unlock()` and while enabled.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): music-box sound engine with CC0 foley and device preferences`.

---

### Task 6: Lore, Roman numerals and once-per-device

**Files:**
- Create: `src/lib/gothic-lore.ts`, `src/components/gothic/once.ts`
- Test: `tests/gothic-lore.test.ts`

**Interfaces:**
- Produces:

  ```ts
  export const STAGE_LORE: Record<StageVibe, readonly string[]>; // ≥ 6 lines each, in the voice of mock C (e.g. "Gai nào cũng không giữ nổi bước chân người đến đón.")
  export const CHAPTER_LORE: readonly string[];              // ≥ 8
  export function stageLore(stage: DateStage): string;      // stage note (trimmed, non-empty) wins; else seeded by stage.id
  export function chapterLore(date: DatePlan): string;      // seeded by date.id
  export function toRoman(n: number): string;               // 1..3999
  export function roseCount(total: number, bloomed: number): string; // "Năm đoá hồng. Hai đoá đã nở."
  export function hasRun(key: string): boolean; export function markRun(key: string): void; // localStorage 'gothic-once', never throw
  ```

- [ ] **Step 1: Write the failing test.**

```ts
it('has at least six lore lines per stage vibe', () => { for (const v of ['food','move','main','chill','surprise'] as const) expect(STAGE_LORE[v].length).toBeGreaterThanOrEqual(6); });
it('is stable per stage and lets the note win', () => {
  const s = stage({ id: 's1', vibe: 'food' });
  expect(stageLore(s)).toBe(stageLore({ ...s }));
  expect(stageLore({ ...s, note: '  Nhớ mang ô  ' })).toBe('Nhớ mang ô');
});
it('writes Roman numerals and rose counts', () => {
  expect(toRoman(23)).toBe('XXIII'); expect(toRoman(4)).toBe('IV');
  expect(roseCount(5, 2)).toBe('Năm đoá hồng. Hai đoá đã nở.');
  expect(roseCount(1, 0)).toBe('Một đoá hồng.');
});
it('remembers once-per-device and never throws without storage', () => {
  markRun('bloom:s1'); expect(hasRun('bloom:s1')).toBe(true);
  storage.throwing = true; expect(() => markRun('x')).not.toThrow(); expect(hasRun('x')).toBe(false);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement.**
  - Seeding is a stable string hash, modulo the list length.
  - Number words run from one to twenty: "Một, Hai, Ba, Bốn, Năm, Sáu, Bảy, Tám, Chín, Mười, …". Above twenty, use digits.
  - The stage note field is the one `LiveTimeline` already shows today. Use the same field.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): seeded lore lines, Roman numerals, once-per-device`.

---

### Task 7: Big-moment banners (spec §6)

**Files:**
- Create: `src/lib/gothic-moments.ts`, `src/components/gothic/GothicBanner.tsx`
- Test: `tests/gothic-moments.test.ts`

**Interfaces:**
- Consumes: `hasRun` and `markRun` (Task 6); `gothicSound` (Task 5); `inkIn` (Task 4).
- Produces:

  ```ts
  export interface GothicMoment { key: string; kind: 'start' | 'stage' | 'rated'; main: string; sub: string; atMs: number }
  export function pickMoment(dates: readonly DatePlan[], viewerId: PartnerId, nowMs: number, seen: (key: string) => boolean): GothicMoment | null;
  export function ratedMoment(date: DatePlan, nowMs: number): GothicMoment;
  export function GothicBanner(props: { moment: GothicMoment | null; onDone(): void }): JSX.Element | null; // aria-live="polite", tap to dismiss, hold ~3 s, still toast under reduced motion
  ```

  The copy is fixed by spec §6:

  | Kind | `main` | `sub` |
  |---|---|---|
  | `start` | Lời thề dưới hoa hồng | Hai trái tim cùng một nhịp |
  | `stage` | Một đoá hồng đã nở | the stage name |
  | `rated` | Ký ức đã được ép vào trang sách | the date title |

- [ ] **Step 1: Write the failing test** (table-driven on §6's rules).

```ts
it('shows the start banner while the date is still running, once', () => {
  const d = dateWithStages([['10:00','11:00'], ['11:00','12:00']]);
  expect(pickMoment([d], 'partner_a', at('10:20'), () => false)?.kind).toBe('start');
  expect(pickMoment([d], 'partner_a', at('10:20'), (k) => k.startsWith('start:'))?.kind).not.toBe('start');
  expect(pickMoment([d], 'partner_a', at('12:30'), () => false)).toBeNull(); // date over: skip, never queue
});
it('shows only the most recent stage finished within 30 minutes', () => {
  const d = dateWithStages([['09:00','09:30'], ['09:30','10:00'], ['10:00','12:00']]);
  const m = pickMoment([d], 'partner_a', at('10:10'), (k) => k.startsWith('start:'));
  expect(m).toMatchObject({ kind: 'stage', sub: d.stages![1].title });
  expect(pickMoment([d], 'partner_a', at('10:45'), (k) => k.startsWith('start:'))).toBeNull(); // > 30 min
});
it('prefers the newer event when two coincide, and never hides a secret it should not reveal', () => {
  const secret = dateWithStages([['10:00','11:00']], { visibility: 'secret', creatorId: 'partner_b', revealAt: '2026-12-01T00:00:00+07:00' });
  expect(pickMoment([secret], 'partner_a', at('10:20'), () => false)).toBeNull();
});
it('reads the rated line', () => expect(ratedMoment(date({ title: 'Đi Đà Lạt' }), 0)).toMatchObject({ main: 'Ký ức đã được ép vào trang sách', sub: 'Đi Đà Lạt' }));
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement.**
  - The keys are `start:<dateId>`, `stage:<stageId>` and `rated:<dateId>:<viewer>`.
  - The component marks its key as run when shown and plays `gothicSound.play('banner')`.
  - Port the CSS from the mock's `.banner`.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): souls-style moment banners with once-per-device rules`.

---

### Task 8: App frame (navigation, sheets, fields, buttons, toasts, PIN)

**Files:**
- Modify:
  - `src/components/NavigationShell.tsx`: gothic branch beside the anime one
  - `src/components/AuthPinGate.tsx`: gothic branch
  - `src/components/Sheet.tsx`: only if a class hook is missing; the frame comes from Task 3
  - `src/worlds/gothic/skin.css`: the base layer
- Create: `src/components/gothic/GothicPin.tsx`
- Test: `tests/gothic-frame.test.tsx`

**Interfaces:**
- Consumes: Tasks 3, 4 and 5.
- Produces: the CSS classes `gothic-tabbar`, `gothic-diamond`, `gothic-create` and `gothic-pin`, used by the Task 13 captures.

- [ ] **Step 1: Write the failing test.** Render through `ArtWorldProvider` with `artStyle: 'gothic'`.

```ts
it('draws the gothic tab bar with an accent diamond and the thorn-ringed +', () => {
  const html = render('gothic', <NavigationShell {...navProps} />);
  expect(html).toContain('gothic-tabbar'); expect(html).toContain('gothic-diamond'); expect(html).toContain('gothic-create');
  expect(render('anime', <NavigationShell {...navProps} />)).not.toContain('gothic-tabbar');
});
it('shows four rose buds for the PIN instead of dots', () => {
  const html = render('gothic', <AuthPinGate {...pinProps} />);
  expect(html.match(/class="rose[^"]*" data-state="bud"/g)).toHaveLength(4);
});
it('keeps 44 px targets and a visible focus ring', () => {
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  expect(css).toMatch(/min-height:\s*44px/); expect(css).toMatch(/:focus-visible[^}]*outline:\s*2px solid/);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement**, ported from the mock's markup and CSS. Each part plays its sound with `gothicSound.play`.

  | Part | Behaviour | Sound |
  |---|---|---|
  | Tab bar | Spectral SC labels; the accent diamond slides 300 ms; the icon redraws 260 ms; the view changes with `inkIn` 280 ms | `tab` |
  | "+" | a rose in a slowly turning thorn ring (14 s, hover only); the ring tightens to 0.9 on press | — |
  | Sheet | rises 320 ms; edge rule; title in Grenze Gotisch, inked in from blur | `cloth` |
  | Grain | a very light film grain over the app (mock `.grain`), off under reduced motion | — |
  | Fields | an underline only; it lights left→right on focus, with a bud at its end | — |
  | Primary button | two short rules and an accent diamond | — |
  | Toast and undo bar | a black strip with faded rules | — |
  | Errors | shake once, with a thorn icon and no colour | `error` |
  | PIN | the mock's buds and gate; wrong PIN shakes and closes the buds, with Android vibration | `pinKey`, `pinOk`, `pinBad` |

  Also:
  - any loading state before the board shows the self-drawing thorn vine with buds (mock `showLoader`);
  - unlock audio on the PIN's first key press.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): app frame, sheets, fields, buttons and the rose PIN gate`.

---

### Task 9: Home (`HangingSignsHero`) and the journey (`LiveTimeline`)

**Files:**
- Modify:
  - `src/components/tab1-current/HangingSignsHero.tsx`: gothic branch
  - `src/components/tab1-current/LiveTimeline.tsx`: `if (gothic) return <GothicJourney … />`, next to the anime `MangaDay` branch
  - `src/worlds/gothic/skin.css`
- Create:
  - `src/components/gothic/GothicHero.tsx`: painting, shade, lantern, petals, names, countdown
  - `src/components/gothic/Lantern.tsx`
  - `src/components/gothic/Petals.tsx`
  - `src/components/gothic/GothicJourney.tsx`
- Test: `tests/gothic-home.test.tsx`

**Interfaces:**
- Consumes: `GOTHIC_SCENES` (Task 2); `Rose`, `thornPath` and `wave` (Task 3); `bloom`, `drawIn`, `inkIn` and `petalBurst` (Task 4); `gothicSound` (Task 5); `stageLore`, `toRoman`, `roseCount`, `hasRun` and `markRun` (Task 6); `pickMoment` and `GothicBanner` (Task 7).
- Produces: `GothicJourney(props: LiveTimelineProps)`, rendering the same data as `LiveTimeline`.

- [ ] **Step 1: Write the failing test.**

```ts
it('puts the home painting behind the hanging sign and writes the names and countdown', () => {
  const html = render('gothic', <HangingSignsHero {...heroProps(oneDate)} />);
  expect(html).toContain('/worlds/gothic/home.webp'); expect(html).toContain('world-frame-sign');
  expect(html).toMatch(/Minthư[\s\S]*&amp;[\s\S]*Jue/); expect(html).toMatch(/trước điệu valse đầu tiên/);
});
it('maps stage states to roses and shows the vibe painting only on the live stage', () => {
  const html = render('gothic', <LiveTimeline {...timelineProps(day, at('12:20'))} />);
  expect(html).toContain('data-state="open"'); expect(html).toContain('data-state="now"'); expect(html).toContain('data-state="bud"');
  expect(html.match(/\/worlds\/gothic\/vibe-/g)).toHaveLength(1);
  expect(html).toContain('Hai đứa đang ở đây'); expect(html).toContain('XXIII');
});
it('renders the same dates and secret rules as the default world', () => {
  for (const viewer of ['partner_a', 'partner_b'] as const) {
    const g = render('gothic', <LiveTimeline {...timelineProps(secretDay, at('09:00'), viewer)} />);
    const d = render('illustration', <LiveTimeline {...timelineProps(secretDay, at('09:00'), viewer)} />);
    expect(g.includes(secretDay.title)).toBe(d.includes(secretDay.title));
  }
  expect(render('gothic', <LiveTimeline {...timelineProps(noStagesDay, at('09:00'))} />)).toContain(noStagesDay.title);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement.**

  **The hero:**
  - Keep the sign spring, drag and carousel code paths. In gothic, the strings are two thorn vines (`#vine-l`, `#vine-r` in the mock).
  - A strong drag sheds 1–3 petals; a double tap bursts petals.

    | Gesture | Sound |
    |---|---|
    | strong drag | `creak` |
    | petals shed | `leaves` |
    | double tap | `dbl` |

  - The lantern follows the spec (§7.3):
    - on desktop it follows the cursor (`gsap.quickTo`);
    - on a phone it sits under a held finger, and otherwise drifts with a 14 s loop and a candle flicker;
    - it stops while hidden and stands still under reduced motion.
  - The petals canvas pauses off-screen.
  - "Xem hành trình" scrolls to the journey (spec §3.8).
  - On desktop (≥ 900 px container), the painting is a centred plate 560 px wide (mock `@container app`).

  **The journey:**
  - **Header:** the wreath image, with the Roman day and the weekday inside it.
  - **Title:** "Hành trình hôm nay" and the `roseCount` line.
  - **Rows:** a rose and a branch per stage, as in spec §5.3. The live stage shows its band, the vibe painting `GOTHIC_SCENES.vibe[stage.vibe]`, "Hai đứa đang ở đây" and the remaining time.
  - **Ticks:** a thorn ring with a bud, playing `tick` by index.
  - **First view:** the branch draws ≤ 900 ms.
  - **Completed stage:** it blooms once per device (`hasRun('bloom:' + stage.id)`).
  - **`GothicBanner`** is mounted once, in the gothic hero (the home tab, where the app opens), and shows `pickMoment(heroDates, viewerId, nowMs, hasRun)`.
  - **Secret-locked dates** keep today's brief, with the `shy` mascot.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): home painting with lantern and thorn-hung sign; the rose journey`.

---

### Task 10: Calendar chapters, secret unwrap, delete wick

**Files:**
- Modify:
  - `src/components/tab2-history/CreatedDatesQueue.tsx`: `if (gothic) return <GothicChapters … />`
  - `src/components/UndoDeleteBar.tsx`: gothic branch, the burning wick
  - `skin.css`
- Create: `src/components/gothic/GothicChapters.tsx`
- Test: `tests/gothic-calendar.test.tsx`

**Interfaces:**
- Consumes: Tasks 3–6.
- Produces: `GothicChapters(props: CreatedDatesQueueProps)`.

- [ ] **Step 1: Write the failing test.**

```ts
it('lists exactly the dates the default world lists', () => {
  const ids = (html: string) => [...html.matchAll(/data-date-id="([^"]+)"/g)].map((m) => m[1]);
  expect(ids(render('gothic', <CreatedDatesQueue {...queueProps(mixedDates)} />))).toEqual(ids(render('illustration', <CreatedDatesQueue {...queueProps(mixedDates)} />)));
});
it('coils a black rose round a locked secret and hides its name from the partner only', () => {
  expect(render('gothic', <CreatedDatesQueue {...queueProps([lockedSecret], 'partner_a')} />)).not.toContain(lockedSecret.title);
  expect(render('gothic', <CreatedDatesQueue {...queueProps([lockedSecret], 'partner_b')} />)).toContain(lockedSecret.title); // creator
  expect(render('gothic', <CreatedDatesQueue {...queueProps([lockedSecret], 'partner_a')} />)).toContain('Gai giữ lời hứa thay bạn.');
});
it('writes chapter numerals and lore', () => {
  const html = render('gothic', <CreatedDatesQueue {...queueProps(mixedDates)} />);
  expect(html).toContain('Chương I'); expect(html).toContain(chapterLore(mixedDates[0]));
});
```

If `CreatedDatesQueue` has no stable per-row hook, add `data-date-id` to both branches.

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement** the rows of spec §5.4 and §7.4: a 40 ms stagger for the first 6 rows, and the hover/hold light.

  | Event | Behaviour | Sound |
  |---|---|---|
  | A locked secret is hovered or held | the coil tightens and shakes 2 px | — |
  | A secret is first seen after `revealAt` | it unwraps once per date per device (`hasRun('unwrap:' + id)`, 1.2 s) | `reveal` |
  | Delete | `wither` | `del` |
  | The undo bar counts its 5 minutes | the wick burns down (mock `fuse`) | the wick loop |
  | Undo | `revive` | `undo` |
  | The undo time runs out | the wick goes out | `snuff` |

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): chapter calendar, secret unwrap and the burning undo wick`.

---

### Task 11: Scrapbook, book, rating, and hearts

**Files:**
- Modify:
  - `src/components/tab3-memories/ScrapbookView.tsx` and `scrap/BookViewer.tsx`: gothic cover, gutter and controls only
  - `src/components/tab3-memories/PostDateRatingSheet.tsx`: after `onSubmitted`, in gothic, show `ratedMoment` and press the rose
  - `src/lib/hearts.ts`: in gothic, `burstHearts` calls `petalBurst` (with an accent heart) and `flyHearts` calls `vineBetween`
  - `skin.css`
- Test: `tests/gothic-memories.test.tsx`

**Interfaces:**
- Consumes: Tasks 3–7.

- [ ] **Step 1: Write the failing test.**

```ts
it('draws the black rose-framed cover with the names in script', () => {
  const html = render('gothic', <BookViewer {...bookProps} />);
  expect(html).toContain('gothic-cover'); expect(html).toMatch(/Minthư/);
});
it('keeps every user page exactly as saved', () => {
  const page = pageWith({ paper: '#FFF3C4', ink: '#2B5D8A' });
  expect(render('gothic', <BookViewer {...bookProps} pages={[page]} />)).toContain('#FFF3C4');
});
it('turns hearts into petals in gothic only', async () => {
  setArtStyle('gothic'); await burstHearts(10, 10); expect(petalBurstSpy).toHaveBeenCalled();
  setArtStyle('anime'); await burstHearts(10, 10); expect(petalBurstSpy).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement**, ported from the mock's `Book`. Page content is never restyled.

  | Part | Behaviour | Sound |
  |---|---|---|
  | Cover | tilt ≤ 6°; a sheen on hover or hold | — |
  | Opening | the cover turns and the first page rises from darkness | `bookOpen` |
  | Turning | ink gutter shadow, and a thin white edge on the turning leaf | `page` |
  | Double tap | petals | `dbl` |
  | After a rating | `pressRose`: a rose drops and flattens into the page, then the `rated` banner shows | `press` |

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): pressed-flower book, rating moment, petal hearts`.

---

### Task 12: Our Corner, the Theme tab and the intro

**Files:**
- Modify:
  - `src/components/tab4-corner/OurCornerView.tsx`: gothic branch
  - `src/components/tab5-theme/ThemeStudioView.tsx`: gothic branch
  - `src/components/intro/scenes/index.ts`: add `gothic`
  - `skin.css`
- Create: `src/components/intro/scenes/gothic.ts` and `gothic.css`
- Test: `tests/gothic-corner-theme-intro.test.tsx`

**Interfaces:**
- Consumes: Tasks 2–7; and `IntroScene` and `SceneTrack` from `src/components/intro/scenes/types.ts`.

- [ ] **Step 1: Write the failing test.**

```ts
it('writes the love letter: names in script, counters, the accent heart', () => {
  const html = render('gothic', <OurCornerView {...cornerProps} />);
  expect(html).toContain('gothic-letter'); expect(html).toContain('gothic-beat');
});
it('lists gothic first, offers its four spot colours, and the two sound switches', () => {
  const html = render('gothic', <ThemeStudioView {...themeProps('gothic')} />);
  expect(html.indexOf('data-world="gothic"')).toBeLessThan(html.indexOf('data-world="anime"'));
  for (const label of ['Đỏ máu', 'Hồng tro', 'Tím đêm', 'Vàng đồng', 'Âm thanh', 'Nhạc nền']) expect(html).toContain(label);
});
it('shows the lift note for a dark custom spot', () => {
  expect(render('gothic', <ThemeStudioView {...themeProps('gothic', { palettePreset: 'custom', customVars: { '--hot': '#1A0000' } })} />)).toContain('nâng sáng');
});
it('registers the gothic intro scene with the spec beats', async () => {
  const scene = await loadScene('gothic');
  const starts = scene!.tracks.map((t) => t.at);
  for (const ms of [0, 800, 1600, 2600, 3600]) expect(starts).toContain(ms);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement.**

  **Our Corner**, from the mock's `v-us`:
  - the counters count up over 900 ms with tabular figures;
  - the accent heart beats at 1.2 s and pauses off-screen;
  - **hug:** a thorn vine grows from the sender to the receiver, a rose blooms at its end, and petals ride along (`vineBetween`); sound `hug`;
  - **poke:** a petal spins away; sound `poke`.

  **Theme tab:**
  - the gothic card's preview is a crop of `GOTHIC_SCENES.home`;
  - picking a world draws the thorn frame;
  - swatches have thorn rings; sound `swatch`;
  - the lift note matches the manga one. Its copy: "Màu này hơi tối trên nền đen, nên đã được nâng sáng một chút để vẫn nhìn rõ.";
  - fonts are listed with gothic first;
  - the switches "Âm thanh" (copy: "Hộp nhạc, chuông, tiếng giấy và tiếng nến theo từng thao tác.") and "Nhạc nền" (copy: "Một điệu valse hộp nhạc chơi khẽ.") call `writeSoundPrefs`, `gothicSound.setEnabled` and `gothicSound.setMusic`.

  **Intro** (spec §9, mock `buildScene` and `playIntro`):

  | Time | Beat |
  |---|---|
  | 0–0.8 s | the thorn vine draws |
  | 0.8–1.6 s | it becomes arches |
  | 1.6–2.6 s | roses bloom |
  | 2.6–3.6 s | the couple appears, with petals and the big line "Lời thề dưới hoa hồng" |
  | 3.6–4.2 s | the board lowers |

  - The couple is a radial-masked crop of `GOTHIC_SCENES.home` (the waltz), as approved in mock v2 (ruling 2). Set `poses: ['love']`, so the shared preloader has a mascot to warm.
  - The shared tail is unchanged.
  - `gothicSound.play('intro')` starts with the scene and stops on skip.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat(gothic): love-letter corner, theme studio with sound switches, the rose intro`.

---

### Task 13: Whole-world verification (spec §12)

**Files:**
- Create:
  - `scripts/gothic-capture.mjs`: headless Chromium against the isolated `distDir` server on port 3001
  - `.superpowers/sdd/2026-11-21-gothic-world/` captures, git-ignored
- Test: `tests/gothic-world-sweep.test.ts`

- [ ] **Step 1: Write the sweep test.** No gothic skin rule may reintroduce rounded corners or blurred shadows. (The font rule, no `Grenze Gotisch` on Roman numerals or on text under 20 px, is checked in the Step 2 captures.)

```ts
it('has no rounded corners or blurred shadows in the gothic skin', () => {
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  expect(css).not.toMatch(/border-radius:\s*(?!0[;\s}])/);
  expect(css).not.toMatch(/box-shadow:[^;]*\d+px\s+\d+px\s+[1-9]\d*px/); // blurred drop shadows (glow around the live rose is a filter, not a shadow)
});
```

- [ ] **Step 2: Capture**, at 375×812 and 1440×900:
  - all 5 tabs, every sheet, the PIN gate, the loader;
  - each intro beat (0.4, 1.2, 2.1, 3.1 and 3.9 s);
  - a 60-character title, and the names "Nguyễn Thị Minh Thư & Trần Đức Duy" (Review Focus 2).

  Record each effect of §7 twice, once normally and once with `emulateMedia({ reducedMotion: 'reduce' })`, and review frame by frame.

- [ ] **Step 3: Performance.** Trace a scroll of the home screen and the journey at 375×812 with 4× CPU throttle, with petals, grain, lantern and the breathing rose all on. Expected: no frame over 34 ms.

- [ ] **Step 4: Accessibility and Vietnamese.**
  - Text reaches AA and UI parts 3:1.
  - The focus ring is visible on every control.
  - Reduced motion turns petals and grain off.
  - Every font renders "Hành trình hôm nay · Đỏ máu · Nguyễn Thị Minh Thư" with correct diacritics.

- [ ] **Step 5: Final whole-branch review** by a fresh reviewer, against this plan's Review Focus. Claude fixes Critical and Important findings with a test first, and commits. **No push** (Jue decides the release).

---

## Rulings made in this plan

1. **Mascot alpha.** The approved finals are black vignettes, but `checkArt` requires transparent corners and edges. `prepare-gothic-art.mjs` feathers the border to alpha 0. On the gothic black the picture looks unchanged; on other worlds' Theme cards it reads as a soft-edged dark vignette.
2. **Intro couple.** Spec §9 named the `hug` pose as "the waltz". The approved v3 `hug` is now the cloak embrace. The intro therefore uses the home painting's waltz crop, exactly as mock v2 does, and the spec's §9 is updated to match.
3. **Mascot alt text** comes from a new optional `WorldPack.mascotAlts`, so gothic can name the couple and describe its new poses. The other worlds are untouched.
4. **No new test dependency.** Motion and sound are tested in the node environment with fakes, as the existing heart and intro tests do.
5. **No separate desktop painting.** The centred portrait plate works, as decided in spec §8.
