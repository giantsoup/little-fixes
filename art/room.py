"""Attic workshop. Path-traces the seated and overhead plates, then exports the geometry they project onto.

  .venv/bin/python room.py preview        quick look from both cameras
  .venv/bin/python room.py plates         final plates, reflections and room.glb
"""

import json
import sys

from common import *

S = json.loads((HERE.parent / "src/detailed/stage.json").read_text())
MODE = sys.argv[1] if len(sys.argv) > 1 else "preview"
FONT = CACHE / "zilla.ttf"
scene = reset()
pi = math.pi


# ---- the wet evening outside ----
def outside():
    h, w = 1024, 1350
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    v, u = y / h, x / w
    r = np.random.default_rng(4)

    def smooth(n, seed):
        k = np.random.default_rng(seed).random(n + 3)
        t = u * n
        i = t.astype(int)
        f = t - i
        f = f * f * (3 - 2 * f)
        return k[i] * (1 - f) + k[i + 1] * f

    glow = np.exp(-(((v - 0.62) / 0.24) ** 2))
    img = np.stack([0.012 + 0.05 * glow, 0.034 + 0.115 * glow, 0.115 + 0.27 * glow], -1)
    cloud = 0.75 + 0.5 * smooth(6, 2) * (1 - v) + 0.25 * smooth(17, 3)
    img *= cloud[..., None]
    for base, amp, n, seed, shade in ((0.6, 0.13, 9, 5, 0.5), (0.72, 0.1, 15, 6, 0.22)):
        ridge = base - amp * smooth(n, seed) - 0.03 * smooth(n * 5, seed + 9)
        m = np.clip((v - ridge) / 0.035, 0, 1)
        img = img * (1 - m[..., None] * (1 - shade))
    for _ in range(26):
        cx, cy, R = r.uniform(0.02, 0.98), r.uniform(0.55, 0.78), r.uniform(0.004, 0.013)
        d = np.hypot((u - cx) * 1.32, v - cy)
        k = np.clip((R - d) / 0.005, 0, 1) * r.uniform(0.3, 1) + 0.18 * np.exp(-((d / (R * 3.2)) ** 2))
        img += k[..., None] * np.array([1.0, 0.43, 0.1]) * r.uniform(0.35, 0.95)
    for cx, cy in ((0.13, 0.5), (0.58, 0.55), (0.79, 0.52)):
        d = np.hypot((u - cx) * 1.32, v - cy)
        k = np.clip((0.024 - d) / 0.008, 0, 1) + 0.38 * np.exp(-((d / 0.085) ** 2))
        img += k[..., None] * np.array([1.0, 0.5, 0.15])
    img = np.clip(img, 0, 1)
    enc = np.where(img <= 0.0031308, img * 12.92, 1.055 * img ** (1 / 2.4) - 0.055)
    from PIL import Image

    Image.fromarray((enc * 255).astype(np.uint8)).save(OUT / "outside.png")


outside()

# ---- materials ----
OAK = wood("oak", "dark_wood", 0x6E3D1F, 0.075, (0, 0, 0), 0.4, 1.05, 0.22)
SHELF = wood("shelfwood", "dark_wood", 0x63371D, 0.13, (0, 0, 0), 0.46, 1.0, 0.25)
FRAME = wood("frame", "dark_wood", 0x5E3B24, 0.1, (0, pi / 2, 0), 0.42, 1.0, 0.3)
FRAMEH = wood("frameh", "dark_wood", 0x5E3B24, 0.1, (0, 0, 0), 0.42, 1.0, 0.3)
PLANK = wood("planks", "dark_wooden_planks", 0x7A4C2C, 0.11, (0, pi / 2, 0), 0.58, 1.05, 0.7)
BEAM = wood("beam", "rough_wood", 0x7E5230, 0.09, (0, pi / 2, 0), 0.55, 1.1, 0.9)
BRASS = brass()
OLDBRASS = brass("oldbrass", 0xA3702F, 0.36, 0.95)
GREEN = enamel("green", 0x1D4630, 0x7A5030, 0.72, 0.55, 0.2, 0x0E2A1C)
TIN = tin()
IRON = plain("iron", 0x1C1917, 0.5, 0.6)
CREAM = plain("shade", 0xFFE9C0, 0.45)
DARK = plain("dark", 0x120C08, 0.8)
CARD = paper("card", 1.4, 0xC79F66)


