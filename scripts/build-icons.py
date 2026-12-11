#!/usr/bin/env python3
"""Build app icons from the approved transparent artwork.

Input:  assets/branding/icon-artwork-transparent.png  (approved art, transparent background)
Output: assets/branding/app-icon-1024.png   opaque 1024x1024 bundled icon (iOS, favicon)
        assets/branding/icon-foreground.png 1024x1024 transparent foreground (Android adaptive
                                            icon and splash), art kept inside the safe zone
        assets/branding/web/*.png           web app icons (apple-touch-icon 180, PWA 192/512)
        assets/branding/icon-monochrome.png 1024x1024 white silhouette (Android 13+ themed icon)
        assets/branding/notification-icon.png 96x96 white silhouette (Android notification bar)

If you receive an opaque 1024x1024 export instead, save it directly as
assets/branding/app-icon-1024.png and skip this script.

Requires Pillow:  python3 -m pip install pillow
Usage:            python3 scripts/build-icons.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BRANDING = ROOT / "assets" / "branding"
SOURCE = BRANDING / "icon-artwork-transparent.png"
BACKGROUND = (0x17, 0x19, 0x1C, 255)  # brand charcoal, matches brand.json
SIZE = 1024
# Truck + ladder area of app-icon-1024.png, inside the badge and its red offset frame.
TRUCK_BOX = (100, 230, 905, 785)


def fit(art: Image.Image, box: int) -> Image.Image:
    scale = box / max(art.size)
    return art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)


def centered(canvas: Image.Image, art: Image.Image) -> Image.Image:
    canvas.alpha_composite(art, ((SIZE - art.width) // 2, (SIZE - art.height) // 2))
    return canvas


def main() -> None:
    art = Image.open(SOURCE).convert("RGBA")
    art = art.crop(art.getchannel("A").getbbox())

    opaque = centered(Image.new("RGBA", (SIZE, SIZE), BACKGROUND), fit(art, int(SIZE * 0.86)))
    opaque.convert("RGB").save(BRANDING / "app-icon-1024.png")

    # Android adaptive icons crop to the inner ~66%; keep the art inside it.
    foreground = centered(Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0)), fit(art, int(SIZE * 0.62)))
    foreground.save(BRANDING / "icon-foreground.png")
    web = BRANDING / "web"
    web.mkdir(exist_ok=True)
    for name, px in (("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
        opaque.convert("RGB").resize((px, px), Image.LANCZOS).save(web / name)

    # Android draws notification and themed icons from the shape only, so they must be
    # plain white on transparent (Google's guidelines); colored art shows as a white square.
    # Keep only the bright red/yellow truck and ladder, cropped inside the badge's red frame.
    truck = opaque.crop(TRUCK_BOX).convert("RGB")
    mask = Image.new("L", truck.size)
    mask.putdata([255 if max(px) > 140 and max(px) - min(px) > 80 else 0 for px in truck.getdata()])
    truck_white = Image.new("RGBA", truck.size, (255, 255, 255, 0))
    truck_white.putalpha(mask)
    truck_white = truck_white.crop(mask.getbbox())
    centered(Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0)), fit(truck_white, int(SIZE * 0.62))).save(
        BRANDING / "icon-monochrome.png"
    )
    small = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    mark = fit(truck_white, 88)
    small.alpha_composite(mark, ((96 - mark.width) // 2, (96 - mark.height) // 2))
    small.save(BRANDING / "notification-icon.png")
    print("Wrote app-icon-1024.png, icon-foreground.png, monochrome/notification icons and web icons")


if __name__ == "__main__":
    main()
