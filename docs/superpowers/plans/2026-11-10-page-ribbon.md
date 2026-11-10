# Page Ribbon Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One silk band runs from the hero's top-right corner down to its bottom-left corner, then continues down the "Hiện tại" page. It wraps the top-left and bottom-right corners of every stage card and is revealed as the page scrolls.

**Architecture:**
- **Geometry.** A pure geometry module (`page-ribbon.ts`) builds the page path in document pixels from the hero's join point and the card rects, and maps scroll to reveal.
- **Renderer.** The existing silk renderer gains a camera view offset and a card mask (discard inside a card except its two corner zones), so a single fixed full-viewport canvas draws the band above the cards.
- **Component.** `PageRibbon.tsx` measures, rebuilds and scrolls. It falls back to a masked SVG.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, three@0.170 (existing silk renderer), Vitest 2 (node env, hand-rolled DOM stubs).

**Spec:** `docs/superpowers/specs/2026-11-10-page-ribbon-design.md`

## Global Constraints

- **Hero path.** On every viewport it runs from the bottom-left corner up to the top-right. Its first point (u = 0) is on screen at `(0.5·band, H − 0.5·band)` in ribbon-layer px. It is the join.
- **Phone rise:** `rise = min(H·0.6, W·0.55)`. The `centerY = signBottom + 0.15·band` override is removed.
- **Intro rider:** always inside `.ribbon` (behind the sign). No `is-front` branch.
- **Flex at the join:** the envelope is 0 at u = 0 and reaches 1 by u = 0.06, on both the hero and the page meshes.
- **Card route,** for card `{x, y, w, h}`:
  - `(x − 0.6·band, y − 0.9·band)`
  - `(x + 0.9·band, y + 0.6·band)`
  - `(x + w − 0.9·band, y + h − 0.6·band)`
  - `(x + w + 0.6·band, y + h + 0.9·band)`
  - Exit after the last card: `1.5·band` below it, off the column's right edge.
  - z alternates ±0.4·band.
- **Corner zones:** squares of side `1.8·band`, anchored at the card's top-left and bottom-right corners, lying inside the card.
- **Reveal:** `tipY = scrollY + 0.75·vh` (`TIP_VIEWPORT_FRACTION = 0.75`). Monotonic, clamped to [0, 1].
- **Masks:** at most 16 cards (`uMask[16]`, `uZone[32]`), with a 1 px smoothstep edge.
- **Canvas:** `position: fixed; inset: 0; z-index: 30; pointer-events: none`. It sits above `.st`, below `.app-header` (40), `.tabbar` (45), `.create-btn` (46), sheets (60) and toasts (80+).
- **Band:** `width = clamp(64, 7.5vw, 116)`, `wave = 1.45`, `twistSpeed = 0.5`, the same material and text as the hero.
- **Mount:** only in "Hiện tại" when `.tl` has at least one `.st`. Not for the secret-lock brief, not for an empty timeline. It starts only once `<html data-intro>` is not `on`.
- **Reduced motion:** reveal is 1, no travel. **No WebGL or a lost context:** a document-size SVG with a `<mask>`, revealed by dashoffset.
- **Styling and performance:** no fixed hex values in CSS or TSX. Only transform and opacity animate on DOM. No frame over 50 ms while scrolling at 375×812 and 1440×900.

## Review Focus

- **A card expands or collapses** ("Xem việc cần làm") while the band is partly revealed. Expect the path to rebuild and the band to stay at the same `tipY` with no jump.
- **The page is opened already scrolled down** (back navigation or anchor restore). Expect the first frame's reveal to match the current scroll, not to start from 0 and sweep.
- **The hero is not mounted or not measured yet** when the page ribbon mounts. Expect no band until the join exists, then it appears on the next handoff notification.
- **Viewport resize or rotation mid-scroll.** Expect the path, masks and view offset to all refresh in one frame, with no band drawn against stale card rects.
- **The timeline swaps to the secret-lock brief or to empty** while mounted. Expect the canvas to unmount and release its WebGL context.

