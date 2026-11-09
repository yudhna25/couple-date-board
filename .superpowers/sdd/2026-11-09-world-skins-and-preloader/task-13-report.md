# Task 13 report

Status: DONE_WITH_CONCERNS

## Implementation
- Added validated intro memory parsing and serialization, GMT+7 day calculation through the existing relationship helper, and a self-contained boot function. Unsafe or oversized variables are skipped; unknown worlds serialize as illustration; a maximum of 160 valid variables is retained.
- Added the static boot script as the first explicit child of the layout head, restoring the readable-body setting as well. The provider no longer sets an attribute when its prop is undefined; page mount reads remembered style until a board arrives.
- Board responses store the effective theme after local override, and successful local/shared saves refresh the memory. Previewing alone does not store it.
- Changed `src/lib/intro-memory.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/ArtWorldProvider.tsx`, and `tests/intro-memory.test.ts`.

## TDD and verification
- RED: `npx.cmd vitest run tests/intro-memory.test.ts` failed with `Cannot find module '@/lib/intro-memory'`, expected because the implementation had not been created. An initial `npx` invocation was blocked by PowerShell execution policy; `.cmd` is the equivalent executable.
- GREEN: the same focused command passed 28/28 tests. It exercises parser/standalone boot agreement on malformed and valid input, all registered world round trips, unknown-world fallback, date boundaries and provider fallback.
- `npx.cmd vitest run`: 30 files, 353/353 tests passed. Vitest printed the existing Vite CJS Node API deprecation warning, so output was not pristine.
- `npx.cmd tsc --noEmit`: passed, no output.
- `npm.cmd run build`: passed, Next.js 15.5.29; 12 static pages generated.
- Inspected `.next/server/app/index.html`: server `<html>` has `lang`, `data-theme-mode`, and font classes, but no `data-art-style` or inline style. The generated boot function is standalone. Next inserts metadata/assets ahead of the explicitly first head child; the boot script remains in head before the body.
- `git diff 3f337b3..HEAD --check` passed. Reviewed the full task diff for effective theme handling, unsaved previews, validation, date behavior and provider defaults. No further code changes identified. Existing untracked files were left untouched.

## Choices and concerns
- Invalid start strings are retained as memory but produce no day count, using the existing strict `daysTogether` validation; missing board dates are stored as null.
- The production browser/manual step was explicitly delegated to the controller. No browser hydration console check was performed, so absence of hydration warnings is not verified; the server HTML inspection alone cannot establish that. `suppressHydrationWarning` was not added without the requested evidence of a React warning. First-paint visual behavior also requires the controller's check.
- The test suite has the Vite deprecation warning above. Git additionally printed line-ending conversion warnings when staging the two new files.
- Commit: `8d3b4ba feat: remember style and start date on this device for the intro`.

## Fix round 1 report

### Changes
- Added `suppressHydrationWarning` to the root `<html>` element only, for the attributes set by the pre-hydration boot script.
- Updated `applyBoard` to select the relationship start date from the response when present. When it is absent, it preserves a valid remembered `startIso` from `cdb-intro`, falling back to the current state; that same effective value is stored with the applied theme.
- No separate test was added: the fallback is inline in the existing `applyBoard` callback rather than a testable helper, and the requested minimal change keeps it local. The full existing suite was rerun.
- Files changed: `src/app/layout.tsx`, `src/app/page.tsx`, and this report.

### Verification
- `npx.cmd vitest run`: 30 files, 353/353 tests passed. Existing Vite CJS Node API deprecation warning remains.
- `npx.cmd tsc --noEmit`: passed with no output.
- `npm.cmd run build`: passed; Next.js 15.5.29 generated all 12 static pages.
- `git diff --check`: passed.

### Self-review and concerns
- Reviewed the diff: hydration suppression is limited to `<html>`; `applyBoard` uses the response date if it is a string, otherwise retains memory/state instead of writing null.
- Existing untracked metadata and checkpoint files were left untouched.
- Commit: this fix report and changes are included in the fix commit below.


## Fix round 2 report — intro memory does not refetch the board

### Changes
- Added `startIsoRef`, initialized from the relationship date state. `applyBoard` reads the ref for the no-response-date fallback, updates it before setting state, and now depends only on `applyThemeToDom`.
- Kept the ref synchronized when `/api/auth/pin` returns a start date and when the relationship date is saved. Theme-save memory writes read the ref, so they use the current date without adding state to a callback dependency.
- This keeps `applyBoard` stable when the start date changes, so the startup effect and dependent fetch/timer callbacks do not restart. A response without `relationshipStartIso` still preserves the remembered date.
- Changed: `src/app/page.tsx` and this report. No new test was added; the finding concerns React callback identity and the existing suite covers intro memory parsing/serialization but not startup request counts.

### Verification
- `npx.cmd vitest run`: passed, 30 files and 353 tests. Existing Vite CJS Node API deprecation warning remains.
- `npm.cmd run build`: passed; Next.js 15.5.29 compiled and generated all 12 static pages.
- `npx.cmd tsc --noEmit`: an initial run overlapped with the build regenerating `.next/types` and failed on missing generated route types. Rerun after the build completed passed with no output.
- `git diff --check`: passed.

### Self-review and concerns
- Confirmed `applyBoard` dependencies are `[applyThemeToDom]`; all three relationship start date updates also update the ref. Theme memory writes read from the ref.
- No startup request-count browser check was performed; the controller owns manual/browser checks per the task limits.
- Existing untracked metadata and checkpoint files were left untouched.
