#!/usr/bin/env python3
"""Build the "First In Exam Prep" header wordmark from Rachel's JPG.

Input:  assets/branding/header-wordmark-source.jpg  black text on white
Output: assets/branding/header-wordmark.png         trimmed, transparent background, text
                                                    recolored to the theme text color so it
                                                    reads on the app's dark header

Requires Pillow:  python3 -m pip install pillow
Usage:            python3 scripts/build-header-wordmark.py
"""
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
BRANDING = ROOT / "assets" / "branding"
SOURCE = BRANDING / "header-wordmark-source.jpg"
OUTPUT = BRANDING / "header-wordmark.png"
HEIGHT = 72  # shown at about 22pt tall, covers @3x screens
COLOR = (0xF5, 0xF5, 0xF4)  # theme text color


def main() -> None:
    src = Image.open(SOURCE).convert("L")
    # Ink becomes opaque light text; paper (and JPEG noise) becomes transparent.
    alpha = ImageChops.invert(src).point(lambda v: 0 if v < 40 else min(255, round((v - 40) * 255 / 175)))
    out = Image.new("RGBA", src.size, COLOR + (0,))
    out.putalpha(alpha)
    out = out.crop(alpha.getbbox())
    out = out.resize((round(out.width * HEIGHT / out.height), HEIGHT), Image.LANCZOS)
    out.save(OUTPUT, optimize=True)
    print(f"wrote {OUTPUT.relative_to(ROOT)} {out.size}")


if __name__ == "__main__":
    main()
