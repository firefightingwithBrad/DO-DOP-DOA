#!/usr/bin/env python3
"""Build the "First In Exam Prep" footer logo from Rachel's JPG.

Input:  assets/branding/footer-logo-source.jpg  black-and-white art + wordmark on white
Output: assets/branding/footer-logo.png         trimmed, transparent background, made for
                                                the app's dark screens:
        - the skull in helmet keeps its white skull and gets a thin light outline (same
          treatment as the header logo) so the black helmet shows on dark backgrounds
        - the black "First In Exam Prep" wordmark is recolored light so it reads on dark

Requires Pillow:  python3 -m pip install pillow
Usage:            python3 scripts/build-footer-logo.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BRANDING = ROOT / "assets" / "branding"
SOURCE = BRANDING / "footer-logo-source.jpg"
OUTPUT = BRANDING / "footer-logo.png"
HEIGHT = 120  # shown at 36pt tall, covers @3x screens
OUTLINE = 0.012
LIGHT = (0xF5, 0xF5, 0xF4)  # theme text color
WORD_COLOR = (0xB7, 0xB9, 0xBE)  # theme textMuted, so the footer stays quiet


def ink_columns(paper: Image.Image) -> list[bool]:
    w, h = paper.size
    px = paper.load()
    return [any(px[x, y] == 0 for y in range(h)) for x in range(w)]


def split_x(paper: Image.Image) -> int:
    """Middle of the widest blank column run between the art and the wordmark."""
    cols = ink_columns(paper)
    w = len(cols)
    best, run_start, best_mid = 0, None, w // 2
    for x in range(w // 5, w * 4 // 5):
        if not cols[x]:
            run_start = x if run_start is None else run_start
            if x - run_start > best:
                best, best_mid = x - run_start, (run_start + x) // 2
        else:
            run_start = None
    return best_mid


def build_art(src: Image.Image) -> Image.Image:
    paper = src.point(lambda v: 255 if v > 200 else 0)
    padded = Image.new("L", (paper.width + 2, paper.height + 2), 255)
    padded.paste(paper, (1, 1))
    ImageDraw.floodfill(padded, (0, 0), 128)
    outside = padded.crop((1, 1, paper.width + 1, paper.height + 1)).point(lambda v: 255 if v == 128 else 0)
    mask = ImageChops.invert(outside).filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: 0 if v < 64 else (255 if v > 192 else v))
    art = Image.merge("RGB", (src, src, src)).convert("RGBA")
    art.putalpha(mask)
    pad = max(2, round(src.height * OUTLINE)) + 2
    size = (src.width + pad * 2, src.height + pad * 2)
    big = Image.new("L", size, 0)
    big.paste(mask, (pad, pad))
    outline = big.filter(ImageFilter.MaxFilter((pad - 2) * 2 + 1)).filter(ImageFilter.GaussianBlur(1))
    out = Image.new("RGBA", size, LIGHT + (0,))
    out.putalpha(outline)
    out.alpha_composite(art, (pad, pad))
    return out.crop(out.getbbox())


def build_word(src: Image.Image) -> Image.Image:
    # Ink becomes opaque light text; paper becomes transparent. Keeps anti-aliasing.
    alpha = ImageChops.invert(src).point(lambda v: 0 if v < 40 else min(255, round((v - 40) * 255 / 175)))
    out = Image.new("RGBA", src.size, WORD_COLOR + (0,))
    out.putalpha(alpha)
    return out.crop(alpha.getbbox())


def main() -> None:
    src = Image.open(SOURCE).convert("L")
    x = split_x(src.point(lambda v: 255 if v > 200 else 0))
    art = build_art(src.crop((0, 0, x, src.height)))
    word = build_word(src.crop((x, 0, src.width, src.height)))
    # Wordmark at ~62% of the art height, vertically centred, as in the source lockup.
    wh = round(art.height * 0.62)
    word = word.resize((round(word.width * wh / word.height), wh), Image.LANCZOS)
    gap = round(art.height * 0.14)
    canvas = Image.new("RGBA", (art.width + gap + word.width, art.height), (0, 0, 0, 0))
    canvas.alpha_composite(art, (0, 0))
    canvas.alpha_composite(word, (art.width + gap, (art.height - wh) // 2))
    scale = HEIGHT / canvas.height
    canvas = canvas.resize((round(canvas.width * scale), HEIGHT), Image.LANCZOS)
    canvas.save(OUTPUT, optimize=True)
    print(f"wrote {OUTPUT.relative_to(ROOT)} {canvas.size} split at x={x}")


if __name__ == "__main__":
    main()