---

### Task 1: Hero diagonal on every viewport, join on screen, rider behind the sign, flex envelope

**Files:**
- Modify: `src/lib/ribbon-math.ts`. In `ribbonPoints`, add option `startAt?: { x: number; y: number }`, which overrides point 0.
- Modify: `src/components/tab1-current/HangingSignsHero.tsx`, in the `measure()` phone branch and the `ribbonOptions`.
- Modify: `src/lib/silk-ribbon.ts`. In `StripOptions`, add `tieStart?: boolean`.
- Modify: `src/components/silk/{silk-renderer.ts,SilkRibbon.tsx}`, to pass `tieStart` through.
- Modify: `src/components/intro/Intro.tsx` and `src/styles/intro.css`, to remove the `narrow`/`is-front` rider branch.
- Test: `tests/hero-silk.test.ts`, `tests/silk-ribbon.test.ts`, `tests/intro-component.test.ts`

**Interfaces:**
- Produces: `ribbonPoints(W, H, { ...opts, startAt })`. Point 0 equals `startAt` when it is given.
- Produces: `StripOptions.tieStart`. Flex angle × `min(1, u / 0.06)` when true. The hero passes `tieStart`.
- Produces: the hero handoff path, whose point 0 (viewport px) is the join. Page code reads it through the existing `getHeroHandoff().ribbonPath`.

- [ ] **Step 1: Write the failing tests**
  - `hero-silk.test.ts`:
    - "phone path runs bottom-left to top-right". At innerWidth 375 in the existing fixture: `path[0]` equals `[0.5*64, heroH - 0.5*64]` and `path[4][1] < path[0][1] - 0.5*heroH`.
    - Same check at 1440: `path[0][0] === 0.5*108`.
    - Replace the earlier "under the sign" expectations (`312.144` / `287.056`) and the scroll test's numbers with these.
  - `silk-ribbon.test.ts`, "tieStart flattens the flex at the join": with `wave: 1.45, tieStart: true`, the normal at i = 0 has `|nz| > 0.999` and the band's width at i = 0 equals the full width. With `tieStart: false` at a phase where the start is folded, `|nz| < 0.99`.
  - `intro-component.test.ts`, "rider rides in the ribbon layer on every viewport": `win.innerWidth = 375`, give the `.ribbon` node a `parentElement`, and assert the rider is appended to the ribbon node, not to its parent.
