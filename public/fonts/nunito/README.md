# Nunito for Lollipop

Full, unsubsetted variable upright and italic fonts, self-hosted under the SIL Open Font License 1.1 in OFL.txt. No font runtime dependency or external font request is needed for Nunito.

## Official sources

- Google Fonts metadata (Vietnamese subset and wght 200-1000): https://github.com/google/fonts/blob/main/ofl/nunito/METADATA.pb
- Official description (rounded terminals): https://github.com/google/fonts/blob/main/ofl/nunito/DESCRIPTION.en_us.html
- Pinned upstream revision: https://github.com/googlefonts/nunito/tree/8c6a9bb9732545b9ed53f29ec5e1ab0ff53c4e6f
- License: https://raw.githubusercontent.com/googlefonts/nunito/8c6a9bb9732545b9ed53f29ec5e1ab0ff53c4e6f/OFL.txt

## Why it replaces Fredoka / Quicksand

- Fredoka's official metadata lists no Vietnamese subset and a 300-700 weight axis: https://github.com/google/fonts/blob/main/ofl/fredoka/METADATA.pb. Its current official TTF lacks 102 of the 178 Vietnamese letters checked. The old heading stack then falls through to generic cursive/sans-serif for missing letters, mixing typefaces within Vietnamese words.
- Quicksand does contain all 178 letters and the NFD marks, but its official weight axis stops at 700: https://github.com/google/fonts/blob/main/ofl/quicksand/METADATA.pb. The previous stylesheet requested only 600 and 700, so body text requesting 400 used a heavier available face, and UI text requesting 800 had no genuine 800 face.

### nunito-variable.woff2

- Source: https://raw.githubusercontent.com/googlefonts/nunito/8c6a9bb9732545b9ed53f29ec5e1ab0ff53c4e6f/fonts/variable/Nunito%5Bwght%5D.ttf
- Source TTF SHA-256: bb55a5ca5c2042335b3991af27c4d0705d0ef41cac6164ac737fd8f2a1e85207
- WOFF2 SHA-256: 299e1e8dca22120832a9fdac70eccd155d3686099f2da35ab938ebdb21508793
- WOFF2 size: 101068 bytes

### nunito-italic-variable.woff2

- Source: https://raw.githubusercontent.com/googlefonts/nunito/8c6a9bb9732545b9ed53f29ec5e1ab0ff53c4e6f/fonts/variable/Nunito-Italic%5Bwght%5D.ttf
- Source TTF SHA-256: b520cc871868b0acfca1beda875df7f4a44ebce914f8a89f83977fc9c09529c8
- WOFF2 SHA-256: 45b0237108ae43215beacb4f3dc2da06fe1aabcf5b3983ef1747a69b15221e24
- WOFF2 size: 110712 bytes

## Conversion and checks

Converted without subsetting from the pinned official TTF files using wawoff2 2.0.1 (Google WOFF2 encoder compiled to WebAssembly). No project dependencies were added.

Both delivered WOFF2 files were decoded again and checked:

- fvar wght axis: min 200, default 200, max 1000; CSS declares 200 1000 for each real style.
- All 178 distinct Vietnamese uppercase/lowercase letters, generated from the 29-letter alphabet and all six vowel tones, exist in cmap.
- All 54 distinct code points used by their NFD forms exist, including combining grave U+0300, acute U+0301, circumflex U+0302, tilde U+0303, breve U+0306, hook above U+0309, horn U+031B and dot below U+0323.
- cmap, fvar, GSUB, GPOS and gvar tables are byte-identical before and after WOFF2 conversion.
- No CSS unicode-range is used: Latin letters and Vietnamese combining marks cannot be excluded by a subset declaration.
- Chrome typography fixtures using the real root layout, font CSS and Lollipop theme resolver passed at 1440px and 390px with Google Fonts blocked. Each viewport checked 48 combinations: display/body, normal/italic, weights 200/400/600/700/800/1000 and NFC/NFD. The browser's rendered-font inspection reported only the custom Nunito family, with no glyph fallback. Both local font requests returned 200; preload reused the normal font request.

The production layout requests each local face only when a rounded/Nunito theme uses it; there is no unconditional 101 KB font preload on other themes. The fixture also verified that a preload, when present, reuses the normal request. Italic downloads only when requested. Other theme font families retain their existing Google Fonts delivery.
