# World Intros Implementation Plan

> **Execution:** Codex (`gpt-6.2-sol`, effort `xhigh`) is the lead engineer and implements each task. Claude orchestrates and art-directs: it writes the brief, reviews the diff and the screenshots, runs verification, and commits.
>
> Codex never commits, pushes, resets, checks out or stashes. It never runs `npm run build` or a Next server on the shared `.next`. For a running app it uses an isolated `distDir` server, as in `.superpowers/sdd/2026-11-18-manga-page/f3b-dev.cjs`, on port 3001. It leaves its work uncommitted for review.

**Goal:** Give Pixel, Cyberpunk, Retro 80s, Lollipop and Illustration their own 4.2 s intro scene from the approved mock, ending in Anime's shared flight and ribbon tail.

**Architecture:**
- Each scene is a module under `src/components/intro/scenes/`, imported lazily. It exports an `IntroScene`:
  - a static HTML template, mounted into a 390 × 844 canvas;
  - the WAAPI tracks, ported from the mock's `track()` calls;
  - the arrival tracks of the real intro board.
- `Intro.tsx` loads the active world's scene, mounts it and plays its tracks through `runAct`. At 4.2 s it hands off to the shared tail, which stays unchanged: flight, reveal at 4.37 s, ribbon at 5.9 s.
- The old shared act is deleted: board pop, title, hop-in, toss, particles, fx.

**Tech stack:** Next.js 15 App Router, React 19, TypeScript, WAAPI, and Vitest 2 in a node environment with the hook/DOM fakes of `tests/intro-component.test.ts`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-19-world-intros-design.md`.

**Motion reference:** `docs/superpowers/mocks/2026-11-19-world-intros/index.html` and its `frames-<world>.jpg` contact sheets.
- To view it, serve the repo root on `http://localhost:4100` (`python -m http.server 4100 --bind 127.0.0.1`) and open `/docs/superpowers/mocks/2026-11-19-world-intros/index.html`.
- Port these from the mock: `<world>Scene()` (markup), `<world>Motion(track)` (tracks), the helpers `svg`, `at`, `mascot`, `atTime`, `CUT`, `STEP`, `OUT`, `SOFT`, and each world's CSS block.
- Do **not** port these. They are mock-only stand-ins (spec §2):
  - `board()`, `ribbon()`, `plaqueArt` and `sharedTail()`;
  - the phone frame, tabs and beat caption;
  - the inlined base64 fonts.

## Global Constraints

**Timing**
- Each scene act runs 0–4200 ms. Every scene track and every board track ends at ≤ 4200 ms.
- Board tracks start at 3600 ms for Pixel, Cyberpunk and Lollipop, 3740 ms for Retro and 3910 ms for Illustration.
- `INTRO_BEATS = { land: 4.2, ribbon: 5.9 }` for both scripts. The intro lasts:

  | | Phone | Desktop |
  |---|---|---|
  | With ribbon | 6.9 s | 7.5 s |
  | Guest, no ribbon | 5.45 s | 5.15 s |

  `onReveal` fires at 4.37 s.

**Layout**
- Canvas is 390 × 844, fitted with `scale = min(vw / 390, vh / 844)` and centred. The world's background fills the whole viewport around it.
- Board slot, in canvas units: `{ x: 37, y: 320, w: 316, h: 170 }`. Pixel: `{ x: 37, y: 219, w: 316, h: 170 }`. This is the mock's `.board` box minus its 32 px ribbon strip.
- The board is the real intro board: world sign frame, pill, "Our Date Board", note. It is centred on the slot at slot width and keeps its own aspect.

