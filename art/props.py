"""Hero objects for the live stage: modelled here, worn down with procedural materials, then baked to textures.

  .venv/bin/python props.py preview [names]   contact sheet render
  .venv/bin/python props.py bake              props-raw.glb plus color / orm / normal atlases

Robot and radio stand upright facing -Y. Everything else lies flat, facing +Z, with +Y away from the player.
"""

import sys

from common import *

MODE = sys.argv[1] if len(sys.argv) > 1 else "preview"
FONT = CACHE / "zilla.ttf"
scene = reset(96)
pi = math.pi

RED = enamel("red", 0xA3200F, 0x8A6A50, 1.05, 1.5, 0.27, 0x7A150B)
TIN = tin("tin", 0xB3A596, 1.5, 0.27)
DARKTIN = tin("darktin", 0x7A6C5E, 1.5, 0.36)
BRASS = brass("brass", 0xC9903F, 0.23, 0.8, 1.5)
OLD = brass("old", 0xA87634, 0.32, 0.95, 1.5)
BLACK = plain("black", 0x0B0A0A, 0.55)
SEAM = plain("seam", 0x1A100B, 0.7)
LEATHER = wood("leather", "brown_leather", 0x6B3318, 0.35, (0, 0, 0), 0.36, 1.0, 0.4, True)


def plastic(name, color, rough=0.5, grain=0.12, wear=0.35):
    g = Graph(name)
    n, f = g.noise(1.4, 6, 0.65), g.noise(42, 3, 0.6)
    c = srgb(color)
    col = g.mix(g.math("MULTIPLY", g.ramp(n, 0.4, 0.75), 0.35), c, [x * 0.55 for x in c[:3]] + [1])
    col = g.mix(g.math("MULTIPLY", g.edge(0.05), wear), col, [min(1, x * 1.7 + 0.03) for x in c[:3]] + [1])
    crease = g.math("SUBTRACT", 1.0, g.ramp(g.cavity(0.3), 0.3, 0.95))
    col = g.mix(g.math("MULTIPLY", crease, 0.6), col, [x * 0.2 for x in c[:3]] + [1])
    return g.set(color=col, rough=g.math("ADD", rough - 0.08, g.math("MULTIPLY", n, 0.18)), normal=g.bump(f, grain, 0.012)).m


YELLOW = plastic("yellow", 0xE79A12, 0.44, 0.1, 0.4)
CHAR = plastic("charcoal", 0x2A2728, 0.55, 0.3, 0.3)
BAKELITE = plastic("bakelite", 0x15120F, 0.32, 0.05, 0.4)
LCD = plain("lcd", 0xB9BE98, 0.32)
IVORY = plastic("ivory", 0xEFE3C6, 0.4, 0.06, 0.2)
PAPER = paper("paper", 0.8, 0xF4E0B8)
LABEL = paper("label", 1.6, 0xEFD3A0)


def rivet(x, y, z, r=0.055, mat=None, rot=(0, 0, 0)):
    ball(mat or OLD, x, y, z, r, 12, 0.8)


def around(fn, n, R, y0=0.0, start=0.0):
    for i in range(n):
        a = start + 2 * pi * i / n
        fn(R * math.cos(a), R * math.sin(a), a)


