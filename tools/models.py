# Makes the 3D models of the spectators (python3 tools/models.py ROCKETBOX, needs numpy, scipy, Pillow, ufbx and
# fast-simplification): vendor/models/people.bin and a picture per figure, from the Microsoft Rocketbox avatars (MIT).
# ROCKETBOX is a checkout of github.com/microsoft/microsoft-rocketbox (large: a sparse one with the Assets/Avatars/Adults
# folders of FIGURES is enough).
# Each figure is made simple enough for a crowd (LODS triangles), put in the game's axes (y up, facing +z, metres, its
# feet at 0) with its arms hanging down; `arm` tells the shader how far a point goes along with an arm (+ its left
# one, at +x), so that posePeople() in js/world.js can lift the arms from the shoulder.
# people.bin: the length of a JSON header (uint32), the header, and then for every part the arrays it lists.
from PIL import Image
import fast_simplification, json, numpy as np, os, pickle, struct, sys, ufbx
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(__file__), "..", "vendor", "models")
FIGURES = ["Female_Adult_04", "Female_Adult_05", "Female_Adult_09", "Female_Adult_14", "Male_Adult_04", "Male_Adult_05", "Male_Adult_10", "Male_Adult_17"]
LODS = [2600, 700]
# where each material's picture goes in the figure's own (x, y, size), of ATLAS pixels
ATLAS, PLACE = (768, 512), {"body": (0, 0, 512), "head": (512, 0, 256), "opacity": (512, 256, 256)}
HANG = 0.14  # how far from the body the hanging arms stay, in radians

def rot(p, piv, a):  # turned by a (one for each point) round piv, in the plane seen from the front
    c, s = np.cos(a), np.sin(a); x, y = p[:, 0] - piv[0], p[:, 1] - piv[1]
    q = p.copy(); q[:, 0] = piv[0] + x * c - y * s; q[:, 1] = piv[1] + x * s + y * c; return q

def load(root, name):  # in a process of its own: ufbx (0.0.5) crashes when it lets go of a scene
    r, w = os.pipe(); pid = os.fork()
    if not pid:
        with os.fdopen(w, "wb") as f: pickle.dump(read(root, name, KEEP), f)
        os._exit(0)
    os.close(w)
    with os.fdopen(r, "rb") as f: got = pickle.load(f)
    os.waitpid(pid, 0); return got

KEEP = []
def read(root, name, keep):
    d = os.path.join(root, "Assets", "Avatars", "Adults", name)
    scene = ufbx.load_file(os.path.join(d, "Export", name + ".fbx"), target_axes=ufbx.axes_right_handed_y_up, target_unit_meters=1.0)
    mesh = max(scene.meshes, key=lambda m: m.num_faces); node = mesh.instances[0]
    vec = lambda v, n: [getattr(v, k) for k in "xyzw"[:n]]
    axes = lambda M: np.array([vec(getattr(M, c), 3) for c in ("c0", "c1", "c2", "c3")])
    G = axes(node.geometry_to_world); pos = np.array([vec(v, 3) for v in mesh.vertices]) @ G[:3] + G[3]
    idx = np.array(list(mesh.vertex_indices)); U = mesh.vertex_uv; uv = np.array([vec(v, 2) for v in U.values])[np.array(list(U.indices))]
    tris, corner, mat = [], [], []
    for f in range(mesh.num_faces):
        F = mesh.faces[f]; b, n = F.index_begin, F.num_indices
        for k in range(1, n - 1): corner.append([b, b + k, b + k + 1]); mat.append(mesh.face_material[f])
    corner = np.array(corner); tris = idx[corner]; mat = np.array(mat)
    # each point's share of an arm, from the skeleton
    skin = mesh.skin_deformers[0]; w = np.zeros((len(pos), 2)); at = {}
    for cl in skin.clusters:
        bone = cl.bone_node; b = bone.name
        if b.endswith("UpperArm") or b.endswith(" Hand"): at[b[6:]] = axes(bone.node_to_world)[3]
        for k, side in enumerate("LR"):
            if b.startswith(f"Bip01 {side} ") and any(q in b for q in ("UpperArm", "Forearm", "Hand", "Finger")):
                np.add.at(w[:, k], np.array(list(cl.vertices), dtype=int), np.array(list(cl.weights)))
    keep += [scene, mesh, node, skin, bone, cl, U, G]
    names = [next(k for k in PLACE if m.name.endswith(k)) for m in mesh.materials]
    return d, pos, tris, uv[corner], mat, names, w, at

def charts(tris, uv):  # the pieces the picture is cut into: triangles that share an edge there and here
    parent = np.arange(len(tris))
    def find(a):
        while parent[a] != a: parent[a] = parent[parent[a]]; a = parent[a]
        return a
    seen = {}
    for i, (t, q) in enumerate(zip(tris, np.round(uv * 4096).astype(int))):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            k = tuple(sorted([(t[a], *q[a]), (t[b], *q[b])]))
            if k in seen: parent[find(i)] = find(seen[k])
            else: seen[k] = i
    return np.array([find(i) for i in range(len(tris))])

