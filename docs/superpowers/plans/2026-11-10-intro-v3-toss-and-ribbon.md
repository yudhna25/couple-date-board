# Intro v3 (Board Toss and Ribbon Pull) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current intro with a short, smooth one modelled on the Designathon intro: the board pops up, the couple hop in and toss it to its real place, then run along the ribbon pulling the silk out behind them, with a declared signature per art world.

**Architecture:** One `Intro` component runs a fixed six-beat schedule with the Web Animations API on a clone of the real hero sign. Pure helpers compute the stage layout and build keyframes from a per-world `IntroSignature` declared in each pack's `world.ts`. The shared silk ribbon gains a reveal parameter and a tip callback so the couple can ride the ribbon's leading end; the hero takes over the board through the existing handoff module.

**Tech Stack:** Next.js 15.5, React 19, TypeScript, Web Animations API (no GSAP in the intro), three.js silk renderer (existing), Vitest 2 (node environment).

**Spec:** `docs/superpowers/specs/2026-11-10-intro-v3-toss-and-ribbon-design.md`

**Executors (user's choice):** Opus 5.5 for Tasks 1–3. Gemini 4 Argon (high, via `agy --model gemini-4-argon-high`) for Tasks 4–5. Cross-review: Argon reviews Tasks 1–3, Opus reviews Tasks 4–5. The orchestrating session records browser frames and does the final review.

## Global Constraints

**Schedule** (seconds from play start; identical in every world):
- `board` 0, `title` 0.35, `couple` 0.9, `toss` 3.0, `land` 3.3, `ribbon` 5.0.
- Board flight: 0.95 s on desktop (viewport ≥ 900 px wide), 1.25 s on mobile.
- Ribbon pull: 1.6 s on desktop, 1.0 s on mobile.
- Total ≈ 6.5 s with the ribbon beat, ≈ 4.6 s without it.
- Prep before play waits at most 0.6 s for fonts and images, and at most 2.5 s for the silk when the hero has a sign.

**Behaviour**
- Skip: click or tap anywhere, or Esc / Enter / Space. No Skip button. Tab, arrow, Page, Home and End keys are swallowed while the intro is up.
- Skipping at any beat leaves the page in its final state: real sign visible, silk fully revealed, intro nodes removed, `onComplete` called exactly once.
- Plays once per session (`sessionStorage['cdb-preloader-seen']`); "Xem lại intro" replays it.
- A tab opened in the background waits until shown; a tab hidden mid-intro ends the intro.
- `prefers-reduced-motion: reduce`: no intro; `onComplete` fires immediately.
- Guest (PIN gate) or no hero sign: beats 1–4, the board flies up off screen, the backdrop fades, no ribbon beat.
- No WebGL or silk fallback: beat 6 reveals the SVG ribbon with `stroke-dashoffset`; the couple follow the stroke's leading point.

**Rendering**
- DOM animations use only `transform` (including `translate`, `rotate`, `scale` individual properties) and `opacity`.
- Colours come from palette tokens; no hex literals in intro CSS, keyframes or particles.
- Each world has exactly one "expensive" accent (flash, glitch, CRT, shake, bubble), shorter than 0.25 s, played once.
- At most 8 particles alive at once.
- Nothing overflows horizontally at 320×568, 375×812, 812×375, 1440×900; the couple never cover the board's text.
- After prep, no frame longer than 50 ms during the intro; the Current tab keeps 60 fps afterwards.

**Kept and removed**
- Keep: `src/lib/intro-memory.ts`, the boot script, the hero silk ribbon, world skins, `src/lib/hero-handoff.ts`.
- Remove: `src/components/preloader/*`, `src/lib/intro-layout.ts`, `src/lib/intro-controller.ts`, every `src/worlds/*/bow.tsx` and `atmosphere.tsx`, the `preloader` and `atmosphere` pack fields, old intro CSS, and tests `intro-layout`, `intro-controller`, `intro-preloader`, `intro-gift-path`, `intro-timeline`, `preloader-skins`, `world-atmosphere`, `atmosphere-motion`.
- Copy shown on the board: title `Our Date Board`, line `Hẹn nhau một chút nhé.`
- Commits end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. **Skip in the middle of the board flight or the ribbon pull.** The clone is mid-air and the real sign is hidden; after skip the real sign must be visible at rest, the ribbon fully revealed and no intro node or held hero state left. Test: Task 3.
2. **The hero registers late or never** (board data still loading, or the Current tab has no upcoming date). The intro must take the guest path at `toss` without waiting, and never hang. Test: Task 3.
3. **Viewport resize or rotation while the intro runs.** The landing spot was measured at start; the intro ends immediately instead of landing in the wrong place. Test: Task 3.
4. **Silk falls back or loses its WebGL context during beat 6.** The SVG ribbon takes over fully revealed and the intro ends cleanly. Test: Task 1 (renderer) and Task 3 (intro).
5. **A world pack without an `intro` signature or with unknown enum values** (a newly scaffolded world). It gets Illustration's signature; nothing throws. Test: Task 2.

---

## File Structure

```
src/components/intro/Intro.tsx      the only intro component (mount, prep, schedule, skip, cleanup)
src/components/intro/sequence.ts    INTRO_BEATS, flight and pull durations, introDuration()
src/components/intro/acts.ts        pure keyframe builders keyed by signature values
src/components/intro/particles.tsx  inline SVG particles per kind
src/lib/intro-stage.ts              pure stage layout
src/worlds/types.ts, defaults.ts    IntroSignature, IntroFit, DEFAULT_INTRO
src/worlds/<id>/world.ts            intro (and optional introFit) per world
src/components/silk/*               reveal + onTip
src/lib/hero-handoff.ts             land() kick, ribbon reveal control
src/styles/intro.css                rewritten
tests/intro-sequence.test.ts, intro-stage.test.ts, intro-acts.test.ts, intro-component.test.ts
```

---

### Task 1: Silk reveal with a tip callback, and hero landing hooks (Opus 5.5)

**Files:**
- Modify: `src/components/silk/silk-renderer.ts`, `silk-shaders.ts`, `SilkRibbon.tsx`, `src/components/tab1-current/HangingSignsHero.tsx`, `src/lib/hero-handoff.ts`
- Test: `tests/silk-ribbon.test.ts`, `tests/hero-silk.test.ts`, `tests/intro-handoff.test.ts`

**Interfaces:**
- Consumes: existing `SilkRibbonHandle` (`setPath`, `setProgress`, `setPathAndFrame`), `uProgress` uniform, `acquireHeroHandoff()`.
- Produces:
  - `SilkRibbonHandle.setReveal(reveal: number, onTip?: (x: number, y: number, tx: number, ty: number) => void): void`. `reveal` is clamped to 0..1; fragments with `uv.x > reveal` are discarded. `onTip` is called on each rendered frame with the centreline point at `reveal` and its unit tangent, in the canvas's CSS pixels. Passing no callback clears it. Default reveal is 1.
  - `ribbonTipAt(points: RibbonPoint[], reveal: number, out: Float32Array): void` in `src/lib/silk-ribbon.ts` — writes `[x, y, tx, ty]` using the same Catmull-Rom centreline as the strip; allocation-free.
  - Hero handoff lease gains:
    - `setRibbonReveal(reveal: number, onTip?: (x: number, y: number, tx: number, ty: number) => void): void` — drives the hero's silk (viewport coordinates in the callback) or, on fallback, the SVG ribbon's `stroke-dashoffset` with the tip taken from `getPointAtLength`.
    - `land(kick: { vx: number; vy: number; vr: number }): void` — shows the real sign and starts its spring physics with that velocity (reuses the hero's existing `kick`/spring state).
    - `release()` (existing) must also set reveal to 1 and clear the tip callback.
  - If `setProgress` already implements the same cut, make `setReveal` the single entry point and remove `setProgress` and its callers.

- [ ] **Step 1: Write failing tests**
  - `ribbonTipAt` on a straight path `[[0,0,0],[100,0,0]]`: reveal 0.5 → `[50, 0, 1, 0]` (±0.5); reveal 0 and 1 hit the ends; calling twice reuses `out`.
  - Renderer (existing mocked-three harness): `setReveal(0.4)` sets the cut uniform to 0.4 and marks a frame; with a callback the next frame calls it once with finite numbers; `setReveal(1)` with no callback stops calling it; a context-lost event calls `onFallback` and never calls the tip callback again.
  - Handoff lease: `setRibbonReveal(0.3)` reaches the hero ribbon; `release()` after it leaves reveal at 1; `land({vx:0, vy:760, vr:0.9})` makes the sign visible and passes the kick to the hero.
- [ ] **Step 2: Run** `npx vitest run tests/silk-ribbon.test.ts tests/hero-silk.test.ts tests/intro-handoff.test.ts`. Expected: FAIL on the new cases.
- [ ] **Step 3: Implement.** The shader cut reuses the existing progress uniform if present. The hero keeps reveal at 1 unless a lease drives it. Under the SVG fallback the outline, body and text paths share one dash offset.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc --noEmit`. Expected: all pass.
- [ ] **Step 5: Commit** `feat: silk ribbon reveals behind a moving tip`.

### Task 2: Intro signature, stage layout and schedule (Opus 5.5)

**Files:**
- Create: `src/components/intro/sequence.ts`, `src/lib/intro-stage.ts`
- Modify: `src/worlds/types.ts`, `src/worlds/defaults.ts`, `src/worlds/index.ts`, the six `world.ts` files, `scripts/world-template/world.ts.tpl`, `docs/art-worlds/them-style-moi.md`
- Test: `tests/intro-sequence.test.ts`, `tests/intro-stage.test.ts`, `tests/world-packs.test.ts`

**Interfaces:**
- Produces:
  - `IntroSignature` exactly as in the spec §2 (fields `board`, `enter`, `toss`, `run`, `particle`, `overshoot`, `squash`, `steps`), and `IntroFit = { girl?: Fit; boy?: Fit; pair?: Fit }` with `Fit = { scale?: number; dx?: number; dy?: number }`.
  - `DEFAULT_INTRO: IntroSignature = { board: 'pop', enter: 'hop', toss: 'spring', run: 'glide', particle: 'heart', overshoot: 0.06, squash: 0.14, steps: 0 }`.
  - `getIntroSignature(id: unknown): IntroSignature` in `src/worlds/index.ts`: merges the pack's `intro` over `DEFAULT_INTRO`; any field whose value is not in its enum, or a number outside its range, falls back to the default field.
  - Per-world values:

| World | board | enter | toss | run | particle | overshoot | squash | steps |
|---|---|---|---|---|---|---|---|---|
| illustration | pop | hop | spring | glide | heart | 0.06 | 0.14 | 0 |
| anime | slam | dash | impact | sprint | petal | 0.02 | 0.06 | 0 |
| cyberpunk | glitch | blink | pulse | hover | spark | 0.03 | 0.04 | 0 |
| retro | crt | roll | double | skate | note | 0.08 | 0.10 | 0 |
| lollipop | bubble | bounce | jelly | skip | candy | 0.16 | 0.24 | 0 |
| pixel | drop | step | step | sprite | coin | 0 | 0 | 4 |

  - `INTRO_BEATS = { board: 0, title: 0.35, couple: 0.9, toss: 3.0, land: 3.3, ribbon: 5.0 } as const`; `flightSeconds(desktop: boolean): 0.95 | 1.25`; `pullSeconds(desktop: boolean): 1.6 | 1.0`; `introDuration(opts: { desktop: boolean; ribbon: boolean }): number` → `5.0 + pullSeconds` with the ribbon, `3.3 + flightSeconds` without.
  - `introStage(input: { vw: number; vh: number; signRect: Box | null; girlAspect: number; boyAspect: number }): IntroStage` with `Box = { x: number; y: number; w: number; h: number }` and

```ts
interface IntroStage {
  desktop: boolean;            // vw >= 900
  board: Box;                  // where the clone is laid out (the real sign's rect, or centred fallback)
  centerOffset: { dx: number; dy: number; scale: number }; // transform that puts the clone mid-screen
  girl: Box; boy: Box;         // standing boxes under the centred board, overlapping its bottom edge by 12 px
  floorY: number;              // y the couple land on
  flightPeakY: number;         // top of the flight arc (desktop) or off-screen y (mobile)
  hasTarget: boolean;          // signRect !== null
}
```

    Fallback board width `min(vw − 32, 390)`, height `width × 0.58`. Centre scale on desktop `clamp((vh − 70 − coupleHeight) / board.h, 1, 1.3)`, else 1. Couple height is `clamp(vw × 0.3, 96, 190)`; widths follow the aspects.

- [ ] **Step 1: Write failing tests**
  - Sequence: exact beat values; `introDuration({desktop:true, ribbon:true}) === 6.6`; `{desktop:false, ribbon:true} === 6.0`; `{desktop:false, ribbon:false} === 4.55`; `{desktop:true, ribbon:false} === 4.25`.
  - Stage, for each of 320×568, 375×812, 812×375, 1440×900 with a sign rect and with `null`: the centred board and both couple boxes lie inside the viewport; the couple boxes do not intersect the centred board's inner text box (board inset 16 px, top 70 % of its height); `hasTarget` matches; applying `centerOffset` to `board` centres it horizontally within 0.5 px.
  - Packs: every registered world's `getIntroSignature(id)` equals the table row; a pack with no `intro` returns `DEFAULT_INTRO`; `{ board: 'nope', overshoot: 9 }` falls back field by field (Review Focus 5).
- [ ] **Step 2: Run** the three test files. Expected: FAIL.
- [ ] **Step 3: Implement.** Remove the `preloader` and `atmosphere` fields from `WorldPack` and the packs here only if nothing else compiles against them; otherwise leave their removal to Task 3. Update the scaffold template and the Vietnamese guide with the `intro` block.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc --noEmit`. Expected: pass.
- [ ] **Step 5: Commit** `feat: intro signature per world, stage layout and beat schedule`.

### Task 3: Intro engine with the baseline acts, and removal of the old intro (Opus 5.5)

**Files:**
- Create: `src/components/intro/Intro.tsx`, `src/components/intro/acts.ts`, `src/components/intro/particles.tsx`
- Modify: `src/app/page.tsx` (render `Intro` in place of `Preloader`; page entrance gated on the intro's reveal), `src/styles/intro.css` (rewrite), `src/worlds/ui.tsx` and each pack's `ui.tsx` (drop `bow`, `atmosphere`), `src/worlds/types.ts`
- Delete: everything listed under "Remove" in Global Constraints
- Test: `tests/intro-acts.test.ts`, `tests/intro-component.test.ts`

**Interfaces:**
- Consumes: `getIntroSignature`, `introStage`, `INTRO_BEATS`, `flightSeconds`, `pullSeconds` (Task 2); the lease's `setRibbonReveal`, `land`, `release` and `signRect` (Task 1); `parseIntroMemory` for the world id before sign-in; `resolveArtAsset(style, 'girl' | 'boy' | 'adventure')`.
- Produces:
  - `<Intro replay?: boolean ribbonText: string onReveal: () => void onComplete: () => void />`. `onReveal` fires once at `land + 0.17 s` (or on skip) so the page can play its own entrance; `onComplete` fires once when the intro is gone.
  - `acts.ts`, all pure and returning Web Animations keyframes plus options:

```ts
type Act = { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
boardAct(sig: IntroSignature, stage: IntroStage): Act[];                       // beat 1, includes the world's accent
titleActs(sig: IntroSignature, words: number): Act[];                         // beat 2, one per word
enterAct(sig: IntroSignature, stage: IntroStage, who: 'girl' | 'boy'): Act;   // beat 3
idleAct(sig: IntroSignature, who: 'girl' | 'boy'): Act;                       // loop until toss
tossActs(sig: IntroSignature, stage: IntroStage): { couple: Act[]; boardDip: Act };  // beat 4
flightAct(sig: IntroSignature, stage: IntroStage): { x: Act; y: Act };        // beat 5 (two wrappers, like the reference)
runPose(sig: IntroSignature, tx: number, ty: number, t: number): string;      // beat 6 transform for the pair at the tip
particleAct(sig: IntroSignature, seed: number): Act;                          // one particle
```

    This task implements the Illustration values (`pop`, `hop`, `spring`, `glide`, `heart`) with the reference's keyframes scaled by `overshoot` and `squash`; every other enum value maps to the Illustration builder for now. When `sig.steps > 0` every act's easing is `steps(sig.steps)`.

- [ ] **Step 1: Write failing tests**
  - Acts: for every registered world's signature, every act's keyframes use only the keys `transform`, `translate`, `rotate`, `scale`, `opacity`, `offset`, `easing`; durations are finite; `flightAct` ends at identity (`translate 0 0`, `scale 1`, `rotate 0deg`); with `steps: 4` each easing is `steps(4)`; `enterAct` for `girl` starts left of the viewport and for `boy` right of it.
  - Component (fake DOM + fake `Element.animate`, fake timers), each with and without a hero target:
    - reduced motion → renders nothing, `onComplete` once, `onReveal` once;
    - full run → `onReveal` once at 3.47 s, `onComplete` once at `introDuration`; with a target the lease's `land` is called at flight end and `setRibbonReveal` goes 0 → 1 over the pull; without a target no lease call is made;
    - skip at 0.2, 1.5, 3.1, 3.8 and 5.4 s → all animations cancelled, timers cleared, overlay removed, lease released, `onReveal` and `onComplete` each exactly once (Review Focus 1);
    - hero registers at 3.1 s (after `toss`) → guest path, no lease (Review Focus 2);
    - `resize` event at 2 s → intro ends as a skip (Review Focus 3);
    - silk `onFallback` during the pull → SVG path fully revealed, intro ends (Review Focus 4);
    - `visibilitychange` to hidden → ends; mounted while hidden → waits, then plays;
    - Tab/Arrow keys are `preventDefault`ed; Escape, Enter and Space end the intro; a click ends it.
- [ ] **Step 2: Run** the two files. Expected: FAIL.
- [ ] **Step 3: Implement `Intro.tsx`.**
  - The overlay is a fixed full-viewport layer with a backdrop in `var(--bg)`; the board clone is a copy of the hero `.sign` markup (or a plain `.sign` when there is no hero) carrying the title and line, laid out at `stage.board` and moved to the centre with `centerOffset`.
  - While the intro is up, `<html>` carries `data-intro="on"`; CSS hides the real sign, the hero ribbon and the hero strings and pauses the page's entrance animations. `onReveal` flips it to `data-intro="reveal"`.
  - Prep order: wait for visibility → fonts (≤ 0.6 s) → images decode (≤ 0.6 s) → hero handoff and silk ready (≤ 2.5 s, only if signed in) → two animation frames → play.
  - The pair in beat 6 is one `adventure` image positioned every frame from the tip callback with `runPose`, tilted toward the tangent (clamped ±30°, eased 0.2 per frame) as the reference does; after the pull it leaves along the tangent and is removed.
  - Without a target (`stage.hasTarget === false`) `flightAct` sends the board up past the top edge in 0.76 s, the backdrop fades over 0.56 s, and the intro ends at `land + flightSeconds`; beat 6 is skipped.
  - The single cleanup function handles normal end and skip.
- [ ] **Step 4: Delete the old intro** (files, pack fields, CSS, tests) and update `page.tsx`. Run `npx vitest run`, `npx tsc --noEmit`, `npm run build`. Expected: pass and clean; `rg "preloader|atmosphere|bow" src` finds only `cdb-preloader-seen`.
- [ ] **Step 5: Commit** `feat: intro v3 engine — pop, hop, toss, land, pull the ribbon`.

### Task 4: Polish the shared performance on Illustration — CHECKPOINT A (Gemini 4 Argon high)

**Files:** `src/components/intro/acts.ts`, `src/components/intro/particles.tsx`, `src/styles/intro.css`, `src/worlds/illustration/world.ts` (`introFit` if needed), `tests/intro-acts.test.ts`

**Interfaces:** Consumes Task 3's act signatures unchanged. Produces the final Illustration keyframes and the `heart` particle.

- [ ] **Step 1: Refine every Illustration act** for feel, keeping beat times and durations: anticipation before each jump, overshoot and settle on the board pop, word-by-word title with alternating tilt, squash on landing, a relaxed idle bob with the two partners out of phase, a clear wind-up and release on the toss, a flight arc with tilt that reads as thrown, and a run pose with a small bounce. Hearts drift up between the couple during the idle (≤ 8 alive).
- [ ] **Step 2: Fit the two portraits** so both stand on the floor line at similar visual height under the board (`introFit`).
- [ ] **Step 3: Extend tests**: Illustration acts have at least the keyframe counts that carry anticipation and settle (board ≥ 4, enter ≥ 5, toss wind-up present); all constraints from Task 3's act tests still hold.
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc --noEmit`, `npm run build`. Expected: pass.
- [ ] **Step 5: Commit** `feat: illustration intro performance`.
- [ ] **Step 6: CHECKPOINT A.** The orchestrator records the intro at 375×812 and 1440×900 (frames at each beat), measures frame times, sends them to the user and waits for approval of pacing and feel before Task 5.

### Task 5: Signatures for the other five worlds (Gemini 4 Argon high)

**Files:** `src/components/intro/acts.ts`, `src/components/intro/particles.tsx`, `src/styles/intro.css`, the five `world.ts` files (`introFit`), `tests/intro-acts.test.ts`

**Interfaces:** Consumes Task 4's builders. Produces real builders for every non-Illustration enum value in the spec §2 table.

- [ ] **Step 1: Implement per value**, each within its beat's duration:
  - `board`: `slam` (fast scale-in with one white flash layer and speed lines, then a hard stop), `glitch` (three horizontal slices offset then aligned), `crt` (a thin horizontal line that opens vertically), `bubble` (inflate past size, wobble), `drop` (falls from above in steps, one-step screen shake on impact).
  - `enter`: `dash` (straight line with a short smear, freeze pose), `blink` (flicker in place), `roll` (glide in on a shallow arc with sway), `bounce` (three diminishing bounces), `step` (grid-stepped hops with a pixel dust puff).
  - `toss`: `impact` (impact lines flash), `pulse` (a light pulse travels up the board), `double` (two wind-ups), `jelly` (deep squash and stretch), `step` (stepped launch).
  - `run`: `sprint`, `hover`, `skate`, `skip`, `sprite` (two alternating poses made from the one image by a small flip and bob).
  - `particle`: `petal`, `spark`, `note`, `candy`, `coin` as inline SVG using palette tokens.
- [ ] **Step 2: Fit portraits** per world with `introFit`.
- [ ] **Step 3: Extend tests**: every enum value has its own builder (its keyframes differ from the Illustration builder's); each world's accent lasts under 0.25 s; particle markup has no hex colour; the act constraints still hold for all six worlds.
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc --noEmit`, `npm run build`. Expected: pass.
- [ ] **Step 5: Commit** `feat: intro signatures for anime, cyberpunk, retro, lollipop and pixel`.

### Task 6: CHECKPOINT B, final verification and release (orchestrator)

- [ ] **Step 1: Record all six worlds** at 375×812, and Illustration at 320×568, 812×375 and 1440×900: one frame per beat. Check nothing is clipped, the couple never cover the text, the board lands exactly on the real sign, and the ribbon appears behind the running pair.
- [ ] **Step 2: Measure** frame times during the intro (no frame over 50 ms after prep) and on the Current tab afterwards (60 fps).
- [ ] **Step 3: Exercise** skip at each beat, "Xem lại intro", the PIN gate path, and forced silk fallback.
- [ ] **Step 4: CHECKPOINT B.** Send the frames to the user and wait for approval.
- [ ] **Step 5: Whole-branch review** of `feat/world-skins` against both specs, including the deferred minors in the SDD ledger; one fix wave if needed.
- [ ] **Step 6: Release.** `npx vitest run`, `npm run build`, CSS size check (≤ 30 KB gzip over `6d38d73`), then `git push origin feat/world-skins:main` only after the user confirms the release; verify the live site logged out; remind the user to run `supabase/migrations/20261109120000_open_art_style.sql`.
