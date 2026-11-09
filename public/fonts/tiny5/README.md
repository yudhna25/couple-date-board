# Tiny5 for Pixel display

Self-hosted latin, latin-ext and vietnamese subsets (weight 400), under the SIL Open Font License 1.1.

- Source: https://fonts.googleapis.com/css2?family=Tiny5&display=swap (requested with a modern browser User-Agent; files served from https://fonts.gstatic.com/s/tiny5/v4/)
- Upstream: https://github.com/google/fonts/tree/main/ofl/tiny5
- Why not next/font: its bundled metadata omits the vietnamese subset, though Google serves it.
- Each subset is declared in src/styles/fonts.css with its Google unicode-range.