- [ ] **Step 2: Run** `npx vitest run tests/hero-silk.test.ts tests/silk-ribbon.test.ts tests/intro-component.test.ts`. Expected: the new assertions FAIL.
- [ ] **Step 3: Implement.**
  - Phone branch in `measure()`: `ribbonOptions.centerY = undefined; ribbonOptions.rise = ribbonW < 600 ? Math.min(heroH * 0.6, ribbonW * 0.55) : undefined; ribbonOptions.startAt = { x: ribbonWidth * 0.5, y: heroH - ribbonWidth * 0.5 }` on all widths.
  - The silk prop is `tieStart`.
  - Intro: `host = ribbonEl`, and drop `.is-front`.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc --noEmit`. Expected: all pass.
- [ ] **Step 5: Commit** `feat: hero ribbon runs bottom-left to top-right with an on-screen join`.

### Task 2: Page path geometry

**Files:**
- Create: `src/lib/page-ribbon.ts`
- Test: `tests/page-ribbon.test.ts`

**Interfaces:**
- Consumes: `RibbonPoint`, `fillRibbonSplineBuffer` (via `ribbonTipAt`'s arc-length approach) from `src/lib/silk-ribbon.ts` and `src/lib/ribbon-math.ts`.
- Produces:
  - `type Rect = { x: number; y: number; w: number; h: number }`
  - `type Join = { x: number; y: number; tx: number; ty: number }`
  - `pageRibbonPath(input: { join: Join; cards: Rect[]; band: number; pageW: number }): RibbonPoint[]`
  - `cornerZones(card: Rect, band: number): [Rect, Rect]`
  - `revealAtY(points: RibbonPoint[], tipY: number): number`
  - `joinFromHeroPath(path: RibbonPoint[], scrollX: number, scrollY: number): Join | null`. It returns path[0] plus scroll, with a unit tangent from path[1] → path[0]. It is null when the path has fewer than 2 points.
  - `TIP_VIEWPORT_FRACTION = 0.75`

- [ ] **Step 1: Write the failing tests.** Fixture: band 64, join `{x: 32, y: 600, tx: -0.5, ty: 0.87}`, cards `[{x:40,y:700,w:300,h:180},{x:40,y:900,w:300,h:220}]`, pageW 375.
  - "starts at the join": `path[0]` equals `[32, 600, *]`.
  - "passes each card's four route points": the exact values from Global Constraints appear in order.
  - "drops only downward between cards": the y of the points from card k's exit to card k+1's entry is increasing.
  - "exits below the last card off the column": the last point has `y >= 900 + 220 + 1.5*64` and `x > 40 + 300`.
  - "corner zones sit inside the card": top-left `{x:40,y:700,w:115.2,h:115.2}`, bottom-right `{x:224.8,y:764.8,w:115.2,h:115.2}`.
  - "reveal follows scroll":
    - `revealAtY(path, 0) === 0`, and `revealAtY(path, 10_000) === 1`.
    - Monotonic over `tipY` from 600 to 1300 in steps of 10.
  - "join from hero path": `joinFromHeroPath([[32,500,0],[132,400,0]], 0, 100)` equals `{x:32,y:600,tx:-0.707,ty:0.707}`, within 0.001.
  - "empty cards": with no cards, the path is still valid (≥ 2 points), going from the join down to the exit.
- [ ] **Step 2: Run** `npx vitest run tests/page-ribbon.test.ts`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement** in `src/lib/page-ribbon.ts`.
  - Between the join and card 1, insert one mid point at `(join.x + join.tx·band·2, (join.y + card1.y − 0.9·band)/2)` so the band leaves along the hero's tangent.
  - Use the same mid-point rule between cards.
  - `revealAtY` walks the arc length of a 160-segment Catmull-Rom fill and returns the fraction where y first reaches `tipY`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat: page ribbon path that wraps each stage card's corners`.

### Task 3: Renderer view offset and card masks

**Files:**
- Modify: `src/components/silk/silk-renderer.ts`. Add `setViewOffset(x, y)` and `setMasks(cards: Rect[], zones: Rect[])` to `SilkRibbonHandle`. Add the uniforms `uMask[16]`, `uZone[32]`, `uMaskCount`.
- Modify: `src/components/silk/silk-shaders.ts`. Add `varying vec2 vPage` (from `position.xy`, flipped back to CSS y) and the discard rule.
- Test: `tests/silk-ribbon.test.ts`

**Interfaces:**
- Consumes: `Rect` from Task 2.
- Produces: `SilkRibbonHandle.setViewOffset(x: number, y: number): void` and `SilkRibbonHandle.setMasks(cards: Rect[], zones: Rect[]): void`. Arrays beyond 16 cards are truncated. Zones are passed as 2 per card, in the same order.

- [ ] **Step 1: Write the failing tests.**
  - "mask hides the band inside a card except its corner zones": run the mask GLSL branch through the existing scalar harness (slice from `// card mask` to the end of that block). Card `{x:40,y:700,w:300,h:180}` and the zones from Task 2.
    - `vPage (190, 790)` (inside, centre) → discarded.
    - `(60, 720)` (top-left zone) → kept.
    - `(320, 860)` (bottom-right zone) → kept.
    - `(20, 690)` (outside) → kept.
  - "view offset shifts the camera": with the fake three used by the existing renderer lifecycle tests, `setViewOffset(0, 500)` sets `camera.top === -500` and `camera.bottom === -500 - height`. Mark dirty and draw once.