**Art**
- Only mascots are images, taken from `resolveArtAsset(world, pose)`. No new image or font files.
- Fonts come from `var(--font-display)` and `var(--font-sans)`.
- **Animated properties:** `transform`, `opacity`, `clip-path`, plus `stroke-dashoffset` for Illustration's pencil line. Nothing that triggers layout. Pixel uses only `steps(...)` easings.
- **Colours:** drop the mock's per-world custom-property block (`.pixel{--bg…}` etc.).
  - Where a mock value equals the app world's token of the same name (case-insensitive), use the token: `--bg`, `--card`, `--ink`, `--sun`, `--hot`, `--violet`, `--earth`, `--water`, `--border`.
  - Where it differs (e.g. Pixel's mock `--bg: #080a07` night screen), keep it as a scene-local custom property with the scene prefix, e.g. `--px-night`.
  - Literal colours live only in `scenes/<world>.css` and the scene template. `src/styles/intro.css` stays free of hex literals.
- **Copy** is verbatim from the mock and spec §3, including "PRESS START", "STAGE CLEAR", "&gt; boot dateboard.sys", "MATCH 100% · SIGNAL LOCKED", "PLAY ▶", "◀◀ REW", "FF ▶▶", "SIDE A", "MIX", "Chuyện / hai đứa" and "Một ngày / của hai đứa". The strings "Máy kẹo" and "Sách tranh" appear nowhere.
- Scene DOM is `aria-hidden`. Its text is decoration.

**Unchanged behaviour**
- The intro plays once per session.
- Tap, Escape, Enter or Space skips it. A resize or a hidden tab ends it.
- `prefers-reduced-motion` means no intro at all.
- Focus is restored, scroll is locked while it plays, and the `hero-handoff` lease works as today.
- The Anime manga intro is untouched.

**Tests**
- TDD: write the test, watch it fail, then implement.
- At the end of every task, `npx vitest run --maxWorkers=2 --minWorkers=1` and `npx tsc --noEmit` are green.

## Review Focus

1. **Viewports far from 390:844** (320 × 568, landscape 844 × 390, 1440 × 900, 2560 × 1080). The whole canvas fits, nothing is cropped, the bleed covers the screen, and the board leaves exactly from its slot with no jump at 4.2 s. *Pinned in:* Task 1 (fit and offset cases) and Task 8 (captures).
2. **A skip while the scene chunk is still loading, then the chunk arrives.** Nothing is mounted into a dead intro, no timer is left behind, and `onComplete` runs once. *Pinned in:* Task 3.
3. **Replay in the same session**, with the chunk already cached. The scene plays again from 0 into a fresh canvas and is mounted once. *Pinned in:* Task 3.
4. **The hero sign registers late** (after the board has started arriving), or never. The board still flies from the slot, and the guest path ends at the guest duration. *Pinned in:* Task 3.
5. **An unusual ribbon pill**: empty, one name, three names, over-long names, or markup like `<b>x</b> ♥ y`. The cards show 01/02 or plain text, never injected markup. *Pinned in:* Task 1 (`partnerNames`) and Task 5 (mount uses `textContent`).

---

### Task 1: Scene contract and stage maths

**Files:**
- Create: `src/components/intro/scenes/types.ts`
- Create: `src/components/intro/scenes/stage.ts`
- Create: `src/components/intro/scenes/index.ts`
- Test: `tests/intro-scene-stage.test.ts`

**Interfaces:**
- Consumes:
  - `Act` from `src/components/intro/acts.ts`;
  - `Box` and `IntroStage` from `src/lib/intro-stage.ts`;
  - `ArtKey` and `ArtStyle` (as `resolveArtAsset` uses them).
- Produces:

```ts
// scenes/types.ts
export const CUT = 'steps(1, end)';     // the mock's hard cut: hold each keyframe until the next
export const STEP = 'steps(4, end)';
export interface SceneTrack {
  target: string;                                   // selector inside the canvas; every match gets the track
  at: number;                                       // delay, ms from playback start
  ms: number;                                       // duration
  keyframes: Keyframe[] | ((index: number) => Keyframe[]);
  easing: string;
}
export interface SceneContext { src(pose: ArtKey): string; names: [string, string] | null }
export interface IntroScene {
  poses: readonly ArtKey[];
  slot: Box;                                        // canvas units
  mount(canvas: HTMLElement, ctx: SceneContext): void;
  tracks: readonly SceneTrack[];
  board(k: number): SceneTrack[];                   // k = board px per canvas unit; `target` is ignored
  tick?(canvas: HTMLElement, ms: number): void;
}
export function sceneAct(track: SceneTrack, index: number): Act;

// scenes/stage.ts
export const SCENE_W = 390;
export const SCENE_H = 844;
export function sceneFit(vw: number, vh: number): { scale: number; x: number; y: number };
export function slotToViewport(slot: Box, fit: { scale: number; x: number; y: number }): Box;
export function sceneOffset(board: Box, slotVp: Box): IntroStage['centerOffset'];
export function partnerNames(pill: string | null): [string, string] | null;

// scenes/index.ts
export const SCENE_LOADERS: Partial<Record<ArtStyle, () => Promise<IntroScene>>>;
export function loadScene(world: ArtStyle): Promise<IntroScene | null>;
```

- [ ] **Step 1: Write the failing tests** in `tests/intro-scene-stage.test.ts`:
  - **`sceneFit` fits and centres the canvas:**
    - `(390, 844)` → `{ scale: 1, x: 0, y: 0 }`.
    - `(1440, 900)` → scale ≈ `900 / 844`, x ≈ 512.06, y 0.
    - `(844, 390)` → scale ≈ `390 / 844`, x ≈ 331.9, y 0.
    - `(320, 568)` → scale `320 / 390`, x 0, y ≈ 7.67.
    - Use `toBeCloseTo(…, 1)`.
  - **`slotToViewport` stays inside the viewport:** for each of those four sizes and both slots (y 320 and y 219), the slot box lies inside `[0, vw] × [0, vh]`.
  - **`sceneOffset` moves the board centre to the slot centre:** `sceneOffset({ x: 30, y: 120, w: 315, h: 184 }, { x: 37, y: 320, w: 316, h: 170 })` → `{ dx: 7.5, dy: 193, scale: 316 / 315 }`.
  - **`partnerNames` reads two short names from the pill:**
    - `'minthuw ♥ jue'` → `['minthuw', 'jue']`.
    - `'  An ♥ Bình '` → `['An', 'Bình']`.
    - `'abcdefghijkl ♥ x'` → `['abcdefghijkl', 'x']`.
    - `'<b>x</b> ♥ y'` → `['<b>x</b>', 'y']`. Returned raw; escaping is the mount's job.
    - Each of these → `null`: `'a ♥ b ♥ c'`, `'solo'`, `'♥ jue'`, `''`, `null`, `'abcdefghijklm ♥ x'` (13 characters).
  - **`sceneAct` applies the mock's track semantics:**
    - A `CUT` track gets per-keyframe `easing: CUT`, effect `easing: 'linear'`, `delay: at`, `duration: ms`, `fill: 'forwards'`.
    - Any other easing becomes the effect easing, and keyframes are unchanged.
    - Function keyframes are called with the element index.
  - **`loadScene` resolves to null for a world with no loader or a loader that rejects.** Use `vi.spyOn(SCENE_LOADERS, …)` on a temporary key.

- [ ] **Step 2: Run** `npx vitest run tests/intro-scene-stage.test.ts`.
  Expected: FAIL, modules not found.

- [ ] **Step 3: Implement the three files.**
  - `partnerNames`: split on `♥`, trim each part, require exactly two non-empty parts of at most 12 code points each.
  - `sceneOffset`: centre to centre, `scale = slotVp.w / board.w`. This is the same formula as `mangaPage().offset`.
  - `loadScene`: `SCENE_LOADERS[world]?.()`, with a catch that yields `null`. `SCENE_LOADERS` starts as `{}`.

- [ ] **Step 4: Run the tests and `npx tsc --noEmit`.**
  Expected: PASS.

- [ ] **Step 5: Commit**: `feat(intros): scene contract, canvas fit and partner names`.

### Task 2: Illustration scene and the shared scene scaffolding

**Files:**
- Create: `src/components/intro/scenes/html.ts`. Ported mock helpers:
  - `svg(view, content, cls = 'art')`;
  - `at(cls, x, y, w, h, content = '')`;
  - `mascot(src, cls = '')`, rendering `<img class="mascot …" src alt="" draggable="false" decoding="async">`;
  - `atTime(offset, opacity, transform, easing?)`;
  - the easing constants `OUT` and `SOFT`.
- Create: `src/components/intro/scenes/illustration.ts` and `illustration.css`.
- Modify: `src/components/intro/scenes/index.ts`. Add the loader `illustration: () => import('./illustration').then((m) => m.scene)`.
- Modify: `src/styles/intro.css`. Add the base scene rules:
  - `.intro-scene`: fixed, `inset: 0`, `z-index: 2`, `overflow: hidden`. This is below `.intro-board-x` (z 3), like `.intro-manga`.
  - `.intro-scene-canvas`: absolute, 390 × 844, `transform-origin: 0 0`.
  - The mock's shared rules, scoped under `.intro-scene-canvas`: `.at`, `.layer`, `.art`, `.cue`, `.mascot`, `.display`, `.label`.
- Test: `tests/intro-scenes.test.ts`.

**Interfaces:**
- Consumes: `IntroScene`, `SceneTrack`, `CUT`, `STEP` (Task 1).
- Produces:
  - `export const scene: IntroScene` from `scenes/illustration.ts`;
  - the `html.ts` helpers;
  - the `SCENES` table and `expectSceneInvariants` in the test file. Tasks 4–7 append to them.

- [ ] **Step 1: Write the failing tests.**

  **`expectSceneInvariants(world, scene)`**, run for every entry of `const SCENES = [['illustration', illustration]] as const`. Mount uses a fake canvas `{ innerHTML: '', querySelector: () => ({ textContent: '' }) }`.

  *Geometry and timing:*
  - The slot lies inside 390 × 844.
  - Every track has `at ≥ 0`, `ms > 0` and `at + ms ≤ 4200`.
  - `board(1.25)` is non-empty. Its smallest `at` equals `BOARD_START[world]`, and its largest `at + ms` is ≤ 4200. Use `const BOARD_START = { pixel: 3600, cyberpunk: 3600, retro: 3740, lollipop: 3600, illustration: 3910 }`.

  *Animated properties:*
  - Every keyframe key of every track and board track (resolve function keyframes with index 0) is in `{ offset, easing, composite, opacity, transform, clipPath, strokeDashoffset }`.

  *Template:*
  - For each pose, the template contains `resolveArtAsset(world, pose).src`.
  - Every class named in every track selector appears in the template as a class token.
  - The template has no `<script` and no `on…=` attribute.
  - The template contains neither "Máy kẹo" nor "Sách tranh".

  **Illustration specifics:**
  - `poses` equals `['greet']`.
  - The template contains `Chuyện`, `hai đứa`, `Một ngày` and `của hai đứa`.
  - The board track starts at 3910 ms.

- [ ] **Step 2: Run** `npx vitest run tests/intro-scenes.test.ts`.
  Expected: FAIL.

- [ ] **Step 3: Port the scene.** Port `illustrationScene()` and `illustrationMotion()` from the mock.
  - `mount` sets `canvas.innerHTML` to the template, with every `mascot('illustration', pose)` replaced by `mascot(ctx.src(pose))`.
  - `tracks` are the mock's non-`.board` tracks, in their mock order.
  - `board(k)` returns the mock's `.board` tracks with every px translation multiplied by `k`.
  - Port the world's CSS block from the mock into `illustration.css`. Prefix every selector with `.intro-scene-illustration`, apply the colour rule from Global Constraints, and import the file from `illustration.ts`.
  - The `.intro-scene-<world>` element itself paints the full-viewport bleed from spec §4: the desk for Illustration, sky and tiled ground for Pixel, floor grid for Cyberpunk, room wall for Retro, candy dots for Lollipop. Draw it with CSS backgrounds that continue the canvas's edges.

- [ ] **Step 4: Run** the scene tests and `npx tsc --noEmit`.
  Expected: PASS.

- [ ] **Step 5: Commit**: `feat(intros): illustration picture-book scene`.

### Task 3: Intro plays world scenes; the old shared act retires

**Files:**
- Modify: `src/worlds/types.ts`.
  - Add `export type IntroScript = 'manga' | 'scene'`.
  - Make `introScript: IntroScript` required.
  - Delete `introFit`, `IntroFit` and `Fit`. They only placed the retired girl and boy.
- Modify: `src/worlds/index.ts`. Drop the `IntroFit` re-export.
- Modify: the world packs.
  - `src/worlds/{pixel,cyberpunk,retro,lollipop,illustration}/world.ts`: set `introScript: 'scene'` and delete `introFit`.
  - `src/worlds/anime/world.ts`: delete `introFit`.
- Modify: `src/components/intro/sequence.ts`.
  - The whole export is now `INTRO_BEATS = { land: 4.2, ribbon: 5.9 } as const`, plus `flightSeconds`, `pullSeconds` and `introDuration({ desktop, ribbon })`.
  - Delete `IntroBeat`, `IntroScript` and `introBeats`.
  - Update every caller (`grep -rn "introBeats\|INTRO_BEATS\|introDuration" src tests`), including the comment in `manga/script.ts`.
- Modify: `src/components/intro/acts.ts`.
  - Delete `boardAct`, `titleActs`, `enterAct`, `idleAct`, `tossActs`, `particleAct`, `IntroFx`, `introFx`, `fxAct`, and any helper only they used.
  - Keep `Act`, `flightAct`, `PAIR_TIP_X`, `PAIR_TIP_Y` and `runPose`.
- Delete: `src/components/intro/particles.tsx`.
- Modify: `src/styles/intro.css`. Delete the rules for `.intro-board-accent`, `.intro-particles`, `.intro-particle`, `.intro-char*`, `.intro-fx*` and `.intro-dust`.
- Modify: `src/components/intro/Intro.tsx`.
- Test:
  - Modify `tests/intro-component.test.ts`, `tests/intro-sequence.test.ts` and `tests/intro-acts.test.ts`.
  - `tests/intro-manga.test.ts` must stay green without edits beyond imports.

**Interfaces:**
- Consumes:
  - `loadScene`, `SCENE_LOADERS`, `sceneAct`, `sceneFit`, `slotToViewport`, `sceneOffset` and `partnerNames` (Task 1);
  - the illustration loader (Task 2);
  - `introPill` (Intro.tsx).
- Produces:
  - DOM `<div class="intro-scene intro-scene-<world>" aria-hidden="true"><div class="intro-scene-canvas"></div></div>`, rendered only for `'scene'` worlds;
  - the shared tail at `INTRO_BEATS.land`.

**Intro behaviour for `'scene'` worlds.** The manga branch is unchanged.
1. **Load.** In the main layout effect, after the skip checks, start `loadScene(world)` once per mount. Race it against a 2500 ms `scheduleTimer`. `runPrepAndStart` reuses that one promise, also when it runs late because the tab was hidden.
2. **Prep.** `runPrepAndStart` awaits the race.
   - If the intro was disposed meanwhile, return without touching the DOM.
   - On `null` (no loader, a reject, or the deadline), call `finish()`.
   - Otherwise call `scene.mount(canvas, { src: (p) => resolveArtAsset(world, p).src, names: partnerNames(introPill(ribbonText)) })`.
   - Then run the existing 600 ms race over `document.fonts.ready`, decodes of `canvas.querySelectorAll('img')` and the pair image. Then wait for silk, then call `startPlayback`.
3. **Stage.** `computeStage` sets `centerOffset = sceneOffset(s.board, slotToViewport(scene.slot, sceneFit(vw, vh)))`.
4. **Playback.**
   - Position the canvas from `sceneFit`: `translate: x y`, `scale`.
   - Set the board dip's `opacity` to `'0'`. Its tracks carry the opacity, like the mock's `cue`.
   - Show the board words, as manga does.
   - Run every track on every `canvas.querySelectorAll(target)` match through `runAct(el, sceneAct(track, i))`.
   - Run `scene.board(stage.board.w / scene.slot.w)` on the board dip.
   - Set `tossStarted` at the earliest board `at`, as manga does at panel 4.
   - Run `tick(canvas, Date.now() - t0)` on `scheduleRaf` until `INTRO_BEATS.land`.
5. **Land.** At `INTRO_BEATS.land`, fade `.intro-scene` from opacity 1 to 0 over 560 ms, with the backdrop's easing rule (`steps(sig.steps)` when `sig.steps > 0`). The shared flight, reveal, landing and ribbon code runs unchanged.
6. **Remove.** Delete the generic `else` branch, the girl, boy, particle, fx and accent refs and JSX, and `applyStageStyles`' girl, boy and particle parts.

- [ ] **Step 1: Update the tests first.**

  **`tests/intro-sequence.test.ts`:**
  - `INTRO_BEATS` equals `{ land: 4.2, ribbon: 5.9 }`.
  - `introDuration` gives 6.9 / 7.5 with the ribbon and 5.45 / 5.15 without (phone / desktop).
  - Anime's `introScript` is `'manga'`. Every other pack's is `'scene'`.

  **`tests/intro-acts.test.ts`:**
  - Delete the retired builders' tests and the `introFit` test.
  - Keep the flight, `runPose` and no-hex-in-`intro.css` tests.
  - Add one test: the acts module exports none of `boardAct`, `titleActs`, `enterAct`, `idleAct`, `tossActs`, `particleAct`, `introFx` or `fxAct`.

  **`tests/intro-component.test.ts` harness:**
  - `FakeNode` gains an `innerHTML` field with a setter that counts assignments.
  - `prepIntro` starts with `await vi.dynamicImportSettled()` and flushes microtasks again after it.

  **`tests/intro-component.test.ts` cases.** Rewrite the default-world (illustration) cases to the new times. Add the new ones.
  - **Full run with a hero.** `onReveal` is not called at 4369 ms and is called at 4370 ms. `land` is called at 4200 + 1250 ms. The ribbon is mid-reveal at 6100 ms. `onComplete` is called at 6900 ms.
  - **Guest run.** `onComplete` is called at 5450 ms.
  - **Mount.** The canvas `innerHTML` contains `Chuyện`. No rendered element has class `intro-char` or `intro-particle`.
  - **Tracks and fade.** Animations are recorded with the illustration tracks' delays. The board dip has an animation with delay 3910. `.intro-scene` gets an opacity animation at 4200 ms.
  - **Chunk never arrives.** A spied loader returns a never-settling promise. At 2500 ms, `onReveal` and `onComplete` have each been called once, and the canvas `innerHTML` is `''`.
  - **Chunk rejects.** `onComplete` is called once, right after prep.
  - **Tap while loading** (Review Focus 2). The loader is deferred. Call the root `onClick`, then resolve the loader. The canvas is never assigned, `onComplete` has been called once, and `vi.getTimerCount()` is 0.
  - **Skip mid-scene.** Skip at 1500 ms. Every recorded animation is cancelled, and a spied `tick` is not called again over the next 500 ms.
  - **Replay** (Review Focus 3). With `replay = true` after a first full run, the canvas `innerHTML` is assigned exactly once for the new mount.
  - **Late hero** (Review Focus 4). A hero that registers at 3.95 s, after the board's 3.91 s start, keeps the guest path: no lease calls, and `onComplete` at 5450 ms.
  - Keep the skip/resize cases at 0.2, 1.5, 3.1, 3.8 and 5.4 s. Keep the manga cases unchanged.

- [ ] **Step 2: Run** `npx vitest run tests/intro-component.test.ts tests/intro-sequence.test.ts tests/intro-acts.test.ts`.
  Expected: FAIL on the new times, the mount and the deleted exports.

- [ ] **Step 3: Implement** the files listed above, following "Intro behaviour for `'scene'` worlds".

- [ ] **Step 4: Run** the full suite (`npx vitest run --maxWorkers=2 --minWorkers=1`), `npx tsc --noEmit` and `grep -rn "introFit\|particleAct\|tossActs\|IntroParticle" src tests`.
  Expected: all green, and grep prints nothing.

- [ ] **Step 5: Commit**: `feat(intros): play each world's own scene and retire the shared act`.

### Tasks 4–7: Pixel, Cyberpunk, Retro and Lollipop scenes

These four tasks are independent of each other. They share two lines: a loader in `scenes/index.ts` and an entry in `SCENES`. Run them one at a time.

**Every one of these tasks has the same shape:**

**Files:**
- Create: `src/components/intro/scenes/<world>.ts` and `<world>.css`.
- Modify: `scenes/index.ts` (add the loader).
- Modify: `tests/intro-scenes.test.ts` (append to `SCENES`, plus the world's own `describe`).

**Interfaces:**
- Consumes: Task 1's contract and Task 2's `html.ts`.
- Produces: `export const scene: IntroScene`.

**Steps:**
- [ ] **Step 1:** Append the world to `SCENES` and write its specific tests (below).
- [ ] **Step 2:** Run `npx vitest run tests/intro-scenes.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Port `<world>Scene()`, `<world>Motion()` and the world's CSS block from the mock, exactly as Task 2 did, and add the loader.
- [ ] **Step 4:** Run the full suite and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(intros): <world> scene`.

**Task 4, Pixel ("STAGE 1"):**
- `poses` equals `['boy', 'girl', 'hug']`. The slot is `{ x: 37, y: 219, w: 316, h: 170 }`.
- Every easing in `tracks` and in `board(1)` matches `/^steps\(/`. The per-keyframe easings of `CUT` tracks are included.
- `board(1)[0].keyframes[0].transform` is `'translateY(-308px)'`, and for `board(2)` it is `'translateY(-616px)'`.
- The template contains `PRESS START`, `STAGE CLEAR` and `HEARTS`.
- `pixel.css` contains `image-rendering: pixelated`.
- `tick` sets the score element's `textContent` to `'00'` at 1909 ms and `'01'` at 1910 ms.
- The walking sprites and the hug use one scale: in the mock, the `.px-boy` and `.px-girl` boxes are 218 and the `.px-hug` box is 232. Keep those values.

**Task 5, Cyberpunk ("MATCH 100%"):**
- `poses` equals `['boyFace', 'girlFace', 'love']`.
- The template contains `&gt; boot dateboard.sys`, `scanning partners…`, `BIOMETRIC SIGNAL` and `MATCH 100% · SIGNAL LOCKED`.
- Each card has a name element: `data-name="girl"` on the girlFace card and `data-name="boy"` on the boyFace card.
- `mount` with names `['minthuw', 'jue']` sets the girl element's `textContent` to `'minthuw'` and the boy's to `'jue'`.
- With names `['<b>x</b>', 'y']`, the assigned `innerHTML` does not contain `<b>x</b>` (Review Focus 5).
- With `null`, both name elements get `''`.
- `tick` writes the MATCH output as `'00%'` at 2000 ms, `'50%'` at 2280 ms and `'100%'` at 2560 ms and later. It uses the mock's formula: `round(100 * clamp((ms - 2000) / 560, 0, 1))`, padded to 2 characters.
- The board starts at 3600 ms with the mock's flicker keyframes and `CUT` easing.

**Task 6, Retro 80s ("PLAY ▶"):**
- `poses` equals `['selfie']`.
- The template contains `PLAY ▶`, `◀◀ REW`, `FF ▶▶`, `SIDE A` and `MIX`.
- `board(1)` starts at 3740 ms. Its first transform is `'translateY(-113px) scale(.70,.02)'`, and in `board(2)` the translation is `-226px`.
- The TV and the mixtape couple have no track that sets opacity 0 after 3600 ms. They stay in shot (spec §3.3).
- Port only the mock's transform/opacity board track. Leave out its second `.board` track, which animates `filter`; see Rulings.

**Task 7, Lollipop (gumball machine):**
- `poses` equals `['love']`.
- The template has no "Máy kẹo". It contains the machine's heart and its coin slot, with the mock's class names.
- `board(1)` starts at 3600 ms. Its keyframes include the landing squash `scale(1.14,.73)`, and its easing is `'cubic-bezier(.36,.64,.52,1)'`.

### Task 8: Whole-app check

**Files:**
- Test: `tests/intro-scenes.test.ts`. Add the completeness test.
- Create: `.superpowers/sdd/2026-11-19-world-intros/capture.mjs`. This is a scratch CDP capture script and is not committed.

- [ ] **Step 1: Write the completeness test.** Every pack with `introScript === 'scene'` has a loader in `SCENE_LOADERS`, and `loadScene(id)` resolves to a scene whose `slot` and `poses` pass `expectSceneInvariants`.
- [ ] **Step 2: Run** the test and the full suite.
  Expected: PASS. If a loader is missing, it fails by naming the world.
- [ ] **Step 3: Capture each world in the app.**
  - Start the isolated `distDir` dev server on port 3001 and sign in on localhost with the test PIN via `fetch`.
  - Replay the intro from Giao diện in each of the five worlds.
  - Capture 0.4, 1.2, 2.0, 2.8, 3.6, 4.4, 5.2 and 6.0 s at 390 × 844 and at 1440 × 900.
  - Write `capture-<world>-<size>.jpg` contact sheets into the workspace.
  - Compare them with `docs/superpowers/mocks/2026-11-19-world-intros/frames-<world>.jpg`.

  Expected:
  - Each 390 × 844 sheet matches its mock sheet up to 3.6 s.
  - From 4.4 s, the board is flying or landed on the hero, and the scene and couple are fading.
  - At 1440 × 900, the canvas is centred and the bleed fills both sides.
  - No console errors.
  - The network log shows only the active world's scene chunk being requested.
- [ ] **Step 4: Measure performance.**
  - With 4× CPU throttle at 390 × 844, record a trace across 0–4.2 s in each world.
    Expected: no main-thread task over 50 ms after playback starts.
  - Run one isolated build (`distDir` under the workspace, never `.next`) and report each scene chunk's gzip size.
- [ ] **Step 5: Hand the sheets to Claude for art review.** Claude commits after the review.

## Rulings made in this plan

1. **Scene markup is a static HTML string mounted with `innerHTML`, not JSX.** *Why:* the scene arrives in a lazy chunk, and a string template needs no second React commit before playback. It is also a near-verbatim port of the mock. Names go in through `textContent`, never through the template. *Cost if wrong:* templates are untyped strings, and a typo in a class shows up only in the selector test or on screen.
2. **Animated properties are `transform`, `opacity`, `clip-path`, plus `stroke-dashoffset` for Illustration's pencil line.** *Why:* spec §5.5 lists the first three. The mock's pencil stroke needs the fourth, and it is paint-only. *Cost if wrong:* none for layout. The pencil stroke repaints a small SVG.
3. **Retro's second `.board` track (`filter` brightness and drop-shadow) is not ported.** *Why:* spec §5.5 rules out `filter`. *Cost if wrong:* the board comes out of the TV without its slight darkening and growing shadow.
4. **`introFit` is deleted along with the act.** *Why:* it only placed the retired girl and boy. *Cost if wrong:* none. No other code reads it.
5. **`INTRO_BEATS` collapses to `{ land, ribbon }` and `introBeats` is deleted.** *Why:* both scripts share the same beats. *Cost if wrong:* a future script with other beats re-adds a lookup.
6. **Poses are decoded once the scene chunk has arrived, inside the shared 600 ms window.** The spec has them decode in parallel with the chunk load. *Why:* the poses are listed in the chunk. *Cost if wrong:* on a cold load, decoding starts a few tens of ms later.
