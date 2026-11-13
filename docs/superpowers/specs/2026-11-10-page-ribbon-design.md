# Page ribbon: one silk band from the hero down the schedule

Status: approved in conversation on 2026-11-10 (approach A). This spec covers the ribbon only. Intro v3 Tasks 5–6 (the other five worlds, release) follow after it.

## 1. What the user asked for

- The hero ribbon runs **from the bottom-left corner up to the top-right corner**. This is its permanent position on every viewport, including during the intro.
- The same band **continues down the main page**. On each schedule stage card it wraps **one loop around two corners**: the top-left and the bottom-right.
- The band is **revealed by scroll**: as far as you scroll, that far it wraps. Scrolling back up unwinds it.

Decisions taken with the user:

- **Where it joins.** The page part continues from the hero band's **bottom-left** end, so the whole thing reads as one band. Its hero part enters at the top-right, crosses down-left behind the sign, and pours on down the page.
- **How it wraps a card.** It crosses the **front** at the top-left corner, runs diagonally **behind** the card, and comes back to the **front** at the bottom-right corner. Then it drops to the next card. Only the two corners are covered, so card text stays readable.
- **Rendering.** Approach A: one fixed full-viewport silk canvas drawn **above** the cards. The shader hides the band inside each card's rectangle, except in that card's two corner zones.

## 2. Hero changes

- **Phones (`ribbonW < 600`).** Drop the "under the sign" route (`centerY = signBottom + 0.15·band`, `rise = 0.35·band`). The phone path becomes the same bottom-left → top-right diagonal as desktop: default `centerY` and a steeper rise of `rise = min(H·0.6, W·0.55)`. The band then crosses behind the sign from the hero's bottom-left corner to its top-right corner.
- **The ribbon's first point (u = 0, the left end)** sits at the hero's bottom-left corner, on screen. It is the **join** where the page ribbon starts: `join = { x, y, tx, ty }` in document coordinates, with the unit tangent pointing *away* from the hero band, down and left. The wave offset at the ends stays 0, as it is today (`i === 0 || i === 4`).
- **The intro rider** always rides inside the `.ribbon` layer, behind the sign, on every viewport. The `is-front` phone branch is removed.
- **Silk flex at the join.** Both meshes multiply the flex angle by an envelope that is 0 at the join and reaches 1 within the first 6 % of length. Fabric and print meet with no kink.

## 3. Page ribbon geometry: `src/lib/page-ribbon.ts` (pure)

> **Revised after the first recordings (2026-11-13).** The square corner zones exposed large chunks of band over card titles, and 3 samples per span drew the folds as polygons. What ships:
> - **Route per card `{x, y, w, h}`:** `P1 (x+0.75b, y−0.6b)` above the top edge → `P2 (x−0.6b, y+0.75b)` past the left edge (the top-left strap), then behind the card to `P3 (x+w−0.75b, y+h+0.6b)` below the bottom edge → `P4 (x+w+0.6b, y+h−0.75b)` past the right edge (the bottom-right strap).
> - **The band is in front inside a card only along its two strap arc-length ranges** (`pageRibbonFronts`, uniform `uFront[16]`), not inside square zones.
> - **Sampling:** the page strip samples 28 per span, capped at 2000, through an opt-in `maxSegments`. The hero keeps its 160/120 budget.
> - **Mounting:** `PageRibbon` renders through `Portal`, because the tab page is transformed and would otherwise trap `position: fixed`.
>
> The text below is the original design, kept for history.

```ts
type Rect = { x: number; y: number; w: number; h: number };      // document px
type Join = { x: number; y: number; tx: number; ty: number };    // document px + unit tangent
export function pageRibbonPath(input: { join: Join; cards: Rect[]; band: number; pageW: number }): RibbonPoint[];
export function cornerZones(card: Rect, band: number): [Rect, Rect]; // top-left, bottom-right
export function revealAtY(points: RibbonPoint[], tipY: number): number; // 0..1 along arc length
export const TIP_VIEWPORT_FRACTION = 0.75;
```

**Route.** From `join`, the band eases down to card 1's top-left corner. For each card, three control points:

1. Above and left of the top-left corner: `(x − 0.6·band, y − 0.9·band)`.
2. Across the corner diagonal to inside the card: `(x + 0.9·band, y + 0.6·band)`. The band covers the corner.
3. Diagonally behind the card to just inside the bottom-right corner, `(x + w − 0.9·band, y + h − 0.6·band)`, then out past it to `(x + w + 0.6·band, y + h + 0.9·band)`.

Between card *k* and card *k + 1*, one mid point keeps the drop going strictly downward. After the last card the band runs down and off the right edge of the timeline column, about `1.5·band` below that card.

**Z depth.** `z` alternates small positive and negative values (±0.4·band) so the silk catches light on the folds.

**Corner zones.** Each zone is a square of side `1.8·band`, anchored at that corner and lying inside the card. The band shows in front only inside these squares.

**Reveal.** `tipY = scrollY + 0.75·vh`. `revealAtY` returns the arc-length fraction of the first path point whose `y ≥ tipY`. It is clamped to [0, 1] and never decreases as `tipY` increases.