def mat_surface():
    g = Graph("cutting mat")
    sep = g.t.nodes.new("ShaderNodeSeparateXYZ")
    g.put(sep.inputs[0], g.coord())
    def lines(step, width):
        out = []
        for a in (0, 1):
            f = g.math("PINGPONG", g.math("ADD", sep.outputs[a], 50.0 * step), step / 2)
            out.append(g.ramp(f, width, width * 0.35))
        return g.math("MAXIMUM", *out)
    n = g.noise(0.55, 8, 0.65)
    fine = g.noise(28, 4, 0.7)
    col = g.mix(n, srgb(0x0D2222), srgb(0x1A3634))
    col = g.mix(g.math("MULTIPLY", g.ramp(g.noise(2.4, 11, 0.78, distort=0.6), 0.6, 0.8), 0.16), col, srgb(0x5E7A74))
    worn = g.ramp(g.noise(1.7, 7, 0.7), 0.3, 0.62, 0.25, 1)
    grid = g.math("MAXIMUM", g.math("MULTIPLY", lines(0.5, 0.009), 0.24), g.math("MULTIPLY", lines(2.5, 0.011), 0.36))
    edge = g.math("MULTIPLY", g.ramp(g.math("ABSOLUTE", sep.outputs[0]), 7.32, 7.3), g.ramp(g.math("ABSOLUTE", sep.outputs[1]), 4.62, 4.6))
    grid = g.math("MULTIPLY", g.math("MULTIPLY", grid, edge), worn)
    col = g.mix(g.math("MULTIPLY", grid, 0.62), col, srgb(0xA5B598))
    col = g.mix(g.math("MULTIPLY", g.edge(0.08), 0.5), col, srgb(0x5A7C74))
    ro = g.math("ADD", 0.44, g.math("MULTIPLY", n, 0.24))
    return g.set(color=col, rough=ro, normal=g.bump(g.math("ADD", fine, g.math("MULTIPLY", grid, -0.6)), 0.2, 0.012), spec=0.42).m


# ---- desk ----
box(OAK, 0, 1.6, -0.7, 31, 17.4, 0.7, 0.16, seg=3, name="desk")
box(FRAMEH, 0, -6.55, -4.4, 29, 0.5, 3.7, 0.05)
for x in (-9.2, 0, 9.2):
    box(SHELF, x, -6.85, -3.4, 8.2, 0.22, 2.4, 0.07)
    box(BRASS, x, -7.02, -2.4, 1.6, 0.16, 0.42, 0.06)
slab(mat_surface(), 15.1, 9.72, 0.07, 0.42, 0, 0, 0, 0.025, name="mat")

# ---- shelf and the cubby beneath it ----
sh = S["shelf"]
z = sh["z"]
box(SHELF, 0.2, 8.25, z - 0.34, 18.2, 2.7, 0.34, 0.06, seg=3)
box(SHELF, 0.2, 9.7, 0, 18.2, 0.22, z, 0.02)
box(PLANK, 0, 9.9, 0, 34, 0.2, 4.3)
for x in (-8.75, 9.15):
    box(SHELF, x, 8.35, 0, 0.32, 2.4, z - 0.34, 0.04)
box(FRAMEH, 0.2, 9.75, z, 18.2, 0.35, 0.6, 0.05)


def chest(w, d, h, rows):
    box(IRON, 0, 0, 0, w, d, h, 0.05)
    for i in range(rows):
        k = h / rows
        box(DRAWER, 0, -d / 2 - 0.02, i * k + 0.06, w - 0.14, 0.12, k - 0.12, 0.035)
        label(0, -d / 2 - 0.1, (i + 0.5) * k, min(0.95, w * 0.42), k * 0.42)


def label(x, y, z, w, h):
    box(BRASS, x, y, z - h / 2, w, 0.05, h, 0.02)
    box(CARD, x, y - 0.02, z - h / 2 + h * 0.16, w * 0.84, 0.05, h * 0.68, 0.005)


DRAWER = wood("drawers", "dark_wood", 0x6E472C, 0.2, (0, 0, 0.0), 0.44, 1.05, 0.3)
group(lambda: chest(2.1, 1.4, 1.75, 2), (-6.0, 8.35, 0))
group(lambda: chest(1.75, 1.3, 1.45, 2), (-3.75, 8.4, 0), (0, 0, 0.05))
group(lambda: chest(1.6, 1.2, 0.85, 1), (3.05, 8.6, 0), (0, 0, -0.04))