def simplify(pos, tris, uv, nor, w, count, rng):
    P, F = fast_simplification.simplify(pos.astype("f4"), tris.astype("i4"), target_count=count, agg=3)
    P = P.astype(float)
    # points all over the first shape, each with its place in the picture, to look up the nearest for the simple one
    a, b, c = (pos[tris[:, k]] for k in range(3)); area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    n = 260000; f = np.concatenate([np.arange(len(tris)), rng.choice(len(tris), n, p=area / area.sum())])
    r = np.sort(rng.random((len(f), 2)), axis=1); B = np.stack([r[:, 0], r[:, 1] - r[:, 0], 1 - r[:, 1]], 1); B[:len(tris)] = 1 / 3
    at = lambda v: np.einsum("ij,ijk->ik", B, v)
    pts, puv, pn, pw = at(pos[tris[f]]), at(uv[f]), at(nor[tris[f]]), at(w[tris[f]])
    ch = charts(tris, uv)[f]; tree = cKDTree(pts)
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    out, key, index = [], {}, []
    trees = {}
    _, near = tree.query(P[F].mean(1), k=24)
    for t in range(len(F)):
        k = near[t]; good = k[(pn[k] @ fn[t]) > 0]; c0 = ch[good[0] if len(good) else k[0]]
        if c0 not in trees: q = np.where(ch == c0)[0]; trees[c0] = (q, cKDTree(pts[q]))
        q, tr = trees[c0]; row = []
        for v in F[t]:
            i = (v, c0)
            if i not in key:
                j = q[tr.query(P[v])[1]]; key[i] = len(out); out.append([*P[v], *pn[j], *puv[j], *pw[j]])
            row.append(key[i])
        index.append(row)
    return np.array(out), np.array(index)

def figure(root, name, rng):
    d, pos, tris, uv, mat, names, w, at = load(root, name)
    if at["L UpperArm"][0] < 0: pos[:, [0, 2]] *= -1; at = {k: v * [-1, 1, -1] for k, v in at.items()}  # facing +z
    pos[:, 1] -= pos[:, 1].min()
    # the picture's own places
    for m, nm in enumerate(names):
        x, y, s = PLACE[nm]; q = uv[mat == m]; q = q - np.floor(q.mean(1, keepdims=True)); e = 1.5 / s
        q = np.clip(q, e, 1 - e); uv[mat == m] = np.stack([(x + q[..., 0] * s) / ATLAS[0], (y + (1 - q[..., 1]) * s) / ATLAS[1]], -1)
    im = Image.new("RGBA", ATLAS)
    for nm, (x, y, s) in PLACE.items():
        f = next((f for f in os.listdir(os.path.join(d, "Textures")) if f.endswith(f"_{nm}_color.tga")), None)
        if f: im.paste(Image.open(os.path.join(d, "Textures", f)).convert("RGBA" if nm == "opacity" else "RGB").convert("RGBA").resize((s, s), Image.LANCZOS), (x, y))
    short = name.lower().replace("_adult", ""); path = os.path.join(OUT, short + ".webp"); im.save(path, quality=70, method=6, alpha_quality=60)
    # the arms down
    for k, side in enumerate("LR"):
        S, H = at[side + " UpperArm"], at[side + " Hand"]; sg = 1 if side == "L" else -1
        now = np.arctan2((H[0] - S[0]) * sg, S[1] - H[1])  # from straight down
        pos = rot(pos, S, (HANG - now) * sg * w[:, k])
    nor = np.zeros_like(pos); fn = np.cross(pos[tris[:, 1]] - pos[tris[:, 0]], pos[tris[:, 2]] - pos[tris[:, 0]])
    for k in range(3): np.add.at(nor, tris[:, k], fn)
    nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-12
    S = (np.abs(at["L UpperArm"][0]) + np.abs(at["R UpperArm"][0])) / 2, (at["L UpperArm"][1] + at["R UpperArm"][1]) / 2
    lods = [simplify(pos, tris, uv, nor, w, n, rng) for n in LODS]
    return {"name": short, "shoulder": [round(float(v), 4) for v in S], "height": round(float(pos[:, 1].max()), 3), "top": [round(float(v), 3) for v in pos[pos[:, 1].argmax()]]}, lods, os.path.getsize(path)

if __name__ == "__main__":
    rng, head, blob = np.random.default_rng(1), [], b""
    os.makedirs(OUT, exist_ok=True)
    def put(a):
        global blob
        o = len(blob); blob += a.tobytes(); blob += b"\0" * (-len(blob) % 4); return o
    for name in FIGURES:
        info, lods, size = figure(sys.argv[1], name, rng); info["lods"] = []
        for V, F in lods:
            info["lods"].append({"n": len(V), "tris": len(F),
                "position": put(np.round(V[:, :3] * 10000).astype("<i2")), "normal": put(np.round(np.clip(V[:, 3:6], -1, 1) * 127).astype("i1")),
                "uv": put(np.round(np.clip(V[:, 6:8], 0, 1) * 65535).astype("<u2")), "arm": put(np.round(np.clip(V[:, 8] - V[:, 9], -1, 1) * 127).astype("i1")), "index": put(F.astype("<u2"))})
        head.append(info); print(info["name"], info["height"], info["shoulder"], [(l["n"], l["tris"]) for l in info["lods"]], size // 1024, "KB")
    js = json.dumps({"scale": 1e-4, "parts": head}, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    with open(os.path.join(OUT, "people.bin"), "wb") as f: f.write(struct.pack("<I", len(js)) + js + blob)
    print("people.bin", (len(js) + len(blob)) // 1024, "KB")
