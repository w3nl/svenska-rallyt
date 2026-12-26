# Draws the app icons (python3 tools/icons.py, needs Pillow): the two neighbours' cars (js/feud.js), one square and
# one round, glowering side by side on the road, with Sweden's flag for a sky. The maskable icon keeps everything inside the middle 80 %.
# Also the Android app's launcher icons (android/app/src/main/res): the square icon for Android 7, and for Android 8
# and newer the adaptive icon's foreground (everything that matters inside the middle 66 of 108 dp) and the cars in one
# colour for themed icons.
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), "..", "icons")
BLUE, YELLOW, GREEN, ROAD, WHITE, DARK, RED = (0, 106, 167), (254, 204, 2), (120, 176, 79), (111, 109, 114), (246, 243, 238), (27, 29, 34), (200, 16, 46)

def car(d, P, R, cx, boxy, body, dark=DARK, lamp=(255, 246, 214)):
    # one of the two, seen from the front, glowering at the other: the square estate with its luggage, or the round one
    c = lambda x, y: P(cx + x, y)
    for x in (-0.185, 0.115):
        d.rounded_rectangle([*c(x, 0.76), *c(x + 0.07, 0.89)], radius=R * 0.02, fill=dark)
    if boxy:
        if body[:3] != (255, 255, 255):
            d.rounded_rectangle([*c(-0.11, 0.365), *c(0.01, 0.43)], radius=R * 0.012, fill=RED); d.rounded_rectangle([*c(0.02, 0.38), *c(0.11, 0.43)], radius=R * 0.012, fill=(46, 110, 66))
        d.rectangle([*c(-0.13, 0.425), *c(0.13, 0.442)], fill=dark)
        d.rounded_rectangle([*c(-0.15, 0.45), *c(0.15, 0.68)], radius=R * 0.02, fill=body)
        d.polygon([c(-0.115, 0.485), c(0.115, 0.485), c(0.135, 0.60), c(-0.135, 0.60)], fill=dark)
        d.rounded_rectangle([*c(-0.19, 0.61), *c(0.19, 0.83)], radius=R * 0.025, fill=body)
        d.rectangle([*c(-0.075, 0.665), *c(0.075, 0.735)], fill=dark)
        lamps = [("r", x) for x in (-0.13, 0.13)]
    else:
        d.pieslice([*c(-0.155, 0.45), *c(0.155, 0.85)], 180, 360, fill=body)
        d.pieslice([*c(-0.115, 0.49), *c(0.115, 0.74)], 180, 360, fill=dark if body != dark else (0, 0, 0))
        d.rounded_rectangle([*c(-0.19, 0.61), *c(0.19, 0.83)], radius=R * 0.085, fill=body)
        d.ellipse([*c(-0.065, 0.655), *c(0.065, 0.765)], fill=dark)
        lamps = [("o", x) for x in (-0.13, 0.13)]
    for kind, x in lamps:
        (d.ellipse if kind == "o" else d.rectangle)([*c(x - 0.043, 0.657), *c(x + 0.043, 0.743)], fill=lamp)
        e = 1 if x < 0 else -1 # the frown: a lid that comes down towards the middle
        d.polygon([c(x - e * 0.046, 0.65), c(x + e * 0.056, 0.64), c(x + e * 0.056, 0.71), c(x - e * 0.046, 0.664)], fill=body)
    d.rounded_rectangle([*c(-0.2, 0.775), *c(0.2, 0.812)], radius=R * 0.018, fill=dark if boxy else (214, 219, 224) if body[:3] != (255, 255, 255) else body)

def draw(size, pad=0.0):
    S = 2048
    im = Image.new("RGB", (S, S), BLUE)
    d = ImageDraw.Draw(im)
    k = 1 - 2 * pad
    P = lambda x, y: (S * pad + x * S * k, S * pad + y * S * k)
    # the sky is Sweden's flag
    d.rectangle([*P(-1, 0.21), *P(2, 0.35)], fill=YELLOW)
    d.rectangle([*P(0.43, -1), *P(0.57, 2)], fill=YELLOW)
    d.rectangle([*P(-1, 0.70), *P(2, 2)], fill=GREEN)
    d.rectangle([*P(-1, 0.80), *P(2, 2)], fill=ROAD)
    for x in (-0.31, 0.01, 0.33, 0.65, 0.97):
        d.rectangle([*P(x, 0.935), *P(x + 0.18, 0.96)], fill=WHITE)
    # the two neighbours' cars side by side
    car(d, P, S * k, 0.265, True, (150, 199, 226))
    car(d, P, S * k, 0.735, False, (24, 62, 48))
    return im.resize((size, size), Image.LANCZOS)

def mono(size):
    # the two cars alone, in white on transparent, inside the adaptive icon's safe zone (Android 13 themed icons)
    S = 2048
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    k = 66 / 108
    P = lambda x, y: (S * (0.5 + (x - 0.5) * k), S * (0.5 + (y - 0.62) * k))
    for cx, boxy in ((0.265, True), (0.735, False)):
        car(d, P, S * k, cx, boxy, (255, 255, 255, 255), (0, 0, 0, 0), (0, 0, 0, 0))
    return im.resize((size, size), Image.LANCZOS)

for name, size, pad in [("icon-32.png", 32, 0), ("apple-touch-icon.png", 180, 0), ("icon-192.png", 192, 0), ("icon-512.png", 512, 0), ("icon-maskable-512.png", 512, 0.1)]:
    draw(size, pad).save(os.path.join(OUT, name))
RES = os.path.join(os.path.dirname(__file__), "..", "android", "app", "src", "main", "res")
for dpi, k in [("mdpi", 1), ("hdpi", 1.5), ("xhdpi", 2), ("xxhdpi", 3), ("xxxhdpi", 4)]:
    os.makedirs(os.path.join(RES, "mipmap-" + dpi), exist_ok=True)
    draw(round(48 * k), 0).save(os.path.join(RES, "mipmap-" + dpi, "ic_launcher.png"))
os.makedirs(os.path.join(RES, "drawable-xxxhdpi"), exist_ok=True)
# 108 dp at xxxhdpi; the artwork fills it all, its middle 66 dp (pad 21/108) holds the two cars
draw(432, 21 / 108).save(os.path.join(RES, "drawable-xxxhdpi", "ic_launcher_foreground.png"))
mono(432).save(os.path.join(RES, "drawable-xxxhdpi", "ic_launcher_monochrome.png"))
print("icons written")
