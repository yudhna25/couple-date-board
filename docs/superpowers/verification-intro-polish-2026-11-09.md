# Mascot, typography and intro corrections — 2026-11-09

Scope: user feedback on Anime clipping, Lollipop glyphs, the back ribbon and the preloader's visual/motion quality. Existing tab layouts, date data, notification system and backend behavior are preserved. No database change is needed.

## Root causes and resulting changes

- **Anime:** the original multi-cell source itself used cropped busts for several scenes; grid extraction also sliced hair. All twelve images were generated separately and visually reviewed, including both portraits. Ten images are complete figures; portraits intentionally show head/shoulders with complete hair/veil. The 640px outputs retain at least 48px transparent padding. An independent read of the twelve final WebPs passed alpha-bound checks; their combined size is 872,994 bytes. The Anime profile-card image no longer peeks below its clipped parent. Manifest dimensions now describe the actual files.
- **Lollipop:** Fredoka lacks Vietnamese coverage, causing glyph fallback inside words. The previous Quicksand request also lacked actual weights used by the app. Nunito upright/italic, variable 200–1000, is self-hosted with its OFL license. The existing rounded choice uses it too. Other world defaults are retained. No unconditional Nunito preload burdens other styles. Official sources, font hashes and character coverage are in `public/fonts/nunito/README.md`.
- **Intro:** replaced the detached loops, asset swap and abrupt zoom with a single staged composition: board settle, sequential fabric travel, mascot anticipation/tug/settle, small drawn hearts and an overlapping approach/dissolve. Printed material, 40px band width and outline are shared across front/back. All path joints share position **and tangent**, preventing cut-looking cusps. Seven regression cases failed before this geometric correction and pass afterward. SVG masks are bounded to the viewport plus 240px instead of oversized surfaces. Animation does not update React state per frame.
- **Framing/lifecycle:** short desktop/tablet and landscape layouts fit the whole mascot. Skip, Escape and Tab are supported; scroll locks restore; motion pauses while hidden. Review identified a reduced-motion hide/resume edge case and 768×640 clipping; both were fixed and exercised in browser. Reduced motion exits within 450ms in the test.

## Verification evidence

- `npm test`: **225/225** across 20 files, including real PostgreSQL transaction cases and seven new continuous-ribbon regressions.
- TypeScript check and optimized Next.js production build: passed. Production route first-load JS remains approximately 183KB.
- Isolated local production server, with all Supabase connection variables explicitly blank: **74/74 functional browser checks**. Five tabs at widths 320/390/768/1024/1440; six style previews, draft cancel/rebase, two-partner activity, relationship edit, scrapbook trash/countdown/restore and retry, intro replay/skip/reduced motion. The old test's exact button text selector was updated to ignore the new decorative `aria-hidden` arrow; it still clicks Skip and verifies the intro exits.
- Additional production-browser visual run: all six intro styles; portrait 320×568/390×844; landscape 740×320/844×390; short 768×640/1440×768; desktop 1440×1000. Captured entrance, wrap/settle and camera phases. No runtime exceptions. Observed rAF p95 intervals around 16.7–16.8ms in headless Chrome; this is a desktop observation, not a physical-phone FPS guarantee.
- Real Chrome font inspection of Vietnamese accented text at weight800 reports a single custom Nunito font (`Nunito-ExtraBold`), no mixed glyph fallback. Both delivered WOFF2 hashes match the pinned source documentation.
- Additional final ribbon run: **19/19** checks on six viewport sizes, including measured caption clearance, bounded masks, no horizontal overflow and no runtime exceptions. Final screenshots at 1.7s/3.8s/5.1s follow the tangent correction and caption placement. The Skip button has an opaque theme surface so a ribbon behind it cannot obscure its label in landscape. Evidence images are retained under `scratch/final-intro`, with selected views and the twelve-pose contact sheet in `docs/art`.

The taste marketing checker from the original feature release remains supplementary for this private illustrated app; this report does not claim a marketing gate pass. Physical-phone rendering/thermal performance has not been measured. Production checks are read-only; no real date was deleted or database content modified for this correction.

Production release ba0bac5 was READY on the canonical alias. All twelve live Anime files and both live Nunito files returned 200 and matched the local SHA-256 hashes; the public intro/Skip smoke passed without authentication. Visual inspection then prompted an additional short-screen refinement: mascot width50% in landscape and camera scale capped at1.28 below600px height, keeping the entire figure clear of the lower edge through the approach.

## Art and font provenance

[Final art, complete prompt set and source manifest](../art/mascot-corrections-2026-11-09.md). Built-in image generation was used, with the supplied Nagumo × Osaragi references; no API fallback. Formatting scripts perform only crop/contain/padding/compression. User reference originals are not committed.

[Nunito sources and coverage](../../public/fonts/nunito/README.md).