## 4. Renderer additions: `silk-renderer.ts` and `silk-shaders.ts`

- **`setViewOffset(x, y)`.** The orthographic camera shifts by the page scroll. The path stays in document coordinates and is never rebuilt on scroll.
- **`setMasks(rects: Rect[], zones: Rect[])`.** Up to **16** cards, as `uniform vec4 uMask[16]`, `uZone[32]` and `uMaskCount`. The vertex shader passes `vPage = position.xy` (document px). The fragment shader discards when `vPage` is inside any mask rect but not inside either of that card's zones. Edges get a 1 px smoothstep so the cut is not jagged.
- **Existing calls stay as they are:** `setReveal`, `onTip`, the wave flex, two-sided print, lite mode and the scroll pause. The hero renderer does not use view offset or masks, so its behaviour is unchanged.

## 5. Component: `src/components/silk/PageRibbon.tsx`

- **The canvas.** A `<canvas>` with `position: fixed; inset: 0; z-index: 30; pointer-events: none`. That is above the cards (no z-index), below `.app-header` (40), `.tabbar` (45), `.create-btn` (46), sheets (60) and toasts (80+).
- **Where it mounts.** Only in the "Hiện tại" tab, and only when `.tl` has at least one `.st` card. It does not mount for the secret-lock brief or for an empty timeline.
- **When the path is rebuilt.**
  - Triggers: a `ResizeObserver` on `.tl` and on each `.st`, `window` resize, `document.fonts.ready`, and the hero's join changing (the hero publishes it through the existing handoff registry).
  - What it reads: card rects from `getBoundingClientRect()` plus `scrollX/scrollY`, which gives document coordinates.
  - Batching: all reads happen in one rAF, then `pageRibbonPath(...)` and `setPath`.
- **On scroll** (passive listener, coalesced per rAF): `setViewOffset(scrollX, scrollY)`, `setReveal(revealAtY(path, scrollY + 0.75·vh))`, and `setMasks`. The masks are the cards within one viewport above or below the visible area, at most 16.
- **Pausing and lite mode.** An IntersectionObserver on `.tl` pauses rendering while the timeline is off screen. Lite mode follows the hero rule (`innerWidth < 900` or a coarse pointer).
- **The band.** Same material, text, width and wave flex as the hero (`width = clamp(64, 7.5vw, 116)`, `wave = 1.45`, `twistSpeed = 0.5`), so the two read as one band.

## 6. Fallbacks and edge cases

- **No WebGL, a lost context, or a slow GPU.** An SVG the size of the whole document (`position: absolute; left: 0; top: 0`, its width and height set to the document's scroll size, in the same z-layer 30 and with `pointer-events: none`), with the same `pageRibbonPath` drawn as a Catmull-Rom stroke. A `<mask>` cuts out each card rect minus its two zones. Reveal uses `strokeDasharray`/`strokeDashoffset`.
- **Reduced motion.** Reveal is fixed at 1, there is no travelling flex, and the band is static.
- **More than 16 cards** close to the viewport. Only the nearest 16 are masked. Cards further away are off screen, so they don't matter.
- **A card expands** ("Xem việc cần làm"). Its ResizeObserver fires, the path is rebuilt, and reveal is recomputed for the same `tipY`, so the band does not jump.
- **The intro.** The page ribbon starts at reveal 0 and only begins once the intro has completed (`data-intro` is not `on`), so it never competes with the intro's ribbon pull.

## 7. Global constraints

- **Animated properties.** Only transform and opacity on DOM elements. WebGL uniforms are free to change.
- **Colours.** No fixed hex values in CSS or TSX. Colours come from world tokens, as the hero does.
- **Frame budget.** No frame over **50 ms** while scrolling at 375×812 and 1440×900, measured with the headless Chromium recorder in `scratchpad/rec.mjs`.
- **Card content.** Card text and controls stay readable and clickable. The canvas never receives pointer events, and only the two corner zones are covered.

## 8. Tests

- **`page-ribbon.test.ts`:**
  - The path starts at `join`.
  - It passes through both corner zones of every card.
  - Its y only increases between cards.
  - It ends off the column.
  - `revealAtY` is 0 above the first card, monotonic, and 1 past the last card.
  - `cornerZones` lie inside the card.
- **`silk-ribbon.test.ts`:** run the mask GLSL snippet with the existing scalar harness. A point inside a card but outside the zones is discarded. A point inside a zone is kept. A point outside all cards is kept.
- **`page-ribbon-component.test.ts`** (fake DOM):
  - It mounts only with cards.
  - Scroll drives view offset and reveal.
  - Resize rebuilds the path.
  - Reduced motion gives reveal 1.
  - A fallback renders the SVG with a mask.
- **`hero-silk.test.ts`:**
  - The phone path is the bottom-left → top-right diagonal.
  - The join is published.
  - The rider stays in the ribbon layer.
- **Visual check.** Record with headless Chromium at 375×812 and 1440×900, scrolling through the timeline. Look at the corner wraps, the join, the reveal following scroll, and frame times.