def spool(wire, r=0.62, h=1.25):
    flange = [(0, 0), (r * 1.2, 0), (r * 1.28, 0.05), (r * 1.28, 0.12), (r * 1.2, 0.17), (0, 0.17)]
    lathe(BOB, flange)
    lathe(BOB, flange, z=h)
    p = [(0, 0.17)]
    turns = int((h - 0.17) / 0.085)
    for i in range(turns):
        c = 0.17 + (i + 0.5) * (h - 0.17) / turns
        p += [(r + 0.042 * math.sin(a), c - 0.042 * math.cos(a)) for a in np.linspace(0.15, pi - 0.15, 5)]
    lathe(wire, p + [(0, h)], smooth=70)
    cyl(DARK, 0, 0, h + 0.165, 0.16, 0.02)


BOB = wood("bobbin", "dark_wood", 0xA8713C, 0.5, (0, 0, 0), 0.45, 1.2, 0.1)
silver = tin("silverwire", 0xCFC8BC, 2, 0.24)
copper = brass("copperwire", 0xC26A3A, 0.25, 0.4)
redwire = plain("redwire", 0x8E140C, 0.3, 0.0, coat=0.4)
group(lambda: spool(silver, 0.66, 1.42), (-1.35, 8.3, 0))
group(lambda: spool(redwire, 0.5, 1.15), (0.55, 8.0, 0))
group(lambda: spool(copper, 0.44, 0.9), (1.55, 8.75, 0))

GLASS = Graph("jar").set(color=[0.93, 0.98, 0.96, 1], rough=0.03, glass=1.0, ior=1.3, spec=0.6).m


def jar(r, h, fill, size, count, seed):
    lathe(
        GLASS,
        [(0, 0.02), (r * 0.9, 0.02), (r, 0.1), (r, h * 0.78), (r * 0.8, h * 0.9), (r * 0.8, h), (r * 0.76, h),
         (r * 0.76, h * 0.88), (r * 0.94, h * 0.76), (r * 0.94, 0.12), (0, 0.1)],
        n=40, smooth=60,
    )
    lathe(TIN, [(0, h * 1.12), (r * 0.8, h * 1.12), (r * 0.86, h * 1.08), (r * 0.86, h * 0.93), (r * 0.82, h * 0.92)], n=48)
    q = random.Random(seed)
    placed = []
    for _ in range(count * 30):
        if len(placed) >= count:
            break
        a, R = q.random() * 2 * pi, (r * 0.9 - size) * math.sqrt(q.random())
        x, y, zz = R * math.cos(a), R * math.sin(a), 0.12 + size
        for px, py, pz in placed:
            d = (px - x) ** 2 + (py - y) ** 2
            if d < 4 * size * size:
                zz = max(zz, pz + math.sqrt(4 * size * size - d) * 0.92)
        if zz < h * 0.62:
            placed.append((x, y, zz))
    for p in placed:
        ball(fill, *p, size, 12)


group(lambda: jar(0.68, 1.5, silver, 0.1, 150, 1), (6.0, 8.0, 0))
group(lambda: jar(0.86, 1.95, brass("beads", 0xD39A35, 0.2, 0.2), 0.15, 95, 2), (7.75, 7.8, 0))

# ---- sign ----
SIGN = paper("signplate", 0.8, 0xDDBD8B)
INK = plain("ink", 0x1E140C, 0.6)


def sign():
    slab(plain("signback", 0x3A2415, 0.6), 3.7, 2.7, 0.12, 0.26, r=0.03)
    slab(SIGN, 3.52, 2.52, 0.08, 0.2, z=0.09, r=0.03)
    text(INK, "Little\nFixes", FONT, 1.0, 0, 0.3, 0.17, depth=0.012)
    pts = [(-1.2, -0.86), (-0.42, -0.86), (-0.3, -0.7), (-0.12, -1.04), (0.06, -0.68), (0.24, -1.04), (0.36, -0.86), (1.2, -0.86)]
    for a, b in zip(pts, pts[1:]):
        tube(INK, [(*a, 0.18), (*b, 0.18)], 0.022)
    for x in (-1.26, 1.26):
        torus(INK, x, -0.86, 0.18, 0.065, 0.02)
    for x in (-1.55, 1.55):
        for y in (-1.05, 1.05):
            ball(OLDBRASS, x, y, 0.16, 0.085, 14, 0.6)


