# Makes the moose and the reindeer (python3 tools/animals.py, needs numpy, scikit-image and fast-simplification):
# vendor/models/animals.bin. They are our own: modelled here from rounded cones and ellipsoids that flow into each other
# (a signed distance field), turned into one smooth skin per part. The parts are what stepAnimals() and stepFlight()
# move: the body, a front and a back leg (0 is the hip or the shoulder) and the head with its neck (0 is the neck's
# foot), in metres, y up, facing +z, at the places DRESS in js/models.js gives.
# animals.bin: the length of a JSON header (uint32), the header, then the arrays it lists.
from skimage.measure import marching_cubes
import fast_simplification, json, numpy as np, os, struct
OUT = os.path.join(os.path.dirname(__file__), "..", "vendor", "models")
rgb = lambda h: np.array([h >> 16, h >> 8 & 255, h & 255]) / 255

class Clay:
    def __init__(self, k): self.k, self.parts = k, []  # k: how softly the shapes flow into each other
    def ball(self, c, r, col, turn=None, k=None):  # an ellipsoid; turn: radians round x, y, z
        R = np.eye(3)
        for ax, a in enumerate(turn or (0, 0, 0)):
            i, j = [(1, 2), (2, 0), (0, 1)][ax]; M = np.eye(3); M[i, i] = M[j, j] = np.cos(a); M[i, j] = -np.sin(a); M[j, i] = np.sin(a); R = M @ R
        c, r = np.array(c, float), np.array(r, float)
        def f(p): q = (p - c) @ R; a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / r ** 2, axis=-1); return a * (a - 1) / np.maximum(b, 1e-6)
        self.parts.append((f, rgb(col), k or self.k)); return self
    def bone(self, pts, col, k=None):  # rounded cones from point to point: (x, y, z, radius)
        for a, b in zip(pts, pts[1:]):
            A, B, ra, rb = np.array(a[:3], float), np.array(b[:3], float), a[3], b[3]
            def f(p, A=A, B=B, ra=ra, rb=rb): d = B - A; u = np.clip((p - A) @ d / (d @ d), 0, 1); return np.linalg.norm(p - A - u[..., None] * d, axis=-1) - ra - (rb - ra) * u
            self.parts.append((f, rgb(col), k or self.k))
        return self
    def both(self, fn):  # the same on the left and the right
        for s in (1, -1): fn(s)
        return self
    def dist(self, p, colour=False):
        d, w, c = None, 0, 0
        for f, col, k in self.parts:
            e = f(p)
            if colour: q = np.exp(-np.maximum(e, 0) / 0.022) * (1 if k > 0.03 else 3); w = w + q; c = c + q[..., None] * col
            if d is None: d = e
            else: h = np.clip(0.5 + 0.5 * (d - e) / k, 0, 1); d = d * (1 - h) + e * h - k * h * (1 - h)
        return c / np.maximum(w, 1e-9)[..., None] if colour else d
    def skin(self, lo, hi, step, count):
        ax = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]; G = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
        P, F, _, _ = marching_cubes(np.stack([self.dist(s) for s in G]), 0, spacing=(step,) * 3); P = P + np.array(lo)
        P, F = fast_simplification.simplify(P.astype("f4"), F[:, ::-1].astype("i4"), target_count=count, agg=6); P = P.astype(float)
        n = np.stack([self.dist(P + e) - self.dist(P - e) for e in np.eye(3) * 0.006], -1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        if (np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) * n[F[:, 0]]).sum() < 0: F = F[:, ::-1]
        return P, n, self.dist(P, True), F

