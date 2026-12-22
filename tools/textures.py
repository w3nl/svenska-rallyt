# Makes the photo textures (python3 tools/textures.py, needs Pillow and numpy): vendor/textures/<surface>.webp from
# photographed materials of polyhaven.com (CC0), one file per surface of SURFACES in js/look.js. Each file is four grey
# tiles of SIZE px on top of each other, which photoTile() in js/look.js puts in one texture's four channels: the slope
# to the right, the slope down, how light (0.5: the material's own colour) and how warm or cool. The colour itself
# stays the game's, so that grass follows the season. Large light and dark areas are taken out, or you would see the
# tile repeat. Downloads are kept in the folder given as argument (default: a temporary one).
from PIL import Image
import numpy as np, io, json, os, sys, tempfile, urllib.request
OUT = os.path.join(os.path.dirname(__file__), "..", "vendor", "textures")
CACHE = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()
SIZE = 512
# surface: the material's name there, light: how strong its light and dark, hue: its warm and cool, relief: its slopes
# (the spread of each, as a share of the whole range), turn: a quarter turn, flat: how much of the large areas goes
KINDS = {
    "grass": ("leafy_grass", 0.10, 0.09, 0.13, 0, 0.75),
    "gravel": ("gravel_floor_02", 0.11, 0.04, 0.15, 0, 0.8),
    "asphalt": ("gravel_stones", 0.055, 0.015, 0.07, 0, 0.9),
    "rock": ("rock_boulder_dry", 0.12, 0.05, 0.15, 0, 0.6),
    "snow": ("snow_02", 0.012, 0.004, 0.045, 0, 0.7),
    "bark": ("pine_bark", 0.13, 0.09, 0.18, 0, 0.7),
    "wood": ("oak_wood_planks", 0.09, 0.04, 0.05, 1, 0.5),
    "boards": ("roof_planks", 0.11, 0.03, 0.13, 0, 0.6),
    "tiles": ("roof_09", 0.11, 0.05, 0.16, 0, 0.6),
    "straw": ("thatch_roof_angled", 0.13, 0.05, 0.15, 1, 0.8),
}

def get(url, name):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f: f.write(r.read())
    with open(path, "rb") as f: return f.read()

def picture(name, part):
    files = json.loads(get("https://api.polyhaven.com/files/" + name, name + ".json"))
    key = next(k for k in files if k.lower() == part)
    data = get(files[key]["1k"]["jpg"]["url"], f"{name}_{part}.jpg")
    return np.asarray(Image.open(io.BytesIO(data)).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS), dtype=float) / 255

def flatten(a, k):  # takes a share k of everything larger than about a sixth of the tile out; the tile still joins up
    f = np.fft.fftfreq(SIZE) * SIZE
    low = np.exp(-(f[:, None] ** 2 + f[None, :] ** 2) / (2 * 4.0 ** 2))
    return a - k * np.real(np.fft.ifft2(np.fft.fft2(a) * low))

def grey(a, spread):  # round the middle, with this spread
    a = (a - a.mean()) / max(a.std(), 1e-6); a = 2.6 * np.tanh(a / 2.6)  # a lone dark spot would show every tile again
    return np.clip(0.5 + (a - a.mean()) * spread, 0, 1)

for kind, (name, light, hue, relief, turn, flat) in KINDS.items():
    col, nor = picture(name, "diffuse"), picture(name, "nor_gl")
    lum = col @ [0.2126, 0.7152, 0.0722]
    warm = np.log((col[..., 0] + 0.05) / (col[..., 2] + 0.05)) + np.log((col[..., 0] + 0.05) / (col[..., 1] + 0.05))
    z = np.maximum(nor[..., 2] * 2 - 1, 0.2)
    sx, sy = (nor[..., 0] * 2 - 1) / z, -(nor[..., 1] * 2 - 1) / z  # the photo's green points up, our rows run down
    if turn: lum, warm, sx, sy = np.rot90(lum), np.rot90(warm), np.rot90(sy), -np.rot90(sx)
    k = relief / max(np.concatenate([sx, sy]).std(), 1e-6)
    tiles = [np.clip(0.5 + (s - s.mean()) * k, 0, 1) for s in (sx, sy)] + [grey(flatten(lum, flat), light), grey(flatten(warm, flat), hue)]
    im = Image.fromarray((np.concatenate(tiles) * 255 + 0.5).astype("uint8"), "L")
    path = os.path.join(OUT, kind + ".webp")
    im.save(path, quality=55, method=6)
    print(kind, name, os.path.getsize(path) // 1024, "KB")