group(sign, (sh["sign"], 8.55, z + 1.36), (1.43, 0, 0.05))

# ---- window ----
wx0, wx1, wz0, wz1, wy = -8.6, 9.6, 3.7, 17.5, 10.5
g = Graph("evening")
img = g.t.nodes.new("ShaderNodeTexImage")
img.image = bpy.data.images.load(str(OUT / "outside.png"))
g.t.links.new(g.coord("UV"), img.inputs[0])
g.set(color=[0, 0, 0, 1], glow=img.outputs[0], power=1.15, rough=0.1, spec=0.0)
panes = add("panes", mesh_from([(wx0, wy, wz0), (wx1, wy, wz0), (wx1, wy, wz1), (wx0, wy, wz1)], [(0, 1, 2, 3)]), g.m, 0)
uv = panes.data.uv_layers.new(name="UVMap")
for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
    uv.data[i].uv = c
cols, rows = 5, 4
for i in range(cols + 1):
    x = wx0 + (wx1 - wx0) * i / cols
    heavy = i in (0, cols)
    box(FRAME, x, wy - 0.22, wz0 - 0.2, 0.62 if heavy else 0.34, 0.5 if heavy else 0.4, wz1 - wz0 + 0.4, 0.05)
    box(FRAME, x, wy - 0.44, wz0 - 0.2, 0.3 if heavy else 0.14, 0.12, wz1 - wz0 + 0.4, 0.04)
for i in range(rows + 1):
    zz = wz0 + (wz1 - wz0) * i / rows
    box(FRAMEH, (wx0 + wx1) / 2, wy - 0.2, zz - 0.16, wx1 - wx0, 0.36, 0.32, 0.05)
    box(FRAMEH, (wx0 + wx1) / 2, wy - 0.42, zz - 0.06, wx1 - wx0, 0.12, 0.12, 0.03)
box(FRAMEH, 0.5, wy - 0.45, wz0 - 0.55, wx1 - wx0 + 1.2, 0.9, 0.35, 0.07)
for x0, x1 in ((-20, wx0), (wx1, 20)):
    box(PLANK, (x0 + x1) / 2, wy + 0.1, 0, x1 - x0, 0.3, 20)

# ---- sloping roof, posts ----
roof = [(-7.2, 17.5), (-16.5, 5.2)]
for i in range(5):
    y = 10.0 - i * 3.7
    dx, dz = roof[1][0] - roof[0][0], roof[1][1] - roof[0][1]
    L = math.hypot(dx, dz)
    a = math.atan2(-dx, -dz)
    c = ((roof[0][0] + roof[1][0]) / 2, y, (roof[0][1] + roof[1][1]) / 2)
    o = box(BEAM, *c, 0.75, 0.95, L + 3, 0.08, (0, a, 0))
    o.location = c
o = box(PLANK, 0, 0, 0, 0.2, 24, 19)
o.rotation_euler = (0, a, 0)
o.location = (-12.7, 0, 12.0)
o = box(BEAM, 0, 0, 0, 0.85, 0.85, 12, 0.1, (0, 0.62, 0))
o.location = (-10.6, 9.4, 8.6)
box(BEAM, -10.3, 9.5, 0, 0.9, 0.9, 14, 0.09)
o = box(BEAM, 0, 0, 0, 0.8, 0.9, 13, 0.1, (0, -0.75, 0))
o.location = (12.2, 9.7, 13.6)

box(PLANK, -17.5, 0, -5, 0.3, 40, 22)
box(PLANK, 17.0, 0, -5, 0.3, 40, 26)
box(FRAMEH, 16.8, 0, 0.6, 0.3, 40, 0.5, 0.06)