# ---- robot, 4.9 wide ----
def robot():
    lathe(RED, [(0, 0.92), (1.12, 0.92), (1.22, 0.97), (1.26, 1.08), (1.3, 1.6), (1.31, 2.3), (1.27, 2.36), (0, 2.36)], n=72)
    lathe(DARKTIN, [(1.1, 0.86), (1.27, 0.88), (1.31, 0.95), (1.29, 1.02), (1.2, 1.03)], n=72)
    lathe(TIN, [(1.28, 2.33), (1.37, 2.35), (1.39, 2.4), (1.39, 2.72), (1.37, 2.77), (1.28, 2.79)], n=72)
    for z in (2.36, 2.76):
        torus(OLD, 0, 0, z, 1.375, 0.028, n=72, m=8)
    around(lambda x, y, a: rivet(x, y, 2.56, 0.062, BRASS), 18, 1.385, start=pi / 18)
    dome = [(1.3 * math.cos(a), 2.78 + 1.42 * math.sin(a)) for a in np.linspace(0, pi / 2, 22)]
    lathe(TIN, dome, n=80, smooth=60)
    # pressed seams over the dome
    for s in (-1, 1):
        pts = [(s * 0.74 * math.cos(a), -math.sqrt(max(0, 1 - 0.57**2 * 1)) * 1.3 * math.cos(a) * 0.99, 2.8 + 1.42 * math.sin(a)) for a in np.linspace(0.02, 1.2, 9)]
        tube(DARKTIN, pts, 0.022, 6, 6)
    lathe(OLD, [(0.36, 4.12), (0.34, 4.2), (0.2, 4.26), (0.14, 4.36), (0.14, 4.44), (0, 4.44)], n=36)
    cyl(BRASS, 0, 0, 4.4, 0.062, 0.52, n=20)
    ball(BRASS, 0, 0, 5.02, 0.21, 28)
    # eye: nested turned rings, lens is separate
    e = (0, -1.0, 3.42)
    r90 = (pi / 2, 0, 0)
    lathe(DARKTIN, [(0.7, -0.1), (0.74, 0.16), (0.72, 0.2), (0.6, 0.22)], *e, r90, 56)
    lathe(BRASS, [(0.71, 0.14), (0.7, 0.27), (0.64, 0.33), (0.56, 0.33), (0.5, 0.27), (0.48, 0.12)], *e, r90, 56)
    torus(OLD, e[0], e[1] - 0.33, e[2], 0.6, 0.03, r90)
    for i in range(8):
        a = i * pi / 4 + pi / 8
        ball(OLD, 0.6 * math.sin(a), e[1] - 0.35, e[2] + 0.6 * math.cos(a), 0.038, 10)
    # vents
    for i, z in enumerate((1.98, 1.76, 1.54)):
        w = 0.72
        for m, k, dy in ((RED, 0.1, 0.0), (SEAM, 0.055, 0.035)):
            pts = [(1.3 * math.sin(a), -1.3 * math.cos(a) - dy * 1.2, z) for a in np.linspace(-w / 2.6, w / 2.6, 5)]
            tube(m, pts, k, 5, 8)
    for s in (-1, 1):
        ball(BRASS, s * 1.5, 0, 2.12, 0.36, 28)
        torus(OLD, s * 1.36, 0, 2.12, 0.33, 0.055, (0, pi / 2, 0))
        cyl(OLD, s * 1.5, -0.33, 2.12, 0.1, 0.08, (pi / 2, 0, 0), 6)
        a, b = Vector((s * 1.66, 0, 1.94)), Vector((s * 2.12, -0.12, 1.24))
        q = (b - a).to_track_quat("Z", "Y").to_euler()
        L = (b - a).length
        lathe(RED, [(0, 0), (0.17, 0), (0.22, 0.06), (0.25, 0.4), (0.27, L - 0.1), (0.25, L), (0, L)], *a, q, 32)
        lathe(TIN, [(0.26, L - 0.06), (0.3, L - 0.03), (0.3, L + 0.08), (0.22, L + 0.15), (0, L + 0.16)], *a, q, 32)
        torus(OLD, *a.lerp(b, 0.08), 0.21, 0.035, q)
        h = b + (b - a).normalized() * 0.36
        torus(TIN, h.x, h.y, h.z, 0.25, 0.095, (pi / 2, (0.75 if s > 0 else 2.39) + pi / 2 * 1.55, 0), 36, 12, pi * 1.42)
        # stub legs and boots
        lathe(DARKTIN, [(0.38, 0.4), (0.34, 0.55), (0.34, 0.95), (0, 0.95)], s * 0.62, 0, 0, n=36)
        for z in (0.58, 0.72, 0.86):
            torus(TIN, s * 0.62, 0, z, 0.345, 0.035)
        lathe(TIN, [(0, 0), (0.55, 0), (0.6, 0.05), (0.6, 0.12), (0.56, 0.24), (0.47, 0.38), (0.38, 0.46), (0, 0.48)], s * 0.64, -0.08, 0, n=44)
        torus(BRASS, s * 0.64, -0.08, 0.11, 0.6, 0.035)
        around(lambda x, y, a: rivet(s * 0.64 + x, -0.08 + y, 0.25, 0.03, OLD), 10, 0.555)


def eye():
    ball(BLACK, 0, 0, 0, 0.5, 40, 0.5).rotation_euler = (pi / 2, 0, 0)


# ---- radio, 4.8 wide ----
def upright(o, y):
    """Turn a flat +Z facing part to face -Y."""
    o.rotation_euler = (pi / 2, 0, 0)
    o.location = (o.location.x, y - o.location.z, o.location.y)
    return o


