# Art brief: Gothic world scene paintings

Art director: Claude. Artist: Codex `gpt-6.2-sol`, effort `xhigh`.
Spec: `docs/superpowers/specs/2026-11-20-gothic-world-design.md` §8. Mascot brief: `gothic-mascots-brief.md` (v3). Approved mock: `docs/superpowers/mocks/2026-11-20-gothic-v2/`.

## The medium (the same as the 12 approved mascots)

Use the medium of the mock home painting `c.jpg` and the approved mascots (`docs/superpowers/art/gothic-mascots-v3/`):
- **Strictly black and white.** Every pixel is neutral; no tint at all.
- **An ornate ink-and-engraving plate:** fine line work, stipple, cross-hatching and textured stone.
- **Chiaroscuro:**
  - a single light, usually the moon, behind the subject;
  - most of the frame in deep black.
- **Gothic world details:** pointed arches, white roses and thorned vines, castle towers.
- **Minthư and Jue appear as faceless dark silhouettes,** never with readable faces:
  - her: long straight hair, blunt bangs, the bow, the lace gown;
  - him: taller, short hair, the long Victorian coat.
- **Forbidden:**
  - text;
  - crosses of any kind, including window bars or swords forming one;
  - halos, wings, crowns of thorns or religious symbols;
  - skulls or blood;
  - anything from a game;
  - anything explicit.
- **Edges:** every painting falls off to pure black `#000` (the app background) at its borders.

## The seven paintings

| File | Size | Where the app shows it | Content and layout rules |
|---|---|---|---|
| `home.png` | 1024×1536 portrait | Home screen behind the hanging sign. Desktop shows it as a centred plate 560 px wide. | **The finished version of `c.jpg`.** Same composition, the one the couple loves: the waltz seen from behind under a full moon, framed by thorn-and-rose arches, with castle towers left and right. Keep the same placement: the scene band roughly 15%–58% of the height. The top 15% stays black (the sign hangs there), and the bottom 42% fades to pure black (names and countdown sit there). Polish the detail to mascot quality. |
| `journey.png` | 1024×1024 | Header of the day's journey; the date is written in the empty centre | **The finished version of `c-v.jpg`:** a wreath of thorned vines with one large white rose at the lower left. Add two hands reaching in from below, her lace cuff from the left and his coat sleeve from the right, fingertips almost touching at the bottom of the wreath. The **centre circle (about 48% of the width) stays empty and black**, because text sits there. |
| `vibe-food.png` | 1536×640 | A stage of type "ăn uống" (food), shown 150 px tall, full width, darkened in the lower half | A candlelit dinner in a gothic hall: a long table with candelabra, silver and roses. The two sit facing each other, as silhouettes against tall moonlit windows. |
| `vibe-move.png` | 1536×640 | A stage of type "di chuyển" (travel) | A black horse-drawn carriage on a winding moonlit road toward a spired castle, the couple's silhouettes in its lit window. Or the couple on the carriage step, her hand in his. |
| `vibe-main.png` | 1536×640 | The main stage of a date (an outing, a show, an event) | From behind, the couple in a velvet opera box looking down at a stage bathed in light. Ornate balcony, heavy curtains. |
| `vibe-chill.png` | 1536×640 | A stage of type "thư giãn" (relax) | A stone bench in a moonlit rose garden. She leans her head on his shoulder; his coat is around her. Fountain, roses and thorns. |
| `vibe-surprise.png` | 1536×640 | A stage of type "bất ngờ" (surprise) | From behind, he covers her eyes with his hands as he leads her toward a gazebo glowing with candles, at the end of a path of rose petals. |

**Layout rule for the five `vibe-*` paintings:**
- Keep the subject in the **central 60% of the width** and the **upper 60% of the height**, because the app darkens the lower half.
- The left and right edges fade to black.

## Process and checks

1. Codex paints all seven.
2. Claude checks them:
   - sizes;
   - neutral pixels;
   - black edges;
   - the empty centre of `journey.png`;
   - the black top and bottom of `home.png`;
   - by eye.
3. The paintings go into the mock to be seen in place, and Jue approves.
4. They are installed in `public/worlds/gothic/` during the implementation.