# ---- filing cabinet ----
def cabinet():
    w, d, h, n = 4.6, 7.6, 8.4, 4
    box(DRAWER, 0, 0, 0, d, w, h, 0.06)
    box(SHELF, 0, 0, h, d + 0.3, w + 0.3, 0.26, 0.07)
    for i in range(n):
        k = (h - 0.5) / n
        zz = 0.35 + i * k
        box(DARK, 0, -w / 2, zz - 0.02, d - 0.36, 0.06, k - 0.06)
        box(DRAWER, 0, -w / 2 - 0.07, zz + 0.04, d - 0.5, 0.22, k - 0.2, 0.06)
        label(0, -w / 2 - 0.2, zz + k * 0.62, 1.35, 0.58)
        lathe(OLDBRASS, [(0, 0), (0.13, 0), (0.13, 0.08), (0.24, 0.17), (0.2, 0.27), (0, 0.32)], 0, -w / 2 - 0.18, zz + k * 0.24, (pi / 2, 0, 0), 24)


# Faces the bench, turned a little toward the chair.
group(cabinet, (11.6, 5.0, 0), (0, 0, -pi / 2 + 0.22))

# ---- lamp ----
la = Vector(S["lamp"]["at"])
bx, by = -10.3, 3.7
lathe(
    GREEN,
    [(0, 0), (2.0, 0), (2.08, 0.06), (2.08, 0.2), (1.98, 0.3), (1.6, 0.42), (0.9, 0.6), (0.62, 0.8), (0.55, 1.0), (0, 1.0)],
    bx, by, 0, n=64,
)
torus(OLDBRASS, bx, by, 0.16, 2.09, 0.05, n=64)


def knuckle(p, r=0.3):
    cyl(BRASS, p[0], p[1] + r * 1.1, p[2], r, r * 2.2, (pi / 2, 0, 0), 32, 0.05)
    cyl(OLDBRASS, p[0], p[1] - r * 1.05, p[2], r * 0.55, r * 0.42, (pi / 2, 0, 0), 6, 0.03)


def rod(mat, a, b, r):
    a, b = Vector(a), Vector(b)
    d = b - a
    e = d.to_track_quat("Z", "Y").to_euler()
    return cyl(mat, *a, r, d.length, e, 24, 0.02)


hip, elbow, wrist = (bx, by, 1.45), (-11.6, 4.0, 6.0), (-8.1, 4.6, 8.8)
rod(BRASS, (bx, by, 0.9), hip, 0.2)
knuckle(hip, 0.36)
for dy in (-0.2, 0.2):
    rod(OLDBRASS, (hip[0], hip[1] + dy, hip[2]), (elbow[0], elbow[1] + dy, elbow[2]), 0.09)
    rod(GREEN, (elbow[0], elbow[1] + dy, elbow[2]), (wrist[0], wrist[1] + dy, wrist[2]), 0.09)
m1 = Vector(hip).lerp(Vector(elbow), 0.3), Vector(hip).lerp(Vector(elbow), 0.62)
rod(tin("spring", 0x9A8F80, 3), *m1, 0.13)
knuckle(elbow, 0.36)
knuckle(wrist, 0.27)
tube(IRON, [(bx - 0.4, by + 1.4, 0.3), (bx - 1.6, by + 2.4, 0.08), (bx - 3.6, by + 2.2, 0.06)], 0.07)


def shade():
    outer = [(0, 2.45), (0.42, 2.45), (0.5, 2.3), (0.55, 1.95), (0.78, 1.85), (0.86, 1.7), (0.9, 1.05), (1.2, 0.72), (1.75, 0.3),
             (2.12, -0.28), (2.24, -0.75), (2.3, -0.8)]
    lathe(GREEN, outer, n=72)
    lathe(CREAM, [(2.27, -0.79), (2.18, -0.72), (2.05, -0.28), (1.68, 0.24), (1.12, 0.64), (0.8, 0.98), (0, 1.05)], n=72)
    torus(OLDBRASS, 0, 0, -0.78, 2.28, 0.045, n=72)
    torus(BRASS, 0, 0, 1.78, 0.85, 0.05)
    for a in np.linspace(0, 2 * pi, 8, endpoint=False):
        slot = box(DARK, 0.885 * math.cos(a), 0.885 * math.sin(a), 1.2, 0.03, 0.1, 0.38)
        slot.rotation_euler = (0, 0, a)
    ball(BULB, 0, 0, 0.12, 0.62, 28, 1.15)
    cyl(BRASS, 0, 0, 0.6, 0.32, 0.5)


BULB = Graph("bulb").set(color=[1, 1, 1, 1], glow=[1, 0.66, 0.32, 1], power=26).m
aim = Vector(S["lamp"]["aim"])
q = (la - aim).to_track_quat("Z", "Y").to_euler()
shade_parts = group(shade, la, q)

