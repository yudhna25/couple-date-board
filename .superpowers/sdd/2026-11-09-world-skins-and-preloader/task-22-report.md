# Task 22: Keep the active art style on html

Status: DONE

Base: `1ddc106` on `feat/world-skins`.
Commit subject: `fix: html always carries the active art style`.

## Implementation

- `applyThemeToDom` now stores `resolveArtStyle(cfg.artStyle)` in `previewStyle`. Once a board theme or draft is applied, undefined and unregistered styles become `illustration`. Undefined provider input remains reserved for the initial state before any theme is known.
- Removed the root provider's attribute rollback cleanup. An effect update or root unmount can no longer remove the active attribute or restore an obsolete boot value. The provider still leaves boot styling untouched when it receives no style yet, and resolves any supplied unknown id.
- Audited all `data-art-style` writes/removals in `src`: `bootIntro` validates against the registered ids supplied by `layout.tsx`; the provider is the only hydrated html writer; Theme Studio uses registered ids for option cards and a resolved id for its live preview; `CoupleArt` uses its resolved world. Silk only reads/observes the attribute. No html attribute removals remain.
- Theme Studio's draft, cancel, and unmount restoration all flow through `applyThemeToDom`, so restoring a saved legacy theme also resolves to `illustration`.
- The Illustration skin already sets `fill: none` and `stroke: currentColor` on its SVG flourish class. No CSS change was needed. Added assertions protecting those declarations, absolute positioning, 14 x 14 dimensions, and sign-frame sizing; retained the four-corner position and non-scaling-stroke checks.

## Files changed

- `src/app/page.tsx`
- `src/components/ArtWorldProvider.tsx`
- `tests/art-world-provider.test.tsx` (new)
- `tests/illustration-skin.test.ts`
- This report.

## TDD evidence

Wrote regression tests before changing production code. The Node test harness runs the real page, provider, boot function, and Theme Studio functions/callbacks with scheduled hooks and substituted browser/network boundaries, matching the existing component-test approach without adding dependencies or a DOM environment.

RED command:

```text
npx.cmd vitest run tests/art-world-provider.test.tsx tests/illustration-skin.test.ts
```

Relevant RED output:

```text
FAIL applies a loaded theme with artStyle undefined as illustration after intro memory
  expected 'pixel' to be 'illustration'
FAIL applies a legacy local theme with intro memory even when boot did not set an attribute
  expected null to be 'illustration'
FAIL preserves boot pixel while the board request is pending, then resolves the legacy theme
  expected 'pixel' to be 'illustration'
FAIL switches a pixel theme to a legacy preview and restores it when the Theme tab closes
  expected 'pixel' to be 'illustration'
FAIL leaves the active attribute in place when the root provider unmounts
  expected 'pixel' to be 'illustration'
Test Files  1 failed | 1 passed (2)
Tests       5 failed | 4 passed (9)
```

These failures demonstrate both the missing html attribute and incorrect boot-style rollback. The unknown-id case, no-prop boot preservation, and existing Illustration CSS assertions already passed. An earlier harness run had only three failures because the fixture rendered directly from initial state to a loaded legacy theme over an Illustration boot attribute; rendering the intermediate memory state and testing a different boot world exposed the masked failure before the implementation was changed.

GREEN command after implementation (including an additional real Theme Studio select/cancel/close lifecycle case):

```text
npx.cmd vitest run tests/art-world-provider.test.tsx tests/illustration-skin.test.ts
Test Files  2 passed (2)
Tests       10 passed (10)
```

The eight new provider/page cases cover undefined and unknown saved ids, a legacy local override with intro memory, preservation of a boot pixel id with no prop, delayed board loading, pixel-to-legacy preview changes, root unmount, and restoring a saved legacy theme on draft cancel and tab close.

## Required verification

The `.cmd` launchers run the installed npx/npm commands directly on Windows, without changing execution policy.

```text
npx.cmd vitest run
Test Files  45 passed (45)
Tests       507 passed (507)
Exit code: 0

npx.cmd tsc --noEmit
No diagnostics. Exit code: 0

npm.cmd run build
Next.js 15.5.29
Compiled successfully; lint/type validation passed; generated 12/12 static pages;
final optimization and build traces completed. Exit code: 0

git diff --check
No whitespace errors.
```

Vitest emits the existing toolchain warning: `The CJS build of Vite's Node API is deprecated.` There were no test failures or component warnings. TypeScript and build output had no warnings.

## Choices and self-review

- Kept the existing one-root-provider design. Component previews already use explicit world overrides, and the Theme tab previews through the root callback; no nested root providers or new readiness prop were necessary.
- Left hydration/boot behavior unchanged until a theme is actually applied. Resolved at the shared application boundary rather than treating an omitted provider prop as a loaded legacy theme.
- Reviewed the diff for scope, effect dependencies, preservation of async board loading and Theme Studio restoration, and regressions in default/unknown style handling. Applied the React best-practices checklist to the two production TSX changes. No further implementation issues found.
- Left pre-existing untracked metadata files and checkpoint directories untouched. No branch changes, pushes, dependency changes, secret access, or remote database operations.

## Concerns and limits

No implementation concerns found. The pre-existing Vite CJS warning remains outside this regression's scope. Browser/screenshot/visual checks were not run, as required by `implementer-common.md`; the controller owns that pass. CSS assertions verify the Illustration geometry and unfilled stroke declarations, not browser-computed layout.
