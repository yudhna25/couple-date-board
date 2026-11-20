# Art brief: Minthư & Jue, gothic mascots (Gothic world)

Art director: Claude. Artist: Codex `gpt-6.2-sol`, effort `xhigh`.
Spec: `docs/superpowers/specs/2026-11-20-gothic-world-design.md` §8. Approved mock: `docs/superpowers/mocks/2026-11-20-gothic-v2/`.

## What this is

Twelve small pictures of a real couple, Minthư and Jue, for their date-planning app. In the Gothic world the app is black, with white ink and one spot of colour chosen by the user. The mascots appear on that black screen: in empty states, on the intro, on the "Đôi mình" tab.

Draw **them**, recognisably, in the ink medium of the approved direction C: **Harry Clarke's Poe plates and Aubrey Beardsley**. That means mostly solid black masses, ultra-fine white or black ornamental line detail, art-nouveau-gothic patterns of roses and thorns in the clothing, decadent and romantic.

## Who they are

The faces must match the couple. The approved manga character sheets (`ref-minthu.png`, `ref-jue.png`) show who they are in drawn form. Keep their faces and proportions; change only the medium and the clothes.

### Minthư (girl)

- **Face:** small, soft, round. Big dark eyes, usually looking **up** from under her bangs. Slightly puffed cheeks, a pouty "sulky-cute" look. In the Clarke manner the face is pale (white) with delicate fine lines; the eyes are large and dark with long lashes.
- **Hair:** jet-black, straight, long (past the shoulder blades). **Heavy blunt bangs** that cover the eyebrows. Solid black with fine white highlight strands following the head's curve.
- **Bow:** a ribbon bow at the side or back of her head, drawn in black and white only. No colour.
- **Gothic dress:** a long black lace gown with a high lace collar and long sleeves ending in big ruffled cuffs. The lace and the skirt carry an ornate pattern of small roses and thorned vines in white line. A small white rose may sit in her hair beside the bow.

### Jue (boy)

- **Height:** about a head taller than Minthư.
- **Hair:** his real cut. Short, thick and black. The sides and back are short and neat, and the ears are fully visible. The top has more volume and is slightly lifted. A short fringe leaves most of the forehead showing.
- **Glasses:** square **black-framed glasses**. This is the most recognisable detail.
- **Face:** a softer, fuller jaw with gently rounded cheeks; calm half-smile or a broad friendly grin.
- **Accessories:**
  - a single small stud in his LEFT ear only;
  - a thin silver chain necklace with no pendant.
- **Gothic dress:**
  - a black band-collar shirt;
  - a long dark Victorian coat or travelling cloak with a fine thorn-vine pattern along the hems.

## Reference images (in the working folder, never in the repo)

| File | What it is |
|---|---|
| `ref-couple-1.webp` | Real photo. Jue hugs Minthư from behind. |
| `ref-couple-2.webp` | Real photo. Side by side, each resting a fist on their cheek. Their signature pose. |
| `ref-minthu-3/4/5.webp` | Real photos of Minthư, three styles. The same girl. |
| `ref-jue-6.webp` | Real photo of Jue, a selfie in a black band-collar shirt. |
| `ref-minthu.png`, `ref-jue.png` | The approved manga character sheets. These are for **faces and proportions only**, not for line style. |
| `style-c.png` | The approved gothic painting, direction C. Use it as the **medium and mood** reference. |

## The 12 images (ArtKeys)

| Key | Pose |
|---|---|
| `greet` | Both standing, holding hands. Minthư dips a small curtsy, holding her skirt with her free hand. Jue raises his free hand in greeting. |
| `hug` | **The waltz.** Jue supports Minthư mid-turn in a slow waltz, one hand at her back. Her long hair and gown swirl outwards. Both faces visible, looking at each other. |
| `love` | Together they make one big heart with their hands. A single white rose sits in the middle of the heart. |
| `shy` | Both are blushing and looking away. Minthư hides her mouth behind a small black lace fan, and Jue scratches the back of his head. Draw the blush only as fine hatching. |
| `sulk` | They stand side by side, each turned three-quarters away from the other. Their heads are turned away, with puffed cheeks and a small pout. Minthư's chin is up, and Jue looks off to the side. Their inner arms hang relaxed between them, and only their little fingers are hooked together, in the middle of the picture. Use natural anatomy: two arms and two hands each, and no crossed arms. |
| `selfie` | Side by side, each resting a fist on their cheek, looking at the viewer (photo 2). |
| `cheers` | Clinking glasses: she has a tall glass of milk tea with a straw, he has a cocktail in a coupe glass. |
| `adventure` | Running together hand in hand. Her gown and his coat stream behind them, and a few rose petals trail after them in place of speed lines. |
| `girl` | Minthư alone, full body, waving. |
| `boy` | Jue alone, full body, waving. |
| `girlFace` | Minthư, head and shoulders portrait. |
| `boyFace` | Jue, head and shoulders portrait. |

## Medium and colour

- **Pure black and white.** Every pixel is neutral (R = G = B within a few levels). There is no colour anywhere, including the bow and the blush.
- **Black dominates:** hair, gown and coat are solid black masses. Detail is fine white line inside the black, and fine black line on the white skin.
- **Patterns** are roses and thorned vines only.
- **Same line weight and pattern density** across all twelve, so they read as one series.

## Made for a black screen

The app background is black, so a black figure would vanish into it. Every figure gets a **thin continuous white outline (about 2–3 px at 640 px)** around its whole outer silhouette, like a die-cut sticker edge, so it reads clearly on black.

## Forbidden

- No text, letters, numbers, signatures or logos inside the pictures.
- No crosses of any kind:
  - no cross pendants;
  - no cross-shaped ornaments;
  - no crossed lines that read as a cross.
- No runes, sigils or religious symbols.
- No skulls, blood or monsters.
- Nothing from any game.
- Not cartoon-chibi, not vector, not 3D. It must look like a hand-inked plate.

## Technical rules for the finals (checked by script; a file that fails is redrawn)

- PNG, RGBA, **640×640**, transparent background, alpha 0 in all four corners.
- No part of the character within 16 px of any edge.
- No chroma: every opaque pixel neutral.
- The white outline is present all around the silhouette.

## Process

1. Sketch sheet: one image with all 12 poses in a 4×3 grid on a black background, for Jue to approve.
2. Finals, one per key, after approval.
3. Claude checks by machine (size, corners, edges, chroma) and by eye (every face), then installs them in `public/chars/worlds/gothic/`.
