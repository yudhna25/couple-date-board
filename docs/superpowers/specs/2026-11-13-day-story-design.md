# Day story: the schedule as pinned scenes

Status: approved in conversation on 2026-11-13, direction B ("kể chuyện ghim từng cảnh"), combining idea 1 (walk through the date's day) with idea 4 (the couple keeps you company). This replaces the page ribbon, which is removed.

## 1. What the user asked for

- On the "Hiện tại" tab, especially on phones, scrolling should feel impressive in the Awwwards sense.
  - References: stacking cards, scrolling itinerary maps, scrollytelling, pinned horizontal timelines.
- Scrolling should walk you through the date's day, with the mascot couple accompanying you. Approach B: pin the schedule and make each stage one scene.
- The page ribbon idea is dropped. The hero (sign and its bottom-left to top-right silk ribbon) stays as is.

## 2. The experience

**Where.** The day story replaces the stage card list (`LiveTimeline`) under the hero. It is used only when a date exists, the date is not secret-locked, and it has at least 1 stage.

**A scene on a phone** fills the space between the sticky header and the tab bar: `--scene-h: calc(100svh - var(--app-header-h) - var(--tabbar-h))`, read from the real elements at mount. It has three layers.

- **Sky (back).** Two stacked layers, for the current and the next scene's phase. They cross-fade on opacity only.
  - **Phases by stage start time** (local `HH:mm`): `dawn` 05:00–08:59, `day` 09:00–14:59, `dusk` 15:00–18:59, `night` 19:00–04:59.
  - **Colours come only from world tokens,** mixed with `color-mix`, never hex:
    - `dawn`: `--hot` with `--bg`
    - `day`: `--sun` with `--bg`
    - `dusk`: `--hot` with `--sun`
    - `night`: `--ink` with `--violet`, plus a few star dots in `--card`
  - **A sun or moon** moves on an arc. It sits at angle `clamp((hour − 6) / 12, 0, 1) × 180°` for the sun, and the same idea for the moon over 18:00–06:00. It moves by transform only.
- **Couple (middle).** Large art (`resolveArtAsset(world, pose)`) for the stage vibe:

  | Vibe | Pose |
  |---|---|
  | `food` | `cheers` |
  | `move` | `adventure` |
  | `main` | `selfie` |
  | `chill` | `hug` |
  | `surprise` | `love` |

- **Card (front).** The stage card, with the same content and controls as today: time, title, location, "Mở bản đồ", "Xem việc cần làm" (todos expand in place). It is capped at 45 % of the scene height and scrolls internally when taller.

**Dot strip.** Above the scenes, one dot per stage with its start time.
- The dot of the scene in view is highlighted.
- The stage in progress (`resolveDateState(...).activeStage`) carries the existing pin and "Hai đứa đang ở đây".
- Tapping a dot smooth-scrolls to that scene.
- The strip scrolls horizontally when it is wider than the screen.

**"Xem cả ngày".** A button by the dots opens the existing `Sheet` with the existing `LiveTimeline` inside, for quick overview and ticking.

**Scrolling.**
- **Pinning.** The scenes container is `scenes × --scene-h` tall, and a `position: sticky` stage inside it is pinned.
- **Progress.** Scroll progress through the container gives `index = floor(p)` and `local = p − index`, with `p` in [0, scenes − 1].
- **Transition**, over `local` from 0.55 to 1 into the next scene:
  - The sky cross-fades.
  - The couple steps out (translate −35 vw, slight tilt) and the next couple steps in from +35 vw, with a hop that uses the world's intro signature easing (`getIntroSignature(world)`). `steps(n)` worlds step.
  - The card slides up and out while the next one slides up in.
- **Snapping.** `scroll-snap-type: y proximity` on the scrolling root, only while the day story is mounted. One snap point per scene.
- **After the last scene,** the page scrolls on normally to the content below.

**Opening mid-date.** If the date is in progress and the page is at its top on mount, scroll so the scene of the active stage is in view. Never override a scroll the user has already made.

**Desktop (≥ 900 px).** The same scenes, laid out split: sky and couple on the left, the card on the right. The rest of the `tab1-grid` (teaser, banners) stays below.

**Fallbacks and edge cases.**
- **Reduced motion.** Render today's `LiveTimeline` list exactly: no pin, no scenes.
- **One stage.** One scene, not pinned.
- **Resize or rotate.** Re-measure `--scene-h` and the container offsets, then keep the same scene in view.
- **Secret-locked brief or no date.** Unchanged from today.

## 3. Structure

- **`src/lib/day-story.ts` (pure):**
  - `skyPhase(startAt: string): { phase: 'dawn'|'day'|'dusk'|'night'; arc: number }`, where arc is 0..1 along the sun or moon path.
  - `poseForVibe(vibe: StageVibe): ArtKey`
  - `sceneAt(scrollY: number, top: number, sceneH: number, count: number): { index: number; local: number }`
  - `openingScene(stages: DateStage[], activeStageId: string | null): number`
- **`src/components/tab1-current/StageCard.tsx`.** The stage card body, extracted from `LiveTimeline`. Both `LiveTimeline` and the day story use it, so the card markup exists in one place.
- **`src/components/tab1-current/DayStory.tsx`.**
  - Measures with a ResizeObserver plus `animationend` (entrance animations).
  - One passive scroll listener, coalesced per rAF.
  - Writes `--scene-local` and `--scene-index` CSS variables on the stage. React state changes only when `index` changes.
  - Preloads the poses it needs.
- **`src/styles/day-story.css`.** Imported in `layout.tsx`. Animates only transform and opacity, and uses world tokens only.
- **`src/app/page.tsx`.** Render `DayStory` in place of `LiveTimeline` when the conditions in §2 hold.
- **Removed:**
  - `PageRibbon.tsx`, `page-ribbon.css`, `src/lib/page-ribbon.ts` and their tests.
  - From the silk renderer, shader and `SilkRibbon`: `setViewOffset`, `setMasks`, `uMask`/`uFront`/`uMaskCount`, `maxSegments` and `tieStart`.
  - The hero keeps `startAt` (the bottom-left anchor of its diagonal) and its 8 px band rounding.

## 4. Constraints

- Only transform and opacity animate on DOM.
- No fixed hex values in CSS or TSX.
- No frame over 50 ms while scrolling through all scenes at 375×812 and 1440×900, measured with the headless Chromium recorder in the scratchpad (`scroll.mjs`).
- Card content stays readable and every control on it stays usable (tap targets ≥ 44 px).
- Keyboard: dots are buttons with `aria-label`s that give the stage title and time, and the active one has `aria-current`. Scenes use `role="group"` with the stage title as their label.

## 5. Tests

- **`day-story.test.ts`:**
  - `skyPhase` at the boundaries 04:59, 05:00, 08:59, 09:00, 14:59, 15:00, 18:59 and 19:00.
  - The arc is clamped.
  - `poseForVibe` gives the table above.
  - `sceneAt`: before the container gives index 0, local 0; partway gives the right index and local; past the end gives the last index, local 0.
  - `openingScene` with and without an active stage.
- **`stage-card.test.ts`:** `LiveTimeline` renders through `StageCard` with unchanged output, a regression check on the existing markup.
- **`day-story-component.test.ts`** (fake DOM, as in the hero tests):
  - Scroll changes the scene.
  - A dot tap scrolls to its scene.
  - Reduced motion renders `LiveTimeline`.
  - "Xem cả ngày" opens the Sheet.
  - A live date at the page top opens on the active scene.
  - A scrolled page is not moved.
  - Resize keeps the scene.
- **Removal:** the full suite and tsc pass after deleting the page ribbon and the renderer extras.
- **Visual check.** Record at 375×812 and 1440×900 through every scene, check frame gaps, and send the frames to the user.