# ---- things on the desk ----
place(model("binder_notebook", "binder_notebook_closed"), (-10.6, -3.6, 0.02), 23, (0, 0, 0.42))
for o in bpy.data.objects:
    if o.name.startswith("binder_notebook_closed"):
        o.location = (-11.5, -3.2, 0.02)
        o.rotation_euler = (0, 0, 0.42)
cup = tin("cup", 0x9C9186, 1.4, 0.3)


def pots():
    lathe(cup, [(0, 0), (0.86, 0), (0.92, 0.05), (0.92, 1.95), (0.97, 2.0), (0.92, 2.05), (0.86, 2.0), (0.86, 0.1), (0, 0.1)], n=56)
    q = random.Random(5)
    for i, c in enumerate((0x9A3B1C, 0xB9813A, 0x7A2A18, 0x3E5A48, 0xA8642C)):
        a = i * 1.26 + 0.4
        base = Vector((0.3 * math.cos(a), 0.3 * math.sin(a), 0.1))
        tip = Vector((0.75 * math.cos(a), 0.75 * math.sin(a), q.uniform(2.9, 3.6)))
        d = (tip - base).normalized()
        e = d.to_track_quat("Z", "Y").to_euler()
        body = enamel(f"pencil{i}", c, 0xB98A54, 0.35, 1.5, 0.35, metal_under=0)
        L = (tip - base).length
        lathe(body, [(0, 0), (0.085, 0), (0.085, L)], *base, e, 6, smooth=10)
        lathe(BOB, [(0.085, L), (0.03, L + 0.26)], *base, e, 12)
        lathe(INK, [(0.03, L + 0.26), (0, L + 0.36)], *base, e, 12)


group(pots, (-8.25, 6.6, 0), scale=1.05)
group(pots, (-7.55, 8.5, z), (0, 0, 2), 0.72)
oil = model("small_oil_can_01")
place(oil, (9.6, 7.0, 0), 7.5, (0, 0, -2.5))

# ---- ivy ----
g = Graph("leaf")
at = g.t.nodes.new("ShaderNodeAttribute")
at.attribute_name = "tone"
oi = g.t.nodes.new("ShaderNodeObjectInfo")
green = g.mix(oi.outputs["Random"], srgb(0x2E5A22), srgb(0x5E8A34))
veins = g.math("SUBTRACT", 1.0, at.outputs["Fac"])
g.set(
    color=g.mix(g.math("MULTIPLY", veins, 0.6), green, srgb(0xA9BC63)), rough=0.34, spec=0.5, sss=0.12,
    normal=g.bump(at.outputs["Fac"], 0.5, 0.05),
)
LEAF = g.m
STEM = plain("stem", 0x4A4A20, 0.6)


def leaf_mesh():
    v, f, tone = [], [], []
    n, k = 13, 5
    for i in range(n):
        t = i / (n - 1)
        half = 0.62 * math.sin(pi * min(1, t * 1.0) ** 0.62) * (1 - t) ** 0.28 if 0 < t < 1 else 0
        for j in range(-k, k + 1):
            s = j / k
            back = 0.2 * (1 - t) ** 6 * (abs(s) ** 1.5)
            v.append((s * half, t * 1.35 - 0.1 - back, 0.2 * abs(s) * half - 0.3 * t * t))
            rib = min(abs(s) * 3.2, 1)
            side = abs(((t * 5 - abs(s) * 1.1) % 1) - 0.5) * 2
            tone.append(min(rib, 0.35 + 0.65 * min(1, side * 2.2)))
    w = 2 * k + 1
    for i in range(n - 1):
        for j in range(w - 1):
            f.append((i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j))
    me = mesh_from(v, f, "leaf")
    a = me.attributes.new("tone", "FLOAT", "POINT")
    a.data.foreach_set("value", tone)
    me.materials.append(LEAF)
    me.shade_smooth()
    return me


leaf = leaf_mesh()
q = random.Random(11)


