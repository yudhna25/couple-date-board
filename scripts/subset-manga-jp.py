"""Build the manga captions from a local Noto Serif JP variable font using FontTools with Brotli."""

from argparse import ArgumentParser
from pathlib import Path

GLYPHS = "第話作・連載中予告完秘済本日の予定ヒロインーはやく行こ！つづく次回二人物語、まだ下書続…!?◆「」デトボド×今＋目もじ単全収録登場タあとがき設選ワル特色体"
OUTPUT = Path(__file__).resolve().parents[1] / "public" / "fonts"


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Local NotoSerifJP[wght].ttf")
    source = parser.parse_args().source

    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    code_points = sorted({ord(glyph) for glyph in GLYPHS})
    with TTFont(source) as variable:
        missing = set(code_points) - variable.getBestCmap().keys()
        if missing:
            parser.error("Source lacks " + ", ".join(f"U+{code:X}" for code in sorted(missing)))
        for weight in (700, 900):
            font = instantiateVariableFont(variable, {"wght": weight}, updateFontNames=True)
            subsetter = subset.Subsetter()
            subsetter.populate(unicodes=code_points)
            subsetter.subset(font)
            font.flavor = "woff2"
            font.save(OUTPUT / f"manga-jp-serif-{weight}.woff2")
    print("unicode-range: " + ", ".join(f"U+{code:X}" for code in code_points) + ";")


if __name__ == "__main__":
    main()
