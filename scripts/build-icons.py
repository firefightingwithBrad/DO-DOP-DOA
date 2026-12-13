#!/usr/bin/env python3
"""Build app icons from the approved logo (skull in a fire helmet, black on white, no text).

Input:  assets/branding/icon-logo-source.jpg   approved logo, black art on a white background
Output: assets/branding/icon-artwork-transparent.png  logo cut out: black art, white fill inside
                                            the outline, transparent outside
        assets/branding/app-icon-1024.png   opaque 1024x1024 bundled icon (iOS, favicon)
        assets/branding/icon-foreground.png 1024x1024 transparent foreground (Android adaptive
                                            icon), art kept inside the safe-zone circle
        assets/branding/splash-icon.png     logo with a white outline so the black helmet shows
                                            on the charcoal splash background
        assets/branding/web/*.png           web app icons (apple-touch-icon 180, PWA 192/512)
        assets/branding/play-store-icon-512.png  512x512 Google Play listing icon
        assets/branding/icon-monochrome.png 1024x1024 white silhouette (Android 13+ themed icon)
        assets/branding/notification-icon.png 96x96 white silhouette (Android notification bar)

Requires Pillow:  python3 -m pip install pillow
Usage:            python3 scripts/build-icons.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BRANDING = ROOT / "assets" / "branding"
SOURCE = BRANDING / "icon-logo-source.jpg"
ICON_BACKGROUND = (255, 255, 255, 255)  # the logo is drawn black on white
SIZE = 1024
# Android adaptive icons show a 72/108 window and guarantee a circle of 66/108 (the safe zone).
SAFE_RADIUS = SIZE * 33 / 108


def levels(gray: Image.Image, dark: int, light: int) -> Image.Image:
    """Ink alpha: 255 at or below `dark`, 0 at or above `light`, smooth between (keeps antialiasing)."""
    span = light - dark
    return gray.point(lambda v: 255 if v <= dark else 0 if v >= light else round(255 * (light - v) / span))


def cut_out(source: Image.Image) -> tuple[Image.Image, Image.Image]:
    """Returns (logo RGBA, ink mask). Outside the outline is transparent; inside is white."""
    gray = source.convert("L")
    ink = levels(gray, 70, 190)
    ink = ink.crop(ink.point(lambda v: 255 if v > 128 else 0).getbbox())
    pad = 24
    padded = Image.new("L", (ink.width + 2 * pad, ink.height + 2 * pad), 0)
    padded.paste(ink, (pad, pad))
    ink = padded

    # Everything the background flood can't reach from the corner is inside the logo.
    solid = ink.point(lambda v: 255 if v > 100 else 0)
    flood = solid.copy()
    ImageDraw.floodfill(flood, (0, 0), 128)
    inside = flood.point(lambda v: 0 if v == 128 else 255)
    inside = inside.filter(ImageFilter.GaussianBlur(1.2))

    logo = Image.new("RGBA", ink.size, (255, 255, 255, 0))
    logo.putalpha(inside)
    black = Image.new("RGBA", ink.size, (0, 0, 0, 255))
    black.putalpha(ink)
    logo.alpha_composite(black)
    return logo, ink


def fit(art: Image.Image, width: int, height: int | None = None) -> Image.Image:
    scale = min(width / art.width, (height or width) / art.height)
    return art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)


def centered(canvas: Image.Image, art: Image.Image) -> Image.Image:
    canvas.alpha_composite(art, ((canvas.width - art.width) // 2, (canvas.height - art.height) // 2))
    return canvas


def safe_zone_fit(art: Image.Image) -> Image.Image:
    """Largest centered size whose visible pixels all sit inside the adaptive-icon safe circle."""
    alpha = art.getchannel("A").point(lambda v: 255 if v > 24 else 0)
    w, h = art.size
    cx, cy = w / 2, h / 2
    far = 0.0
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            if alpha.getpixel((x, y)):
                far = max(far, ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5)
    scale = (SAFE_RADIUS - 6) / far
    return art.resize((round(w * scale), round(h * scale)), Image.LANCZOS)


def white_outline(art: Image.Image, width: int) -> Image.Image:
    alpha = art.getchannel("A").point(lambda v: 255 if v > 24 else 0)
    padded = Image.new("L", (art.width + 4 * width, art.height + 4 * width), 0)
    padded.paste(alpha, (2 * width, 2 * width))
    grown = padded.filter(ImageFilter.MaxFilter(2 * width + 1)).filter(ImageFilter.GaussianBlur(1))
    out = Image.new("RGBA", padded.size, (255, 255, 255, 0))
    out.putalpha(grown)
    out.alpha_composite(art, (2 * width, 2 * width))
    return out


def white_silhouette(ink: Image.Image) -> Image.Image:
    """Android notification and themed icons use only the alpha shape, so draw the black ink white."""
    art = Image.new("RGBA", ink.size, (255, 255, 255, 0))
    art.putalpha(ink)
    return art


def main() -> None:
    logo, ink = cut_out(Image.open(SOURCE))
    logo.save(BRANDING / "icon-artwork-transparent.png")

    # Full-bleed square icon: the logo is taller than wide, so height sets the size.
    opaque = centered(Image.new("RGBA", (SIZE, SIZE), ICON_BACKGROUND), fit(logo, int(SIZE * 0.84), int(SIZE * 0.84)))
    opaque.convert("RGB").save(BRANDING / "app-icon-1024.png")

    # Google Play listing icon: 512x512 32-bit PNG; Play rounds the corners itself.
    opaque.resize((512, 512), Image.LANCZOS).save(BRANDING / "play-store-icon-512.png")

    centered(Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0)), safe_zone_fit(logo)).save(
        BRANDING / "icon-foreground.png"
    )

    splash = white_outline(fit(logo, 900), 14)
    centered(Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0)), fit(splash, int(SIZE * 0.9))).save(
        BRANDING / "splash-icon.png"
    )

    web = BRANDING / "web"
    web.mkdir(exist_ok=True)
    for name, px in (("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
        opaque.convert("RGB").resize((px, px), Image.LANCZOS).save(web / name)

    silhouette = white_silhouette(ink)
    centered(Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0)), safe_zone_fit(silhouette)).save(
        BRANDING / "icon-monochrome.png"
    )
    small = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    centered(small, fit(silhouette, 88)).save(BRANDING / "notification-icon.png")
    print("Wrote app, Play Store, adaptive, splash, monochrome, notification and web icons")


if __name__ == "__main__":
    main()