def vine(pts, size=0.62, every=0.42):
    o = tube(STEM, pts, 0.035, 10, 4)
    P = [Vector(p) for p in pts]
    path = []
    for a, b in zip(P, P[1:]):
        path += [a.lerp(b, t) for t in np.linspace(0, 1, max(2, int((b - a).length / every)), endpoint=False)]
    for i, p in enumerate(path):
        side = 1 if i % 2 else -1
        o = bpy.data.objects.new("leaf", leaf)
        bpy.context.scene.collection.objects.link(o)
        # Most leaves face the chair and hang slightly.
        face = Vector((q.uniform(-0.5, 0.35), -1, q.uniform(0.05, 0.75))).normalized()
        roll = side * q.uniform(0.5, 1.9) + pi
        o.rotation_euler = (face.to_track_quat("Z", "Y").to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
        k = size * q.uniform(0.7, 1.35) * (1 - 0.35 * i / len(path))
        o.scale = (k, k, k)
        o.location = p + Vector((side * 0.12, -0.12, q.uniform(-0.1, 0.1)))


pot = (11.3, 6.6, 8.66)
place(model("planter_pot_clay"), pot, 13)
soil = cyl(DARK, pot[0], pot[1], pot[2] + 2.2, 1.45, 0.2)
px, py, pz = pot[0], pot[1], pot[2] + 2.7
vine([(px, py, pz), (px - 1.4, py - 0.6, pz + 1.0), (px - 3.0, py - 0.2, pz + 0.5), (px - 3.6, py, pz - 1.6), (px - 3.5, py, pz - 4.2), (px - 3.9, py - 0.1, pz - 6.6)], 0.72)
# Clear the cabinet lip before trailing down in front of the drawer pulls.
vine([
    (px, py, pz),
    (px - 1.2, py - 1.0, pz + 0.35),
    (px - 2.95, py - 2.0, pz - 1.25),
    (px - 3.15, py - 2.45, pz - 3.6),
    (px - 3.45, py - 2.55, pz - 6.1),
    (px - 3.3, py - 2.55, pz - 8.15),
], 0.7)
vine([(px, py, pz), (px - 1.2, py, pz + 2.2), (px - 3.2, py + 1.2, pz + 2.9), (px - 5.4, py + 2, pz + 2.6), (px - 7.2, py + 2.4, pz + 1.7), (px - 8.0, py + 2.4, pz + 0.4)], 0.78)
vine([(px, py, pz), (px + 0.2, py - 1, pz + 1.6), (px - 1.5, py - 1.0, pz + 2.6), (px - 3.6, py, pz + 2.0), (px - 4.6, py + 0.6, pz + 0.6)], 0.8)
for k in range(5):
    a = k * 1.25
    vine([(px, py, pz - 0.2), (px + 0.9 * math.cos(a), py + 0.9 * math.sin(a) - 0.3, pz + 0.9), (px + 2.0 * math.cos(a), py + 1.7 * math.sin(a) - 0.4, pz + 0.5)], 0.8, 0.36)
vine([(-9.6, 9.0, 6.4), (-9.3, 8.6, 5.2), (-9.6, 8.5, 3.6), (-9.2, 8.4, 2.2)], 0.5)

# ---- chair, just inside the frame ----
LEATHER = wood("chair", "brown_leather", 0x6A3A20, 0.25, (0, 0, 0), 0.4, 1.0, 0.35, False)
pts = [(4.5, -8.5, 0.4), (5.6, -8.3, 2.0), (7.6, -8.1, 2.9), (11.5, -7.9, 3.1)]
tube(LEATHER, pts, 0.75, 14, 16, name="chair")
for t in (0.25, 0.5, 0.75):
    p = Vector(pts[1]).lerp(Vector(pts[2]), t)
    ball(OLDBRASS, p.x - 0.1, p.y - 0.62, p.z + 0.35, 0.13, 16, 0.6)

# ---- light ----
warm, cool = (1.0, 0.7, 0.42), (0.36, 0.56, 1.0)
down = (aim - la).normalized()
light("SPOT", la + down * 0.75, 12500, warm, aim, spot_size=2.45, spot_blend=0.6, shadow_soft_size=0.62)
light("AREA", (0.5, 10.2, 10), 1500, cool, (0, 0, 0), size=14, shape="SQUARE")
# Bounce from the rest of the attic, behind and to either side of the chair.
light("AREA", (-9, -7, 14), 2600, (1.0, 0.74, 0.5), (1.5, 8, 4), size=5, shape="SQUARE")
light("AREA", (5, -14, 17), 3000, (1.0, 0.86, 0.72), (0, 2, 0), size=11, shape="SQUARE")
light("AREA", (6, -3, 15), 1100, (1.0, 0.7, 0.45), (11.5, 6, 6), size=5, shape="SQUARE")
light("AREA", (-3, 2, 13), 700, (1.0, 0.68, 0.4), (-12, 6, 8), size=4, shape="SQUARE")
for o in bpy.data.objects:
    if o.type == "LIGHT":
        o.visible_camera = False
        o.visible_glossy = o.data.type == "AREA" and o.data.energy != 1500
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.4, 0.38, 0.42, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.1


# ---- cameras ----
def camera(kind):
    cam = bpy.data.objects.get(kind)
    if not cam:
        cam = bpy.data.objects.new(kind, bpy.data.cameras.new(kind))
        scene.collection.objects.link(cam)
    d = cam.data
    d.sensor_fit = "VERTICAL"
    d.clip_end = 200
    if kind == "bench":
        t = S["bench"]["height"] / 2 / S["bench"]["eye"]
        cam.location = (0, 0, S["bench"]["eye"])
        cam.rotation_euler = (0, 0, 0)
    else:
        t = math.tan(math.radians(S["shop"]["fov"]) / 2)
        cam.location = S["shop"]["eye"]
        cam.rotation_euler = (pi / 2 - math.radians(S["shop"]["pitch"]), 0, 0)
    d.angle = 2 * math.atan(t * S["overscan"])
    scene.camera = cam
    return cam


def export():
    """Positions only: the plates carry all of the colour and light."""
    dg = bpy.context.evaluated_depsgraph_get()
    kept = []
    for o in [o for o in bpy.data.objects if o.type == "MESH"]:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        me.transform(o.matrix_world)
        me.materials.clear()
        for a in [a for a in me.attributes if not a.is_required and a.name != "UVMap"]:
            me.attributes.remove(a)
        if o.name != "panes":
            while me.uv_layers:
                me.uv_layers.remove(me.uv_layers[0])
        kept.append((o.name, me))
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    room = []
    for name, me in kept:
        o = bpy.data.objects.new("panes" if name == "panes" else "part", me)
        scene.collection.objects.link(o)
        if name != "panes":
            room.append(o)
    with bpy.context.temp_override(active_object=room[0], selected_editable_objects=room, selected_objects=room):
        bpy.ops.object.join()
    room[0].name = "room"
    print("ROOM TRIS", sum(len(p.vertices) - 2 for p in room[0].data.polygons))
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / "room-raw.glb"), export_normals=False, export_materials="NONE", export_texcoords=True, export_yup=True,
    )


