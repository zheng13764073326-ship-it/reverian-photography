"""Refresh the album and photo-note subsets after building published albums.

Run python scripts/subset-photo-notes.py NotoSerifSC.ttf NotoSansSC.ttf with
fonttools[woff] installed. The site build itself uses the checked-in WOFF2.
"""
from argparse import ArgumentParser
from html.parser import HTMLParser
from pathlib import Path
import re

from fontTools import subset
from fontTools.ttLib import TTFont


class AlbumText(HTMLParser):
    ignored = {"script", "style", "noscript", "template", "svg"}

    def __init__(self):
        super().__init__()
        self.depth = 0
        self.album = set()
        self.notes = set()

    def handle_starttag(self, tag, attrs):
        if tag in self.ignored:
            self.depth += 1
        if not self.depth and tag == "a":
            data = dict(attrs)
            # A photo without a note can still have a location in the viewer.
            if data.get("data-story-text"):
                self.notes.update(data["data-story-text"])
            elif data.get("data-caption"):
                self.album.update(data["data-caption"])

    def handle_endtag(self, tag):
        if tag in self.ignored:
            self.depth -= 1

    def handle_data(self, text):
        if not self.depth:
            self.album.update(text)


def write_subset(source, chars, target, css):
    font = TTFont(source, recalcTimestamp=False)
    points = {ord(c) for c in chars if c.isprintable()}
    # Arrows and decorative symbols can come from the system symbol font.
    missing = points.difference(font.getBestCmap())
    if any(chr(cp).isalnum() for cp in missing):
        raise ValueError(f"{source} lacks letters: {sorted(missing)}")
    subsetter = subset.Subsetter()
    subsetter.populate(unicodes=points)
    subsetter.subset(font)
    font.flavor = "woff2"
    ranges = ",".join(f"U+{cp:X}" for cp in sorted(font.getBestCmap()))
    updated, count = re.subn(
        rf"({re.escape(target.name)}[^;]+;\s*unicode-range: )[^;]+;",
        lambda match: match[1] + ranges + ";", css,
    )
    if count != 1:
        raise ValueError(f"Expected one declaration for {target.name}")
    font.save(target)
    print(f"{target.name}: {len(font.getBestCmap())} glyphs")
    return updated


def main():
    web = Path(__file__).resolve().parents[1] / "apps/web"
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("serif", type=Path)
    parser.add_argument("sans", type=Path)
    parser.add_argument("--dist", type=Path, default=web / "dist")
    args = parser.parse_args()
    assets = web / "src/assets/reading-fonts"
    text = AlbumText()
    for page in (args.dist / "albums").rglob("*.html"):
        text.feed(page.read_text(encoding="utf-8"))
    if not text.notes:
        parser.error("Build the albums with photo notes first.")
    text.notes.update("翻至背面返回照片")

    path = assets / "album-extra.css"
    css = path.read_text(encoding="utf-8")
    for family, source in (("notosanssc", args.sans), ("notoserifsc", args.serif)):
        shared = set()
        for group in ("cover", "archive", "other"):
            with TTFont(assets / f"{family}-{group}.woff2") as existing:
                shared.update(map(chr, existing.getBestCmap()))
        css = write_subset(source, text.album - shared, assets / f"{family}-album-extra.woff2", css)
        if family == "notoserifsc":
            css = write_subset(source, text.notes - shared - text.album, assets / "notoserifsc-stories.woff2", css)
    path.write_text(css, encoding="utf-8")


if __name__ == "__main__":
    main()
