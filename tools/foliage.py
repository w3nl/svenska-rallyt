# Recreates the reference pictures of leaves, needles and grass (needs Pillow and numpy). The game now generates its own:
# vendor/textures/leaf_*.webp, put together from photographed twigs, leaves and grass of polyhaven.com (CC0) in the
# layout that FOLIAGE in js/look.js draws by hand: `spruce` two branches side by side hanging from the top edge (one
# half is one branch, and they join up sideways), `pine` a tuft of twigs, `birch` a cloud of small leaves and `grass`
# a strip of tufts, both light grey-green, since the season's colour goes over them. Each gets the mean colour of the
# drawn one. Downloads are kept in the folder given as argument (default: a temporary one).
from PIL import Image
import io, json, math, numpy as np, os, random, sys, tempfile, urllib.request
OUT = os.path.join(os.path.dirname(__file__), "..", "vendor", "textures")
CACHE = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()

def get(url, name):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f: f.write(r.read())
    with open(path, "rb") as f: return f.read()

def sheet(name, colour, alpha):  # a plant's picture with its see-through parts
    files = json.loads(get("https://api.polyhaven.com/files/" + name, name + ".json")); im = []
    for k in (colour, alpha): f = files[k]["1k"]["png"]; im.append(Image.open(io.BytesIO(get(f["url"], f"leaf_{name}_{k}.png"))))
    a = np.asarray(im[1]).astype(float); a = a if a.ndim == 2 else a[..., 0]
    out = im[0].convert("RGB").convert("RGBA"); out.putalpha(Image.fromarray((a / a.max() * 255).astype("uint8"))); return out

def paste(im, sp, x, y, size, turn, light=1.0, wrap=False, white=0.0):
    # a twig with its root (the middle of its bottom edge) at x, y; size: how long; turn: degrees, 0 is up
    k = size / sp.height; s = sp.resize((max(1, round(sp.width * k)), max(1, round(size))), Image.LANCZOS)
    R = Image.new("RGBA", (2 * s.height + s.width,) * 2); c = R.width // 2; R.paste(s, (c - s.width // 2, c - s.height)); R = R.rotate(-turn, Image.BICUBIC)
    d = np.asarray(R).astype(float); d[..., :3] *= light
    if white:  # snow lies on the lighter side of the needles
        lum = d[..., :3].mean(-1, keepdims=True); d[..., :3] += (np.array([226, 234, 243]) - d[..., :3]) * np.clip((lum - 34) / 40, 0, 1) * white
    R = Image.fromarray(np.clip(d, 0, 255).astype("uint8"), "RGBA")
    for ox in ((-im.width, 0, im.width) if wrap else (0,)):
        px, py = round(x - c + ox), round(y - c)
        if px < im.width and px + R.width > 0: layer = Image.new("RGBA", im.size); layer.paste(R, (px, py)); im.alpha_composite(layer)

def save(im, name, mean):
    d = np.asarray(im).astype(float); on = d[..., 3] > 107
    d[..., :3] = np.clip(d[..., :3] * (np.array(mean) / d[on][:, :3].mean(0)), 0, 255)
    im = Image.fromarray(d.astype("uint8"), "RGBA"); path = os.path.join(OUT, f"leaf_{name}.webp"); im.save(path, quality=62, alpha_quality=50, method=6)
    print(name, im.size, "covers %.2f" % on.mean(), os.path.getsize(path) // 1024, "KB")

def spruce(snow):
    r = random.Random(5); im = Image.new("RGBA", (512, 512))
    fir = sheet("fir_tree_01", "twig_diff", "twig_alpha"); tw = [fir.crop(b) for b in ((312, 408, 664, 800), (664, 40, 960, 384), (648, 456, 984, 856), (192, 48, 440, 320))]
    for layer in range(3):
        for b in range(2):
            cx, bow = 128 + 256 * b, r.uniform(-26, 26)
            at = lambda u: (cx + bow * math.sin(u * 3.1), u * 395)
            for i in range(17):
                u = (i + r.random()) / 17; x, y = at(u); side = 1 if (i + layer) % 2 else -1
                size = (95 + 95 * math.sin(min(1, u * 1.1 + 0.12) * 2.75)) * r.uniform(0.8, 1.12) * (1 - 0.12 * layer)
                paste(im, r.choice(tw), x, y, size, 180 - side * (62 - 34 * u + r.uniform(-12, 12)), 0.72 + 0.2 * layer + r.uniform(-0.08, 0.12), True, r.uniform(0.35, 1) if snow and layer else 0)
            for i in range(4 * layer): paste(im, r.choice(tw[:3]), *at(0.08 + 0.2 * i / layer / 2 + r.uniform(0, 0.06)), r.uniform(100, 140), 180 + r.uniform(-24, 24), 0.7 + 0.2 * layer, True, r.uniform(0.3, 1) if snow else 0)
            paste(im, tw[0], *at(0.93), 135, 180 + r.uniform(-8, 8), 0.8 + 0.2 * layer, True, 0.7 if snow and layer else 0)
    save(im, "spruce_snow" if snow else "spruce", (97, 113, 99) if snow else (45, 68, 40))

def pine():
    r = random.Random(6); im = Image.new("RGBA", (256, 256)); p = sheet("pine_tree_01", "twig_diff", "twig_alpha")
    tw = [p.crop((20, 20, 226, 452)), p.crop((676, 356, 988, 530)).rotate(90, expand=True)]
    for i in range(44):
        a = r.uniform(0, 360); d = r.uniform(0, 34) + 20 * (i < 22); x, y = 128 + math.sin(math.radians(a)) * d, 128 - math.cos(math.radians(a)) * d * 0.86
        paste(im, r.choice(tw), x, y, r.uniform(52, 84), a + r.uniform(-30, 30), 0.7 + 0.5 * i / 44 + r.uniform(-0.08, 0.08))
    save(im, "pine", (60, 101, 57))

def birch():
    r = random.Random(7); im = Image.new("RGBA", (256, 256)); s = sheet("shrub_03", "Diffuse", "Alpha")
    lv = [s.crop(b) for b in ((55, 42, 270, 302), (325, 124, 522, 357), (32, 319, 318, 663), (432, 389, 604, 605), (51, 691, 248, 922))]
    g = [Image.merge("RGBA", [q.convert("L")] * 3 + [q.getchannel("A")]) for q in lv]
    for i in range(330):
        a, d = r.uniform(0, 6.283), math.sqrt(r.random()) * 110
        paste(im, r.choice(g), 128 + math.cos(a) * d, 128 + math.sin(a) * d, r.uniform(13, 22), r.gauss(180, 65), 0.62 + 0.5 * i / 330 + r.uniform(-0.1, 0.1))
    save(im, "birch", (185, 185, 167))

def grass():
    r = random.Random(8); im = Image.new("RGBA", (256, 128)); s = sheet("grass_medium_01", "Diffuse", "Alpha")
    tw = [s.crop(b) for b in ((200, 762, 480, 894), (600, 775, 806, 870), (28, 895, 190, 998), (250, 912, 508, 1004), (590, 885, 800, 1012))]
    grey = lambda q: Image.merge("RGBA", [*Image.blend(q.convert("L").convert("RGB"), q.convert("RGB"), 0.35).split(), q.getchannel("A")])
    tw = [grey(q) for q in tw]
    for i in range(15): paste(im, r.choice(tw), r.uniform(34, 222), 129, r.uniform(58, 116), r.uniform(-9, 9), r.uniform(0.75, 1.1))
    save(im, "grass", (178, 178, 147))

if __name__ == "__main__": spruce(False); spruce(True); pine(); birch(); grass()