- [ ] **Step 2: Run** `npx vitest run tests/silk-ribbon.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The camera keeps `left = x`, `right = x + width`, `top = -y`, `bottom = -(y + height)`. The default `x = y = 0` leaves the hero unchanged.
  - Masks are copied into preallocated `Float32Array`s with no per-frame allocation.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc --noEmit`. Expected: all pass.
- [ ] **Step 5: Commit** `feat: silk renderer view offset and card corner masks`.

### Task 4: PageRibbon component, SVG fallback and mount

**Files:**
- Create: `src/components/silk/PageRibbon.tsx`
- Create: `src/styles/page-ribbon.css`, imported where `intro.css` is imported.
- Modify: `src/app/page.tsx`. Render `<PageRibbon ribbonText={theme.ribbonText} />` inside the "Hiện tại" tab next to `.tab1-grid`, only when `currentHeroDate` exists and `!activeHeroState?.isSecretLocked`.
- Test: `tests/page-ribbon-component.test.ts`

**Interfaces:**
- Consumes:
  - Task 1: the hero handoff path point 0 as the join, through `getHeroHandoff()` and `subscribeHeroHandoff()`.
  - Task 2: `pageRibbonPath`, `cornerZones`, `revealAtY`, `joinFromHeroPath`, `TIP_VIEWPORT_FRACTION`.
  - Task 3: `setViewOffset`, `setMasks`.
  - The existing `createSilkRenderer`, `useSilkSupport` and `catmullRomToSvgPath`.
- Produces: `PageRibbon({ ribbonText }: { ribbonText: string })`.

- [ ] **Step 1: Write the failing tests** with fake DOM nodes (pattern: `tests/hero-silk.test.ts`).
  - "renders nothing without stage cards".
  - "renders nothing while `data-intro` is `on`, then mounts after it changes".
  - "first frame matches current scroll": with `scrollY = 900`, the first `setReveal` value equals `revealAtY(path, 900 + 0.75*vh)` (Review Focus).
  - "scroll drives view offset, reveal and masks in one frame".
  - "card resize rebuilds the path, and the next reveal uses the same tipY" (Review Focus).
  - "window resize refreshes path, masks and offset together" (Review Focus).
  - "waits for the hero join and draws after the handoff notifies" (Review Focus).
  - "reduced motion pins reveal at 1".
  - "unmount disposes the renderer" (Review Focus).
  - "fallback draws an SVG with a mask and dashoffset reveal".
  - "masks only the 16 cards nearest the viewport".
- [ ] **Step 2: Run** `npx vitest run tests/page-ribbon-component.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Canvas and SVG classes are `page-ribbon` and `page-ribbon-fallback`. The CSS is per Global Constraints, with colours from tokens only.
  - Do layout reads in one rAF, then writes.
  - The scroll listener is passive and coalesced into one rAF.
  - An IntersectionObserver on `.tl` pauses rendering.
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc --noEmit`, and `npm run build` (stop the dev server first, then restart it). Expected: all pass.
- [ ] **Step 5: Commit** `feat: page ribbon wraps the schedule as you scroll`.

### Task 5: Visual verification and tuning

**Files:**
- Modify only if the recordings show defects: route constants in `src/lib/page-ribbon.ts`, and `src/styles/page-ribbon.css`.
- Use: `scratchpad/rec.mjs`, extended with a scripted scroll (`window.scrollTo` stepping 40 px per frame to the bottom, then back up).

- [ ] **Step 1: Record** at 375×812 and 1440×900:
  - The intro.
  - Then a scroll down through the timeline and back up.
  - Log the frame gaps.
- [ ] **Step 2: Check the frames.**
  - The join is seamless.
  - Each card shows the band over its top-left and bottom-right corners only.
  - Card text is never covered elsewhere.
  - The band follows scroll and unwinds on the way back up.
  - No frame over 50 ms.
- [ ] **Step 3: Fix** any defect in the files above. Re-run `npx vitest run`.
- [ ] **Step 4: Commit** `fix: page ribbon visual tuning`, only if something changed. Then send the contact sheets to the user.
