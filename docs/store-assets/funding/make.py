"""Make the GitHub Sponsors and Patreon artwork from the game's own loading pictures.

python3 -I docs/store-assets/funding/make.py .   (from the top folder; needs Pillow)
"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

REPO = sys.argv[1]
OUT = os.path.join(REPO, "docs/store-assets/funding")
os.makedirs(OUT, exist_ok=True)
NAVY = (14, 36, 59)
YELLOW = (254, 206, 0)
WHITE = (255, 255, 255)
BOLD = os.path.join(REPO, "vendor/fonts/rubik-800.woff2")
MED = os.path.join(REPO, "vendor/fonts/rubik-500.woff2")


def scene(name):
    return Image.open(os.path.join(REPO, "icons/scenes/big", name + ".webp")).convert("RGB")


def cover(im, w, h, fx=0.5, fy=0.5):
    """Scale to fill w x h and crop round the point (fx, fy)."""
    k = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x = min(max(round(im.width * fx - w / 2), 0), im.width - w)
    y = min(max(round(im.height * fy - h / 2), 0), im.height - h)
    return im.crop((x, y, x + w, y + h))


def shade(im, box, frm, to, colour=NAVY, horizontal=True):
    """A gradient of `colour` over box, alpha frm -> to."""
    x0, y0, x1, y1 = box
    over = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    n = (x1 - x0) if horizontal else (y1 - y0)
    for i in range(n):
        a = round(frm + (to - frm) * (i / max(n - 1, 1)) ** 1.4)
        if horizontal:
            d.line([(x0 + i, y0), (x0 + i, y1)], fill=colour + (a,))
        else:
            d.line([(x0, y0 + i), (x1, y0 + i)], fill=colour + (a,))
    return Image.alpha_composite(im.convert("RGBA"), over)


def font(path, size):
    return ImageFont.truetype(path, size)


def text(d, xy, s, f, fill=WHITE, shadow=True):
    if shadow:
        d.text((xy[0] + 2, xy[1] + 3), s, font=f, fill=(0, 0, 0, 120))
    d.text(xy, s, font=f, fill=fill)


def save(im, name, q=90):
    im.convert("RGB").save(os.path.join(OUT, name), quality=q, optimize=True, progressive=True)
    print(name, im.size)


# 1. Patreon cover, 1600 x 400: five seasons side by side, no text (the avatar and name sit under it,
#    at the bottom in the middle, so nothing important goes there).
def patreon_cover():
    W, H, n, gap = 1600, 400, 5, 6
    picks = [("smaland", 0.5, 0.55), ("dalarna", 0.5, 0.5), ("granna", 0.6, 0.5), ("abisko", 0.45, 0.5), ("stockholm", 0.5, 0.5)]
    im = Image.new("RGB", (W, H), NAVY)
    w = (W - gap * (n - 1)) // n
    x = 0
    for i, (name, fx, fy) in enumerate(picks):
        ww = W - x if i == n - 1 else w
        im.paste(cover(scene(name), ww, H, fx, fy), (x, 0))
        x += ww + gap
    im = shade(im, (0, H - 140, W, H), 0, 170, horizontal=False)
    save(im, "patreon-cover.jpg")


# 2. A wide banner for the GitHub Sponsors introduction and the Patreon about text, 1280 x 480.
def banner():
    W, H = 1280, 480
    im = cover(scene("feud"), W, H, 0.58, 0.55)
    im = shade(im, (0, 0, 760, H), 245, 0)
    d = ImageDraw.Draw(im)
    d.rectangle((56, 92, 63, 300), fill=YELLOW)
    text(d, (88, 84), "Free games.", font(BOLD, 66))
    text(d, (88, 158), "No ads.", font(BOLD, 66))
    text(d, (88, 232), "Open source.", font(BOLD, 66), fill=YELLOW)
    text(d, (60, 340), "Support Svenska Rallyt", font(MED, 34))
    text(d, (60, 384), "and the other things I make", font(MED, 34))
    save(im, "sponsor-banner.jpg")


# 3. One picture per tier, 1200 x 675 (16:9), the tier's name at the bottom left.
TIERS = [
    ("tier-1-fika.jpg", "smaland", 0.5, 0.6, "Fika", "A coffee for the next track"),
    ("tier-2-co-driver.jpg", "riksgransen", 0.5, 0.55, "Co-driver", "Follow along as it is built"),
    ("tier-3-rally-driver.jpg", "granna", 0.55, 0.5, "Rally driver", "Help choose what comes next"),
    ("tier-4-team.jpg", "goteborg", 0.5, 0.5, "Team", "Your name with the game"),
    ("tier-5-sponsor.jpg", "stockholm", 0.5, 0.5, "Sponsor", "For companies who like open source"),
]


def tiers():
    W, H = 1200, 675
    for fname, name, fx, fy, title, sub in TIERS:
        im = cover(scene(name), W, H, fx, fy)
        im = shade(im, (0, H - 300, W, H), 0, 225, horizontal=False)
        d = ImageDraw.Draw(im)
        d.rectangle((56, H - 205, 63, H - 62), fill=YELLOW)
        text(d, (86, H - 215), title, font(BOLD, 84))
        text(d, (88, H - 110), sub, font(MED, 38), fill=YELLOW)
        save(im, fname)


# 4. A square picture for a Patreon post or social media, 1080 x 1080.
def square():
    S = 1080
    im = cover(scene("feud"), S, S, 0.5, 0.5)
    im = shade(im, (0, 0, S, 420), 235, 0, horizontal=False)
    d = ImageDraw.Draw(im)
    text(d, (70, 70), "Svenska Rallyt", font(BOLD, 96))
    text(d, (74, 190), "Free 3D rally through Sweden", font(MED, 44), fill=YELLOW)
    text(d, (74, 250), "No ads. Open source. Browser, Android, Linux.", font(MED, 36))
    save(im, "square.jpg")


patreon_cover()
banner()
tiers()
square()
