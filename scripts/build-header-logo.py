#!/usr/bin/env python3
"""Build the small header logo (skull in fire helmet) from Rachel's JPG.

Input:  assets/branding/header-logo-source.jpg  black-and-white art on a white background
Output: assets/branding/header-logo.png         trimmed, transparent outside the art, with a
                                                thin light outline so the black helmet stays
                                                visible on the app's dark header

Only the white that touches the image edges is removed, so the white skull, teeth and
helmet stripes stay solid white.

Requires Pillow:  python3 -m pip install pillow
Usage:            python3 scripts/build-header-logo.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BRANDING = ROOT / "assets" / "branding"
SOURCE = BRANDING / "header-logo-source.jpg"
OUTPUT = BRANDING / "header-logo.png"
HEIGHT = 192  # shown at 32pt tall, so this covers @3x screens with margin
OUTLINE = 0.012  # outline width as a share of the art height
OUTLINE_COLOR = (0xF5, 0xF5, 0xF4)  # theme text color


def main() -> None:
    src = Image.open(SOURCE).convert("L")
    # 0 = ink, 255 = paper. JPEG noise is cleaned by the threshold.
    paper = src.point(lambda v: 255 if v > 200 else 0)
    # Flood the outside paper from a padded border so every edge region is reached.
    padded = Image.new("L", (paper.width + 2, paper.height + 2), 255)
    padded.paste(paper, (1, 1))
    ImageDraw.floodfill(padded, (0, 0), 128)
    outside = padded.crop((1, 1, paper.width + 1, paper.height + 1)).point(lambda v: 255 if v == 128 else 0)
    art_mask = ImageChops.invert(outside)
    # Soften the jagged threshold edge a little.
    art_mask = art_mask.filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: 0 if v < 64 else (255 if v > 192 else v))

    bbox = art_mask.getbbox()
    rgb = Image.merge("RGB", (src, src, src))
    art = rgb.convert("RGBA")
    art.putalpha(art_mask)
    art = art.crop(bbox)
    mask = art_mask.crop(bbox)

    pad = max(2, round(art.height * OUTLINE)) + 2
    canvas_size = (art.width + pad * 2, art.height + pad * 2)
    big_mask = Image.new("L", canvas_size, 0)
    big_mask.paste(mask, (pad, pad))
    size = (pad - 2) * 2 + 1
    outline_mask = big_mask.filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.GaussianBlur(1))

    out = Image.new("RGBA", canvas_size, OUTLINE_COLOR + (0,))
    out.putalpha(outline_mask)
    out.alpha_composite(art, (pad, pad))

    scale = HEIGHT / out.height
    out = out.resize((round(out.width * scale), HEIGHT), Image.LANCZOS)
    out.save(OUTPUT, optimize=True)
    print(f"wrote {OUTPUT.relative_to(ROOT)} {out.size}")


if __name__ == "__main__":
    main()
