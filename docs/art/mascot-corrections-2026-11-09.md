# Anime mascot corrections — 2026-11-09

The crowded Anime sheet contained waist-up scenes, and exact grid slicing removed some hair and silhouette details. Adding transparent margins to those slices could not restore the missing anatomy. All twelve Anime images were therefore generated separately using the built-in image-generation tool (no API fallback).

Final project assets: `public/chars/worlds/anime/{greet,love,shy,sulk,hug,selfie,cheers,adventure,boy,girl,boyFace,girlFace}.webp`.

![Corrected Anime collection](anime-full-figures.jpg)

Eight complete couple scenes, two full figures, two intentionally head-and-shoulders portraits. Each generated original was visually inspected. Output: 640×640 WebP, with a minimum 48px transparent safe margin, retaining real alpha. The single-image formatting script checks the actual alpha bounds. Art is never stretched or cut into tiles. The original sheet script now rejects Anime to prevent reintroducing the grid crop. The Anime buddy-card placement also keeps the feet inside its clipped card.

## References

Reference 1: previous Nagumo × Osaragi manga sheet for identity and inking, explicitly marked as a flawed composition rather than a cropping template. Reference 2: user-supplied color reference of Nagumo and Osaragi at a table, for wardrobe and character identity. User originals remain outside the repository.

## Final prompt set

Every full-figure prompt used this common prefix, followed by its pose below:

> Create ONE production-ready transparent mascot illustration of the adult romantic couple Nagumo x Osaragi from Sakamoto Days. Reference 1 is ONLY the character identity / delicate manga-ink / warm ivory monochrome style reference; it is a flawed crowded sheet, DO NOT repeat its sheet composition or cropped bodies. Reference 2 supplies accurate adult characters and clothing. Nagumo: messy black layered hair falling over eyes, charming teasing smile, off-white coat, charcoal vest, white shirt, loose dark tie, dark trousers, black shoes. Osaragi: long straight black hair, blunt fringe, huge calm dark eyes, full black lace dress with long sleeves, intricate black lace headveil, dark shoes. Use the same clean hand-drawn manga linework, subtle screentone, dark charcoal ink and soft warm ivory fabric, tiny restrained wine-red accents. Cute stylized adult mascots with expressive faces, medium large heads but adult identities. Essential COMPOSITION: ONE isolated complete scene ONLY, two FULL-LENGTH figures, entire top hair and entire shoes and full dress hem ALL visible, their silhouettes contained INSIDE the central 76% of a square canvas, at least 12% empty TRANSPARENT margin on EVERY edge. No feet or hair touching any edge, no bust crops, no frames, no backgrounds, no floor, no shadows, no lettering, no watermark. Real transparent alpha. Give faces delicate lively detail and keep hands anatomically plausible. Pose:

- **greet:** Both standing next to each other, Nagumo waving cheerfully with one hand, Osaragi waving shyly with a tiny smile, their free hands gently holding. Both entire figures and shoes visible.
- **love:** Standing close and leaning together, each cradling one small wine-red paper heart in front of the chest, Nagumo smiling softly, Osaragi blushing with eyes gently closed. Full figures.
- **shy:** They face slightly towards one another, blushing, Nagumo rubbing the back of his neck, Osaragi hiding a small smile behind her lace sleeve, pinkies secretly linked. Full figures.
- **sulk:** Full-length, back to back in playful pretend annoyance, Nagumo folds his arms and looks sideways fondly, Osaragi pouts with puffed cheeks, their pinkies still touch behind them. Their whole heads, long coat, skirt hem and shoes all fully visible.
- **hug:** A warm romantic embrace, Nagumo lifting Osaragi in his arms a little while she hugs his shoulders and smiles with closed eyes; her legs bent naturally and both her feet visible below her full flowing black dress, his entire trouser legs and shoes visible. Entire full figures, no cutoffs.
- **selfie:** Full-length, standing close as Nagumo holds a small dark smartphone high and takes a selfie, Osaragi leans towards him and makes a tiny peace sign. Both full figures with shoes and headveil intact.
- **cheers:** Full-length, standing close and clinking two tall iced-tea glasses, Nagumo smiling, Osaragi with a calm little smile and blush. Entire figures with complete shoes and full dress hem visible.
- **adventure:** Full-length playful ballroom twirl: Nagumo raises one arm holding Osaragi's hand, she spins gently under it with her flowing lace skirt, both smiling fondly. Calm elegant romance rather than action. Both entire figures, all shoes, both tops of heads fully visible.
- **boy:** This image contains ONLY Nagumo, the man. Full-length standing with a relaxed lean, one hand in trouser pocket and the other hand waving, warm mischievous smile. Coat hem and both shoes fully visible. Do NOT include Osaragi or any other character.
- **girl:** This image contains ONLY Osaragi, the woman. Full-length standing with one hand gently holding her long black lace skirt and the other making a tiny shy wave, calm small smile. Full headveil, full hair, dress hem and both shoes visible. Do NOT include Nagumo or any other character.

Every portrait prompt used this prefix:

> ONE individual avatar portrait, head and shoulders, for the couple website. Reference 1 establishes the adult manga identity and ink style, reference 2 establishes wardrobe and face. Do not make a sheet or grid. Warm ivory / charcoal manga linework, delicate ink and restrained screentone, recognizable Nagumo x Osaragi style matching the references. True transparent background. Square canvas, whole complete HEAD INCLUDING EVERY HAIR TIP / HEADVEIL, with at least 15% EMPTY TRANSPARENT SPACE ABOVE and on both sides. No hair or veil touches the canvas boundary; avoid any straight line cutting the top of the head. No circle, frame, background, text or watermark. Only ONE character. Composition carefully framed as a generous avatar bust.

- **boyFace:** Nagumo ONLY: shaggy black layered hair with the COMPLETE top silhouette and every loose hair visible, smiling warmly, white shirt, loose tie, dark vest, ivory coat at shoulders. Crop just below chest in a natural shoulder silhouette.
- **girlFace:** Osaragi ONLY: the COMPLETE rounded top of her black lace headveil and hair visible, long straight black hair and blunt bangs, large calm dark eyes, tiny warm smile and blush, intricately inked black lace at neck and shoulders. Crop just below chest in a natural shoulder silhouette.

Generated source filenames, final sizes and alpha bounds are recorded in `public/chars/worlds/anime/assets.json`. Original PNGs remain in the generator output folder; final project WebPs are committed. The six-world overview was refreshed to show the corrected Anime collection.
