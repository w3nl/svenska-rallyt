"""Make the GitHub Sponsors and Patreon artwork from the games' own screenshots.

python3 -I docs/store-assets/funding/make.py .   (from the top folder; needs Pillow)

The screenshots of the other games come from https://w3nl.github.io/games/shots/ (fetched once into
.shots/ beside this file, which git ignores); Svenska Rallyt's from its own loading pictures.
Only our own games: no fan games with someone else's characters.
"""
import sys, os, urllib.request
from PIL import Image, ImageDraw, ImageFont

REPO = sys.argv[1]
HERE = os.path.join(REPO, "docs/store-assets/funding")
CACHE = os.path.join(HERE, ".shots")
os.makedirs(CACHE, exist_ok=True)
NAVY = (14, 36, 59)
YELLOW = (254, 206, 0)
WHITE = (255, 255, 255)
BOLD = os.path.join(REPO, "vendor/fonts/rubik-800.woff2")
MED = os.path.join(REPO, "vendor/fonts/rubik-500.woff2")


def shot(game, n):
    path = os.path.join(CACHE, f"{game}-{n}.webp")
    if not os.path.exists(path):
        urllib.request.urlretrieve(f"https://w3nl.github.io/games/shots/{game}/{n}.webp", path)
    return Image.open(path).convert("RGB")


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
    im.convert("RGB").save(os.path.join(HERE, name), quality=q, optimize=True, progressive=True)
    print(name, im.size)


# The games in the pictures, each as (picture, fx, fy).
GAMES = {
    "timmy": lambda: (shot("timmy", 5), 0.5, 0.5),
    "tripscouts": lambda: (shot("tripscouts", 4), 0.45, 0.5),
    "rallyt": lambda: (scene("smaland"), 0.5, 0.55),
    "albertsmaheert": lambda: (shot("albertsmaheert", 2), 0.5, 0.5),
    "chicken": lambda: (shot("tiny-chicken", 2), 0.5, 0.5),
}


def strips(W, H, names, gap=6):
    """The games side by side in upright strips."""
    im = Image.new("RGB", (W, H), NAVY)
    n = len(names)
    w = (W - gap * (n - 1)) // n
    x = 0
    for i, name in enumerate(names):
        pic, fx, fy = GAMES[name]()
        ww = W - x if i == n - 1 else w
        im.paste(cover(pic, ww, H, fx, fy), (x, 0))
        x += ww + gap
    return im


# 1. Patreon cover, 1600 x 400: five games side by side, no text (the avatar and name sit under it,
#    at the bottom in the middle, so nothing important goes there).
def patreon_cover():
    W, H = 1600, 400
    im = strips(W, H, ["timmy", "tripscouts", "rallyt", "albertsmaheert", "chicken"])
    im = shade(im, (0, H - 140, W, H), 0, 170, horizontal=False)
    save(im, "patreon-cover.jpg")


# 2. A wide banner for the GitHub Sponsors introduction and the Patreon about text, 1280 x 480:
#    the text on the left, four games in a grid on the right.
def banner():
    W, H, gap = 1280, 480, 6
    im = Image.new("RGB", (W, H), NAVY)
    gx, gw = 560, W - 560
    cw, ch = (gw - gap) // 2, (H - gap) // 2
    for i, name in enumerate(["timmy", "rallyt", "tripscouts", "chicken"]):
        pic, fx, fy = GAMES[name]()
        im.paste(cover(pic, cw, ch, fx, fy), (gx + (i % 2) * (cw + gap), (i // 2) * (ch + gap)))
    im = shade(im, (gx - 1, 0, gx + 160, H), 255, 0)
    d = ImageDraw.Draw(im)
    d.rectangle((56, 92, 63, 300), fill=YELLOW)
    text(d, (88, 84), "Free games.", font(BOLD, 66))
    text(d, (88, 158), "No ads.", font(BOLD, 66))
    text(d, (88, 232), "Open source.", font(BOLD, 66), fill=YELLOW)
    text(d, (60, 340), "Games for the whole family", font(MED, 34))
    text(d, (60, 384), "and JavaScript packages", font(MED, 34))
    save(im, "sponsor-banner.jpg")


# 3. One picture per tier, 1200 x 675 (16:9), the tier's name at the bottom left; each tier its own game.
TIERS = [
    ("tier-1-coffee.jpg", "chicken", "Coffee", "Thank you for playing!"),
    ("tier-2-key-finder.jpg", "timmy", "Key finder", "Follow along as it is built"),
    ("tier-3-trip-scout.jpg", "tripscouts", "Trip scout", "Help choose what comes next"),
    ("tier-4-rally-team.jpg", "rallyt", "Rally team", "Your name with the games"),
]


def tiers():
    W, H = 1200, 675
    for fname, game, title, sub in TIERS:
        pic, fx, fy = GAMES[game]()
        im = cover(pic, W, H, fx, fy)
        im = shade(im, (0, H - 300, W, H), 0, 225, horizontal=False)
        d = ImageDraw.Draw(im)
        d.rectangle((56, H - 205, 63, H - 62), fill=YELLOW)
        text(d, (86, H - 215), title, font(BOLD, 84))
        text(d, (88, H - 110), sub, font(MED, 38), fill=YELLOW)
        save(im, fname)
    sponsor()


# The sponsor tier is for companies: the open-source packages, drawn as a terminal.
def sponsor(W=1200, H=675, fname="tier-5-sponsor.jpg"):
    im = Image.new("RGB", (W, H), (13, 17, 23))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((56, 48, W - 56, 430), 18, fill=(22, 27, 34), outline=(48, 54, 61), width=2)
    for i, c in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        d.ellipse((84 + i * 34, 72, 104 + i * 34, 92), fill=c)
    mono = font(MED, 34)
    lines = [
        ("$ ", "npm install @trojs/openapi-server"),
        ("$ ", "npm install @trojs/validator @trojs/error"),
        ("$ ", "npm install @hckrnews/converter"),
        ("$ ", "npm install ppt-png"),
        ("", "# open source, MIT licensed"),
    ]
    for i, (p, s) in enumerate(lines):
        y = 128 + i * 56
        d.text((92, y), p, font=mono, fill=(126, 231, 135))
        d.text((92 + (d.textlength(p, font=mono) if p else 0), y), s, font=mono,
               fill=(139, 148, 158) if not p else (230, 237, 243))
    d.rectangle((56, H - 205, 63, H - 62), fill=YELLOW)
    text(d, (86, H - 215), "Sponsor", font(BOLD, 84))
    text(d, (88, H - 110), "For companies who build on open source", font(MED, 38), fill=YELLOW)
    save(im, fname)


# 4. A square picture for a Patreon post or social media, 1080 x 1080: four games and a title.
def square():
    S, gap = 1080, 6
    im = Image.new("RGB", (S, S), NAVY)
    top = 330
    cw, ch = (S - gap) // 2, (S - top - gap) // 2
    for i, name in enumerate(["timmy", "rallyt", "tripscouts", "chicken"]):
        pic, fx, fy = GAMES[name]()
        im.paste(cover(pic, cw, ch, fx, fy), ((i % 2) * (cw + gap), top + (i // 2) * (ch + gap)))
    d = ImageDraw.Draw(im)
    text(d, (70, 66), "Free games", font(BOLD, 96))
    text(d, (74, 186), "For the whole family, in the browser", font(MED, 44), fill=YELLOW)
    text(d, (74, 246), "No ads. Open source.", font(MED, 36))
    save(im, "square.jpg")


patreon_cover()
banner()
tiers()
square()
