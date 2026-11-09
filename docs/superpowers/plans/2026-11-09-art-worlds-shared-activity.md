# Art Worlds and Shared Activity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Deliver the six approved visual worlds, animated intro, complete-memory undo, editable relationship date and shared in-app / Web Push activity.

**Architecture:** Keep existing tab layouts and small board responses. A central art manifest and provider feed every mascot. Server mutations atomically commit row diffs, activity metadata and durable push delivery records using a service-role-only RPC; a separate cursor endpoint feeds the notification UI without image downloads.

**Tech Stack:** Existing Next.js 15 / React 19 / TypeScript / GSAP / Supabase / Vitest; standards-based Web Push via web-push.

**Spec:** docs/superpowers/specs/2026-11-09-art-worlds-and-shared-activity-design.md

## Global Constraints

- Keep tab layouts, drag physics, book flips and the performance improvements in `70ac409`.
- Six worlds: illustration, anime, cyberpunk, retro, lollipop, pixel; a distinct original couple in each new world.
- At least eight expressive couple scenes per world plus solo mascots / portraits; assets transparent and local, not recolor filters.
- Undo window exactly `300000 ms`; preserve all memory data and server-measured remaining time.
- Relationship day 1 is the chosen start date, counted by GMT+7 calendar dates; no future dates.
- No PIN / SESSION_SECRET changes, history rewrite or destructive production testing.
- Do not load full board or image data every four seconds. Stop polling when hidden.
- In-app notifications remain useful if push permission is refused or unavailable.

## Review Focus

- Concurrent edits by two people must not overwrite unrelated data; stale conflicting writes return a reloadable error.
- Secret dates, event media and notifications cannot leak before reveal, even through mutation routes or deleted targets.
- Saving an auto scrapbook page containing log-media links must keep those photos, only for the same date.
- Reload, retry, poll and service-worker delivery must not create duplicate activity, toasts or pushes.
- Intro skip, reduced motion, route changes and failed image loads must always leave the app usable.

## Task 1: Theme worlds and art direction

**Files:** `src/types/domain.ts`, `src/lib/art-worlds.ts`, `src/lib/theme.ts`, `src/components/ArtWorldProvider.tsx`, `CoupleArt.tsx`, `PartnerAvatar.tsx`, `tab5-theme/ThemeStudioView.tsx`, `src/styles/art-worlds.css`, `tests/art-worlds.test.ts`, `public/chars/worlds/*`, `docs/art/*`.

**Interfaces:** `ArtStyle = 'illustration'|'anime'|'cyberpunk'|'retro'|'lollipop'|'pixel'`; optional `ThemeConfig.artStyle`; `ArtWorldProvider({artStyle,children})`; `CoupleArt` retains current art keys and adds greet. New assets at `/chars/worlds/<style>/<art>.webp` for greet/love/shy/sulk/hug/selfie/cheers/adventure/boy/girl/boyFace/girlFace. Studio gets optional `onReplayIntro():void`.

- [x] Test custom colors inherit the selected world, old themes fall back to illustration, malformed style values cannot escape the manifest.
- [x] Run new tests RED, then implement manifest, complete token sets, world-specific surfaces/typography and soft button shadows.
- [x] Generate / inspect a six-world overview, then five scene sheets; crop and compress actual transparent assets. Preserve old illustration and add greet using its solo/couple art if no new raster is needed.
- [x] Implement six accessible radio previews, local live preview / cancel / save behavior and intro replay.
- [x] Run tests GREEN and verify every manifest URL resolves and each scene is visually distinct.

## Task 2: Complete memory deletion and relationship information

**Files:** `tab3-memories/ScrapbookView.tsx`, `tab4-corner/OurCornerView.tsx`, `UndoDeleteBar.tsx`, `src/lib/relationship.ts`, `src/lib/ratings.ts`, `src/lib/trash.ts`, `src/styles/couple-details.css`, `tests/relationship.test.ts`.

**Interfaces:** `ScrapbookView.onDeleteDate(dateId):Promise<void>` uses existing shared trash. `OurCornerView.onSaveRelationship(startDate:string):Promise<void>` and `onInteraction(kind:'hug'|'poke', targetId:PartnerId):Promise<void>`. `validateRelationshipDate(input,nowMs)` and `daysTogether(start,nowMs)` use GMT+7 calendar dates. TrashedDate gains optional `kind:'date'|'memory'`.

- [x] Test inclusive date count across midnight/timezones, invalid/leap/future dates; run RED and implement helpers.
- [x] Add confirmation, pending/error handling for complete memory deletion and appropriate undo copy; preserve individual decor controls.
- [x] Add date edit sheet with saved/error states and numeric preview. Server-authorized hug/poke with client cooldown and local visual response.
- [x] Run tests GREEN; verify 320px forms and keyboard use.

## Task 3: Atomic persistence, activity and privacy

**Files:** `src/lib/store.ts`, `src/lib/activity-types.ts`, `src/lib/activity-store.ts`, `src/lib/activity.ts`, `src/lib/media.ts`, `src/app/api/**/route.ts`, `supabase/migrations/20261109000000_art_activity.sql`, `tests/activity.test.ts`, `tests/store-persistence.test.ts`, `tests/media.test.ts`.