def moose():
    BR, DK, LT, HOOF, HORN, EYE = 0x4e3628, 0x35251b, 0x8f7c69, 0x1c1613, 0xa78d66, 0x080605
    b = Clay(0.16).ball((0, 2.2, 0.55), (0.42, 0.66, 0.68), BR).ball((0, 2.16, -0.2), (0.43, 0.52, 0.85), BR).ball((0, 2.27, -0.88), (0.37, 0.5, 0.48), BR)
    b.ball((0, 2.72, 0.52), (0.17, 0.28, 0.5), DK).bone([(0, 2.42, 0.85, 0.36), (0, 2.66, 1.3, 0.27)], BR).ball((0, 2.3, -1.36), (0.05, 0.13, 0.05), DK, k=0.05)
    b.both(lambda s: b.ball((s * 0.27, 2.12, 0.74), (0.15, 0.52, 0.3), BR).ball((s * 0.23, 2.02, -0.93), (0.18, 0.48, 0.34), BR))
    f = Clay(0.06).bone([(0, 0.3, -0.02, 0.17), (0, -0.2, 0, 0.13), (0, -0.7, 0.02, 0.085)], BR).ball((0, -0.76, 0.03), (0.082, 0.11, 0.085), LT)
    f.bone([(0, -0.8, 0.015, 0.066), (0, -1.45, 0, 0.05)], LT).ball((0, -1.5, -0.005), (0.062, 0.07, 0.068), LT).bone([(0, -1.5, 0, 0.055), (0, -1.66, 0.06, 0.055)], LT)
    f.both(lambda s: f.ball((s * 0.034, -1.735, 0.1), (0.042, 0.065, 0.12), HOOF, k=0.02))
    h = Clay(0.07).bone([(0, 0.25, 0, 0.24), (0, -0.28, 0.12, 0.17), (0, -0.68, -0.15, 0.085)], BR).ball((0, -0.72, -0.18), (0.07, 0.12, 0.085), LT)
    h.bone([(0, -0.74, -0.16, 0.066), (0, -1.45, -0.1, 0.052)], LT).ball((0, -1.5, -0.1), (0.062, 0.07, 0.068), LT).bone([(0, -1.5, -0.1, 0.055), (0, -1.66, -0.04, 0.055)], LT)
    h.both(lambda s: h.ball((s * 0.034, -1.735, 0), (0.042, 0.065, 0.12), HOOF, k=0.02))
    c = Clay(0.08).bone([(0, -0.12, -0.3, 0.35), (0, 0.12, 0.1, 0.27), (0, 0.46, 0.4, 0.17)], BR).ball((0, 0.6, 0.5), (0.135, 0.15, 0.22), BR)
    c.bone([(0, 0.58, 0.62, 0.115), (0, 0.46, 0.95, 0.1), (0, 0.37, 1.2, 0.115)], BR).ball((0, 0.325, 1.27), (0.115, 0.125, 0.13), DK).bone([(0, 0.42, 0.62, 0.085), (0, 0.27, 1.14, 0.06)], BR).ball((0, 0.24, 1.24), (0.07, 0.05, 0.09), LT, k=0.04)
    c.bone([(0, 0.3, 0.56, 0.07), (0, 0.08, 0.6, 0.05), (0, -0.12, 0.6, 0.028)], DK, k=0.06)
    def side(s):
        c.ball((s * 0.25, 0.74, 0.36), (0.17, 0.08, 0.035), BR, (0, 0, s * 0.55), k=0.03).ball((s * 0.115, 0.64, 0.66), (0.028, 0.026, 0.034), EYE, k=0.012).ball((s * 0.06, 0.35, 1.375), (0.026, 0.034, 0.03), EYE, k=0.015)
        # the antler: a beam out to the side, a hollowed palm and its points
        c.bone([(s * 0.08, 0.72, 0.46, 0.05), (s * 0.3, 0.8, 0.44, 0.042), (s * 0.46, 0.88, 0.42, 0.045)], HORN, k=0.02).ball((s * 0.72, 1.04, 0.34), (0.32, 0.04, 0.22), HORN, (0.12, 0, s * 0.52), k=0.03)
        for x, y, z, X, Y, Z in ((0.5, 0.92, 0.52, 0.56, 1.02, 0.86), (0.64, 0.98, 0.52, 0.76, 1.14, 0.78), (0.8, 1.08, 0.48, 0.98, 1.32, 0.64), (0.92, 1.17, 0.4, 1.14, 1.46, 0.46), (0.95, 1.2, 0.3, 1.16, 1.5, 0.26), (0.88, 1.16, 0.2, 1.06, 1.42, 0.06), (0.72, 1.06, 0.16, 0.84, 1.26, -0.04)):
            c.bone([(s * x, y, z, 0.036), (s * X, Y, Z, 0.013)], HORN, k=0.03)
    c.both(side)
    return {"body": b.skin((-0.65, 1.4, -1.6), (0.65, 3.15, 1.7), 0.035, 1500), "front": f.skin((-0.25, -1.9, -0.3), (0.25, 0.6, 0.4), 0.02, 650), "back": h.skin((-0.35, -1.9, -0.45), (0.35, 0.6, 0.45), 0.02, 700),
        "head": c.skin((-1.25, -0.6, -0.75), (1.25, 1.6, 1.5), 0.019, 3000)}

