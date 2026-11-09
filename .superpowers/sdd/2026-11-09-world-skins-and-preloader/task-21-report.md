# Task 21: Final fix wave

Status: DONE_WITH_CONCERNS

Base: `f2bc2c0` on `feat/world-skins`.
Commit subject: `fix: final polish across world skins`.

## Implementation

- Illustration: replaced the stretched sign-wide SVG with four independent 14 x 14 SVG corners. All strokes use `vectorEffect="non-scaling-stroke"` at 1.5px. Upper corners start 24px below the frame origin (the frame itself starts at y=4), below the eyelets ending at y=26. Corners stay inside the side gutters: frame x=4 plus width 14 is less than the sign's 22px horizontal padding. Right and bottom corners mirror the same arc geometry without stretching.
- Anime: removed clipping and drop-shadow from the card container. An absolutely positioned `::before` draws the same cut polygon in `var(--border)`, translated 3px in both directions; a separate `::after` paints the cut card surface, diagonal ink edge and existing screentone. The outer container has no focus-dependent clipping, so child focus rings remain visible and focusing does not change the silhouette or shadow. Both pseudo-elements are outside normal flow, pointer-transparent and isolated behind content.
- Lollipop controls: added world-scoped disabled and enabled-active variants for every control receiving the candy shadow. Disabled controls have no shadow or candy outline and use muted/background palette tokens; pressed controls remove the shadow and consume `--world-press-offset`. The existing jelly animation now includes that offset, preserving it while the squash plays. Existing reduced-motion behavior remains intact.
- Lollipop cards: replaced repeating radial rings with one radial dot per 12 x 8px background tile, repeating only horizontally along the top edge.
- Cyberpunk bow: retained the angular bow geometry, made all faces unfilled, and added broad translucent cyan/pink strokes behind crisp 3px/2px strokes. All strokes use palette tokens and non-scaling stroke geometry. No blur/filter is used.
- Tests: extended Anime, Cyberpunk, Lollipop and Retro skin tests and added Illustration skin tests. Retro has no production change: its added assertions protect the existing top-edge strip, no-repeat behavior and unclipped card container.

## Files changed

- `src/worlds/illustration/frame.tsx`
- `src/worlds/illustration/skin.css`
- `src/worlds/anime/skin.css`
- `src/worlds/lollipop/skin.css`
- `src/worlds/cyberpunk/bow.tsx`
- `tests/illustration-skin.test.ts` (new)
- `tests/anime-skin.test.ts`
- `tests/lollipop-skin.test.ts`
- `tests/cyberpunk-skin.test.ts`
- `tests/retro-skin.test.ts`
- This report.

## TDD evidence

Tests were edited before production code.

The initial literal `npx vitest run ...` invocation was blocked by PowerShell's execution policy for `npx.ps1`. Subsequent commands use the installed `npx.cmd` / `npm.cmd` launchers; no execution-policy or dependency changes were made.

RED command:

```text
npx.cmd vitest run tests/illustration-skin.test.ts tests/anime-skin.test.ts tests/lollipop-skin.test.ts tests/cyberpunk-skin.test.ts tests/retro-skin.test.ts
```

Relevant output before implementation:

```text
Illustration: expected SVG not to contain 'preserveAspectRatio="none"'
Illustration: expected [] to include '24px'
Anime: expected card declarations not to match /clip-path:|filter:/
Lollipop: expected 'repeating-radial-gradient(...)' to match /^radial-gradient\(/
Lollipop: .tactile-btn: expected [] to include 'none'
Test Files  4 failed | 1 passed (5)
Tests       6 failed | 25 passed (31)
```

The sixth initial failure was a test harness mismatch: the existing bow relies on Next's automatic JSX runtime, while Vitest uses classic JSX (`React is not defined`). Before implementing the bow, the test was corrected to supply the real React runtime temporarily and restore globals in `finally`. Its focused RED command then proved the missing stroke layers:

```text
npx.cmd vitest run tests/cyberpunk-skin.test.ts
FAIL renders a neon wireframe bow with broad glow strokes behind crisp cores
AssertionError: expected 3 to be greater than or equal to 4
Tests  1 failed | 7 passed (8)
```

These failures correspond to the stretched/overlapping Illustration frame, clipped Anime card shadow, missing Lollipop state overrides, radial rings, and absent Cyberpunk glow layers. Retro preservation assertions already pass, as expected for an unchanged world.

GREEN command after implementation:

```text
npx.cmd vitest run tests/illustration-skin.test.ts tests/anime-skin.test.ts tests/lollipop-skin.test.ts tests/cyberpunk-skin.test.ts tests/retro-skin.test.ts
Test Files  5 passed (5)
Tests       31 passed (31)
```

## Final verification

- `npx.cmd vitest run`: exit 0; 44/44 files, 491/491 tests passed. Full suite run once after the production changes.
- `npx.cmd tsc --noEmit`: exit 0, no output.
- `npm.cmd run build`: exit 0; Next.js 15.5.29 compiled, checked types/lint, generated all 12 static pages and completed build traces. No build warnings.
- `git diff --check`: no whitespace errors. Git initially emitted line-ending conversion notices for the two Illustration files; their working-copy line endings were normalized to CRLF to match this Windows checkout.

## Choices and self-review

- Chose 14px square Illustration corners and a 24px upper offset to keep decoration in existing gutters independently of viewport width. SVG viewBox and CSS dimensions have matching aspect ratios; no stretched full-sign drawing remains.
- Chose two Anime paint layers so neither card content nor the shadow is clipped by the card container. Position is scoped to the existing static `div.tactile-card` and `fieldset.tactile-card` surfaces, confirmed from all current call sites; no bare shared class receives position. The positioning assertion now distinguishes a bare class selector from these element-qualified surfaces. Floating shared buttons keep their existing positioning rule.
- The two outer-card paint declarations use `!important` solely to suppress the event card's inline background/border paint behind the independent cut surface. Decoration uses `var(--border)` and `var(--card)`, and no field, text, focus, invalid, or other-world preview styles were changed.
- The Anime paint layers keep the original 3px border footprint and existing content padding. Existing fieldset legends float into the content area; no legend layout changes are needed. Grid/flex cards get no in-flow pseudo-element items.
- Extended the disabled/active treatment to the same seven Lollipop control selectors that receive the skin's candy shadow; disabled controls are excluded from press animation selectors.
- Reviewed the diff for each requested item, selector scope, palette tokens, layout changes, focus handling, reduced motion and test coverage. No unrelated application behavior, dependencies, secrets, storage, API, database or Retro production files changed.
- Existing untracked metadata files and `docs/art-worlds/checkpoint-1/` / `checkpoint-2/` were left untouched and excluded from the commit.
- No browser, screenshot, visual-parity or performance checks were performed, per the implementer hard limits. The controller must verify final rendering, including 320-1440px sign layouts and the bow on the dark backdrop.

## Concerns

- Vitest emits the existing warning: `The CJS build of Vite's Node API is deprecated.` This was present in RED before production edits and persists in GREEN/full-suite runs. Test output is therefore not warning-pristine; the unrelated Vitest configuration was left unchanged. This is the reason for DONE_WITH_CONCERNS.