**Interfaces:** `saveStore(store,activity?:ActivityDraft):Promise<void>`. `ActivityDraft` contains session actor, action, optional target visibility snapshot and request id. The RPC applies field diffs + activity + push jobs in one transaction, uses advisory lock / optimistic field checks, idempotent UUID. `GET /api/activity` returns `{events,latestCursor,unreadCount,readCursor,nextBefore}`; events have string decimal `id`, `actorId`, `action`, `message`, `createdAt`, optional `dateId`, `destination:'tab1'|'tab2'|'tab3'|'tab4'|'tab5'`. `PATCH /api/activity {through}` marks own read cursor. `POST /api/interactions {kind,targetId}`. `PATCH /api/relationship {startDate}`.

- [x] Test secret-safe activity formatting, bounded cursor pagination, idempotency, conflict behavior and complete undo metadata preservation; run RED.
- [x] Add additive schema: theme art style + relationship date, activity/read state, subscriptions/outbox. Service-only RPC with fixed table allowlist, RLS and no anon grants; transaction raises on stale changed fields.
- [x] Compute diffs including only changed profile/theme fields, date fields, stage fields, log/rating/page rows. Preserve separate media reads. Missing trash columns must fail closed.
- [x] Update all successful mutation routes to emit one activity; draw emits activity without board write, hug/poke rate-limited. Preserve request IDs through retries.
- [x] Apply secret/time permissions to completion / decor delete / visible board metadata; resolve only same-date log photo URLs before sanitizing. Add regression tests RED→GREEN.
- [x] Run full tests; regenerate setup SQL and document schema deployment.

## Task 4: Bell, history and live in-app notifications

**Files:** `src/components/notifications/*`, `src/lib/activity-client.ts`, `src/styles/notifications.css`, `tests/activity-client.test.ts`.

**Interfaces:** `<NotificationCenter viewerId partners onBoardChange onNavigate />` is mounted inside the header; owns the bell/history/popups. Poll `/api/activity?after=<latestCursor>` every 4000ms while visible, read via PATCH; initial fetch establishes baseline without toast flood. Push setup endpoints defined in Task 5. Activity local signal is `window.dispatchEvent(new Event('cdb:activity'))` after a successful client mutation.

- [x] Test cursor merge / ordering / dedupe and foreground new-event selection RED→GREEN.
- [x] Implement accessible sheet history with actual timestamps, read badges, pagination, toast queue positioned above undo and no focus stealing. Coalesce remote board refreshes and ignore own writes for refresh.
- [x] Add device permission controls with status / disable / iOS install guidance; request only on user click.
- [x] Verify hidden-tab suspension, offline return, viewer switching and two-session dedupe.

## Task 5: Web Push delivery and install support

**Files:** `src/lib/web-push.ts`, `src/app/api/push/route.ts`, `public/sw.js`, `public/manifest.webmanifest`, `public/icons/*`, `src/app/layout.tsx`, `.env.example`, `tests/push.test.ts`.

**Interfaces:** `GET /api/push` exposes public key + configured state + session device status as needed. `POST /api/push {subscription}` validates HTTPS endpoint / keys and binds session actor. `DELETE /api/push {endpoint}` removes only own subscription. Transaction enqueues push for the other person; `dispatchPendingPush` leases bounded jobs, retries with backoff, removes expired endpoints. Use post-response scheduling; small foreground activity requests also kick retries, without assuming minute cron.

- [x] Test endpoint validation, subscription ownership, expiry removal and generic lock-screen messages RED→GREEN.
- [x] Install web-push and types; add VAPID configuration instructions without changing existing production secrets.
- [x] Implement delivery with job leases and bounded retries; push failure never reverts a saved action. SW dedupes by event ID, suppresses OS popup for foreground app and sends a client refresh signal; click opens only same-origin app URLs.
- [x] Add manifest/icons and secure registration; test supported browser path and record phone-only checks still required.

## Task 6: Intro, foreground mascots and integration

**Files:** `src/components/Preloader.tsx`, `src/app/page.tsx`, `src/components/NavigationShell.tsx`, `src/app/globals.css`, `src/lib/request.ts`.

**Interfaces:** `Preloader({ribbonText,onComplete,replay?})` uses world provider. `requestMutation` adds UUID request key and emits local activity signal once success. Root provider receives preview style so all mascots switch together. Existing optimistic todo preserved.

- [x] Integrate Tasks 1–5, check errors before showing saved state, restore prior theme on failed shared save.
- [x] Build GSAP 5–6s ribbon-behind-sign / ribbon-front / mascot-pull / approach-camera sequence with a visible skip button; replay and reduced-motion paths always finish once. Recompute paths on resize without changing text aspect ratio.
- [x] Raise mascot layer inside isolated hero above sign, not above dialogs; soften remaining hard shadows while retaining press bounce.
- [x] Verify with actual browser at 320/390/768/1024/1440px and two local signed-in sessions. No production PIN entry or real date deletion.

## Task 7: Review, build and delivery

- [x] Run `npm test`, `npx tsc --noEmit`, `npm run build`; expected all green.
- [x] Run taste checker against the local private application; report infrastructure errors honestly and waive only requirements conflicting with the approved illustrative app/layout.
- [x] Fresh whole-branch review with focus list above; fix consequential findings and verify affected tests plus full suite.
- [x] Inspect source diff and asset weights, commit only project changes; preserve unrelated metadata files.
- [ ] Deploy through the already-authorized GitHub/Vercel flow when data migration and required push environment configuration are concrete and available. If external access is blocked, finish all local work and report exact remaining deployment step without claiming live success.

## Execution record

- 2026-11-09: User approved spec. Work on `codex/art-worlds-shared-activity`; source baseline 70ac409, design commit 492a311. Keep existing checkout to avoid moving the user’s live development environment; branch gives a reversible integration boundary. Native implementation with independent UI sidecars and one final fresh reviewer; no additional approval loop for the already-approved scope.
