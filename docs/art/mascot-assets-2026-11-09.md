# Mascot production — 2026-11-09

**Correction:** The Anime sheet below has been replaced by twelve individually generated and reviewed images. See [the correction report and final prompt set](mascot-corrections-2026-11-09.md); the overview now shows the corrected assets. Grid cropping remains only for the other four new worlds.

Built-in image generation was used; no API fallback or procedural drawing replaced the requested raster artwork. Final WebP assets live in `public/chars/worlds/{anime,cyberpunk,retro,lollipop,pixel}`; the new default welcome pose is `public/chars/greet.webp`. Existing Illustration scenes remain available.

![Six art worlds](art-worlds-overview.jpg)

## Prompt set / direction

All new world sheets requested an exact three-column, four-row transparent sheet, separate padded cutouts, consistent adult characters, distinct expressions, no backgrounds, gridlines, labels, logos, watermark or ground shadows. Cell order is greet, love, shy, sulk, hug, selfie, cheers, adventure, boy, girl, boyFace, girlFace. Transparent cutouts were cropped, centered and compressed using `scripts/prepare-mascot-assets.mjs`; this script only transforms generated assets.

- **Anime / Manga — revised at the user's request:** Nagumo × Osaragi, referencing the four supplied images. Shaggy black hair, playful smile, white shirt/loose black tie/vest/light coat; long black hair with blunt bangs, large calm eyes, black lace dress and veil. Cute adult manga proportions, hand-inked linework/screentone, ivory/charcoal and restrained wine-red blush/hearts. Twirling dance instead of the generic backpack scene. The earlier brown-haired watercolor concept was discarded and is not shipped.
- **Cyberpunk:** Original teal-haired man in an orange tech jacket and silver/lilac-bobbed woman with a cyan visor and dark techwear. Sharp graphic cel shading, cyan/magenta accents; romantic and playful poses, transparent silhouettes without the concept's dark backdrop.
- **Retro 80s:** Curly brown-haired man in a coral bomber and denim; warm brown-skinned woman with abundant dark curls, yellow headband, teal jumpsuit and yellow legwarmers. Screen-printed flat illustration with restrained halftone, coral/teal/mustard/cream.
- **Lollipop:** Pink-haired man in a mint cardigan with cream heart patches and lilac trousers; lavender-haired woman with cream hair bows, peach dress and pink shoes. Rounded candy gouache, mint/pink/peach/lilac colors and expressive faces.
- **Pixel:** Blue-capped man in cream/navy and orange-ponytailed woman in green/cream. Crisp pixel clusters and limited palette, no gradients or watercolor, sprites readable at small sizes; nearest-neighbor display/compression retains the pixel silhouette.
- **Illustration greet:** Existing dark-haired couple, purple hoodie/cream trousers/red sneakers and red jacket/blue trousers/yellow sneakers. New full-body welcome with both waving and holding hands, matching the original inky sticker illustration.

## Generated sources

Sources remain in the generator's original local output folder; only final production assets are added to this repository.

| Art | Source file |
|---|---|
| Initial six-world overview | exec-22db7699-8670-4642-82a4-517479fd3975.png |
| Anime final | exec-134d70e2-319b-4102-b134-6c46e28837c7.png |
| Cyberpunk | exec-915bd4e2-d519-474b-99dc-b274234d52bb.png |
| Retro | exec-82c07f29-8f11-4251-9e9f-bc56f7665751.png |
| Lollipop | exec-c358b4bf-95db-4921-bf2b-8ed5eae3aab8.png |
| Pixel | exec-7ca67a46-e1a4-4a21-9395-3dd9446c0e53.png |
| Illustration greet | exec-3c5e3f6f-f7a8-4af9-8bc9-1b13400384ed.png |

The overview above is a deterministic contact sheet of the final assets. User-supplied reference originals are not copied into the repository. Only the active world images are requested in the app; other world previews load lazily in the theme selector.