def reindeer():
    BR, SIDE, WHITE, DK, HORN, EYE = 0x77624f, 0x8f7b67, 0xd9d0c1, 0x3c2f25, 0x8f7552, 0x080605
    b = Clay(0.09).ball((0, 1.25, 0.34), (0.23, 0.33, 0.4), SIDE).ball((0, 1.22, -0.12), (0.255, 0.3, 0.5), BR).ball((0, 1.29, -0.5), (0.215, 0.28, 0.3), BR).ball((0, 1.02, -0.02), (0.19, 0.14, 0.45), WHITE)
    b.bone([(0, 1.33, 0.55, 0.22), (0, 1.46, 0.8, 0.17)], WHITE).ball((0, 1.36, -0.79), (0.045, 0.09, 0.05), WHITE, k=0.03).ball((0, 1.2, -0.74), (0.12, 0.17, 0.08), WHITE, k=0.04)
    b.both(lambda s: b.ball((s * 0.155, 1.16, 0.48), (0.09, 0.28, 0.17), SIDE).ball((s * 0.13, 1.14, -0.53), (0.105, 0.27, 0.2), BR))
    f = Clay(0.035).bone([(0, 0.15, 0, 0.1), (0, -0.12, 0, 0.075), (0, -0.4, 0.012, 0.048)], SIDE).ball((0, -0.44, 0.018), (0.045, 0.06, 0.048), DK).bone([(0, -0.46, 0.01, 0.036), (0, -0.86, 0, 0.028)], DK)
    f.ball((0, -0.88, 0), (0.036, 0.042, 0.04), WHITE).bone([(0, -0.88, 0, 0.032), (0, -0.98, 0.03, 0.034)], WHITE); f.both(lambda s: f.ball((s * 0.026, -1.015, 0.05), (0.03, 0.034, 0.07), EYE, k=0.012))
    h = Clay(0.04).bone([(0, 0.13, 0, 0.14), (0, -0.16, 0.07, 0.1), (0, -0.4, -0.09, 0.05)], BR).ball((0, -0.42, -0.105), (0.04, 0.07, 0.048), DK).bone([(0, -0.43, -0.095, 0.037), (0, -0.86, -0.06, 0.029)], DK)
    h.ball((0, -0.88, -0.06), (0.036, 0.042, 0.04), WHITE).bone([(0, -0.88, -0.06, 0.032), (0, -0.98, -0.03, 0.034)], WHITE); h.both(lambda s: h.ball((s * 0.026, -1.015, -0.01), (0.03, 0.034, 0.07), EYE, k=0.012))
    c = Clay(0.045).bone([(0, -0.1, -0.16, 0.2), (0, 0.1, 0.08, 0.145), (0, 0.34, 0.28, 0.095)], WHITE).bone([(0, -0.06, 0.08, 0.1), (0, 0.16, 0.24, 0.07)], WHITE).ball((0, 0.44, 0.36), (0.082, 0.092, 0.13), BR)
    c.bone([(0, 0.43, 0.44, 0.07), (0, 0.37, 0.62, 0.055), (0, 0.34, 0.7, 0.056)], BR).ball((0, 0.33, 0.73), (0.055, 0.055, 0.045), WHITE).bone([(0, 0.36, 0.42, 0.05), (0, 0.295, 0.68, 0.034)], BR)
    def side(s):
        c.ball((s * 0.15, 0.52, 0.27), (0.085, 0.042, 0.02), BR, (0, 0, s * 0.5), k=0.02).ball((s * 0.07, 0.465, 0.44), (0.016, 0.016, 0.021), EYE, k=0.008).ball((s * 0.028, 0.345, 0.768), (0.012, 0.016, 0.012), EYE, k=0.008)
        # the antler: back and out, then forwards in a wide bow, with a shovel over the forehead and points at the top
        c.bone([(s * 0.05, 0.52, 0.32, 0.026), (s * 0.13, 0.72, 0.16, 0.022), (s * 0.25, 0.96, 0.02, 0.02), (s * 0.33, 1.2, 0, 0.018), (s * 0.34, 1.42, 0.12, 0.017), (s * 0.28, 1.58, 0.3, 0.011)], HORN, k=0.012)
        for q in ([(0.07, 0.57, 0.28, 0.018), (0.08, 0.66, 0.48, 0.017), (0.05, 0.66, 0.62, 0.01)], [(0.08, 0.66, 0.48, 0.014), (0.09, 0.75, 0.58, 0.008)], [(0.15, 0.77, 0.12, 0.017), (0.2, 0.86, 0.32, 0.013), (0.2, 0.97, 0.42, 0.007)],
                  [(0.28, 1.05, 0, 0.015), (0.35, 1.14, -0.17, 0.007)], [(0.34, 1.34, 0.07, 0.014), (0.41, 1.56, 0.02, 0.007)], [(0.34, 1.42, 0.12, 0.014), (0.38, 1.66, 0.16, 0.007)], [(0.31, 1.52, 0.23, 0.012), (0.32, 1.7, 0.32, 0.006)]):
            c.bone([(s * x, y, z, r) for x, y, z, r in q], HORN, k=0.012)
    c.both(side)
    return {"body": b.skin((-0.4, 0.75, -1), (0.4, 1.75, 1.1), 0.02, 1100), "front": f.skin((-0.16, -1.1, -0.2), (0.16, 0.32, 0.22), 0.012, 450), "back": h.skin((-0.2, -1.1, -0.28), (0.2, 0.34, 0.28), 0.012, 500),
        "head": c.skin((-0.5, -0.4, -0.45), (0.5, 1.8, 0.85), 0.0105, 2600)}

if __name__ == "__main__":
    head, blob = {}, b""
    def put(a):
        global blob
        o = len(blob); blob += a.tobytes(); blob += b"\0" * (-len(blob) % 4); return o
    for name, make in (("elk", moose), ("reindeer", reindeer)):
        head[name] = {}
        for part, (P, N, C, F) in make().items():
            head[name][part] = {"n": len(P), "tris": len(F), "position": put(np.round(P * 10000).astype("<i2")), "normal": put(np.round(N * 127).astype("i1")), "color": put(np.round(np.clip(C, 0, 1) * 255).astype("u1")), "index": put(F.astype("<u2"))}
            print(name, part, len(P), len(F))
    js = json.dumps({"scale": 1e-4, "animals": head}, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    with open(os.path.join(OUT, "animals.bin"), "wb") as f: f.write(struct.pack("<I", len(js)) + js + blob)
    print("animals.bin", (len(js) + len(blob)) // 1024, "KB")