def radio():
    case = upright(slab(LEATHER, 4.7, 2.95, 1.5, 0.55, 0, 1.55, 0, 0.12, 10), 0.75)
    upright(slab(BRASS, 4.36, 2.6, 0.07, 0.42, 0, 1.55, 1.46, 0.02, 10), 0.75)
    upright(slab(CREAMFACE, 4.24, 2.48, 0.08, 0.38, 0, 1.55, 1.5, 0.03, 10), 0.75)
    f = -0.84
    upright(slab(SEAM, 2.62, 1.96, 0.03, 0.14, -0.66, 1.55, 1.555, 0.0), 0.75)
    for i in range(13):
        box(CREAMFACE, -0.66, f - 0.02, 0.66 + i * 0.142, 2.58, 0.07, 0.066, 0.02)
    for i in range(1, 6):
        box(BRASS, -1.95 + i * 0.43, f + 0.005, 0.6, 0.035, 0.05, 1.9, 0.01)
    r90 = (pi / 2, 0, 0)
    k = (1.38, f + 0.03, 1.95)
    lathe(BRASS, [(0.74, 0), (0.76, 0.06), (0.7, 0.11), (0.64, 0.08), (0.62, 0.02)], *k, r90, 56)
    lathe(DIAL, [(0, 0.035), (0.63, 0.035)], *k, r90, 56)
    for i in range(-7, 8):
        a = i * 0.32
        o = box(INKY, k[0] + 0.52 * math.sin(a), f - 0.012, k[2] + 0.52 * math.cos(a) - 0.05, 0.022, 0.012, 0.1)
        o.rotation_euler = (0, a, 0)
    lathe(BLACKK, [(0.4, 0.04), (0.38, 0.3), (0.34, 0.34), (0.22, 0.34)], *k, r90, 48)
    lathe(TIN, [(0.3, 0.33), (0.27, 0.36), (0, 0.365)], *k, r90, 48)
    around(lambda x, y, a: ball(BLACKK, k[0] + x, f - 0.16, k[2] + y, 0.03, 8, 5), 26, 0.385)
    o = box(BRASS, k[0] + 0.1, f - 0.36, k[2] + 0.1, 0.03, 0.03, 0.2)
    o.rotation_euler = (0, 0.6, 0)
    lathe(BRASS, [(0.2, 0), (0.2, 0.05), (0.15, 0.08), (0.13, 0.02)], 1.72, f + 0.03, 0.72, r90, 32)
    lathe(TIN, [(0.17, 0), (0.17, 0.1), (0.14, 0.13), (0, 0.13)], 1.12, f + 0.03, 0.72, r90, 32)
    for x in (-1.9, 1.9):
        cyl(BLACK, x, 0, -0.02, 0.2, 0.14)
    # handle
    pts = [(-2.42, 0, 1.75), (-2.5, 0, 2.7), (-2.1, 0, 3.42), (-1.1, 0, 3.72), (0, 0, 3.78), (1.1, 0, 3.72), (2.1, 0, 3.42), (2.5, 0, 2.7), (2.42, 0, 1.75)]
    h = tube(LEATHER, pts, 0.1, 10, 10)
    h.scale = (1, 2.2, 1)
    for s in (-1, 1):
        cyl(BRASS, s * 2.32, 0, 1.75, 0.2, 0.28, (0, s * pi / 2, 0), 28, 0.04)
        cyl(OLD, s * 2.58, 0, 1.75, 0.1, 0.06, (0, s * pi / 2, 0), 6)
    for x in (-1.98, 1.98):
        for z in (0.45, 2.65):
            ball(OLD, x, f + 0.0, z, 0.05, 12, 1)


CREAMFACE = enamel("cream", 0xD9BC8A, 0x8A6233, 0.35, 1.8, 0.3, 0xB8925C)
DIAL = paper("dial", 1.6, 0xE8B45C)
INKY = plain("inky", 0x1C120B, 0.6)
BLACKK = plastic("knobblack", 0x1B1614, 0.35, 0.05, 0.5)


def lamplet():
    ball(BLACK, 0, 0, 0, 0.13, 20, 1.0)


# ---- Fluff 17, 3.36 x 6.6 ----
def meter():
    def holster(w, d, h, z, waist, mat, r, corner):
        o = slab(mat, w, d, h, corner, 0, 0, z, 0, 10)
        # subdivide the long sides so the grip can pinch in
        me = o.data
        import bmesh

        b = bmesh.new()
        b.from_mesh(me)
        long = [e for e in b.edges if abs(e.verts[0].co.y - e.verts[1].co.y) > d * 0.5]
        bmesh.ops.subdivide_edges(b, edges=long, cuts=22, use_grid_fill=True)
        for v in b.verts:
            t = v.co.y / (d / 2)
            pinch = waist * math.exp(-(((t + 0.12) / 0.42) ** 2))
            v.co.x *= 1 - pinch
        b.to_mesh(me)
        b.free()
        bevel(o, r, 4)
        return o

    holster(3.36, 6.6, 0.95, 0, 0.035, YELLOW, 0.2, 0.55)
    holster(3.5, 6.72, 0.3, 0.2, 0.035, YELLOW, 0.1, 0.6)
    holster(2.98, 6.2, 0.2, 0.86, 0.035, SEAM, 0.05, 0.42)
    holster(2.92, 6.14, 0.24, 0.88, 0.035, CHAR, 0.07, 0.4)
    top = 1.12
    slab(BLACKK, 2.62, 1.44, 0.07, 0.16, 0, 1.76, top - 0.02, 0.03)
    slab(LCD, 2.38, 1.2, 0.02, 0.08, 0, 1.76, top + 0.045, 0.004)
    lathe(BLACKK, [(1.0, 0), (0.98, 0.05), (0.92, 0.06), (0.9, 0.02), (0, 0.02)], 0, -0.62, top - 0.01, n=64)
    for i in range(-4, 5):
        a = i * 0.36
        lit = i in (-2, 2)
        o = box(WHITE if not lit else AMBER, 1.09 * math.sin(a), -0.62 + 1.09 * math.cos(a), top - 0.005, 0.035 if not lit else 0.06, 0.12, 0.012)
        o.rotation_euler = (0, 0, -a)
    for s, m in ((-1, BLACKK), (1, REDP)):
        x, y = s * 0.76, -2.42
        lathe(BLACKK, [(0.36, 0), (0.36, 0.04), (0.3, 0.06), (0.26, 0.03)], x, y, top - 0.01, n=40)
        lathe(m, [(0.27, 0), (0.27, 0.24), (0.22, 0.3), (0, 0.3)], x, y, top, n=40)
        a, b = Vector((x, y, top + 0.18)), Vector((x, y - 0.74, top + 0.13))
        q = (b - a).to_track_quat("Z", "Y").to_euler()
        lathe(m, [(0.2, 0), (0.21, 0.3), (0.17, 0.42), (0.19, 0.45), (0.16, 0.5), (0.18, 0.53), (0.145, 0.58), (0.16, 0.62), (0.11, 0.75), (0, 0.75)], *a, q, 28)