def reflections():
    """What the brass and enamel on the mat see around them."""
    for o in bpy.data.objects:
        if o.type == "LIGHT" and o.data.type == "AREA":
            o.visible_camera = o.data.energy != 1500
    cam = bpy.data.objects.new("around", bpy.data.cameras.new("around"))
    scene.collection.objects.link(cam)
    cam.data.type = "PANO"
    cam.data.panorama_type = "EQUIRECTANGULAR"
    cam.location = (0.5, 0.5, 2.2)
    cam.rotation_euler = (pi / 2, 0, -pi / 2)
    scene.camera = cam
    scene.render.image_settings.file_format = "HDR"
    render(OUT / "around.hdr", 512, 256, 256)
    scene.render.image_settings.file_format = "PNG"


if __name__ == "__main__":
    if MODE == "preview":
        for kind in sys.argv[2:] or ("shop", "bench"):
            camera(kind)
            render(OUT / f"preview-{kind}.png", 1280, 640, 40)
            from PIL import Image

            im = Image.open(OUT / f"preview-{kind}.png").convert("RGB")
            h = 640 / S["overscan"]
            w = h * 1.55
            im.crop([int(v) for v in (640 - w / 2, 320 - h / 2, 640 + w / 2, 320 + h / 2)]).resize((1240, 800)).save(OUT / f"crop-{kind}.png")
    if MODE == "plates":
        camera("shop")
        render(OUT / "shop.png", 3584, 1792, 110)
        camera("bench")
        # From above, the bounce lights would mirror in the mat and hide its colour.
        for o in bpy.data.objects:
            if o.type == "LIGHT":
                o.visible_glossy = False
        render(OUT / "bench.png", 3072, 1536, 72)
        reflections()
        export()
    if MODE == "export":
        export()
