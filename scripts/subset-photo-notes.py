"""Refresh the optional photo-note subset after building the published albums.

Run python scripts/subset-photo-notes.py /path/to/NotoSerifSC.ttf with
fonttools[woff] installed. The site build itself uses the checked-in WOFF2.
"""
from argparse import ArgumentParser
from html.parser import HTMLParser
from pathlib import Path
import re

from fontTools import subset
from fontTools.ttLib import TTFont


class Notes(HTMLParser):
    def __init__(self):
        super().__init__()
        self.text = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ("data-story-text", "data-story-signature") and value:
                self.text.append(value)


def main():
    web = Path(__file__).resolve().parents[1] / "apps/web"
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("font", type=Path)
    parser.add_argument("--dist", type=Path, default=web / "dist")
    args = parser.parse_args()
    assets = web / "src/assets/reading-fonts"
    notes = Notes()
    for page in (args.dist / "albums").rglob("*.html"):
        notes.feed(page.read_text(encoding="utf-8"))
    if not notes.text:
        parser.error("Build the albums with photo notes first.")

    # The back of the print and its controls are inserted by the lightbox.
    chars = {ord(c) for c in "".join(notes.text) + "翻至背面返回照片" if c.isprintable()}
    for group in ("cover", "archive", "other", "album-extra"):
        with TTFont(assets / f"notoserifsc-{group}.woff2") as existing:
            chars.difference_update(existing.getBestCmap())

    font = TTFont(args.font, recalcTimestamp=False)
    if not chars.issubset(font.getBestCmap()):
        parser.error("Source font does not cover all photo-note characters.")
    subsetter = subset.Subsetter()
    subsetter.populate(unicodes=chars)
    subsetter.subset(font)
    font.flavor = "woff2"
    ranges = ",".join(f"U+{cp:X}" for cp in sorted(font.getBestCmap()))
    css = assets / "album-extra.css"
    updated, count = re.subn(
        r"(notoserifsc-stories\.woff2[^;]+;\s*unicode-range: )[^;]+;",
        lambda match: match[1] + ranges + ";", css.read_text(encoding="utf-8"),
    )
    if count != 1:
        parser.error("Expected one photo-note font declaration.")
    font.save(assets / "notoserifsc-stories.woff2")
    css.write_text(updated, encoding="utf-8")
    print(f"Included {len(chars)} extra photo-note characters.")


if __name__ == "__main__":
    main()