WHITE = plain("white", 0xC9BFA6, 0.5)
AMBER = plain("amber", 0xFFC24A, 0.4)
REDP = plastic("redplastic", 0xC01C10, 0.34, 0.05, 0.35)


def knob():
    lathe(BLACKK, [(0.84, 0), (0.84, 0.1), (0.78, 0.16), (0, 0.16)], n=64)
    around(lambda x, y, a: box(BLACKK, x, y, 0.0, 0.06, 0.09, 0.12, 0.02, (0, 0, a)), 40, 0.83)
    o = slab(CHAR, 0.46, 1.6, 0.26, 0.2, 0, 0, 0.12, 0.07)
    box(AMBER, 0, 0.6, 0.375, 0.075, 0.3, 0.012, 0.004)
    for i in range(5):
        for s in (-1, 1):
            box(BLACKK, s * 0.2, -0.45 + i * 0.16, 0.2, 0.1, 0.05, 0.16, 0.015)


# ---- clipboard, board 3.5 x 6.9 ----
def boardback():
    slab(enamel("hardboard", 0x4A2A18, 0xB06A34, 0.8, 1.2, 0.5, 0x2E180D, 0.15), 3.62, 6.96, 0.12, 0.24, r=0.04)


def sheet():
    # A few loose sheets with nibbled edges.
    q = random.Random(3)
    for k, z in enumerate((0.0, 0.03, 0.06)):
        pts = []
        w, d = 3.3 - k * 0.02, 6.5 - k * 0.03
        for (x0, y0), (x1, y1) in zip([(-1, -1), (1, -1), (1, 1), (-1, 1)], [(1, -1), (1, 1), (-1, 1), (-1, -1)]):
            n = 26 if y0 == y1 else 44
            for i in range(n):
                t = i / n
                tear = q.random() ** 6 * 0.1 + q.random() * 0.012
                corner = max(0, 1 - min(t, 1 - t) * n / 2.2) * 0.05
                x, y = (x0 + (x1 - x0) * t) * w / 2, (y0 + (y1 - y0) * t) * d / 2
                pts.append((x - (tear + corner) * np.sign(x) * (x0 == x1), y - (tear + corner) * np.sign(y) * (y0 == y1)))
        n = len(pts)
        v = [(x, y, z) for x, y in pts] + [(x, y, z + 0.022) for x, y in pts]
        f = [tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        o = add("sheet", mesh_from(v, f), PAPER, 30)
        o.rotation_euler = (0, 0, (-0.008, 0.006, 0)[k])


def clip():
    # Pressed bulldog plate, rolled hinge and thumb ring.
    n = 28
    prof = []
    for i in range(n + 1):
        t = i / n * 2 - 1
        half = abs(t)
        shoulder = 0.46 + 0.5 * (1 / (1 + math.exp((half - 0.42) * 22)))
        prof.append((t * 0.98, shoulder))
    v, f = [], []
    rows = 9
    for i, (x, h) in enumerate(prof):
        for j in range(rows):
            t = j / (rows - 1)
            bulge = 0.2 * math.sin(pi * min(1, t * 1.15)) + 0.12 * (1 - t)
            v.append((x * (1.06 - 0.06 * t), -0.36 + h * t, 0.12 + bulge * (1 - 0.25 * abs(x))))
    for i in range(n):
        for j in range(rows - 1):
            f.append((i * rows + j, (i + 1) * rows + j, (i + 1) * rows + j + 1, i * rows + j + 1))
    o = add("clip", mesh_from(v, f), OLD, 60)
    m = o.modifiers.new("s", "SOLIDIFY")
    m.thickness = 0.05
    bevel(o, 0.015, 2)
    tube(BRASS, [(-1.06, -0.36, 0.17), (1.06, -0.36, 0.17)], 0.085, 2, 10)
    for s in (-1, 1):
        ball(BRASS, s * 1.06, -0.36, 0.17, 0.11, 18)
        ball(OLD, s * 0.62, -0.08, 0.36, 0.065, 14)
    torus(BRASS, 0, 0.62, 0.24, 0.25, 0.07, (0.12, 0, 0), 40, 12)
    slab(OLD, 0.42, 0.3, 0.07, 0.08, 0, 0.36, 0.2, 0.02)


# ---- parts bin, 1.5 x 1.5 ----
def bin_():
    w, h, d, t = 1.5, 1.5, 0.42, 0.07
    slab(CHAR, w, h, 0.07, 0.13, r=0.02)
    for x, y, a, b in ((0, h / 2 - t / 2, w - 0.12, t), (0, -h / 2 + t / 2, w - 0.12, t), (w / 2 - t / 2, 0, t, h - 0.12), (-w / 2 + t / 2, 0, t, h - 0.12)):
        box(CHAR, x, y, 0, a, b, d, 0.03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(CHAR, sx * (w / 2 - 0.1), sy * (h / 2 - 0.1), 0, 0.1, d, n=20, e=0.03)
    # sloping label holder along the front lip
    box(CHAR, 0, -h / 2 + 0.24, 0.05, w - 0.16, 0.36, 0.3, 0.04)
    slab(LABEL, w - 0.26, 0.32, 0.03, 0.05, 0, -h / 2 + 0.24, 0.35, 0.008)


# ---- 5 V switch, 1.7 x 1.7 ----
def supply():
    slab(DARKTIN, 1.72, 1.72, 0.3, 0.16, r=0.03)
    slab(TIN, 1.64, 1.64, 0.08, 0.15, z=0.28, r=0.03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(DARKTIN, sx * 0.64, sy * 0.64, 0.35, 0.1, 0.05, n=24, e=0.02)
            o = box(SEAM, sx * 0.64, sy * 0.64, 0.39, 0.15, 0.028, 0.015)
            o.rotation_euler = (0, 0, 0.6 + sx + sy * 2)
    slab(BLACKK, 0.82, 0.7, 0.1, 0.06, 0, 0, 0.35, 0.02)
    slab(SEAM, 0.68, 0.56, 0.01, 0.03, 0, 0, 0.45, 0)


def rocker():
    v = [(-0.31, -0.25, 0), (0.31, -0.25, 0), (0.31, 0.25, 0), (-0.31, 0.25, 0), (-0.31, -0.25, 0.2), (0.31, -0.25, 0.2), (0.31, 0, 0.1), (-0.31, 0, 0.1), (0.31, 0.25, 0.09), (-0.31, 0.25, 0.09)]
    f = [(0, 1, 5, 4), (4, 5, 6, 7), (7, 6, 8, 9), (2, 3, 9, 8), (1, 2, 8, 6, 5), (3, 0, 4, 7, 9), (3, 2, 1, 0)]
    o = add("rocker", mesh_from(v, f), REDP)
    bevel(o, 0.02, 2)


# ---- terminal block, 0.8 wide ----
def terminal():
    slab(BAKELITE, 1.0, 0.92, 0.3, 0.12, r=0.05)
    lathe(BRASS, [(0.2, 0.28), (0.22, 0.3), (0.22, 0.36), (0.18, 0.4), (0, 0.41)], 0, -0.27, 0, n=32)
    o = box(SEAM, 0, -0.27, 0.4, 0.3, 0.04, 0.02)
    o.rotation_euler = (0, 0, 0.5)


# ---- LED holder for lessons ----
def holder():
    slab(BAKELITE, 2.2, 1.45, 0.3, 0.16, r=0.05)
    slab(DARKTIN, 1.1, 1.0, 0.06, 0.2, 0, 0.08, 0.3, 0.02)
    lathe(TIN, [(0.5, 0.34), (0.48, 0.44), (0.42, 0.46), (0.4, 0.36)], 0, 0.08, 0, n=44)
    for s in (-1, 1):
        lathe(BRASS, [(0.17, 0.3), (0.17, 0.4), (0.13, 0.43), (0, 0.44)], s * 0.8, 0.38, 0, n=28)
        lathe(BLACKK, [(0.14, 0), (0.17, 0.05), (0.14, 0.3), (0, 0.3)], s * 0.45, -0.62, 0.17, (pi / 2, 0, 0), 24)


# ---- first lesson: battery and bulb ----
def battery():
    slab(OLD, 4.7, 1.8, 0.1, 0.12, r=0.03)
    for s in (-1, 1):
        box(OLD, s * 2.2, 0, 0, 0.1, 1.3, 1.25, 0.05)
        slab(OLD, 0.62, 0.62, 0.12, 0.2, s * 2.6, 0, 0, 0.03)
        lathe(BRASS, [(0.22, 0.1), (0.22, 0.2), (0.17, 0.25), (0, 0.26)], s * 2.6, 0, 0, n=32)
        o = box(SEAM, s * 2.6, 0, 0.255, 0.32, 0.05, 0.02)
        o.rotation_euler = (0, 0, 0.8)
    ry = (0, pi / 2, 0)
    c = 0.86
    lathe(NAVY, [(0, 0), (0.7, 0), (0.75, 0.05), (0.75, 2.65), (0.7, 2.66)], -0.58, 0, c, ry, 64)
    lathe(BRASS, [(0.755, 0), (0.755, 0.2)], -0.78, 0, c, ry, 64)
    lathe(REDCELL, [(0, 0), (0.7, 0), (0.75, 0.05), (0.75, 1.32)], -2.05, 0, c, ry, 64)
    lathe(TIN, [(0, 0), (0.24, 0), (0.26, 0.04), (0.26, 0.14), (0, 0.14)], -2.18, 0, c, ry, 32)
    for x in (-1.42, 1.42):
        curved(x, c, x < 0)


def curved(x, c, plus):
    def strip(a, b, half):
        v, f = [], []
        n = 12
        for i in range(n + 1):
            t = i / n
            for s in (-1, 1):
                if a == "x":
                    px, py = x + (t - 0.5) * b, s * half
                else:
                    px, py = x + s * half, (t - 0.5) * b
                v.append((px, py, c + math.sqrt(0.762**2 - py * py)))
        f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
        if a == "y":
            f = [q[::-1] for q in f]
        return add("sign", mesh_from(v, f), CREAMP, 80)
    strip("x", 0.5, 0.06)
    if plus:
        strip("y", 0.5, 0.06)


NAVY = enamel("navy", 0x141C28, 0x8A7A68, 0.35, 1.3, 0.35, 0x0B1018)
REDCELL = enamel("redcell", 0xA31C10, 0x8A7A68, 0.35, 1.3, 0.33, 0x6E120A)
CREAMP = plain("creampaint", 0xF1E2BF, 0.5)


def socket():
    slab(IVORY, 3.0, 1.15, 0.42, 0.28, r=0.1)
    slab(IVORY, 1.35, 1.3, 0.62, 0.3, 0, 0.02, 0, 0.12)
    for s in (-1, 1):
        lathe(BRASS, [(0.24, 0.42), (0.24, 0.52), (0.19, 0.57), (0, 0.58)], s * 1.1, 0, 0, n=32)
        o = box(SEAM, s * 1.1, 0, 0.575, 0.34, 0.05, 0.02)
        o.rotation_euler = (0, 0, 0.7)
    # The bulb lies on the bench, pointing away from the player.
    rx = (-pi / 2, 0, 0)
    p = [(0.4, 0)]
    for i in range(5):
        p += [(0.44, 0.06 + i * 0.13), (0.38, 0.125 + i * 0.13)]
    lathe(BRASS, p + [(0.36, 0.78), (0, 0.78)], 0, 0.5, 0.68, rx, 48, smooth=60)


def glass():
    prof = [(0.34, 0)]
    for a in np.linspace(-1.12, pi / 2, 22):
        prof.append((0.86 * math.cos(a), 1.22 + 0.9 * math.sin(a)))
    lathe(BLACK, prof, 0, 1.2, 0.68, (-pi / 2, 0, 0), 48, smooth=80)


def filament():
    y = 1.25
    for s in (-1, 1):
        tube(BLACK, [(s * 0.1, y, 0.68), (s * 0.12, y + 0.5, 0.7), (s * 0.3, y + 1.0, 0.72)], 0.018, 6, 6)
    pts = [(-0.3 + 0.6 * i / 12, y + 1.0 + (0.12 if i % 2 else -0.05) * (0 < i < 12), 0.72) for i in range(13)]
    tube(BLACK, pts, 0.026, 3, 6, name="wire")


# ---- probe along +X, tip at the origin, 5 long ----
def tip():
    lathe(TIN, [(0, 0), (0.012, 0.01), (0.055, 0.34), (0.062, 1.05), (0, 1.05)], rot=(0, pi / 2, 0), n=24)


def grip():
    p = [(0.0, 0.95), (0.12, 0.95), (0.16, 1.02), (0.25, 1.7), (0.42, 1.76), (0.44, 1.82), (0.42, 1.88), (0.28, 1.94)]
    for i in range(6):
        x = 2.0 + i * 0.16
        p += [(0.29, x), (0.29, x + 0.09), (0.25, x + 0.11), (0.25, x + 0.15)]
    p += [(0.27, 3.0), (0.25, 4.2), (0.2, 4.4)]
    for i in range(4):
        x = 4.42 + i * 0.1
        p += [(0.2 - i * 0.02, x), (0.16 - i * 0.018, x + 0.07)]
    lathe(REDP, p + [(0.08, 4.85), (0, 4.86)], rot=(0, pi / 2, 0), n=36)


ATLASES = {
    "robot": (1024, dict(robot=robot)),
    "radio": (1024, dict(radio=radio)),
    "kit": (2048, dict(
        meter=meter, knob=knob, boardback=boardback, sheet=sheet, clip=clip, bin=bin_, supply=supply,
        terminal=terminal, holder=holder, battery=battery, socket=socket,
    )),
}
PLAIN = dict(eye=eye, lamplet=lamplet, glass=glass, filament=filament, tip=tip, grip=grip, rocker=rocker)


def build(name, fn, at):
    before = set(bpy.data.objects)
    fn()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    made = [o for o in bpy.data.objects if o not in before]
    parts = []
    for o in made:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        me.transform(o.matrix_world)
        parts.append(me)
        bpy.data.objects.remove(o)
    objs = []
    for me in parts:
        o = bpy.data.objects.new(name, me)
        scene.collection.objects.link(o)
        objs.append(o)
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        if len(objs) > 1:
            bpy.ops.object.join()
    o = objs[0]
    o.name = name
    o.location = at
    return o


def preview(names):
    allp = {k: f for _, d in ATLASES.values() for k, f in d.items()} | PLAIN
    picks = names or [k for k in allp if k not in PLAIN]
    spots = {}
    for i, k in enumerate(picks):
        spots[k] = ((i % 5) * 6.6, -(i // 5) * 7.6, 0)
        o = build(k, allp[k], spots[k])
        if k in ("robot", "radio"):
            o.rotation_euler = (-pi / 2, 0, 0)
            o.location.y -= 2.5
    if "robot" in spots:
        o = build("eye", eye, Vector(spots["robot"]) + Vector((0, 0.92, 1.2)))
        o.rotation_euler = (-pi / 2, 0, 0)
    slab(plain("mat", 0x17302E, 0.6), 80, 60, 0.1, 0.5, z=-0.1)
    cols, rows = min(5, len(picks)), (len(picks) + 4) // 5
    cx, cy = (cols - 1) * 3.3, -(rows - 1) * 3.8
    light("SPOT", (cx - 11, cy + 10, 12), 9000, (1, 0.76, 0.5), (cx, cy, 0), spot_size=2, shadow_soft_size=0.7)
    light("AREA", (cx + 4, cy - 6, 18), 3500, (1, 0.9, 0.8), (cx, cy, 0), size=9)
    light("AREA", (cx + 14, cy + 9, 9), 1200, (0.45, 0.62, 1), (cx, cy, 0), size=7)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    scene.collection.objects.link(cam)
    cam.location = (cx, cy - 4, 36)
    cam.rotation_euler = (0.11, 0, 0)
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = 2 * math.atan((rows * 3.9) / 36)
    scene.camera = cam
    h = min(1200, 420 * rows)
    render(OUT / "props.png", int(h * (cols * 6.6) / (rows * 7.8)), h, 64)


def bake_atlas(atlas, size, objs, unwrap=None, apart=False):
    """Unwrap the objects into one atlas and bake their materials to art/out/<atlas>-*.png.

    With `apart`, no object shades another: pieces that move would leave their shade behind.
    """
    scene.render.bake.margin = 6
    scene.render.bake.use_clear = False
    for o in bpy.data.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    for o in objs:
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    if unwrap:
        unwrap(objs)
        bpy.ops.uv.select_all(action="SELECT")
    else:
        bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0025, scale_to_bounds=False)
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.003, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    px = {}
    for channel in ("color", "rough", "metal", "ao", "normal"):
        img = bpy.data.images.new(f"{atlas}-{channel}", size, size, float_buffer=False)
        img.colorspace_settings.name = "sRGB" if channel == "color" else "Non-Color"
        mats = {s.material for o in objs for s in o.material_slots}
        undo = []
        for m in mats:
            t = m.node_tree
            node = t.nodes.new("ShaderNodeTexImage")
            node.image = img
            t.nodes.active = node
            out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
            p = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
            if channel in ("color", "rough", "metal"):
                sock = p.inputs[{"color": "Base Color", "rough": "Roughness", "metal": "Metallic"}[channel]]
                e = t.nodes.new("ShaderNodeEmission")
                if sock.is_linked:
                    t.links.new(sock.links[0].from_socket, e.inputs[0])
                else:
                    v = sock.default_value
                    e.inputs[0].default_value = v if channel == "color" else (v, v, v, 1)
                t.links.new(e.outputs[0], out.inputs[0])
                undo.append((t, p, out, [node, e]))
            else:
                undo.append((t, p, out, [node]))
        scene.cycles.samples = {"color": 24, "rough": 12, "metal": 12, "ao": 64, "normal": 12}[channel]
        kind = {"ao": "AO", "normal": "NORMAL"}.get(channel, "EMIT")
        for o in objs:
            for x in bpy.data.objects:
                x.select_set(x == o)
                x.hide_render = apart and x != o
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type=kind)
        for x in bpy.data.objects:
            x.hide_render = False
        for t, p, out, extra in undo:
            t.links.new(p.outputs[0], out.inputs[0])
            for n in extra:
                t.nodes.remove(n)
        a = np.empty(size * size * 4, np.float32)
        img.pixels.foreach_get(a)
        px[channel] = a.reshape(size, size, 4)[::-1, :, :3]
        print("BAKED", atlas, channel, flush=True)
    from PIL import Image

    def save(name, arr):
        Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / name)

    save(f"{atlas}-color.png", px["color"])
    save(f"{atlas}-normal.png", px["normal"])
    save(f"{atlas}-orm.png", np.stack([px["ao"][..., 0], px["rough"][..., 0], px["metal"][..., 0]], -1))


def bare(objs):
    """Strip what the baked textures replace, ready to export."""
    for o in objs:
        o.location = (0, 0, 0)
        o.data.materials.clear()
        for a in [a for a in o.data.attributes if not a.is_required and a.name not in ("UVMap", "sharp_face")]:
            o.data.attributes.remove(a)


def bake():
    everything = []
    lane = 0
    for atlas, (size, items) in ATLASES.items():
        objs = []
        for k, f in items.items():
            objs.append(build(k, f, (lane * 40, 0, 0)))
            lane += 1
        bake_atlas(atlas, size, objs)
        everything += objs
    for k, f in PLAIN.items():
        everything.append(build(k, f, (0, 0, 0)))
    bare(everything)
    print("PROP TRIS", {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in everything})
    bpy.ops.export_scene.gltf(filepath=str(OUT / "props-raw.glb"), export_materials="NONE", export_yup=True, export_apply=True)


def draw(name, wide, mid, high=1200):
    """Trace whatever stands in the scene into art/out/<name>-ink.png."""
    from PIL import Image, ImageFilter

    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = wide
    cam.location, cam.rotation_euler = (0, -20, mid), (pi / 2, 0, 0)
    scene.camera = cam
    g = Graph("trace")
    n = g.node("NewGeometry", 1)
    g.t.links.new(g.node("Emission", Color=g.node("VectorMath", 0, props=dict(operation="MULTIPLY_ADD"), i0=n, i1=(0.5, 0.5, 0.5), i2=(0.5, 0.5, 0.5))), g.out.inputs[0])
    scene.view_settings.view_transform = "Raw"
    scene.render.film_transparent = True
    for m in bpy.data.objects:
        if m.type == "MESH":
            m.data.materials.clear()
            m.data.materials.append(g.m)
    scene.cycles.use_denoising = False
    render(OUT / "trace.png", 1200, high, 32)
    im = np.asarray(Image.open(OUT / "trace.png").convert("RGBA"), np.float32) / 255
    im[..., :3] *= im[..., 3:]
    gx = np.abs(im - np.roll(im, 2, 1)).sum(-1)
    gy = np.abs(im - np.roll(im, 2, 0)).sum(-1)
    line = np.clip((np.hypot(gx, gy) - 0.16) * 1.9, 0, 1)
    r = np.random.default_rng(1)
    y, x = np.mgrid[0 : im.shape[0], 0 : im.shape[1]]
    # Pencil hatching follows the side turned away from the lamp.
    side = np.clip(im[..., 0] / np.maximum(im[..., 3], 0.01) - 0.52, 0, 0.5) * 2 * (im[..., 3] > 0.5)
    hatch = (np.sin((x + y) * 0.42 + r.normal(0, 0.5, x.shape)) > 0.35) * side * 0.5
    grain = 0.72 + 0.28 * r.random(x.shape)
    a = np.clip(np.maximum(line, hatch) * grain, 0, 1)
    out = np.zeros((*a.shape, 4), np.uint8)
    out[..., :3] = (38, 58, 98)
    out[..., 3] = a * 235
    Image.fromarray(out).filter(ImageFilter.GaussianBlur(0.7)).resize((600, high // 2), Image.LANCZOS).save(OUT / f"{name}-ink.png")


def ink():
    """Blueprint-style drawings for the job tickets, traced from the models themselves."""
    for name, fn, wide, mid in (("robot", robot, 5.5, 2.62), ("radio", radio, 5.7, 1.95)):
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        o = build(name, fn, (0, 0, 0))
        if name == "robot":
            build("eye", eye, (0, -1.14, 3.42))
        draw(name, wide, mid, 1200 if name == "robot" else 900)


if __name__ == "__main__":
    if MODE == "ink":
        ink()
    elif MODE == "preview":
        preview(sys.argv[2:])
    else:
        bake()
