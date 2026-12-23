"""The rest of the repair shelf: sixteen gadgets in the same tin, enamel and brass as the robot and radio.

  .venv/bin/python cast.py preview [names]   art/out/cast-preview.png, with the live materials
  .venv/bin/python cast.py bake [names]      <name>-raw.glb, atlases, ticket drawing and src/detailed/cast.json
  .venv/bin/python cast.py probe [names]     looks for inside-out or lost faces
  .venv/bin/python cast.py sheet [names]     art/out/cast.png, drawn from the packed files the game loads

After a bake run pack.py with the same names; run.sh does all three steps. node art/check.mjs, from the
project root, tests the packed files against the game's reader, lead list and size budget.

Everything stands upright on z=0 facing -Y. Lenses and glass are separate meshes already in position.
So are the pieces that move, which share the gadget's atlas. They're modelled where they rest.
"""

import json
import sys

import props
from props import *
from mathutils import noise
from mathutils.bvhtree import BVHTree

F = (pi / 2, 0, 0)  # turns a part's own +Z towards the viewer
JSON = HERE.parent / "src/detailed/cast.json"
PUBLIC = HERE.parent / "public/detailed"


# ---- shapes ----
def ccw(pts):
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
    return pts if area > 0 else pts[::-1]


def oval(a, b, n=32, x=0.0, z=0.0, start=0.0, arc=2 * pi):
    full = abs(arc - 2 * pi) < 1e-6
    return [(x + a * math.cos(start + arc * i / n), z + b * math.sin(start + arc * i / n)) for i in range(n if full else n + 1)]


def flow(ctrl, n=8, closed=False):
    """Catmull-Rom curve through 2D or 3D points."""
    p = [np.array(c, float) for c in ctrl]
    k = len(p)
    at = (lambda i: p[i % k]) if closed else (lambda i: p[min(max(i, 0), k - 1)])
    out = []
    for i in range(k if closed else k - 1):
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        for j in range(n):
            t = j / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)))
    if not closed:
        out.append(tuple(p[-1]))
    return out


def cut(mat, pts, front, depth, r=0.03, smooth=35, seg=2):
    """A sheet cut to an (x, z) outline. Its face sits at y = front and it runs back from there."""
    pts = ccw(list(pts))
    n = len(pts)
    v = [(x, front, z) for x, z in pts] + [(x, front + depth, z) for x, z in pts]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    o = add("cut", mesh_from(v, f), mat, smooth)
    if r:
        bevel(o, r, seg)
    return o


def ring(mat, outer, inner, front, depth, r=0.02):
    """A flat frame between two outlines with the same number of points."""
    outer, inner = ccw(list(outer)), ccw(list(inner))
    n = len(outer)
    v = [(x, y, z) for pts, y in ((outer, front), (inner, front), (outer, front + depth), (inner, front + depth)) for x, z in pts]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j), (i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 3 * n + j, 3 * n + i)]
    o = add("ring", mesh_from(v, f), mat, 35)
    if r:
        bevel(o, r, 2)
    return o


def puff(mat, pts, h, y=0.0, rings=4, lip=0.0, to=None, at=None, power=2.0, smooth=50):
    """An outline swelling towards the viewer, like pressed tin. `to` maps (u, v, height) onto a surface."""
    pts = ccw(list(pts))
    n = len(pts)
    c = at or tuple(np.mean(pts, 0))
    to = to or (lambda u, v, w: (u, y - w, v))
    rows = [(1.0, 0.0)] if lip else []
    rows += [(s, lip + h * (1 - s**power) ** (1 / power)) for s in (math.cos(pi / 2 * i / rings) for i in range(rings))]
    v = [to(c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s, w) for s, w in rows for p in pts] + [to(*c, lip + h)]
    f = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(rows) - 1) for i in range(n)]
    k = (len(rows) - 1) * n
    f += [(k + i, k + (i + 1) % n, len(v) - 1) for i in range(n)]
    return add("puff", mesh_from(v, f), mat, smooth)


def star(R, r, n=5, x=0.0, z=0.0, turn=0.0):
    return [
        (x + q * math.sin(turn + i * pi / n), z + q * math.cos(turn + i * pi / n))
        for i in range(2 * n)
        for q in ((R, r)[i % 2],)
    ]


def crescent(x, z, R, turn=0.0, tip=0.75, fat=0.42, n=16):
    """A moon opening to the right before it is turned."""
    d = R * fat
    tx, tz = R * math.cos(tip), R * math.sin(tip)
    r, b = math.hypot(tx - d, tz), math.atan2(tz, tx - d)
    p = [(R * math.cos(a), R * math.sin(a)) for a in np.linspace(tip, 2 * pi - tip, n)]
    p += [(d + r * math.cos(a), r * math.sin(a)) for a in np.linspace(2 * pi - b, b, n)[1:-1]]
    c, q = math.cos(turn), math.sin(turn)
    return [(x + u * c - v * q, z + u * q + v * c) for u, v in p]


def lens(x, y, z, r, bulge=0.45, rot=F, n=36):
    """A dome of glass whose rim lies at the given point."""
    p = [(r, -0.04)] + [(r * math.cos(a), r * bulge * math.sin(a)) for a in np.linspace(0, pi / 2, 8)]
    return lathe(BLACK, p, x, y, z, rot, n, smooth=80)


def bezel(x, y, z, r, w=0.12, h=0.14, mat=None, rot=F, n=48, deep=0.12):
    """A turned metal ring around a dark socket of radius r. Rings and dishes are drawn from the rim inwards, or they come out inside out."""
    lathe(SEAM, [(r + 0.01, h * 0.6), (r, 0.005), (0, 0.005 - deep * 0.2)], x, y, z, rot, n)
    lathe(
        mat or BRASS,
        [(r + w, -deep), (r + w, h * 0.25), (r + w * 0.7, h * 0.85), (r + w * 0.4, h), (r + w * 0.12, h * 0.8), (r, h * 0.2)],
        x, y, z, rot, n, smooth=50,
    )


def screw(x, y, z, r=0.07, mat=None, turn=0.6):
    lathe(mat or OLD, [(r, 0), (r, 0.02), (r * 0.7, 0.05), (0, 0.058)], x, y, z, F, 16)
    o = box(SEAM, x, y - 0.056, z - r * 0.14, r * 1.5, 0.012, r * 0.28)
    o.rotation_euler = (0, turn, 0)


def port(x, y, z, r=0.1, mat=None):
    """Where a lead leaves the case: a brass eyelet around a rubber grommet."""
    lathe(mat or BRASS, [(r * 1.7, -0.05), (r * 1.7, 0.03), (r * 1.35, 0.06), (r * 1.1, 0.04)], x, y, z, F, 24)
    lathe(BLACKK, [(r * 1.15, 0.0), (r * 1.1, 0.07), (r * 0.7, 0.09), (r * 0.55, 0.02), (0, 0.0)], x, y, z, F, 20)


def ports(xs, y, z, r=0.1):
    for x in xs:
        port(x, y, z, r)


# ---- extra finishes ----
def coat(name, color, deep, chips=0.4, under=0x7A6450, rough=0.27):
    return enamel(name, color, under, chips, 1.5, rough, deep)


def glaze(name, color, deep, rough=0.16):
    """Pottery: pooled glaze, tea-stained creases and a few hairline marks."""
    g = Graph(name)
    big, fine = g.noise(1.1, 5, 0.6), g.noise(26, 4, 0.7)
    speck = g.ramp(g.noise(17, 3, 0.55), 0.71, 0.75)
    crease = g.math("SUBTRACT", 1.0, g.ramp(g.cavity(0.4), 0.3, 0.95))
    col = g.mix(g.ramp(big, 0.35, 0.75, 0, 0.7), srgb(color), srgb(deep))
    col = g.mix(g.math("MULTIPLY", g.edge(0.07), 0.55), col, srgb(0x8A5A34))
    col = g.mix(g.math("MULTIPLY", speck, 0.5), col, srgb(0x6A4426))
    col = g.mix(g.math("MULTIPLY", crease, 0.7), col, srgb(0x2A1A10))
    return g.set(color=col, rough=g.math("ADD", rough, g.math("MULTIPLY", fine, 0.12)), normal=g.bump(big, 0.2, 0.05)).m


def stone(name, color, deep):
    g = Graph(name)
    big, fine = g.noise(1.7, 8, 0.7), g.noise(11, 8, 0.75)
    crease = g.math("SUBTRACT", 1.0, g.ramp(g.cavity(0.6), 0.25, 0.95))
    col = g.mix(g.ramp(big, 0.35, 0.68), srgb(deep), srgb(color))
    col = g.mix(g.math("MULTIPLY", g.edge(0.1), 0.5), col, [min(1, v * 1.7) for v in srgb(color)[:3]] + [1])
    col = g.mix(g.math("MULTIPLY", crease, 0.8), col, srgb(0x0E0B09))
    return g.set(color=col, rough=0.72, normal=g.bump(fine, 0.5, 0.05)).m


def cloth(name, color, deep, scale=30):
    g = Graph(name)
    big, fine = g.noise(1.5, 5, 0.6), g.noise(scale, 2, 0.5)
    crease = g.math("SUBTRACT", 1.0, g.ramp(g.cavity(0.4), 0.3, 0.95))
    col = g.mix(g.math("ADD", g.math("MULTIPLY", big, 0.5), g.math("MULTIPLY", fine, 0.4)), srgb(color), srgb(deep))
    col = g.mix(g.math("MULTIPLY", crease, 0.7), col, srgb(0x0A0606))
    return g.set(color=col, rough=0.85, normal=g.bump(fine, 0.35, 0.02), sheen=0.3).m


CREAM = coat("creamcoat", 0xE6CFA0, 0xC9A66C, 0.25, 0x7A5A38)
WALNUT = wood("walnut", "dark_wood", 0x9A5A32, 0.3, (0, 0.0, 0), 0.34, 1.5, 0.2)
WALNUTX = wood("walnutx", "dark_wood", 0x9A5A32, 0.3, (0, pi / 2, 0), 0.34, 1.5, 0.2)
MAPLE = plastic("maple", 0xD0934E, 0.38, 0.15, 0.3)


# ---- owl ----
TEAL = coat("teal", 0x2F6F7C, 0x1B4654, 0.8)
DUSK = coat("dusk", 0x1D4353, 0x122B38, 0.75)
RUST = coat("rust", 0xB5642A, 0x8A431A, 0.35)
OWL = flow([(1.18, 0.22), (1.5, 0.6), (1.7, 1.25), (1.66, 1.9), (1.47, 2.45), (1.5, 2.95), (1.47, 3.4), (1.2, 3.86), (0.68, 4.12), (0.0, 4.2)], 5)
OWLSQ = 0.84


def on_owl(u, v, w=0.0):
    r = float(np.interp(v, [p[1] for p in OWL], [p[0] for p in OWL]))
    a = u / 1.5
    return ((r + w) * math.sin(a), -(r + w) * math.cos(a) * OWLSQ, v)


def feather(mat, u, v, w, h, up=0.0, lift=0.05, to=on_owl, rings=3):
    """A hanging scale: straight shoulders and a round tip."""
    pts = [(u + w * math.cos(a), v + h * (0.42 * math.sin(a) if math.sin(a) > 0 else math.sin(a))) for a in np.linspace(0, 2 * pi, 15)[:-1]]
    puff(mat, pts, lift, rings=rings, lip=0.02 + up, to=to, at=(u, v - h * 0.35))


OWLEYES = [(-0.7, 3.12), (0.7, 3.12)]


def owl():
    o = lathe(TEAL, [(0, OWL[0][1])] + OWL, n=72, smooth=60)
    o.scale = (1, OWLSQ, 1)
    # breast: cream scales, rust tips, laid from the bottom so each row overlaps the one below
    rows = [(0.72, 3), (1.0, 4), (1.28, 5), (1.56, 4), (1.84, 5), (2.12, 4)]
    for k, (v, n) in enumerate(rows):
        for i in range(n):
            u = (i - (n - 1) / 2) * 0.4
            feather(RUST, u, v, 0.215, 0.27, 0.012 * k, 0.012, rings=1)
            feather(CREAM, u, v + 0.045, 0.19, 0.24, 0.012 * k + 0.035)
    # folded wings
    for s in (-1, 1):
        wing = [(s * p, q) for p, q in flow([(1.35, 2.42), (1.12, 1.9), (1.14, 1.3), (1.42, 0.72), (1.9, 0.38), (2.35, 0.9), (2.5, 1.7), (2.1, 2.35), (1.7, 2.55)], 4, True)]
        puff(DUSK, wing, 0.1, rings=5, lip=0.05, to=on_owl, at=(s * 1.75, 1.6))
        tube(BRASS, [on_owl(*p, 0.05) for p in wing[::2]], 0.028, 2, 6, True)
        for v, us in ((0.86, (1.62, 1.95)), (1.16, (1.42, 1.72, 2.02)), (1.46, (1.4, 1.7, 2.0)), (1.76, (1.42, 1.72, 2.02))):
            for u in us:
                feather(TEAL, s * u, v, 0.17, 0.25, 0.1 + 0.02 * v, 0.045)
    # face discs, turned eye rings
    for x, z in OWLEYES:
        a = x * 0.3
        rot = (pi / 2, 0, a)
        e = (x, -1.02, z)
        lathe(DUSK, [(0.86, -0.3), (0.86, 0.02), (0.8, 0.09), (0.7, 0.1)], *e, rot, 56)
        lathe(CREAM, [(0.8, 0.04), (0.72, 0.14), (0.6, 0.15), (0.5, 0.1)], *e, rot, 56)
        # short lashes pressed into the disc
        q = Matrix.Rotation(a, 3, "Z")
        for i in range(18):
            t = 2 * pi * i / 18
            c, d = [Vector(e) + q @ Vector((k * math.cos(t), -h, k * math.sin(t))) for k, h in ((0.63, 0.15), (0.77, 0.1))]
            tube(RUST, [c, d], 0.022, 2, 4)
        lathe(SEAM, [(0.5, 0.1), (0, 0.1)], *e, rot, 40)
        lathe(BRASS, [(0.6, 0.1), (0.6, 0.24), (0.55, 0.3), (0.48, 0.3), (0.44, 0.24), (0.43, 0.08)], *e, rot, 56)
    # brow sweeping out into the ear tufts
    for s in (-1, 1):
        pts = [(s * 0.02, -1.3, 3.5), (s * 0.42, -1.3, 3.8), (s * 0.95, -1.0, 4.06), (s * 1.34, -0.55, 4.38), (s * 1.5, -0.3, 4.72)]
        tube(DUSK, pts, 0.2, 7, 10, taper=[0.35, 0.85, 1.1, 0.8, 0.06])
        tube(RUST, [(p[0], p[1] - 0.15, p[2] + 0.02) for p in pts[1:4]] + [(s * 1.45, -0.36, 4.58)], 0.07, 6, 6, taper=[0.2, 1, 1, 0.1])
        ear = [(s * p, q) for p, q in ((0.62, 3.8), (1.4, 3.55), (1.52, 4.62), (1.1, 4.25))]
        cut(TEAL, ear, -0.55, 0.6, 0.08)
    tube(BRASS, [(0, -1.12, 3.02), (0, -1.5, 2.92), (0, -1.62, 2.66), (0, -1.5, 2.36)], 0.24, 7, 12, taper=[0.9, 1, 0.72, 0.05])
    # feet over the edge of a tin stand
    o = lathe(DARKTIN, [(0, 0), (1.5, 0), (1.56, 0.05), (1.56, 0.2), (1.5, 0.26), (0, 0.27)], n=64)
    o.scale = (1, 0.88, 1)
    o = torus(OLD, 0, 0, 0.25, 1.52, 0.03, n=64, m=6)
    o.scale = (1, 0.88, 1)
    for s in (-1, 1):
        for i in (-1, 0, 1):
            x = s * 0.55 + i * 0.19
            tube(BRASS, [(s * 0.55 + i * 0.06, -0.95, 0.5), (x, -1.28, 0.42), (x + i * 0.03, -1.46, 0.27)], 0.115, 5, 8, taper=[0.7, 1.05, 0.7])
    for x in (-1.0, -0.33, 0.33, 1.0):
        port(x, -1.37 * math.sqrt(1 - (x / 1.56) ** 2) - 0.01, 0.12, 0.062)


def owl_eye(i):
    x, z = OWLEYES[i]
    q = Matrix.Rotation(x * 0.3, 3, "Z") @ Vector((0, -0.18, 0))
    return lambda: lens(x + q.x, -1.02 + q.y, z, 0.44, 0.55, (pi / 2, 0, x * 0.3))


# ---- storm lantern ----
GREEN = coat("green", 0x4C7844, 0x26482A, 0.9)
LANTERN = flow([(0.72, 1.32), (0.96, 1.62), (1.04, 2.05), (0.94, 2.55), (0.7, 2.98)], 6)


def lantern():
    # tank
    lathe(GREEN, [(0, 0.06), (1.42, 0.06), (1.5, 0.14), (1.52, 0.3), (1.5, 0.66), (1.36, 0.86), (0.98, 1.0), (0.6, 1.03)], n=72, smooth=40)
    lathe(DARKTIN, [(0, 0), (1.5, 0), (1.56, 0.04), (1.56, 0.1), (1.48, 0.15)], n=72)
    torus(BRASS, 0, 0, 0.3, 1.52, 0.035, n=72, m=8)
    torus(BRASS, 0, 0, 0.66, 1.505, 0.035, n=72, m=8)
    # burner and gallery
    lathe(BRASS, [(0.86, 0.95), (0.9, 1.02), (0.88, 1.1), (0.72, 1.14), (0.72, 1.24), (0.98, 1.27), (1.02, 1.32), (0.98, 1.37), (0.8, 1.37), (0.0, 1.35)], n=64)
    around(lambda x, y, a: ball(SEAM, x, y, 1.19, 0.045, 8), 24, 0.71)
    # filler cap and wick wheel on the front
    lathe(BRASS, [(0.22, 0), (0.22, 0.1), (0.18, 0.14), (0, 0.15)], 0.86, -0.92, 0.84, (0.5, 0.25, 0), 24)
    cyl(OLD, 0, -0.78, 1.2, 0.05, 0.5, F, 12)
    lathe(BRASS, [(0, 0), (0.17, 0), (0.17, 0.07), (0, 0.07)], 0, -1.24, 1.2, F, 14, smooth=20)
    # flame holder
    lathe(BRASS, [(0.34, 1.35), (0.3, 1.44), (0.2, 1.5), (0.2, 1.62), (0.27, 1.68), (0.27, 1.76), (0.22, 1.78)], n=32)
    lathe(SEAM, [(0.22, 1.74), (0, 1.73)], n=24)
    # reflector behind the glass
    v, f = [], []
    for i in range(17):
        a = pi * (0.08 + 0.84 * i / 16)
        for z, r in ((1.38, 0.98), (1.7, 1.13), (2.1, 1.2), (2.5, 1.13), (2.92, 0.92)):
            v.append((r * math.cos(a), r * math.sin(a), z))
    f = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(16) for j in range(4)]
    o = add("reflector", mesh_from(v, f), DARKTIN, 60)
    m = o.modifiers.new("s", "SOLIDIFY")
    m.thickness = 0.05
    # cage
    guard = [(1.03, 1.32), (1.17, 1.7), (1.22, 2.1), (1.12, 2.6), (0.92, 3.02)]
    for a in (-0.62, 0.62, -1.75, 1.75):
        tube(BRASS, [(r * math.sin(a), -r * math.cos(a), z) for r, z in guard], 0.042, 5, 8)
    for z, r in ((1.72, 1.18), (2.52, 1.145)):
        torus(BRASS, 0, 0, z, r, 0.04, n=64, m=8)
    # hood and chimney
    lathe(BRASS, [(0.66, 2.94), (0.98, 2.97), (1.03, 3.02), (0.99, 3.08), (0.8, 3.1)], n=64)
    lathe(GREEN, [(0.98, 3.06), (1.12, 3.08), (1.13, 3.14), (0.94, 3.36), (0.66, 3.5), (0.6, 3.52)], n=64, smooth=40)
    lathe(DARKTIN, [(0.52, 3.45), (0.52, 3.86)], n=48)
    around(lambda x, y, a: box(SEAM, x, y, 3.58, 0.05, 0.1, 0.2, 0, (0, 0, a)), 16, 0.5)
    lathe(GREEN, [(0.5, 3.82), (0.74, 3.8), (0.76, 3.86), (0.6, 4.02), (0.3, 4.12), (0, 4.14)], n=56, smooth=40)
    torus(BRASS, 0, 0, 3.83, 0.75, 0.03, n=56, m=6)
    lathe(BRASS, [(0.16, 4.1), (0.16, 4.18), (0.09, 4.22), (0, 4.22)], n=24)
    torus(BRASS, 0, -0.02, 4.5, 0.27, 0.05, F, 40, 10)
    # side tubes, the storm lantern's outline
    for s in (-1, 1):
        tube(GREEN, [(s * 1.3, 0, 0.72), (s * 1.62, 0, 1.15), (s * 1.66, 0, 2.1), (s * 1.6, 0, 2.95), (s * 1.24, 0, 3.4), (s * 0.55, 0, 3.6)], 0.135, 7, 12)
        for z, x in ((1.2, 1.63), (2.85, 1.61)):
            torus(BRASS, s * x, 0, z, 0.14, 0.04, (0, 0.05 * s, 0), 24, 8)
        cyl(OLD, s * 1.66, -0.12, 2.1, 0.09, 0.08, F, 6)
        torus(BRASS, s * 1.66, -0.16, 2.1, 0.1, 0.03, F, 20, 6)
    ports((-0.5, 0.5), -1.43, 0.48, 0.085)


def lantern_glass():
    lathe(BLACK, LANTERN, n=48, smooth=80)


def flame():
    p = flow([(0.2, 1.76), (0.29, 1.95), (0.27, 2.17), (0.14, 2.45), (0.0, 2.68)], 5)
    lathe(BLACK, [(0, 1.76)] + p, n=28, smooth=80)


# ---- music box ----
VELVET = cloth("velvet", 0x4A1420, 0x220810)


def music():
    y0, y1 = -0.95, 0.95
    w = 3.7
    # case
    box(WALNUTX, 0, 0, 0.32, w, 1.9, 1.36, 0.06)
    box(WALNUTX, 0, 0, 0.16, w + 0.3, 2.1, 0.2, 0.06)
    box(WALNUTX, 0, 0, 1.66, w + 0.16, 2.02, 0.1, 0.04)
    for x in (-1.6, 1.6):
        for y in (-0.75, 0.75):
            ball(BRASS, x, y, 0.14, 0.17, 18, 0.85)
    f = y0 - 0.01
    # inlay: a maple string line, a lozenge and four fans
    for x, z, a, b in ((0, 0.46, 3.3, 0.05), (0, 1.5, 3.3, 0.05), (-1.65, 0.985, 0.05, 1.09), (1.65, 0.985, 0.05, 1.09)):
        box(MAPLE, x, f, z - b / 2, a, 0.03, b, 0.006)
    puff(MAPLE, [(-1.12, 0.985), (0, 0.55), (1.12, 0.985), (0, 1.42)], 0.03, f, 1, 0.02, smooth=0)
    puff(SEAM, [(-0.88, 0.985), (0, 0.64), (0.88, 0.985), (0, 1.33)], 0.005, f - 0.022, 1, 0.012, smooth=0)
    puff(MAPLE, star(0.44, 0.3, 8, 0, 0.985), 0.02, f - 0.035, 1, 0.02, smooth=0)
    for s in (-1, 1):
        puff(BRASS, star(0.17, 0.07, 4, s * 0.66, 0.985), 0.03, f - 0.03, 1, 0.02, smooth=0)
        for t in (0.985 - 0.5, 0.985 + 0.5):
            up = 1 if t < 1 else -1
            for i in range(4):
                a, b = i * pi / 8, (i + 1) * pi / 8 - 0.04
                puff(MAPLE if i % 2 else BRASS, [(s * 1.6, t + up * 0.0)] + [(s * (1.6 - 0.4 * math.cos(q)), t + up * 0.4 * math.sin(q)) for q in (a, b)], 0.008, f, 1, 0.018, smooth=0)
    bezel(0, f - 0.04, 0.985, 0.25, 0.13, 0.16, OLD)
    for s in (-1, 1):
        for z in (0.34, 1.52):
            box(BRASS, s * 1.79, -0.9, z, 0.16, 0.16, 0.14, 0.03)
    # deck and movement: bedplate, pinned cylinder, comb
    box(OLD, 0, 0.0, 1.72, 3.3, 1.55, 0.1, 0.03)
    cy, cz, cr = -0.36, 2.32, 0.42
    ry = (0, pi / 2, 0)
    lathe(BRASS, [(0, 0), (cr - 0.03, 0), (cr, 0.03), (cr, 2.47), (cr - 0.03, 2.5), (0, 2.5)], -1.35, cy, cz, ry, 56)
    for x in (-1.36, 1.14):
        lathe(OLD, [(cr + 0.05, 0), (cr + 0.05, 0.05), (0, 0.05)], x, cy, cz, ry, 48)
    q = random.Random(11)
    for i in range(24):
        for a in (0.15, 0.55, 0.95, 1.35, 1.75, 2.15, 2.6):
            if q.random() < 0.5:
                a += q.random() * 0.25
                x = -1.18 + i * 0.094
                n = Vector((0, -math.sin(a), math.cos(a)))
                o = box(TIN, 0, 0, -0.03, 0.035, 0.035, 0.09)
                o.rotation_euler = n.to_track_quat("Z", "X").to_euler()
                o.location = Vector((x, cy, cz)) + n * (cr + 0.015)
    for x in (-1.52, 1.42):
        box(DARKTIN, x, cy, 1.8, 0.12, 0.6, 0.86, 0.05)
        cyl(BRASS, x - 0.09, cy, cz, 0.13, 0.18, ry, 20, 0.02)
        for y in (-0.52, -0.2):
            ball(OLD, x, y, 2.66, 0.05, 10, 0.8)
    # The comb stands behind and leans over, teeth down to the pins, bass teeth longest.
    for i in range(24):
        x = -1.18 + i * 0.094
        L = 0.62 - 0.012 * i
        o = box(TIN, x, 0.02, 2.62, 0.072, 0.045, L, 0.008)
        o.rotation_euler = (0.12, 0, 0)
    box(DARKTIN, -0.1, 0.02, 3.14, 2.5, 0.2, 0.2, 0.04)
    for x in (-1.05, -0.1, 0.85):
        screw(x, -0.08, 3.24, 0.075)
    for x in (-1.26, 1.06):
        box(DARKTIN, x, 0.2, 1.8, 0.14, 0.12, 1.4, 0.03)
    # governor fan and gear at the left end
    lathe(BRASS, [(0, 0), (0.3, 0), (0.3, 0.07), (0, 0.07)], 1.56, cy, cz, ry, 24, smooth=20)
    # lid, open behind: velvet lining and a brass moon with stars
    top = [(-1.85, 1.72), (1.85, 1.72)] + [(1.85 * math.cos(a), 3.42 + 1.02 * math.sin(a)) for a in np.linspace(0, pi, 24)]
    cut(WALNUT, top, 0.52, 0.4, 0.07)
    inner = [(-1.66, 1.8), (1.66, 1.8)] + [(1.66 * math.cos(a), 3.4 + 0.88 * math.sin(a)) for a in np.linspace(0, pi, 24)]
    cut(VELVET, inner, 0.485, 0.1, 0.02)
    tube(BRASS, [(x, 0.49, z) for x, z in inner[1:]] + [(-1.66, 0.49, 1.8)], 0.03, 1, 6)
    cut(BRASS, crescent(0.02, 3.92, 0.3, 0.35), 0.42, 0.08, 0.015)
    for x, z, r in ((-0.72, 3.68, 0.15), (0.76, 3.72, 0.16), (-1.26, 3.42, 0.11), (1.28, 3.4, 0.11), (0.42, 4.02, 0.08), (-0.46, 4.0, 0.08)):
        puff(BRASS, star(r, r * 0.42, 5, x, z), 0.03, 0.49, 1, 0.02, smooth=0)
    # crank
    lathe(BRASS, [(0.24, 0), (0.24, 0.05), (0.14, 0.09), (0.12, 0.02)], 1.84, -0.2, 1.1, ry, 28)
    cyl(OLD, 1.84, -0.2, 1.1, 0.07, 0.32, ry, 16)
    tube(BRASS, [(2.12, -0.2, 1.1), (2.16, -0.24, 1.3), (2.16, -0.3, 1.75)], 0.07, 5, 8)
    ball(BRASS, 2.12, -0.2, 1.1, 0.12, 16)
    lathe(MAPLE, [(0, 0), (0.1, 0), (0.16, 0.08), (0.17, 0.26), (0.12, 0.36), (0, 0.38)], 2.16, -0.22, 1.8, F, 24)
    ports((-0.6, 0.6), -1.06, 0.26, 0.06)


def jewel():
    lathe(BLACK, [(0, 0), (0.25, 0), (0.25, 0.07), (0.16, 0.19), (0, 0.2)], 0, -1.0, 0.985, F, 10, smooth=10)


# ---- hand torch, leaning on its cradle ----
MUSTARD = coat("mustard", 0xDB9420, 0xA8650F, 0.7)
TORCH_AT, TORCH_ROT, TORCH_LONG = Vector((-1.0, 1.1, 0.86)), (0.6, 0.52, 0), 4.15


def along(t, side=(0, 0, 0)):
    """A point on the torch: distance from its tail, plus an offset in its own frame."""
    from mathutils import Euler

    return TORCH_AT + Euler(TORCH_ROT).to_matrix() @ (Vector((0, 0, t)) + Vector(side))


def torch():
    def body():
        # tail cap with a hanging loop
        lathe(TIN, [(0, -0.12), (0.4, -0.12), (0.52, -0.02), (0.54, 0.1), (0.54, 0.34), (0.5, 0.4)], n=48)
        for z in (0.12, 0.22):
            torus(OLD, 0, 0, z, 0.54, 0.028, n=48, m=6)
        # ribbed rubber grip between two brass collars
        lathe(BLACKK, [(0.49, 0.38), (0.49, 1.8)], n=48)
        around(lambda x, y, a: box(BLACKK, x, y, 0.46, 0.1, 0.085, 1.26, 0.03, (0, 0, a)), 22, 0.5)
        for z in (0.42, 1.78):
            torus(BRASS, 0, 0, z, 0.53, 0.05, n=48, m=8)
        # enamel barrel with the slide switch towards the viewer
        lathe(MUSTARD, [(0.5, 1.78), (0.52, 1.82), (0.52, 2.86), (0.56, 2.94)], n=56)
        lathe(BRASS, [(0.55, 2.9), (0.6, 2.93), (0.6, 3.02), (0.56, 3.05)], n=56)
        plate = group(lambda: (slab(BRASS, 0.34, 0.84, 0.1, 0.16, r=0.02), slab(SEAM, 0.16, 0.6, 0.02, 0.07, z=0.1, r=0)), (0, -0.46, 2.34), F)
        group(lambda: (slab(REDP, 0.26, 0.28, 0.12, 0.06, z=0.11, r=0.03), [box(REDP, 0, y, 0.22, 0.2, 0.03, 0.03, 0.01) for y in (-0.07, 0, 0.07)]), (0, -0.46, 2.5), F)
        for z in (1.99, 2.69):
            ball(OLD, 0, -0.565, z, 0.035, 8, 1)
        # flared head
        lathe(MUSTARD, [(0.55, 3.0), (0.58, 3.08), (0.74, 3.32), (0.92, 3.56), (0.96, 3.66)], n=64, smooth=60)
        lathe(TIN, [(0.95, 3.6), (1.02, 3.64), (1.05, 3.7), (1.05, 3.98), (1.02, 4.06), (0.94, 4.12), (0.86, 4.1), (0.82, 4.02)], n=72)
        around(lambda x, y, a: box(TIN, x, y, 3.72, 0.05, 0.05, 0.24, 0.015, (0, 0, a)), 44, 1.045)
        torus(BRASS, 0, 0, 4.09, 0.95, 0.045, n=64, m=8)
        # reflector bowl
        lathe(DARKTIN, [(0.83, 4.03), (0.7, 3.8), (0.45, 3.62), (0.2, 3.55), (0, 3.55)], n=56, smooth=70)

    group(body, TORCH_AT, TORCH_ROT)
    # cradle: a small walnut plinth, a brass post and a collar round the grip
    group(lambda: (slab(WALNUTX, 3.0, 2.3, 0.3, 0.3, r=0.07), slab(BRASS, 2.5, 1.84, 0.04, 0.24, z=0.28, r=0.01)), (0, 0.02, 0.06))
    for x in (-1.2, 1.2):
        for y in (-0.8, 0.8):
            cyl(BLACK, x, y, 0, 0.16, 0.08, n=20)
    c = along(1.12)
    collar = torus(BRASS, *c, 0.57, 0.07, TORCH_ROT, 48, 10)
    for s in (-1, 1):
        p = along(1.12, (s * 0.6, 0, 0))
        tube(BRASS, [(p.x + s * 0.02, p.y, p.z), (p.x + s * 0.22, p.y, p.z - 0.15), (c.x + s * 0.62, c.y + 0.05, 0.85), (c.x + s * 0.5, c.y + 0.05, 0.3)], 0.075, 6, 10)
        ball(BRASS, p.x + s * 0.06, p.y, p.z, 0.13, 16)
        lathe(BRASS, [(0.19, 0), (0.17, 0.05), (0.1, 0.08), (0, 0.08)], c.x + s * 0.5, c.y + 0.05, 0.32, n=20)
    ports((0.35, 1.05), -1.13, 0.21, 0.07)


def torch_lens():
    p = along(4.02)
    lathe(BLACK, [(0.83, 0), (0.7, 0.07), (0.45, 0.13), (0.2, 0.16), (0, 0.165)], *p, TORCH_ROT, 44, smooth=80)


# ---- club badge ----
NIGHT = coat("night", 0x1E3466, 0x101C3C, 0.55)
MILK = coat("milk", 0xE9D9B4, 0xCDB283, 0.55)
SCARLET = coat("scarlet", 0xB02A1C, 0x7C160E, 0.6)
BZ = 2.32


def badge():
    r = 1.98
    lathe(OLD, [(0, -0.28), (1.7, -0.28), (r, -0.12), (r, 0.12), (1.9, 0.2), (1.76, 0.2), (1.74, 0.12), (0, 0.12)], 0, 0, BZ, F, 96)
    around(lambda x, y, a: ball(BRASS, x, -0.16, BZ + y, 0.085, 10), 44, 1.91)
    torus(BRASS, 0, -0.2, BZ, 1.75, 0.05, F, 80, 8)
    lathe(MILK, [(1.74, 0.16), (1.7, 0.22), (1.44, 0.24), (1.4, 0.18)], 0, 0, BZ, F, 80)
    torus(BRASS, 0, -0.23, BZ, 1.4, 0.05, F, 72, 8)
    # small brass studs and moons around the milk ring
    for i in range(20):
        a = i * pi / 10
        x, z = 1.57 * math.sin(a), BZ + 1.57 * math.cos(a)
        if i % 4 == 0:
            puff(BRASS, star(0.13, 0.055, 5, x, z, a), 0.03, -0.235, 1, 0.02, smooth=0)
        else:
            ball(OLD, x, -0.24, z, 0.036, 8, 0.8)
    # domed night enamel over an engraved sunburst
    lathe(NIGHT, [(1.39, 0.16), (1.36, 0.22), (0.9, 0.3), (0, 0.34)], 0, 0, BZ, F, 80, smooth=70)
    for i in range(40):
        a = (i + 0.5) * pi / 20
        p = [(k * math.sin(a), -h, BZ + k * math.cos(a)) for k, h in ((0.6, 0.325), (1.3, 0.232))]
        tube(BRASS if i % 4 in (1, 2) else TEAL, p, 0.011, 1, 4)
    # raised star, a brass one under an enamel one
    puff(BRASS, star(1.3, 0.56, 5, 0, BZ), 0.2, -0.24, 1, 0.12, smooth=0)
    for i in range(5):
        a = i * 2 * pi / 5
        tip = (1.12 * math.sin(a), BZ + 1.12 * math.cos(a))
        for s in (-1, 1):
            # one enamel facet either side of each point's ridge
            q = a + s * pi / 5
            inner = (0.51 * math.sin(q), BZ + 0.51 * math.cos(q))
            hub = (0.36 * math.sin(a), BZ + 0.36 * math.cos(a))
            c = [(tip[0] * 0.93 + inner[0] * 0.05 + hub[0] * 0.02, tip[1] * 0.93 + inner[1] * 0.05 + hub[1] * 0.02), inner, hub]
            g = [np.mean([p[k] for p in c]) for k in (0, 1)]
            c = [(g[0] + (p[0] - g[0]) * 0.74, g[1] + (p[1] - g[1]) * 0.74) for p in c]

            def on_star(u, v, w):
                d = Vector((u, v - BZ))
                b = abs(math.atan2(math.sin(math.atan2(d.x, d.y) - a), math.cos(math.atan2(d.x, d.y) - a)))
                # height of the big star's facet under this point
                edge = 1.3 * math.sin(pi / 5) * 0.56 / (0.56 * math.sin(pi / 5 - b) + 1.3 * math.sin(b)) if b < pi / 5 else 0.56
                return (u, -0.36 - 0.2 * max(0, 1 - d.length / edge) - w, v)

            puff(SCARLET, c, 0.012, rings=2, lip=0.02, to=on_star, smooth=30)
        # a little star in the night between the points
        q = a + pi / 5
        puff(BRASS, star(0.13, 0.055, 5, 1.03 * math.sin(q), BZ + 1.03 * math.cos(q), q), 0.03, -0.27, 1, 0.02, smooth=0)
    bezel(0, -0.5, BZ, 0.36, 0.13, 0.15, deep=0.25)
    # brass foot
    group(lambda: (slab(WALNUTX, 2.5, 1.0, 0.3, 0.2, r=0.06), slab(BRASS, 2.2, 0.76, 0.05, 0.14, z=0.28, r=0.015)), (0, 0.02, 0.05))
    for s in (-1, 1):
        cyl(BLACK, s * 0.95, 0, 0, 0.14, 0.07, n=18)
        tube(BRASS, [(s * 0.62, -0.05, 0.3), (s * 0.7, -0.08, 0.46), (s * 0.98, -0.14, 0.62)], 0.085, 6, 10)
        ball(BRASS, s * 0.98, -0.16, 0.62, 0.12, 14)
    ports((-0.45, 0.45), -0.485, 0.2, 0.07)


# ---- moth night-light ----
PLUM = coat("plum", 0x6C3152, 0x3F1735, 0.65)
FORE = flow([(0.12, 2.82), (0.75, 3.36), (1.45, 4.02), (2.1, 4.36), (2.36, 4.2), (2.32, 3.6), (2.12, 2.9), (1.7, 2.42), (1.0, 2.3), (0.15, 2.42)], 5, True)
HIND = flow([(0.12, 2.5), (0.9, 2.5), (1.6, 2.4), (1.95, 1.95), (1.86, 1.4), (1.5, 0.98), (1.08, 0.82), (0.84, 1.15), (0.5, 1.7), (0.15, 2.0)], 5, True)
WINGS = [(HIND, (0.12, 2.32), -0.02), (FORE, (0.1, 2.62), -0.16)]


def reach(outline, root, a):
    """How far the wing extends from its root in one direction."""
    d, best = (math.cos(a), math.sin(a)), 0
    for p, q in zip(outline, outline[1:] + outline[:1]):
        e, w = (q[0] - p[0], q[1] - p[1]), (p[0] - root[0], p[1] - root[1])
        k = d[0] * e[1] - d[1] * e[0]
        if abs(k) > 1e-9:
            t, u = (w[0] * e[1] - w[1] * e[0]) / k, (w[0] * d[1] - w[1] * d[0]) / k
            if 0 <= u <= 1:
                best = max(best, t)
    return best


def cell(outline, root, a0, a1, f0, f1):
    """A window between two veins."""
    arc = lambda f, q: [(root[0] + f * reach(outline, root, a) * math.cos(a), root[1] + f * reach(outline, root, a) * math.sin(a)) for a in q]
    span = np.linspace(a0, a1, 4)
    p = arc(f0, span[[0, 3]]) + arc((f0 + f1) / 2, span[[3]]) + arc(f1, span[::-1]) + arc((f0 + f1) / 2, span[[0]])
    return flow(ccw(p), 3, True)


def cells():
    d = pi / 180
    out = []
    for outline, root, y, fans, f0, f1 in ((*WINGS[0], (-62, -42, -22, -2), 0.34, 0.74), (*WINGS[1], (-7, 9, 25, 41), 0.3, 0.7)):
        for a, b in zip(fans, fans[1:]):
            out.append((cell(outline, root, (a + 1.6) * d, (b - 1.6) * d, f0, f1), y))
    return out


def moth():
    for s in (-1, 1):
        flip = lambda p: [(s * x, z) for x, z in p]
        for outline, root, y in WINGS:
            small = lambda k: [(root[0] + (x - root[0]) * k, root[1] + (z - root[1]) * k) for x, z in outline]
            cut(MILK, flip(outline), y, 0.12, 0.0)
            tube(BRASS, [(s * x, y + 0.03, z) for x, z in outline[::2]], 0.055, 2, 8, True)
            puff(PLUM, flip(small(0.87)), 0.05, y, 4, 0.03, at=(s * (root[0] + 0.55), root[1] + (0.35 if outline is FORE else -0.35)), power=4)
            tube(BRASS, [(s * x, y - 0.03, z) for x, z in small(0.87)[::2]], 0.02, 2, 5, True)
        for pts, y in cells():
            c = np.mean(pts, 0)
            grow = lambda k: [(s * (c[0] + (x - c[0]) * k), c[1] + (z - c[1]) * k) for x, z in pts]
            puff(SEAM, grow(1.0), 0.004, y - 0.075, 1, 0.012)
            tube(BRASS, [(x, y - 0.1, z) for x, z in grow(1.04)], 0.03, 1, 6, True)
        # spots along the margin
        for outline, root, y, spots in ((*WINGS[0], (-52, -32, -12)), (*WINGS[1], (1, 17, 33))):
            for i, a in enumerate(spots):
                a *= pi / 180
                k = 0.79 * reach(outline, root, a)
                x, z = s * (root[0] + k * math.cos(a)), root[1] + k * math.sin(a)
                r = 0.13 if outline is FORE else 0.105
                lathe(MUSTARD, [(r, 0), (r * 0.9, 0.045), (0, 0.06)], x, y - 0.05, z, F, 16)
                lathe(NIGHT, [(r * 0.5, 0), (0, 0.03)], x, y - 0.1, z, F, 10)
    # body: banded abdomen, furry collar, head with the light sensor
    prof = [(0.34, 2.45), (0.38, 2.2), (0.37, 1.95), (0.33, 1.7), (0.27, 1.47), (0.19, 1.26), (0.1, 1.08)]
    for i, ((r0, z0), (r1, z1)) in enumerate(zip(prof, prof[1:])):
        lathe(MILK if i % 2 else RUST, [(r1 * 0.96, z1), (r1 + 0.05, z1 + 0.03), ((r0 + r1) / 2 + 0.07, (z0 + z1) / 2), (r0 + 0.03, z0 - 0.02), (r0 * 0.9, z0)], 0, -0.3, 0, n=32, smooth=60)
    for k, (z, r, n) in enumerate(((2.42, 0.5, 10), (2.64, 0.54, 11), (2.87, 0.47, 10))):
        for i in range(n):
            a = 2 * pi * (i + 0.5 * (k % 2)) / n
            if math.cos(a) < -0.45:
                continue
            tube(MILK if k % 2 else CREAM, [(r * 0.6 * math.sin(a), -0.3 - r * 0.5 * math.cos(a), z + 0.14), (r * math.sin(a), -0.32 - r * 0.72 * math.cos(a), z), (r * 1.02 * math.sin(a), -0.32 - r * 0.76 * math.cos(a), z - 0.2)], 0.11, 3, 6, taper=[0.9, 1, 0.15])
    ball(RUST, 0, -0.28, 2.7, 0.42, 24)
    ball(RUST, 0, -0.34, 3.26, 0.4, 32)
    for s in (-1, 1):
        ball(BLACKK, s * 0.4, -0.42, 3.36, 0.12, 14)
        ant = [(s * 0.14, -0.4, 3.6), (s * 0.3, -0.42, 3.98), (s * 0.66, -0.4, 4.32), (s * 1.1, -0.36, 4.42)]
        tube(BRASS, ant, 0.035, 8, 8, taper=[1.2, 1, 0.8, 0.5])
        q = flow(ant, 7)
        for i in range(5, len(q) - 1, 2):
            t = Vector(q[i + 1]) - Vector(q[i - 1])
            n = Vector((-t.z, 0, t.x)).normalized() * 0.15 * (1 - i / len(q) * 0.5)
            tube(BRASS, [Vector(q[i]) - n + t * 0.2, Vector(q[i]) + n + t * 0.2], 0.022, 1, 4)
    lathe(BRASS, [(0.36, -0.12), (0.37, 0.06), (0.33, 0.11), (0.27, 0.1), (0.26, 0.02)], 0, -0.72, 3.24, F, 44)
    lathe(MILK, [(0.27, 0.04), (0, 0.045)], 0, -0.72, 3.24, F, 36)
    # the sensor's track, looping to and fro
    track = []
    for i in range(6):
        z = 0.17 - i * 0.068
        track.append(((-1) ** i * 0.9 * math.sqrt(0.215**2 - z * z), -0.772, 3.24 + z))
    tube(REDP, track, 0.017, 5, 5)
    # stand
    lathe(PLUM, [(0, 0.04), (0.98, 0.04), (1.04, 0.1), (1.04, 0.34), (0.96, 0.42), (0.4, 0.52), (0.2, 0.6)], n=64, smooth=45)
    lathe(DARKTIN, [(0, 0), (1.04, 0), (1.1, 0.04), (1.1, 0.1), (1.02, 0.13)], n=64)
    torus(BRASS, 0, 0, 0.36, 1.03, 0.035, n=64, m=6)
    lathe(BRASS, [(0.26, 0.55), (0.22, 0.64), (0.1, 0.7), (0.085, 1.0), (0.14, 1.06), (0.1, 1.12), (0.1, 1.6)], 0, -0.1, 0, n=28)
    for x in (-0.56, 0, 0.56):
        port(x, -math.sqrt(1.05**2 - x * x), 0.22, 0.066)


def moth_glow():
    for s in (-1, 1):
        for pts, y in cells():
            puff(BLACK, [(s * x, z) for x, z in pts], 0.045, y - 0.08, 2, 0.02, smooth=60)


# ---- mantel clock with a lamp globe ----
HUMP = [(1.72, 0.78), (1.56, 0.98), (1.42, 1.5), (1.32, 2.05), (1.12, 2.6), (0.78, 2.98), (0.4, 3.12)]


def clock():
    half = flow(HUMP, 5)
    body = [(2.0, 0.3), (2.0, 0.72)] + half
    outline = body + [(-x, z) for x, z in body[::-1]]
    cut(WALNUT, outline, -0.62, 1.24, 0.08, seg=3)
    inset = [(1.7, 0.86), (1.44, 1.0)] + [(x - 0.13, z - 0.02) for x, z in half[6:]]
    inset = [(-x, z - 0.06) for x, z in inset] + [(x, z - 0.06) for x, z in inset[::-1]]
    tube(MAPLE, [(x, -0.625, z) for x, z in inset], 0.028, 1, 6, True)
    # plinth and feet
    box(WALNUTX, 0, 0, 0.18, 4.3, 1.5, 0.2, 0.06)
    box(BRASS, 0, 0, 0.72, 3.98, 1.29, 0.05, 0.015)
    for x in (-1.85, 1.85):
        for y in (-0.5, 0.5):
            ball(BRASS, x, y, 0.13, 0.16, 18, 0.8)
    # turned brass columns
    for s in (-1, 1):
        lathe(BRASS, [(0.17, 0), (0.17, 0.08), (0.1, 0.12), (0.085, 0.4), (0.1, 0.82), (0.17, 0.86), (0.17, 0.94), (0.1, 0.98), (0.13, 1.08), (0.08, 1.17), (0, 1.2)], s * 1.74, -0.3, 0.76, n=24)
    # dial
    d = (0, -0.6, 1.9)
    lathe(BRASS, [(1.1, 0), (1.12, 0.08), (1.06, 0.17), (0.98, 0.19), (0.92, 0.14), (0.9, 0.05)], *d, F, 80)
    lathe(CREAMFACE, [(0.91, 0.06), (0.6, 0.075), (0, 0.08)], *d, F, 64, smooth=60)
    torus(OLD, 0, d[1] - 0.075, d[2], 0.52, 0.012, F, 48, 6)
    for i in range(60):
        a = i * pi / 30
        big = i % 5 == 0
        if i % 15 == 0:
            continue
        o = box(INKY, 0.81 * math.sin(a), d[1] - 0.075, d[2] + 0.81 * math.cos(a), 0.05 if big else 0.016, 0.014, 0.12 if big else 0.05)
        o.location.z = d[2] + 0.81 * math.cos(a)
        o.rotation_euler = (0, a, 0)
    for s, x, z in (("12", 0, 0.72), ("3", 0.74, 0), ("6", 0, -0.72), ("9", -0.74, 0)):
        text(INKY, s, FONT, 0.32, x, d[1] - 0.075, d[2] + z, F, 0.01)
    for a, L, w in ((-1.03, 0.42, 0.075), (0.98, 0.66, 0.055)):
        hand = [(-w * 0.4, -0.13), (w * 0.4, -0.13), (w * 0.5, L * 0.5), (w * 1.1, L * 0.68), (0, L), (-w * 1.1, L * 0.68), (-w * 0.5, L * 0.5)]
        c, q = math.cos(a), math.sin(a)
        cut(BLACKK, [(x * c + z * q, d[2] - x * q + z * c) for x, z in hand], d[1] - 0.115 - L * 0.05, 0.02, 0.0)
    lathe(BRASS, [(0.075, 0.07), (0.075, 0.16), (0.04, 0.19), (0, 0.19)], *d, F, 20)
    # fan inlays in the shoulders
    for s in (-1, 1):
        for i in range(5):
            a, b = 0.1 + i * 0.29, 0.1 + (i + 1) * 0.29 - 0.05
            puff(MAPLE if i % 2 else BRASS, [(s * 1.02, 0.9)] + [(s * (1.02 + 0.36 * math.cos(q)), 0.9 + 0.36 * math.sin(q)) for q in (a, b)], 0.008, -0.62, 1, 0.014, smooth=0)
    # brass gallery holding the globe
    lathe(BRASS, [(0.62, 2.94), (0.62, 3.06), (0.5, 3.12), (0.44, 3.2), (0.5, 3.28), (0.58, 3.32), (0.6, 3.4), (0.54, 3.42), (0.48, 3.36), (0, 3.34)], n=56)
    around(lambda x, y, a: ball(OLD, x, y, 3.34, 0.045, 8), 16, 0.6)
    ports((-0.6, 0, 0.6), -0.625, 0.52, 0.08)


def globe():
    ball(BLACK, 0, 0, 4.05, 0.77, 48)


# ---- sleepy alarm clock ----
DUCK = coat("duck", 0x7DB3A6, 0x4C8078, 0.75)
BLUSH = plastic("blush", 0xD88868, 0.5, 0.05, 0.1)
AZ = 2.1


def alarm():
    r = 1.45
    lathe(DUCK, [(0, -0.62), (1.1, -0.6), (1.36, -0.46), (r, -0.3), (r, 0.42), (1.38, 0.52)], 0, 0, AZ, F, 80, smooth=45)
    lathe(BRASS, [(1.44, 0.4), (1.5, 0.46), (1.48, 0.58), (1.36, 0.66), (1.24, 0.62), (1.2, 0.46)], 0, 0, AZ, F, 80, smooth=60)
    lathe(CREAMFACE, [(1.22, 0.48), (0.8, 0.5), (0, 0.51)], 0, 0, AZ, F, 72, smooth=60)
    y = -0.51
    for i in range(60):
        a = i * pi / 30
        if i % 15 == 0 and i != 30:
            continue
        big = i % 5 == 0
        o = box(INKY, 1.09 * math.sin(a), y + 0.005, AZ + 1.09 * math.cos(a), 0.055 if big else 0.02, 0.014, 0.13 if big else 0.055)
        o.location.z = AZ + 1.09 * math.cos(a)
        o.rotation_euler = (0, a, 0)
    for s, x, z in (("12", 0, 0.96), ("3", 0.98, 0), ("9", -0.98, 0)):
        text(INKY, s, FONT, 0.36, x, y, AZ + z, F, 0.01)
    # dozing eyes, blushing cheeks, and hands drooping like a moustache
    for s in (-1, 1):
        lid = [(s * 0.46 + 0.24 * math.cos(a), y - 0.012, AZ + 0.42 + 0.17 * math.sin(a)) for a in np.linspace(pi, 2 * pi, 9)]
        tube(INKY, lid, 0.032, 2, 6)
        for a in (1.2, 1.5, 1.8):
            c = (s * 0.46 + 0.24 * math.cos(a * pi), AZ + 0.42 + 0.17 * math.sin(a * pi))
            e = (s * 0.46 + 0.35 * math.cos(a * pi), AZ + 0.42 + 0.3 * math.sin(a * pi))
            tube(INKY, [(c[0], y - 0.012, c[1]), (e[0], y - 0.012, e[1])], 0.018, 1, 5)
        lathe(BLUSH, [(0.15, 0), (0.13, 0.014), (0, 0.018)], s * 0.68, y + 0.005, AZ - 0.14, F, 24)
    for a, L, w in ((1.99, 0.8, 0.07), (-1.92, 0.58, 0.09)):
        hand = [(-w * 0.45, -0.1), (w * 0.45, -0.1), (w * 0.6, L * 0.5), (w * 1.15, L * 0.7), (0, L), (-w * 1.15, L * 0.7), (-w * 0.6, L * 0.5)]
        c, q = math.cos(a), math.sin(a)
        cut(BLACKK, [(x * c + z * q, AZ - x * q + z * c) for x, z in hand], y - 0.05 - L * 0.04, 0.022, 0.0)
    lathe(BRASS, [(0.09, 0.0), (0.09, 0.1), (0.05, 0.14), (0, 0.145)], 0, y, AZ, F, 20)
    # the lamp window sits where a yawn would
    bezel(0, y - 0.0, AZ - 0.62, 0.23, 0.085, 0.11)
    # bells, their posts and the hammer
    for s in (-1, 1):
        tilt = (0, s * 0.52, 0)
        c = Vector((s * 0.94, 0.02, AZ + 1.36))
        up = Vector((s * math.sin(0.52), 0, math.cos(0.52)))
        lathe(OLD, [(0.09, 0), (0.09, 0.34)], *(c - up * 0.3), tilt, 16)
        dome = [(0.72, 0.0), (0.75, 0.03), (0.74, 0.08)] + [(0.71 * math.cos(a), 0.08 + 0.55 * math.sin(a)) for a in np.linspace(0.05, pi / 2, 12)]
        lathe(BRASS, [(0, 0.02)] + dome, *c, tilt, 56, smooth=60)
        lathe(TIN, [(0.13, 0.6), (0.13, 0.67), (0.07, 0.72), (0.07, 0.8), (0, 0.82)], *c, tilt, 18)
        # splayed legs
        a, b = Vector((s * 0.82, 0, AZ - 1.05)), Vector((s * 1.18, -0.05, 0.36))
        rot = (b - a).to_track_quat("Z", "Y").to_euler()
        L = (b - a).length
        lathe(BRASS, [(0.2, 0), (0.19, 0.08), (0.12, 0.14), (0.11, L - 0.12), (0.17, L - 0.06), (0.17, L + 0.02), (0, L + 0.04)], *a, rot, 24)
    tube(OLD, [(0, 0, AZ + 1.38), (0, 0, AZ + 1.9)], 0.045, 1, 8)
    lathe(TIN, [(0, -0.17), (0.12, -0.17), (0.14, -0.13), (0.14, 0.13), (0.12, 0.17), (0, 0.17)], 0, 0, AZ + 1.94, (0, pi / 2, 0), 24)
    tube(BRASS, [(-1.18, 0.1, AZ + 1.78), (-0.92, 0.1, AZ + 2.34), (0, 0.1, AZ + 2.58), (0.92, 0.1, AZ + 2.34), (1.18, 0.1, AZ + 1.78)], 0.065, 8, 10)
    # plinth
    group(lambda: (slab(WALNUTX, 3.3, 1.5, 0.3, 0.3, r=0.07), slab(BRASS, 3.0, 1.2, 0.04, 0.2, z=0.28, r=0.01)), (0, 0, 0.05))
    for x in (-1.3, 1.3):
        for q in (-0.45, 0.45):
            cyl(BLACK, x, q, 0, 0.15, 0.08, n=18)
    ports((-0.5, 0.5), -0.755, 0.2, 0.072)


# ---- lighthouse ----
ROCK = stone("rock", 0x7C6A5C, 0x41352E)
SEA = coat("sea", 0x2C6B78, 0x173C4C, 0.4)


def lighthouse():
    lathe(SEA, [(0, 0.03), (1.72, 0.03), (1.78, 0.1), (1.78, 0.3), (1.7, 0.38), (0, 0.4)], n=72, smooth=45)
    lathe(DARKTIN, [(0, 0), (1.76, 0), (1.82, 0.04), (1.82, 0.1), (1.74, 0.13)], n=72)
    # rock: rings pushed about by noise, left craggy
    v, f, n, m = [], [], 30, 7
    for j in range(m):
        t = j / (m - 1)
        for i in range(n):
            a = 2 * pi * (i + 0.5 * (j % 2)) / n
            r = 1.52 - 0.62 * t**1.6
            p = Vector((math.cos(a), math.sin(a), t))
            r *= 1 + 0.2 * noise.noise(p * 1.7 + Vector((3, 1, 0))) + 0.12 * noise.noise(p * 4.1)
            z = 0.3 + 0.72 * t + 0.16 * noise.noise(p * 2.6 + Vector((0, 7, 2))) * (0 < j)
            v.append((r * math.cos(a), r * math.sin(a), z))
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
    f.append(tuple(range((m - 1) * n, m * n)))
    o = add("rock", mesh_from(v, f), ROCK, 22)
    bevel(o, 0.02, 1)
    # surf where the rock meets the sea
    q = random.Random(5)
    for i in range(26):
        a = 2 * pi * i / 26 + q.random() * 0.1
        r = 1.52 + q.random() * 0.08
        ball(MILK, r * math.cos(a), r * math.sin(a), 0.38, 0.1 + 0.06 * q.random(), 10, 0.55)
    # banded tower
    rad = lambda z: 0.98 - 0.4 * ((z - 0.8) / 2.5) ** 0.8
    zs = [0.85, 1.35, 1.82, 2.29, 2.76, 3.2]
    for i, (a, b) in enumerate(zip(zs, zs[1:])):
        lathe(MILK if i % 2 else SCARLET, [(rad(a) - 0.05, a)] + [(rad(z), z) for z in np.linspace(a + 0.008, b - 0.008, 4)] + [(rad(b) - 0.05, b)], n=64)
        if i:
            torus(OLD, 0, 0, a, rad(a) - 0.012, 0.022, n=56, m=6)
    lathe(DARKTIN, [(1.04, 0.72), (1.06, 0.78), (1.05, 0.88), (0.97, 0.92)], n=64)
    # arched door, steps and windows on the front
    arch = lambda w, h, x, z: [(x - w, z), (x + w, z)] + [(x + w * math.cos(a), z + h + w * math.sin(a)) for a in np.linspace(0, pi, 11)]
    cut(BRASS, arch(0.24, 0.34, 0, 0.92), -1.04, 0.3, 0.03)
    cut(WALNUT, arch(0.17, 0.33, 0, 0.92), -1.065, 0.2, 0.015)
    ball(BRASS, 0.1, -1.075, 1.16, 0.028, 8)
    for i in range(3):
        box(ROCK, 0, -1.12 - i * 0.12, 0.78 - i * 0.13, 0.56 + i * 0.1, 0.24, 0.13, 0.025)
    for z in (1.98, 2.62):
        y = -rad(z)
        cut(BRASS, arch(0.12, 0.16, 0, z), y - 0.05, 0.2, 0.02)
        cut(SEAM, arch(0.075, 0.16, 0, z + 0.03), y - 0.056, 0.05, 0)
        box(BRASS, 0, y - 0.058, z + 0.17, 0.2, 0.02, 0.022)
    # keeper's cottage
    x, y, z = 1.02, -0.62, 0.62
    ball(ROCK, x - 0.05, y + 0.05, z - 0.18, 0.56, 14, 0.5)
    box(MILK, x, y, z, 0.66, 0.56, 0.52, 0.02)
    gable = [(x - 0.42, z + 0.46), (x + 0.42, z + 0.46), (x, z + 0.86)]
    cut(MILK, [(p, q - 0.03) for p, q in gable], y - 0.295, 0.58, 0.0)
    for s in (-1, 1):
        o = box(SCARLET, 0, 0, 0, 0.6, 0.72, 0.06, 0.02)
        o.location, o.rotation_euler = (x + s * 0.22, y, z + 0.69), (0, s * 0.76, 0)
    box(ROCK, x + 0.2, y + 0.1, z + 0.62, 0.14, 0.14, 0.34, 0.02)
    cut(WALNUT, arch(0.075, 0.16, x - 0.12, z + 0.02), y - 0.3, 0.05, 0.008)
    box(NIGHT, x + 0.14, y - 0.285, z + 0.2, 0.15, 0.03, 0.15, 0.008)
    # gallery and railing
    lathe(DARKTIN, [(rad(3.2), 3.02), (0.72, 3.12), (0.9, 3.2), (0.94, 3.24), (0.94, 3.31), (0.88, 3.33), (0, 3.33)], n=56, smooth=30)
    around(lambda x, y, a: cyl(BRASS, x, y, 3.32, 0.022, 0.3, n=8), 16, 0.87, start=pi / 16)
    for h in (3.48, 3.62):
        torus(BRASS, 0, 0, h, 0.87, 0.024, n=56, m=6)
    # lantern room
    lathe(SCARLET, [(0.52, 3.32), (0.52, 3.46), (0.47, 3.48), (0, 3.48)], n=40)
    around(lambda x, y, a: tube(BRASS, [(x, y, 3.46), (x, y, 4.06)], 0.026, 1, 6), 8, 0.475, start=pi / 8)
    lathe(BRASS, [(0.47, 4.0), (0.54, 4.02), (0.62, 4.06), (0.6, 4.1), (0, 4.1)], n=40)
    lathe(SCARLET, [(0.62, 4.07), (0.6, 4.13), (0.44, 4.34), (0.22, 4.48), (0.1, 4.52)], n=48, smooth=60)
    ball(BRASS, 0, 0, 4.58, 0.11, 18)
    lathe(BRASS, [(0.03, 4.64), (0.02, 4.8), (0, 4.82)], n=8)
    lathe(DARKTIN, [(0.2, 3.46), (0.2, 3.54), (0.12, 3.56), (0, 3.56)], n=24)
    ports((-0.5, 0.5), -1.72, 0.21, 0.075)


def beacon():
    p = [(0, 3.56), (0.22, 3.56)]
    for i in range(5):
        r = (0.27, 0.32, 0.34, 0.32, 0.27)[i]
        p += [(r, 3.585 + i * 0.076), (r - 0.035, 3.645 + i * 0.076)]
    lathe(BLACK, p + [(0.2, 3.95), (0, 3.97)], n=32, smooth=50)


def beacon_glass():
    lathe(BLACK, [(0.445, 3.48), (0.445, 4.02)], n=40)


# ---- cookie jar ----
CROCK = glaze("crock", 0xEAD9B4, 0xD3B483)
COBALT = glaze("cobalt", 0x2B4F93, 0x18305F)
INKBLUE = plastic("inkblue", 0x24478A, 0.25, 0.03, 0.1)
COOKIE = stone("cookie", 0xB87438, 0x8F5226)
CHOC = plastic("choc", 0x2E1810, 0.4, 0.1, 0.3)


def jar():
    lathe(BRASS, [(0, 0), (1.42, 0), (1.5, 0.05), (1.5, 0.12), (1.44, 0.17), (1.44, 0.36), (1.5, 0.4), (1.46, 0.47), (1.3, 0.48)], n=72)
    r = 1.66
    lathe(CROCK, flow([(1.3, 0.44), (1.52, 0.6), (r, 0.95), (r, 1.6), (r, 2.5), (1.6, 2.8), (1.42, 3.0), (1.34, 3.1)], 4), n=80, smooth=60)
    for a, b in ((0.66, 0.74), (0.8, 0.86), (2.68, 2.8)):
        k = lambda z: float(np.interp(z, [0.6, 0.95, 2.5, 2.8], [1.545, r + 0.012, r + 0.012, 1.615]))
        lathe(COBALT, [(k(a) - 0.02, a - 0.005), (k(a) + 0.012, a), (k(b) + 0.012, b), (k(b) - 0.02, b + 0.005)], n=80)
    # lid with a biscuit for a knob
    lathe(COBALT, [(1.36, 3.06), (1.5, 3.08), (1.54, 3.14), (1.5, 3.2)], n=72, smooth=60)
    lathe(CROCK, [(1.5, 3.17), (1.42, 3.26), (1.1, 3.42), (0.6, 3.52), (0.3, 3.55)], n=72, smooth=60)
    lathe(BRASS, [(0.42, 3.5), (0.4, 3.56), (0.26, 3.6), (0.22, 3.66)], n=36)
    n, q = 40, random.Random(2)
    edge = [(0.64 + 0.03 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, 0))) + 0.018 * math.sin(a * 11), a) for a in np.linspace(0, 2 * pi, n + 1)[:-1]]
    rim = [(k * math.cos(a), 4.14 + k * math.sin(a)) for k, a in edge]
    puff(COOKIE, rim, 0.13, -0.08, 5, 0.03, power=3)
    cut(COOKIE, rim, -0.09, 0.2, 0.05)
    for x, z in ((-0.3, 0.28), (0.16, 0.36), (0.38, 0.06), (0.02, 0.02), (-0.4, -0.08), (-0.14, -0.34), (0.26, -0.3), (0.52, 0.28), (-0.06, 0.55), (0.02, -0.55)):
        o = ball(CHOC, x, -0.2 if math.hypot(x, z) < 0.45 else -0.16, 4.14 + z, 0.085, 9, 0.8)
        o.rotation_euler = (q.random(), q.random(), q.random())
    # COOKIES around the shoulder
    for i, c in enumerate("COOKIES"):
        a = (-0.72, -0.47, -0.2, 0.06, 0.27, 0.45, 0.68)[i]
        text(INKBLUE, c, FONT, 0.52, (r + 0.01) * math.sin(a), -(r + 0.01) * math.cos(a), 2.36, (pi / 2, 0, a), 0.025)
    # double lock
    front = -r - 0.1
    shield = flow([(0, 2.04), (0.42, 1.98), (0.84, 2.0), (0.86, 1.5), (0.8, 1.02), (0.42, 0.78), (0, 0.66), (-0.42, 0.78), (-0.8, 1.02), (-0.86, 1.5), (-0.84, 2.0), (-0.42, 1.98)], 4, True)
    cut(OLD, shield, front + 0.03, 0.4, 0.05)
    cut(BRASS, [(x * 0.9, 1.4 + (z - 1.4) * 0.88) for x, z in shield], front - 0.03, 0.1, 0.03)
    for s in (-1, 1):
        x, z = s * 0.4, 1.28
        lathe(OLD, [(0.27, 0), (0.26, 0.06), (0.22, 0.08), (0.2, 0.05), (0, 0.05)], x, front - 0.03, z, F, 36)
        key = oval(0.075, 0.075, 14, x, z + 0.05, -0.35 * pi, 1.7 * pi) + [(x - 0.07, z - 0.14), (x + 0.07, z - 0.14)]
        cut(SEAM, key, front - 0.088, 0.02, 0)
        for t in (0.98, 1.82):
            screw(s * 0.58, front - 0.03, t - 0.02, 0.06, OLD, 0.5 + s)
        # wire clamps holding the lid
        tube(BRASS, [(s * 1.6, -0.5, 2.3), (s * 1.74, -0.52, 2.55), (s * 1.72, -0.5, 3.0), (s * 1.42, -0.46, 3.3)], 0.055, 6, 8)
        ball(BRASS, s * 1.42, -0.46, 3.32, 0.1, 14)
        lathe(BRASS, [(0.16, 0), (0.15, 0.06), (0.08, 0.1), (0, 0.1)], s * 1.57, -0.5, 2.28, (0, s * pi / 2, 0), 20)
    bezel(0, front - 0.03, 1.72, 0.15, 0.08, 0.1, OLD)
    for x in (-0.6, 0, 0.6):
        port(x, -math.sqrt(1.45**2 - x * x), 0.265, 0.07)


# ---- doorbell ----
def doorbell():
    group(lambda: (slab(WALNUT, 3.0, 4.6, 0.3, 0.42, r=0.1), slab(BLACK, 2.7, 4.3, 0.1, 0.4, z=-0.08, r=0.02)), (0, 0.24, 2.3), F)
    face = -0.06

    def notch(w, lo, hi, r):
        p = []
        for sx, sz, a0 in ((1, 1, pi), (-1, 1, 1.5 * pi), (-1, -1, 0), (1, -1, pi / 2)):
            c = (sx * w, hi if sz > 0 else lo)
            arc = [a0 + i * pi / 14 for i in range(8)]
            p += [(c[0] + r * math.cos(a), c[1] + r * math.sin(a)) for a in (arc[::-1] if True else arc)]
        return p

    cut(OLD, notch(1.28, 0.42, 4.38, 0.3), face - 0.06, 0.12, 0.03)
    cut(BRASS, notch(1.16, 0.54, 4.26, 0.3), face - 0.11, 0.1, 0.025)
    tube(OLD, [(x, face - 0.11, z) for x, z in notch(1.04, 0.66, 4.14, 0.3)], 0.02, 1, 5, True)
    for x in (-1.32, 1.32):
        for z in (0.5, 4.3):
            screw(x * 0.88, face - 0.1, z + (0.2 if z < 1 else -0.2), 0.075, TIN, x + z)
    y = face - 0.1
    # the gong on its post
    c = (0, y, 3.2)
    lathe(DARKTIN, [(0.9, 0), (0.88, 0.05), (0, 0.06)], *c, F, 56)
    dome = [(0.93, 0.1), (0.98, 0.12), (0.97, 0.18)] + [(0.94 * math.cos(a), 0.18 + 0.46 * math.sin(a)) for a in np.linspace(0.04, pi / 2, 12)]
    lathe(TIN, dome, *c, F, 72, smooth=60)
    torus(BRASS, 0, y - 0.16, c[2], 0.955, 0.035, F, 64, 8)
    lathe(BRASS, [(0.2, 0.62), (0.19, 0.68), (0.1, 0.74), (0, 0.75)], *c, F, 24)
    o = box(SEAM, 0, y - 0.745, c[2] - 0.02, 0.22, 0.03, 0.04)
    o.rotation_euler = (0, 0.7, 0)
    # button with a bell on it
    b = (0, y, 1.64)
    lathe(BRASS, [(0.56, 0), (0.56, 0.05), (0.52, 0.13), (0.46, 0.16), (0.42, 0.12), (0.4, 0.02)], *b, F, 56, smooth=50)
    lathe(SEAM, [(0.42, 0.04), (0, 0.04)], *b, F, 40)
    lathe(IVORY, [(0.37, 0.03), (0.37, 0.2), (0.33, 0.25), (0.2, 0.27), (0, 0.275)], *b, F, 48, smooth=50)
    bell = flow([(-0.17, -0.1), (-0.11, -0.03), (-0.1, 0.08), (-0.05, 0.16), (0.05, 0.16), (0.1, 0.08), (0.11, -0.03), (0.17, -0.1)], 4)
    puff(NIGHT, [(x, b[2] + 0.02 + z) for x, z in bell], 0.02, y - 0.268, 2, 0.008)
    ball(NIGHT, 0, y - 0.275, b[2] - 0.115, 0.035, 10)
    # scrolls beside the button
    for s in (-1, 1):
        curl = [(s * (0.78 + k * math.cos(t)), y - 0.01, 1.5 + k * math.sin(t)) for t, k in ((i * 0.55, 0.13 - i * 0.008) for i in range(13))]
        tube(OLD, [(s * 0.86, y - 0.01, 2.02), (s * 0.94, y - 0.01, 1.76)] + curl, 0.026, 3, 6)
    bezel(0, y, 0.72, 0.17, 0.09, 0.12, OLD)
    ports((-0.6, 0, 0.6), -0.065, 0.21, 0.075)


# ---- jukebox ----
CHERRY = coat("cherry", 0x9E1F1C, 0x5E0F10, 0.55)
VINYL = plain("vinyl", 0x100E0E, 0.32)
SPRING = 2.92  # where the sides turn into the arch


def arched(r, foot, n=28):
    return [(r, foot)] + [(r * math.cos(a), SPRING + r * math.sin(a)) for a in np.linspace(0, pi, n)] + [(-r, foot)]


def neon(r, foot, y, k):
    # Straight sides need few points; the arch needs an even sweep.
    pts = [(r, y, foot), (r, y, (foot + SPRING) / 2)] + [(r * math.cos(a), y, SPRING + r * math.sin(a)) for a in np.linspace(0, pi, 13)]
    return tube(BLACK, pts + [(-r, y, (foot + SPRING) / 2), (-r, y, foot)], k, 4, 10)


def jukebox():
    cut(WALNUT, arched(1.74, 0.3), -0.42, 1.0, 0.1, seg=3)
    cut(CHERRY, arched(1.68, 0.3), -0.56, 0.3, 0.05, seg=3)
    front = -0.56
    ring(SEAM, arched(1.6, 1.22), arched(1.02, 1.22), front - 0.012, 0.05, 0)
    for r, k in ((1.62, 0.055), (1.31, 0.04), (1.02, 0.05)):
        pts = arched(r, 1.2, 24)
        tube(BRASS, [(x, front - 0.03, z) for x, z in pts], k, 1, 8)
    # clips over the light tubes
    for r, k in ((1.465, 0.135), (1.165, 0.115)):
        spots = [(s * r, z, 0) for s in (-1, 1) for z in (1.75, 2.5)] + [(r * math.cos(a), SPRING + r * math.sin(a), a) for a in (pi * 0.14, pi * 0.32, pi / 2, pi * 0.68, pi * 0.86)]
        for x, z, a in spots:
            o = torus(BRASS, x, front - 0.12, z, k, 0.026, (0, -a, 0), 18, 6)
    for s in (-1, 1):
        # caps where the tubes end, over ribbed ivory pilasters
        box(BRASS, s * 1.315, front - 0.12, 1.06, 0.66, 0.3, 0.2, 0.05)
        for i in range(4):
            x = s * (1.09 + i * 0.15)
            lathe(IVORY, [(0.07, 0.42), (0.07, 1.08)], x, front - 0.08, 0, n=14)
        box(BRASS, s * 1.315, front - 0.12, 0.36, 0.66, 0.3, 0.09, 0.03)
    # record window
    window = arched(0.9, 2.42)
    cut(BRASS, arched(0.98, 2.36), front - 0.06, 0.1, 0.03)
    cut(NIGHT, window, front - 0.075, 0.05, 0.0)
    c = (-0.1, front - 0.08, 3.02)
    vinyl = [(0.67, 0.01), (0.66, 0.045)] + [(0.63 - i * 0.045, 0.034 if i % 2 else 0.05) for i in range(9)] + [(0.24, 0.05), (0, 0.05)]
    lathe(VINYL, vinyl, *c, F, 64, smooth=20)
    lathe(SCARLET, [(0.25, 0.045), (0.24, 0.062), (0, 0.064)], *c, F, 36)
    lathe(BRASS, [(0.05, 0.05), (0.05, 0.1), (0, 0.11)], *c, F, 14)
    tube(MILK, [(c[0] + 0.15 * math.cos(a), c[1] - 0.066, c[2] + 0.15 * math.sin(a)) for a in np.linspace(0, 2 * pi, 13)[:-1]], 0.012, 2, 4, True)
    lathe(BRASS, [(0.12, 0), (0.12, 0.08), (0.07, 0.14), (0, 0.14)], 0.68, front - 0.08, 3.2, F, 22)
    tube(TIN, [(0.68, front - 0.2, 3.24), (0.7, front - 0.22, 2.95), (0.56, front - 0.2, 2.72), (0.38, front - 0.17, 2.68)], 0.035, 7, 8)
    box(TIN, 0.33, front - 0.17, 2.63, 0.17, 0.07, 0.1, 0.02)
    for s in (-1, 1):
        puff(BRASS, star(0.1, 0.042, 5, s * 0.5, 3.63), 0.02, front - 0.08, 1, 0.012, smooth=0)
    # selector keys and the coin slot
    box(BRASS, 0, front - 0.06, 1.98, 2.02, 0.2, 0.34, 0.05)
    for i in range(9):
        x = -0.87 + i * 0.155
        box(IVORY, x, front - 0.2, 2.03, 0.125, 0.14, 0.15, 0.025)
        box(REDP if i % 3 == 1 else IVORY, x, front - 0.17, 2.2, 0.125, 0.1, 0.07, 0.015)
    slab_ = group(lambda: (slab(TIN, 0.42, 0.28, 0.06, 0.06, r=0.015), slab(SEAM, 0.06, 0.18, 0.012, 0.02, z=0.06, r=0)), (0.76, front - 0.15, 2.15), F)
    # speaker: brass waterfall over red cloth
    panel = lambda w, lo, hi, r: [(w, lo), (w, hi)] + [(r * math.cos(a) * w / r, hi + 0.16 * math.sin(a)) for a in np.linspace(0, pi, 12)[1:-1]] + [(-w, hi), (-w, lo)]
    cut(BRASS, panel(0.94, 0.38, 1.7, 0.94), front - 0.05, 0.1, 0.03)
    cut(VELVET, panel(0.86, 0.46, 1.68, 0.86), front - 0.065, 0.05, 0)
    for i in range(-5, 6):
        x = i * 0.148
        top = 1.7 + 0.13 * math.sqrt(max(0, 1 - (x / 0.86) ** 2))
        tube(BRASS, [(x, front - 0.07, 0.46), (x, front - 0.2, 0.75), (x, front - 0.21, 1.3), (x, front - 0.07, top)], 0.03, 5, 6)
    for z, w in ((0.72, 0.8), (1.42, 0.8)):
        box(TIN, 0, front - 0.22, z, 2 * w, 0.05, 0.075, 0.02)
    lathe(BRASS, [(0.33, 0.16), (0.33, 0.22), (0.27, 0.27), (0, 0.27)], 0, front, 1.09, F, 40)
    lathe(CHERRY, [(0.27, 0.262), (0.24, 0.3), (0, 0.31)], 0, front, 1.09, F, 36)
    # a quaver on the medallion
    for x in (-0.09, 0.09):
        o = ball(MILK, x - 0.02, front - 0.31, 1.0, 0.055, 10, 0.7)
        box(MILK, x + 0.025, front - 0.32, 1.0, 0.022, 0.02, 0.21)
    box(MILK, 0.025, front - 0.32, 1.17, 0.2, 0.022, 0.05)
    # crest and plinth
    puff(BRASS, star(0.24, 0.1, 5, 0, SPRING + 1.72), 0.07, front - 0.02, 1, 0.05, smooth=0)
    box(DARKTIN, 0, 0.0, 0.06, 3.72, 1.36, 0.28, 0.07)
    box(BRASS, 0, 0.0, 0.32, 3.6, 1.26, 0.05, 0.015)
    for x in (-1.5, 1.5):
        cyl(BLACK, x, -0.35, 0, 0.18, 0.08, n=18)
        cyl(BLACK, x, 0.35, 0, 0.18, 0.08, n=18)
    ports((-0.6, 0, 0.6), -0.685, 0.2, 0.075)


def tubes():
    neon(1.465, 1.24, -0.68, 0.112)
    neon(1.165, 1.24, -0.68, 0.092)


# ---- the night watch ----
SKIN = coat("skin", 0xDDA878, 0xC2834F, 0.2)
SEACOAT = coat("seacoat", 0x27406B, 0x15233F, 0.65)
ROPE = cloth("rope", 0xC79A5C, 0x7E5A2E, 16)
HIM, LAMP = -0.6, (1.12, -0.3)
GROW = 1.1


def limb(mat, a, b, r0, r1, n=28):
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    p = [(0, -r0 * 0.7), (r0 * 0.7, -r0 * 0.55), (r0, 0), (r1, L - 0.05), (r1 + 0.05, L - 0.03), (r1 + 0.06, L + 0.08), (r1 - 0.02, L + 0.11), (0, L + 0.11)]
    return lathe(mat, p, *a, (b - a).to_track_quat("Z", "Y").to_euler(), n, smooth=50)


def watchman():
    x = HIM
    # jetty
    for i in range(6):
        w = 0.6
        box(WALNUT, -1.52 + i * 0.608, 0, 0.2, w, 1.72 + 0.06 * (i % 3), 0.17, 0.03)
        for y in (-0.6, 0.6):
            ball(OLD, -1.52 + i * 0.608, y, 0.375, 0.035, 8, 0.7)
    box(WALNUTX, 0, -0.68, 0.0, 3.5, 0.2, 0.22, 0.04)
    box(WALNUTX, 0, 0.6, 0.0, 3.5, 0.2, 0.22, 0.04)
    # bollard with a turned rope
    lathe(DARKTIN, [(0.36, 0.36), (0.36, 0.44), (0.27, 0.5), (0.25, 1.0), (0.36, 1.08), (0.38, 1.18), (0.3, 1.28), (0, 1.31)], 1.12, -0.12, 0, n=36, smooth=50)
    for i in range(4):
        torus(ROPE, 1.12, -0.12, 0.56 + i * 0.105, 0.29, 0.06, (0.05, 0.04 * (-1) ** i, 0), 32, 8)
    tube(ROPE, [(0.88, -0.32, 0.56), (0.62, -0.62, 0.43), (0.9, -0.76, 0.42), (1.35, -0.7, 0.42), (1.6, -0.5, 0.42)], 0.055, 6, 8)
    # boots and greatcoat
    for s in (-1, 1):
        o = ball(BLACKK, x + s * 0.32, -0.42, 0.52, 0.27, 24, 0.72)
        o.scale = (1, 1.35, 1)
    lathe(SEACOAT, flow([(0.0, 0.58), (0.86, 0.58), (0.97, 0.64), (0.94, 0.95), (0.86, 1.5), (0.84, 1.95), (0.74, 2.45), (0.5, 2.78), (0.3, 2.88)], 4), x, 0, 0, n=64, smooth=60)
    torus(BRASS, x, 0, 0.67, 0.965, 0.028, n=64, m=6)
    lathe(BLACKK, [(0.86, 1.52), (0.9, 1.54), (0.89, 1.7), (0.85, 1.72)], x, 0, 0, n=64)
    group(lambda: (slab(BRASS, 0.32, 0.26, 0.05, 0.05, r=0.015), slab(SEAM, 0.18, 0.13, 0.01, 0.02, z=0.05, r=0)), (x, -0.87, 1.62), F)
    surf = lambda z: float(np.interp(z, [0.64, 0.95, 1.5, 1.95, 2.45], [0.97, 0.94, 0.86, 0.84, 0.74]))
    tube(BRASS, [(x + 0.0, -surf(z) - 0.004, z) for z in (0.68, 1.0, 1.5)], 0.014, 3, 5)
    for z in (1.0, 1.3, 1.92, 2.2):
        for s in (-1, 1):
            a = 0.24 / surf(z)
            lathe(BRASS, [(0.075, 0), (0.07, 0.03), (0.03, 0.045), (0, 0.04)], x + s * 0.24, -surf(z) * math.cos(a) + 0.005, z, (pi / 2, 0, s * a), 16)
    # lapels and scarf
    for s in (-1, 1):
        puff(SEACOAT, [(x + s * 0.06, 2.1), (x + s * 0.5, 2.62), (x + s * 0.34, 2.84), (x + s * 0.02, 2.5)], 0.06, -0.72, 3, 0.06)
    torus(SCARLET, x, -0.04, 2.76, 0.42, 0.15, (0.12, 0, 0), 40, 12)
    torus(SCARLET, x, -0.06, 2.62, 0.47, 0.12, (0.18, 0.06, 0), 40, 12)
    tail = [(x - 0.36, 2.66), (x - 0.12, 2.6), (x - 0.16, 2.12), (x - 0.44, 2.14)]
    puff(SCARLET, tail, 0.06, -0.74, 3, 0.05)
    for i in range(4):
        tube(MILK, [(x - 0.41 + i * 0.075, -0.8, 2.15), (x - 0.42 + i * 0.075, -0.8, 2.02)], 0.022, 1, 5)
    # head
    hz = 3.24
    ball(SKIN, x, -0.06, hz, 0.58, 40, 0.96)
    for s in (-1, 1):
        ball(SKIN, x + s * 0.57, -0.02, hz - 0.02, 0.12, 14)
        ball(INKY, x + s * 0.2, -0.6, hz + 0.09, 0.055, 12)
        ball(BLUSH, x + s * 0.34, -0.5, hz - 0.07, 0.11, 14, 0.9)
        # moustache
        tube(MILK, [(x + s * 0.02, -0.7, hz - 0.13), (x + s * 0.2, -0.7, hz - 0.17), (x + s * 0.38, -0.6, hz - 0.12), (x + s * 0.46, -0.52, hz - 0.02)], 0.1, 5, 10, taper=[0.9, 1.0, 0.6, 0.1])
    ball(BLUSH, x, -0.7, hz + 0.0, 0.115, 18)
    # beard: locks combed down from ear to ear
    for row, (r, z0, drop, n) in enumerate(((0.52, hz - 0.12, 0.42, 9), (0.55, hz - 0.2, 0.3, 8))):
        for i in range(n):
            a = -1.35 + 2.7 * i / (n - 1)
            c = math.cos(a)
            tube(MILK, [(x + r * math.sin(a), -0.06 - r * 0.9 * c, z0), (x + r * 1.02 * math.sin(a), -0.12 - r * 0.98 * c, z0 - drop * (0.4 + 0.3 * c)), (x + r * 0.7 * math.sin(a), -0.12 - r * 0.86 * c, z0 - drop * (0.7 + 0.5 * c))], 0.13, 4, 8, taper=[0.7, 1.05, 0.15])
    # cap
    lathe(BLACKK, [(0.58, hz + 0.24), (0.61, hz + 0.26), (0.61, hz + 0.42), (0.58, hz + 0.44)], x, -0.04, 0, n=56)
    torus(BRASS, x, -0.04, hz + 0.27, 0.605, 0.024, n=56, m=6)
    o = lathe(SEACOAT, flow([(0.58, 0.42), (0.7, 0.52), (0.8, 0.66), (0.74, 0.76), (0.4, 0.83), (0.0, 0.85)], 4), x, -0.04, hz, n=56, smooth=60)
    o.rotation_euler = (0.08, 0, 0)
    torus(OLD, x, -0.08, hz + 0.67, 0.79, 0.022, (0.08, 0, 0), 56, 6)
    peak = [(x + 0.56 * math.sin(a), -0.3 - (0.5 + 0.08) * math.cos(a), hz + 0.24 - 0.1 * math.cos(a)) for a in np.linspace(-1.35, 1.35, 13)]
    root = [(x + 0.58 * math.sin(a), -0.04 - 0.58 * math.cos(a), hz + 0.28) for a in np.linspace(-1.2, 1.2, 13)]
    o = add("peak", mesh_from(root + peak, [(i, i + 13, i + 14, i + 1) for i in range(12)]), BLACKK, 60)
    m = o.modifiers.new("s", "SOLIDIFY")
    m.thickness, m.offset = 0.05, 0
    tube(BRASS, peak, 0.024, 2, 6)
    puff(BRASS, star(0.16, 0.07, 5, x, hz + 0.44), 0.05, -0.65, 1, 0.03, smooth=0)
    # the raised arm and the lamp it carries
    hand = Vector((LAMP[0] - 0.12, LAMP[1], 3.62))
    limb(SEACOAT, (x + 0.6, -0.08, 2.42), hand - Vector((0.17, 0, 0.17)), 0.27, 0.23)
    ball(SKIN, *hand, 0.19, 20)
    for i in range(4):
        ball(SKIN, hand.x - 0.02 + i * 0.075, hand.y - 0.15, hand.z + 0.02 - 0.02 * i, 0.066, 10)
    lx, ly = LAMP
    torus(BRASS, lx, ly, 3.52, 0.2, 0.036, F, 32, 8)
    lathe(BRASS, [(0, 2.94), (0.46, 2.92), (0.5, 2.94), (0.47, 3.0), (0.3, 3.14), (0.16, 3.2), (0.12, 3.28), (0.05, 3.34)], lx, ly, 0, n=48, smooth=40)
    lathe(BRASS, [(0, 2.12), (0.3, 2.12), (0.44, 2.16), (0.5, 2.22), (0.48, 2.3), (0.4, 2.33), (0, 2.33)], lx, ly, 0, n=48, smooth=40)
    lathe(SEAM, [(0.38, 2.335), (0, 2.34)], lx, ly, 0, n=32)
    for a in (-0.7, 0.7, -2.2, 2.2):
        tube(BRASS, [(lx + r * math.sin(a), ly - r * math.cos(a), z) for z, r in ((2.27, 0.45), (2.62, 0.52), (2.97, 0.45))], 0.028, 5, 6)
    torus(BRASS, lx, ly, 2.62, 0.52, 0.022, n=48, m=6)
    # the other hand checks the hour
    limb(SEACOAT, (x - 0.62, -0.1, 2.4), (x - 0.72, -0.74, 1.86), 0.26, 0.21)
    h = Vector((x - 0.66, -0.98, 1.74))
    ball(SKIN, *h, 0.18, 18)
    w = (h.x + 0.1, -1.12, 1.62)
    lathe(BRASS, [(0, -0.06), (0.3, -0.04), (0.33, 0.02), (0.31, 0.08), (0.26, 0.09), (0.25, 0.05)], *w, F, 40)
    lathe(CREAMFACE, [(0.25, 0.055), (0, 0.06)], *w, F, 32)
    for i in range(12):
        a = i * pi / 6
        ball(INKY, w[0] + 0.2 * math.sin(a), w[1] - 0.06, w[2] + 0.2 * math.cos(a), 0.013, 6)
    tube(INKY, [(w[0] - 0.08, w[1] - 0.068, w[2] + 0.09), (w[0], w[1] - 0.068, w[2]), ], 0.014, 1, 4)
    tube(INKY, [(w[0], w[1] - 0.068, w[2]), (w[0] + 0.1, w[1] - 0.068, w[2] + 0.13)], 0.011, 1, 4)
    lathe(BRASS, [(0.05, 0.3), (0.05, 0.38), (0.07, 0.4), (0.07, 0.45), (0, 0.46)], *w, n=12)
    chain = flow([(w[0] + 0.02, w[1] + 0.02, w[2] + 0.44), (x - 0.4, -0.98, 1.72), (x - 0.12, -0.93, 1.78), (x, -0.92, 1.95)], 7)
    for i, p in enumerate(chain):
        ball(BRASS, *p, 0.024, 6)
    ports((-0.6, 0, 0.6), -0.785, 0.11, 0.062)


def grown(fn):
    return lambda: group(fn, (0, 0, 0), scale=GROW)


def harbour():
    p = flow([(0.33, 2.34), (0.41, 2.46), (0.42, 2.72), (0.35, 2.9)], 4)
    lathe(BLACK, [(0, 2.34)] + p + [(0, 2.91)], *LAMP, 0, n=36, smooth=70)


# ---- music-box dancer ----
ROSE = coat("rose", 0xC4566C, 0x8A2E45, 0.35)
TULLE = cloth("tulle", 0xF0C4C4, 0xCB8E98, 40)
TULLEDEEP = cloth("tulledeep", 0xD88A98, 0xA85668, 40)
BISQUE = glaze("bisque", 0xEFD0B0, 0xD9A88A, 0.3)
MIRROR = plastic("mirror", 0x7F9CA8, 0.16, 0.02, 0.1)
CASE = 1.36  # the top of the box


def lidded(grow, foot, n=20):
    """A rounded lid: straight sides, then a low arch."""
    w, spring, rise = 1.72 - grow, 3.5, 1.16 - grow
    return [(-w, foot), (w, foot)] + [(w * math.cos(a), spring + rise * math.sin(a)) for a in np.linspace(0, pi, n)]


def dancer():
    f = -0.96
    box(WALNUTX, 0, 0, 0.2, 3.5, 1.9, 1.06, 0.05)
    box(WALNUTX, 0, 0, 0.1, 3.76, 2.1, 0.2, 0.06)
    box(BRASS, 0, 0, 1.25, 3.62, 2.0, 0.08, 0.025)
    box(VELVET, 0, 0, 1.3, 3.4, 1.8, 0.04, 0.01)
    for x in (-1.6, 1.6):
        for y in (-0.8, 0.8):
            ball(BRASS, x, y, 0.09, 0.13, 16, 0.75)
        for z in (0.34, 1.14):
            box(BRASS, x * 1.05, f, z, 0.18, 0.1, 0.16, 0.025)
    for x, z, a, b in ((0, 0.42, 3.0, 0.04), (0, 1.14, 3.0, 0.04), (-1.5, 0.42, 0.04, 0.76), (1.5, 0.42, 0.04, 0.76)):
        box(MAPLE, x, f, z, a, 0.03, b, 0.006)
    for s in (-1, 1):
        for k in range(3):
            puff(MAPLE if k % 2 else BRASS, star(0.15 - 0.02 * k, 0.06, 4, s * (0.66 + 0.33 * k), 0.8), 0.02, f, 1, 0.02, smooth=0)
    bezel(0, f - 0.02, 0.8, 0.24, 0.12, 0.14)
    # the lid, thrown open behind her, and its mirror
    cut(WALNUT, lidded(0, 1.28), 0.62, 0.34, 0.06)
    ring(BRASS, lidded(0.13, 1.4), lidded(0.22, 1.48), 0.57, 0.08, 0.02)
    cut(MIRROR, lidded(0.2, 1.44), 0.6, 0.04, 0.0)
    for x, z, r in ((-1.2, 3.66, 0.11), (1.2, 3.66, 0.11), (-0.86, 4.16, 0.09), (0.86, 4.16, 0.09), (0, 4.4, 0.13)):
        puff(BRASS, star(r, r * 0.42, 5, x, z), 0.03, 0.59, 1, 0.02, smooth=0)
    # the turntable's fixed collar
    lathe(BRASS, [(0.98, 0), (0.98, 0.05), (0.92, 0.09), (0.84, 0.09), (0.82, 0.03)], 0, -0.12, 1.32, n=56)
    ports((-0.6, 0, 0.6), -1.045, 0.2, 0.062)


def ruffle(mat, r0, r1, z0, z1, wave, waves, n=96, rows=4, turn=0.0):
    """A gathered skirt: a ring whose hem ripples more the further it is from the waist."""
    v, f = [], []
    for i in range(n):
        a = 2 * pi * i / n
        for j in range(rows):
            t = j / (rows - 1)
            r = r0 + (r1 - r0) * t
            z = z0 + (z1 - z0) * t**1.6 + wave * t * t * math.sin(waves * a + turn)
            v.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(n):
        for j in range(rows - 1):
            p, q = i * rows + j, (i + 1) % n * rows + j
            f.append((p, p + 1, q + 1, q))
    o = add("ruffle", mesh_from(v, f), mat, 70)
    m = o.modifiers.new("s", "SOLIDIFY")
    m.thickness = 0.022
    return o


def ballerina():
    def figure():
        lathe(BRASS, [(0, 0.0), (0.8, 0.0), (0.8, 0.05), (0.72, 0.09), (0, 0.1)], n=48)
        torus(OLD, 0, 0, 0.09, 0.6, 0.02, n=48, m=6)
        # one leg on its toe, the other drawn up to the knee
        tube(BISQUE, [(0, 0, 0.1), (0.0, 0, 0.32), (0.015, 0, 0.72), (0, 0, 1.2)], 0.085, 6, 10, taper=[0.35, 0.72, 0.8, 1.25])
        tube(BISQUE, [(0.05, -0.02, 1.2), (0.5, -0.16, 0.98)], 0.095, 4, 10)
        ball(BISQUE, 0.5, -0.16, 0.98, 0.095, 14)
        tube(BISQUE, [(0.5, -0.16, 0.98), (0.28, -0.12, 0.78), (0.1, -0.08, 0.62)], 0.088, 5, 10, taper=[1.0, 0.8, 0.35])
        for p, q in (((0, 0, 0.09), (0, 0, 0.27)), ((0.24, -0.11, 0.745), (0.08, -0.075, 0.6))):
            tube(ROSE, [p, q], 0.062, 2, 10)
        ruffle(TULLEDEEP, 0.12, 0.98, 1.24, 1.12, 0.05, 14, turn=1.2)
        ruffle(TULLE, 0.12, 1.06, 1.31, 1.24, 0.055, 16)
        ruffle(TULLE, 0.12, 0.72, 1.38, 1.36, 0.045, 12, 72, 3, 0.6)
        for i in range(14):
            a = 2 * pi * i / 14
            ball(BRASS, 1.0 * math.cos(a), 1.0 * math.sin(a), 1.29, 0.032, 8)
        lathe(ROSE, flow([(0.0, 1.22), (0.2, 1.24), (0.19, 1.42), (0.17, 1.55), (0.24, 1.86), (0.22, 1.98), (0.12, 2.04), (0.0, 2.05)], 4), n=36, smooth=60)
        torus(BRASS, 0, 0, 1.45, 0.185, 0.022, n=36, m=6)
        lathe(BISQUE, [(0.13, 2.0), (0.075, 2.1), (0.07, 2.24)], n=24)
        ball(BISQUE, 0, 0, 2.44, 0.25, 32, 1.06)
        # hair, bun and a brass band
        o = ball(CHOC, 0, 0.035, 2.48, 0.262, 32, 1.02)
        o.rotation_euler = (-0.25, 0, 0)
        ball(BISQUE, 0, -0.075, 2.41, 0.2, 28, 1.05)
        ball(CHOC, 0, 0.05, 2.8, 0.14, 22, 0.9)
        torus(BRASS, 0, 0.045, 2.715, 0.105, 0.026, n=28, m=6)
        for s in (-1, 1):
            ball(INKY, s * 0.085, -0.262, 2.44, 0.026, 10)
            ball(BLUSH, s * 0.13, -0.215, 2.36, 0.045, 12, 0.8)
            # both arms raised in a ring above her head
            tube(BISQUE, [(s * 0.18, 0, 1.93), (s * 0.56, -0.04, 2.2), (s * 0.58, -0.08, 2.68), (s * 0.13, -0.1, 3.06)], 0.07, 7, 10, taper=[1.15, 1.0, 0.85, 0.5])
            ball(BISQUE, s * 0.11, -0.1, 3.075, 0.05, 10)
        ball(SCARLET, 0, -0.29, 2.33, 0.032, 10, 0.6)

    group(figure, (0, -0.12, 1.36), scale=0.98)


# ---- tabletop train ----
MEADOW = cloth("meadow", 0x5E8448, 0x37562F, 22)
PINE = cloth("pine", 0x2F5A3C, 0x1A3726, 12)
SOUP = glaze("soup", 0xD9702C, 0xA84A1A, 0.12)
TRAY = (0, -0.12, 2.12)
TIP = 0.82  # how far the tray leans towards the viewer
TRACK = 1.72


def train():
    # an easel holds the tray up to be looked at
    box(WALNUTX, 0, 0.1, 0.1, 4.0, 2.0, 0.24, 0.06)
    box(BRASS, 0, 0.1, 0.33, 3.86, 1.9, 0.04, 0.012)
    for x in (-1.75, 1.75):
        for y in (-0.7, 0.9):
            ball(BRASS, x, y, 0.09, 0.13, 16, 0.75)
    for s in (-1, 1):
        box(WALNUT, s * 0.95, 0.5, 0.3, 0.26, 0.3, 1.9, 0.05, (-0.12, 0, 0))

    def tray():
        lathe(WALNUT, [(0, -0.26), (2.12, -0.26), (2.26, -0.2), (2.3, -0.06), (2.28, 0.1), (2.2, 0.14), (2.12, 0.08), (2.1, -0.02)], n=96, smooth=50)
        torus(BRASS, 0, 0, -0.06, 2.3, 0.03, n=96, m=6)
        lathe(MEADOW, [(2.12, -0.02), (1.2, 0.0), (0, 0.0)], n=72, smooth=60)
        for i in range(36):
            a = 2 * pi * i / 36
            box(WALNUTX, TRACK * math.sin(a), -TRACK * math.cos(a), 0.0, 0.1, 0.5, 0.045, 0.0, (0, 0, a))
        for r in (TRACK - 0.13, TRACK + 0.13):
            torus(TIN, 0, 0, 0.075, r, 0.026, n=96, m=6)
        # soup for one, dead center
        lathe(MILK, [(0, 0.0), (1.12, 0.03), (1.2, 0.09), (1.17, 0.11), (0.8, 0.06), (0, 0.05)], n=64, smooth=60)
        torus(COBALT, 0, 0, 0.1, 1.1, 0.022, n=64, m=6)
        lathe(TEAL, [(0.4, 0.05), (0.46, 0.1), (0.78, 0.3), (0.9, 0.56), (0.92, 0.6), (0.88, 0.62), (0.8, 0.52), (0.76, 0.46)], n=64, smooth=60)
        torus(BRASS, 0, 0, 0.6, 0.9, 0.025, n=64, m=6)
        lathe(SOUP, [(0.8, 0.49), (0.4, 0.505), (0, 0.51)], n=48, smooth=70)
        q = random.Random(4)
        for i in range(9):
            a, r = i * 2.4, 0.18 + 0.055 * i
            ball((MUSTARD, GREEN, SCARLET)[i % 3], r * math.cos(a), r * math.sin(a), 0.52, 0.06 + 0.03 * q.random(), 12, 0.6)
        tube(TIN, [(0.42, 0.3, 0.55), (0.72, 0.62, 0.86), (1.0, 0.98, 1.06)], 0.05, 5, 8, taper=[1.3, 0.8, 1.2])
        for x, y, h in ((-1.24, 0.42, 0.52), (-1.1, 0.72, 0.4), (1.3, -0.05, 0.42)):
            cyl(CHOC, x, y, 0, 0.04, 0.12, n=10)
            for k in range(3):
                lathe(PINE, [(0.02, 0.08 + 0.26 * k * h), (0.21 - 0.05 * k, 0.1 + 0.26 * k * h * 1.6), (0, h * (0.62 + 0.2 * k))], x, y, 0, n=14, smooth=60)

    group(tray, TRAY, (TIP, 0, 0))
    # the signal beside the line
    cyl(DARKTIN, 1.78, 0.5, 0.3, 0.06, 3.75, n=20)
    lathe(BRASS, [(0.17, 0), (0.17, 0.08), (0.09, 0.14), (0.07, 0.2)], 1.78, 0.5, 0.34, n=24)
    group(lambda: slab(DARKTIN, 0.62, 0.72, 0.24, 0.16, r=0.04), (1.78, 0.44, 4.16), F)
    bezel(1.78, 0.2, 4.16, 0.17, 0.07, 0.12)
    tube(DARKTIN, [(1.56, 0.1, 4.32), (1.62, 0.02, 4.42), (1.78, -0.02, 4.46), (1.94, 0.02, 4.42), (2.0, 0.1, 4.32)], 0.045, 4, 6)
    lathe(BRASS, [(0.09, 0), (0.06, 0.08), (0, 0.13)], 1.78, 0.32, 4.5, n=16)
    ports((-0.5, 0.5), -0.885, 0.2, 0.07)


def rolling():
    """Engine and two cars, all on one circle, so they turn as one."""

    def wheels(xs, r):
        for x in xs:
            for s in (-1, 1):
                lathe(BLACKK, [(0, 0), (r * 0.8, 0), (r, 0.02), (r, 0.06), (0, 0.06)], x, s * 0.17 + 0.03, r, F, 20)
                lathe(BRASS, [(r * 0.4, 0.06), (r * 0.3, 0.09), (0, 0.09)], x, s * 0.17 + 0.03, r, F, 12)

    def engine():
        wheels((-0.34, -0.04, 0.24), 0.105)
        box(BLACKK, 0, 0, 0.13, 1.02, 0.32, 0.12, 0.03)
        lathe(SCARLET, [(0, 0), (0.17, 0), (0.19, 0.03), (0.19, 0.64), (0, 0.64)], -0.16, 0, 0.42, (0, pi / 2, 0), 32)
        lathe(BLACKK, [(0.2, 0), (0.2, 0.1), (0.16, 0.14), (0, 0.16)], 0.44, 0, 0.42, (0, pi / 2, 0), 32)
        for x in (-0.02, 0.28):
            torus(BRASS, x, 0, 0.42, 0.193, 0.018, (0, pi / 2, 0), 32, 6)
        lathe(BLACKK, [(0.06, 0.56), (0.06, 0.8), (0.12, 0.9), (0.125, 0.94), (0.08, 0.94), (0, 0.9)], 0.38, 0, 0, n=24)
        lathe(BRASS, [(0.09, 0.56), (0.09, 0.64), (0.06, 0.71), (0, 0.73)], 0.12, 0, 0, n=20)
        box(SCARLET, -0.32, 0, 0.24, 0.36, 0.42, 0.44, 0.03)
        for s in (-1, 1):
            box(CREAM, -0.32, s * 0.2, 0.45, 0.2, 0.04, 0.17, 0.015)
        box(DARKTIN, -0.32, 0, 0.67, 0.46, 0.52, 0.06, 0.02)
        ball(BRASS, 0.62, 0, 0.53, 0.06, 14)
        cut(BRASS, [(0.5, 0.1), (0.66, 0.05), (0.5, 0.26)], -0.15, 0.3, 0.01)

    def tender():
        wheels((-0.2, 0.2), 0.095)
        box(BLACKK, 0, 0, 0.12, 0.74, 0.32, 0.1, 0.02)
        box(TEAL, 0, 0, 0.21, 0.7, 0.4, 0.27, 0.03)
        box(BRASS, 0, 0, 0.46, 0.73, 0.43, 0.035, 0.012)
        for i in range(8):
            ball(COOKIE, -0.24 + 0.16 * (i % 4), -0.08 + 0.16 * (i // 4), 0.52 + 0.02 * (i % 3), 0.105, 12, 0.85)

    def coach():
        wheels((-0.2, 0.2), 0.095)
        box(BLACKK, 0, 0, 0.12, 0.76, 0.32, 0.1, 0.02)
        box(MUSTARD, 0, 0, 0.21, 0.74, 0.4, 0.4, 0.03)
        box(CREAM, 0, 0, 0.4, 0.75, 0.415, 0.03, 0.006)
        for x in (-0.23, 0, 0.23):
            box(BLUSH, x, 0, 0.44, 0.14, 0.42, 0.12, 0.01)
        box(SCARLET, 0, 0, 0.6, 0.82, 0.48, 0.06, 0.025)

    def cars():
        for behind, make in ((0.0, engine), (0.55, tender), (1.03, coach)):
            a = 0.12 - behind
            group(make, (TRACK * math.sin(a), -TRACK * math.cos(a), 0.1), (0, 0, a))

    group(cars, TRAY, (TIP, 0, 0))


# ---- toy theater ----
CRIMSON = cloth("crimson", 0x9A1C2C, 0x560C18, 34)
SKY = coat("sky", 0x24386C, 0x141F44, 0.15)
HILL = coat("hill", 0x3C6474, 0x233F50, 0.2)
HILLNEAR = coat("hillnear", 0x4E7C58, 0x2C5038, 0.2)
OPENING = 2.02  # half the width between the pillars


def curtain():
    f = -0.62
    box(WALNUTX, 0, 0, 0.1, 4.8, 1.9, 0.72, 0.06)
    box(BRASS, 0, 0, 0.8, 4.66, 1.8, 0.05, 0.015)
    box(WALNUTX, 0, 0, 0.84, 4.56, 1.7, 0.05, 0.012)
    for x in (-2.1, 2.1):
        for y in (-0.7, 0.7):
            ball(BRASS, x, y, 0.09, 0.13, 16, 0.75)
    for s in (-1, 1):
        for k in range(3):
            puff(MAPLE if k % 2 else BRASS, star(0.16, 0.07, 4, s * (0.72 + 0.56 * k), 0.46), 0.02, -0.95, 1, 0.02, smooth=0)
    puff(BRASS, star(0.24, 0.1, 5, 0, 0.47), 0.04, -0.95, 1, 0.03, smooth=0)
    # night scenery on three flats
    cut(SKY, [(-2.1, 0.88), (2.1, 0.88), (2.1, 4.0), (-2.1, 4.0)], 0.62, 0.08, 0.0)
    cut(HILL, [(-2.1, 0.88), (2.1, 0.88)] + flow([(2.1, 1.7), (1.3, 1.95), (0.5, 1.55), (-0.5, 2.1), (-1.3, 1.9), (-2.1, 1.5)], 6), 0.48, 0.05, 0.012)
    cut(HILLNEAR, [(-2.1, 0.88), (2.1, 0.88)] + flow([(2.1, 1.45), (1.2, 1.3), (0.2, 1.5), (-0.9, 1.25), (-2.1, 1.35)], 6), 0.32, 0.05, 0.012)
    tube(OLD, [(0.62, 0.5, 4.0), (0.62, 0.5, 3.22)], 0.012, 1, 5)
    cut(BRASS, crescent(0.55, 2.86, 0.42, 0.35), 0.46, 0.08, 0.02)
    for x, z, r in ((-1.1, 3.1, 0.12), (-0.45, 2.7, 0.08), (-1.5, 2.5, 0.08), (1.45, 3.2, 0.1), (1.5, 2.5, 0.07), (-0.2, 3.35, 0.07)):
        puff(BRASS, star(r, r * 0.42, 5, x, z), 0.03, 0.6, 1, 0.02, smooth=0)
    # a cottage on the near hill
    box(MILK, -0.95, 0.24, 1.28, 0.42, 0.14, 0.32, 0.015)
    cut(SCARLET, [(-1.24, 1.58), (-0.66, 1.58), (-0.95, 1.86)], 0.15, 0.2, 0.015)
    box(MUSTARD, -1.03, 0.165, 1.38, 0.1, 0.02, 0.12)
    box(CHOC, -0.84, 0.165, 1.28, 0.11, 0.02, 0.2)
    # the arch in front
    for s in (-1, 1):
        box(CREAM, s * 2.14, f + 0.2, 0.88, 0.44, 0.4, 2.86, 0.04)
        for x in (-0.11, 0, 0.11):
            tube(BRASS, [(s * 2.14 + x, f - 0.005, 1.2), (s * 2.14 + x, f - 0.005, 3.44)], 0.022, 1, 6)
        for z, w in ((0.88, 0.54), (3.58, 0.56)):
            box(BRASS, s * 2.14, f + 0.18, z, w, 0.5, 0.18, 0.04)
    box(CREAM, 0, f + 0.2, 3.72, 4.78, 0.42, 0.4, 0.05)
    box(BRASS, 0, f + 0.18, 4.08, 4.9, 0.52, 0.09, 0.03)
    puff(BRASS, oval(0.62, 0.4, 32, 0, 4.0), 0.1, f - 0.02, 3, 0.05)
    puff(SCARLET, oval(0.48, 0.28, 32, 0, 4.0), 0.06, f - 0.12, 2, 0.02)
    puff(BRASS, star(0.2, 0.085, 5, 0, 4.0), 0.04, f - 0.18, 1, 0.03, smooth=0)
    # swags along the top of the opening
    for i in range(5):
        x = -1.52 + i * 0.76
        swag = [(x - 0.42, 3.76), (x + 0.42, 3.76)] + [(x + 0.42 * math.cos(a), 3.72 - 0.42 * math.sin(a)) for a in np.linspace(0, pi, 14)]
        puff(CRIMSON, swag, 0.12, f + 0.16 - 0.02 * (i % 2), 3, 0.03)
        tube(BRASS, [(x + 0.41 * math.cos(a), f + 0.12 - 0.02 * (i % 2), 3.72 - 0.41 * math.sin(a)) for a in np.linspace(0, pi, 9)], 0.03, 3, 6)
    # sockets for the footlights
    for i in range(5):
        lathe(BRASS, [(0.2, 0), (0.2, 0.05), (0.15, 0.09), (0.13, 0.05), (0, 0.04)], -1.4 + i * 0.7, -0.74, 0.88, n=24)
    for x in (-1.0, -0.33, 0.33, 1.0):
        port(x, -0.96, 0.2, 0.07)


def footlights():
    for i in range(5):
        p = [(0.12, -0.02)] + [(0.125 * math.cos(a), 0.05 + 0.14 * math.sin(a)) for a in np.linspace(0, pi / 2, 7)]
        lathe(BLACK, p, -1.4 + i * 0.7, -0.74, 0.92, n=20, smooth=80)


def drape(s):
    """Half the curtain, closed. The stage gathers it towards its own pillar."""

    def make():
        n, rows, folds = 72, 5, 6
        v, f = [], []
        for i in range(n + 1):
            t = i / n
            for j in range(rows):
                h = j / (rows - 1)
                deep = 0.1 * (1.15 - 0.45 * h)
                v.append((s * OPENING * (1 - t), -0.12 - deep * math.sin(2 * pi * folds * t), 0.94 + 2.86 * h))
        for i in range(n):
            for j in range(rows - 1):
                p, q = i * rows + j, (i + 1) * rows + j
                f.append((p, p + 1, q + 1, q) if s > 0 else (p, q, q + 1, p + 1))
        o = add("drape", mesh_from(v, f), CRIMSON, 80)
        m = o.modifiers.new("s", "SOLIDIFY")
        m.thickness = 0.04
        m.offset = -1
        for z, r in ((1.0, 0.045), (1.12, 0.02)):
            tube(BRASS, [(v[i * rows][0], v[i * rows][1] - 0.012, z) for i in range(0, n + 1, 3)], r, 2, 6)

    return make


AMBERGLOW, BLUEGLOW = "#ff9a2e", "#4aa8ff"

# name: builder, lenses, glass, then what the stage needs, in its own axes: y up, z towards the viewer.
CAST = {
    "owl": dict(
        fn=owl, lens=[owl_eye(0), owl_eye(1)], deep=1.25, mid=2.3,
        tail={"amberA": (-1.0, 0.12, 1.12), "amberK": (-0.33, 0.12, 1.42), "blueA": (0.33, 0.12, 1.42), "blueK": (1.0, 0.12, 1.12)},
        lights=[((-0.77, 3.12, 1.62), 2.3, AMBERGLOW, "#3a1c04"), ((0.77, 3.12, 1.62), 2.3, BLUEGLOW, "#06182e")],
    ),
    "lantern": dict(
        fn=lantern, lens=[flame], glass=lantern_glass, deep=1.45, mid=2.35,
        tail={"anode": (-0.5, 0.48, 1.5), "cathode": (0.5, 0.48, 1.5)},
        lights=[((0, 2.15, 1.3), 3.4, "#ffa53a", "#4a2a0c")],
    ),
    "music": dict(
        fn=music, lens=[jewel], deep=1.0, mid=2.1,
        tail={"boxA": (-0.6, 0.26, 1.12), "boxK": (0.6, 0.26, 1.12)},
        lights=[((0, 0.985, 1.25), 1.9, "#ff5a6a", "#4a0a14")],
    ),
    "torch": dict(
        fn=torch, lens=[torch_lens], deep=1.4, mid=2.45,
        tail={"anode": (0.35, 0.21, 1.2), "cathode": (1.05, 0.21, 1.2)},
        lights=[((0.75, 3.75, 1.6), 3.4, "#ffe2a0", "#3a3226")],
    ),
    "badge": dict(
        fn=badge, lens=[lambda: lens(0, -0.52, BZ, 0.36, 0.7)], deep=0.6, mid=2.15,
        tail={"anode": (-0.45, 0.2, 0.56), "cathode": (0.45, 0.2, 0.56)},
        lights=[((0, BZ, 0.95), 2.2, "#ffb347", "#40210a")],
    ),
    "moth": dict(
        fn=moth, lens=[moth_glow], deep=0.9, mid=2.2,
        tail={"sensorA": (-0.56, 0.22, 0.96), "sensorK": (0, 0.22, 1.12), "moth": (0.56, 0.22, 0.96)},
        lights=[((0, 2.7, 0.7), 5.2, "#a8e07a", "#26331c")],
    ),
    "clock": dict(
        fn=clock, lens=[globe], deep=0.75, mid=2.4,
        tail={"signal": (-0.6, 0.52, 0.7), "lampA": (0, 0.52, 0.7), "lampK": (0.6, 0.52, 0.7)},
        lights=[((0, 4.05, 0.95), 3.2, "#ffd58a", "#8f866f")],
    ),
    "alarm": dict(
        fn=alarm, lens=[lambda: lens(0, -0.525, AZ - 0.62, 0.23, 0.5)], deep=0.75, mid=2.4,
        tail={"start": (-0.5, 0.2, 0.83), "wake": (0.5, 0.2, 0.83)},
        lights=[((0, AZ - 0.62, 0.85), 2.0, "#ffb44a", "#3c2208")],
    ),
    "lighthouse": dict(
        fn=lighthouse, lens=[beacon], glass=beacon_glass, deep=1.5, mid=2.4,
        tail={"anode": (-0.5, 0.21, 1.8), "cathode": (0.5, 0.21, 1.8)},
        lights=[((0, 3.77, 0.7), 3.0, "#ffe08a", "#5a4a24")],
    ),
    "jar": dict(
        fn=jar, lens=[lambda: lens(0, -1.8, 1.72, 0.15, 0.5)], deep=1.6, mid=2.35,
        tail={"keyA": (-0.6, 0.265, 1.4), "keyB": (0, 0.265, 1.53), "latch": (0.6, 0.265, 1.4)},
        lights=[((0, 1.72, 2.05), 1.5, "#6dff8a", "#0c3a18")],
    ),
    "doorbell": dict(
        fn=doorbell, lens=[lambda: lens(0, -0.175, 0.72, 0.17, 0.55)], deep=0.45, mid=2.3,
        tail={"bell": (-0.6, 0.21, 0.14), "clear": (0, 0.21, 0.14), "light": (0.6, 0.21, 0.14)},
        lights=[((0, 0.72, 0.5), 1.6, "#ffcf5a", "#4a340c")],
    ),
    "jukebox": dict(
        fn=jukebox, lens=[tubes], deep=0.75, mid=2.4,
        tail={"coin": (-0.6, 0.2, 0.76), "anode": (0, 0.2, 0.76), "cathode": (0.6, 0.2, 0.76)},
        lights=[((0, 3.3, 1.0), 4.6, "#ff9d3c", "#6a4424")],
    ),
    "watch": dict(
        fn=grown(watchman), lens=[grown(harbour)], deep=1.0, mid=2.35,
        tail={"sensor": (-0.66, 0.121, 0.95), "set": (0, 0.121, 0.95), "lampK": (0.66, 0.121, 0.95)},
        lights=[((1.232, 2.89, 1.1), 3.0, "#ffb652", "#5a3c16")],
    ),
    "dancer": dict(
        fn=dancer, lens=[lambda: lens(0, -0.99, 0.8, 0.23, 0.5)], deep=1.06, mid=2.35,
        tail={"turn": (-0.6, 0.2, 1.12), "motorA": (0, 0.2, 1.12), "motorK": (0.6, 0.2, 1.12)},
        lights=[((0, 0.8, 1.2), 2.2, "#ffd08a", "#5a4020")],
        moving=[dict(fn=ballerina, at=(0, 0, 0.12), way="turn")],
    ),
    "train": dict(
        fn=train, lens=[lambda: lens(1.78, 0.17, 4.16, 0.165, 0.5)], deep=1.6, mid=2.35,
        tail={"motorA": (-0.5, 0.2, 0.96), "motorK": (0.5, 0.2, 0.96)},
        lights=[((1.78, 4.16, 0.05), 1.8, "#6dff8a", "#0c3a18")],
        moving=[dict(fn=rolling, at=(TRAY[0], TRAY[2], -TRAY[1]), way="turn", tilt=TIP)],
    ),
    "curtain": dict(
        fn=curtain, lens=[footlights], deep=0.95, mid=2.1,
        tail={"close": (-1.0, 0.2, 1.04), "motorL": (-0.33, 0.2, 1.04), "motorR": (0.33, 0.2, 1.04), "open": (1.0, 0.2, 1.04)},
        lights=[((0, 1.1, 1.0), 4.2, "#ffd89a", "#5c4a2c")],
        moving=[dict(fn=drape(s), at=(s * OPENING, 0, 0), way="slide") for s in (-1, 1)],
    ),
}


# ---- building ----
def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for group in (bpy.data.meshes, bpy.data.images, bpy.data.lights, bpy.data.cameras):
        for d in list(group):
            if d.users == 0:
                group.remove(d)


def glance(me):
    """What a grid of straight looks from the front lands on: (depth, faces the viewer)."""
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    out = {}
    for i in range(120):
        for j in range(120):
            x, z = -2.5 + i / 24 + 0.003, j / 24 + 0.003
            hit, n, _, _ = tree.ray_cast(Vector((x, -9, z)), Vector((0, 1, 0)))
            if hit:
                out[round(x, 2), round(z, 2)] = (hit.y, n.y < 0.02)
    return out


def cull(o, rays=72):
    """Drop faces nothing outside can see: overlapping parts bury a good half of what was modelled."""
    me = o.data
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    g = pi * (3 - math.sqrt(5))
    dirs = []
    for i in range(rays * 2):
        z = 1 - 2 * (i + 0.5) / (rays * 2)
        r = math.sqrt(1 - z * z)
        dirs.append(Vector((r * math.cos(i * g), r * math.sin(i * g), z)))
    # Look forwards first: most kept faces are seen from the front.
    dirs.sort(key=lambda d: d.y)
    dead, tris, q = [], {}, random.Random(1)
    me.calc_loop_triangles()
    for t in me.loop_triangles:
        tris.setdefault(t.polygon_index, []).append(t)
    # Whatever a fine grid of looks from the front lands on stays, down to slivers beside other parts.
    front = {tree.ray_cast(Vector((-2.6 + i * 0.0083, -9, j * 0.0083)), Vector((0, 1, 0)))[2] for i in range(627) for j in range(600)}
    for p in me.polygons:
        if p.index in front:
            continue
        n, c = p.normal, p.center
        spots = [c] + [c.lerp(me.vertices[i].co, 0.85) for i in p.vertices][:8]
        if p.area > 0.05:
            # Large sheets are mostly covered, so look all over them.
            for t in tris[p.index]:
                a, b, d = (me.vertices[i].co for i in t.vertices)
                for _ in range(2 + int(t.area * 60)):
                    u, v = sorted((q.random(), q.random()))
                    spots.append(a * u + b * (v - u) + d * (1 - v))
        if not any(d.dot(n) > 0.05 and tree.ray_cast(s + n * 0.004, d, 60)[0] is None for s in spots for d in dirs):
            dead.append(p.index)
    import bmesh

    b = bmesh.new()
    b.from_mesh(me)
    b.faces.ensure_lookup_table()
    bmesh.ops.delete(b, geom=[b.faces[i] for i in dead], context="FACES")
    b.to_mesh(me)
    b.free()
    return len(dead)


SIDES = [  # direction, uv axes, share of the atlas
    (Vector((1, 0, 0)), (1, 2), 0.5),
    (Vector((-1, 0, 0)), (1, 2), 0.5),
    (Vector((0, 0, 1)), (0, 1), 0.5),
    (Vector((0, 0, -1)), (0, 1), 0.15),
    (Vector((0, 1, 0)), (0, 2), 0.1),
]


def pieces(b, same):
    """Groups of touching faces for which same(f, g) holds."""
    seen, out = set(), []
    for first in b.faces:
        if first.index in seen:
            continue
        seen.add(first.index)
        todo, group = [first], []
        while todo:
            f = todo.pop()
            group.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen and same(f.index, g.index):
                        seen.add(g.index)
                        todo.append(g)
        out.append(group)
    return out


def around_all(o):
    """Which of six sides each face of a turning piece looks to, with every side the same size."""
    import bmesh

    b = bmesh.from_edit_mesh(o.data)
    uv = b.loops.layers.uv.active
    for f in b.faces:
        n = f.normal
        k = max(range(3), key=lambda i: abs(n[i]))
        i, j = [q for q in range(3) if q != k]
        for l in f.loops:
            # Each side has its own patch of the plane, so packing keeps them apart.
            l[uv].uv = (l.vert.co[i] * 0.7 + 20 * k + (10 if n[k] > 0 else 0), l.vert.co[j] * 0.7)
    bmesh.update_edit_mesh(o.data)


def unwrap(objs):
    """Project every part from the front, with its walls flared out around it or folded into its middle.

    The player looks at these face on, so this puts the texels where the pixels are and leaves few
    seams. Seams split vertices, and vertices are most of the download.
    """
    import bmesh

    def spread(p, c, front, size, k):
        s = 1 + k * (p.y - front) / size
        return c[0] + (p.x - c[0]) * s, c[1] + (p.z - c[1]) * s

    for o in objs:
        if o.get("turns"):
            around_all(o)
            continue
        b = bmesh.from_edit_mesh(o.data)
        uv = b.loops.layers.uv.active
        b.faces.ensure_lookup_table()
        style, where = [0] * len(b.faces), {}
        for part in pieces(b, lambda f, g: True):
            vs = {v for f in part for v in f.verts}
            lo, hi = ([m(v.co[k] for v in vs) for k in range(3)] for m in (min, max))
            size = max(hi[0] - lo[0], hi[2] - lo[2]) / 2 or 1
            frame = ((lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2), lo[1], max(size, (hi[1] - lo[1]) * 0.6)
            for f in part:
                where[f.index] = frame
                n = f.normal
                if n.y > 0.35:
                    style[f.index] = 6
                    continue
                area = f.calc_area() or 1e-9
                for k, flare in enumerate((0.55, -0.45)):
                    q = [spread(v.co, *frame, flare) for v in f.verts]
                    turn = sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(q, q[1:] + q[:1])) / 2
                    if turn > 0.1 * area:
                        style[f.index] = k
                        break
                else:
                    style[f.index] = 2 + max(range(5), key=lambda i: SIDES[i][0].dot(n))
        for _ in range(3):
            islands = pieces(b, lambda f, g: style[f] == style[g])
            home = {f.index: k for k, island in enumerate(islands) for f in island}
            # Slivers join whichever neighbour they share most edge with.
            for k, island in enumerate(islands):
                if len(island) > 12 and sum(f.calc_area() for f in island) > 0.01:
                    continue
                pull = {}
                for f in island:
                    for e in f.edges:
                        for g in e.link_faces:
                            if home[g.index] != k:
                                pull[style[g.index]] = pull.get(style[g.index], 0) + e.calc_length()
                if pull and (max(pull) < 2 or all(f.normal.y > 0 for f in island)):
                    for f in island:
                        style[f.index] = max(pull, key=pull.get)
        for f in b.faces:
            t = style[f.index]
            for l in f.loops:
                if t < 2:
                    l[uv].uv = spread(l.vert.co, *where[f.index], (0.55, -0.45)[t])
                else:
                    _, (i, j), k = SIDES[t - 2]
                    l[uv].uv = (l.vert.co[i] * k, l.vert.co[j] * k)
        print("ISLANDS", len(islands), flush=True)
        bmesh.update_edit_mesh(o.data)


def assemble(name, at=(0, 0, 0)):
    spec = CAST[name]
    made = {name: build(name, spec["fn"], at)}
    for i, f in enumerate(spec["lens"]):
        made[f"lens{i}"] = build(f"lens{i}", f, at)
    for i, m in enumerate(spec.get("moving", [])):
        made[f"move{i}"] = o = build(f"move{i}", m["fn"], at)
        o["turns"] = m["way"] == "turn"
    if spec.get("glass"):
        made["glass"] = build("glass", spec["glass"], at)
    return made


def describe(name, parts):
    spec = CAST[name]
    xs, ys, zs = ([v.co[k] for o in parts for v in o.data.vertices] for k in range(3))
    wide, high = 2 * max(max(xs), -min(xs)), max(zs)
    print(name, "bounds", [round(f(a), 2) for a in (xs, ys, zs) for f in (min, max)], flush=True)
    near = lambda v, n=2: round(float(v), n)
    return dict(
        wide=near(wide), high=near(high), deep=spec["deep"], mid=spec["mid"],
        shelf=near(min(3.4 / high, 3.2 / wide), 3), tail={k: list(v) for k, v in spec["tail"].items()},
        lights=[dict(at=list(a), size=s, color=c, lens=l) for a, s, c, l in spec["lights"]],
        **({"moving": [{k: list(v) if k == "at" else v for k, v in m.items() if k != "fn"} for m in spec["moving"]]} if "moving" in spec else {}),
    )


def bake_cast(names):
    for name in names:
        clear()
        made = assemble(name)
        body = made[name]
        info = describe(name, made.values())
        whole = len(body.data.polygons)
        before = glance(body.data)
        print(name, "faces", whole, "hidden", cull(body), flush=True)
        after = glance(body.data)
        inside_out = [k for k, (_, ok) in before.items() if not ok]
        lost = [k for k, (y, _) in before.items() if k not in after or abs(after[k][0] - y) > 0.01]
        if len(inside_out) + len(lost) > 3:
            print("WARNING", name, "inside out at", inside_out[:: 1 + len(inside_out) // 8], "lost at", lost[:: 1 + len(lost) // 8], flush=True)
        movers = [o for k, o in made.items() if k.startswith("move")]
        for o in movers:
            print(o.name, "faces", len(o.data.polygons), "hidden", cull(o), flush=True)
        # Lenses would shade and fill their sockets, so they wait outside.
        for k, o in made.items():
            if k != name and o not in movers:
                o.location = (0, 200, 0)
        bake_atlas(name, 1024, [body, *movers], unwrap, bool(movers))
        bare(made.values())
        print(name, "TRIS", {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in made.values()})
        bpy.ops.export_scene.gltf(filepath=str(OUT / f"{name}-raw.glb"), export_materials="NONE", export_yup=True, export_apply=True)
        if "glass" in made:
            bpy.data.objects.remove(made["glass"])
        before = scene.view_settings.view_transform
        draw(name, max(info["wide"], info["high"]) * 1.1, info["high"] / 2)
        scene.view_settings.view_transform, scene.render.film_transparent, scene.cycles.use_denoising = before, False, True
        known = json.loads(JSON.read_text()) if JSON.exists() else {}
        known[name] = info
        JSON.write_text(json.dumps({k: known[k] for k in CAST if k in known}, indent=2) + "\n")
        print("DONE", name, flush=True)


# ---- pictures ----
def glowing(color, unlit, lit=True):
    g = Graph("glow")
    k = g.ramp(g.node("LayerWeight", 1, Blend=0.4), 0.0, 1.0, 1.0, 0.25)
    c = srgb(int(color[1:], 16))
    return g.set(color=srgb(int(unlit[1:], 16)), rough=0.12, coat=1.0, glow=g.mix(k, c, [min(1, v * 1.1 + 0.08) for v in c[:3]] + [1]), power=1.2 if lit else 0).m


def pane():
    return Graph("pane").set(color=srgb(0xF4E8D0), rough=0.05, glass=0.0, alpha=0.12, coat=1.0).m


def painted(name):
    """The shipped textures, wired the way the game wires them."""
    from PIL import Image

    g = Graph(name + "-live")
    maps = {}
    for k in ("color", "orm", "normal"):
        path = OUT / f"check-{name}-{k}.png"
        Image.open(PUBLIC / f"{name}-{k}.avif").convert("RGB").save(path)
        img = bpy.data.images.load(str(path))
        if k != "color":
            img.colorspace_settings.name = "Non-Color"
        maps[k] = g.node("TexImage", 0, props=dict(image=img), Vector=g.coord("UV"))
    rgb = g.t.nodes.new("ShaderNodeSeparateColor")
    g.t.links.new(maps["orm"], rgb.inputs[0])
    return g.set(color=maps["color"], rough=rgb.outputs[1], metal=rgb.outputs[2], normal=g.node("NormalMap", Color=maps["normal"])).m


def unpack(name):
    """Reads a packed .mesh the way src/detailed/mesh.ts does."""
    import gzip

    raw = gzip.decompress((PUBLIC / f"{name}.mesh").read_bytes())
    size = int.from_bytes(raw[:4], "little")
    heads = json.loads(raw[4 : 4 + size])
    b = np.frombuffer(raw[4 + size :], np.uint8).astype(np.int64)
    words = b[: len(b) // 2] | b[len(b) // 2 :] << 8
    at, out = 0, {}
    for h in heads:
        n = h["vertices"]
        cols = []
        for _ in range(3 + 2 * h["normals"] + 2 * h["uvs"]):
            d = words[at : at + n]
            at += n
            cols.append(np.cumsum(np.where(d & 1, -(d + 1) // 2, d // 2)))
        xyz = np.stack(cols[:3], 1) / (2 ** h["bits"] - 1) * h["span"] + np.array(h["origin"])
        idx, nxt = [], 0
        for d in words[at : at + h["indices"]]:
            i = nxt - int(d)
            idx.append(i)
            nxt += i == nxt
        at += h["indices"]
        e = np.stack(cols[3:5], 1) / 1023 * 2 - 1
        z = 1 - np.abs(e).sum(1)
        flip = z < 0
        fx = np.where(flip, (1 - np.abs(e[:, 1])) * np.where(e[:, 0] < 0, -1, 1), e[:, 0])
        fy = np.where(flip, (1 - np.abs(e[:, 0])) * np.where(e[:, 1] < 0, -1, 1), e[:, 1])
        nor = np.stack([fx, -z, fy], 1)
        nor /= np.linalg.norm(nor, axis=1, keepdims=True)
        me = mesh_from([(x, -zz, y) for x, y, zz in xyz.tolist()], [tuple(idx[i : i + 3]) for i in range(0, len(idx), 3)])
        me.shade_smooth()
        me.normals_split_custom_set_from_vertices(nor.tolist())
        if h["uvs"]:
            layer = me.uv_layers.new(name="UVMap")
            for l in me.loops:
                u, v = cols[5][l.vertex_index] / 8191, cols[6][l.vertex_index] / 8191
                layer.data[l.index].uv = (u, 1 - v)
        out[h["name"]] = me
    return out


def picture(names, path, packed=False, columns=5, cell=420, samples=48, beside=True):
    """Face on, as on the bench, beside the robot and radio."""
    clear()
    picks = ["robot", "radio"] * beside + list(names)
    columns = min(columns, len(picks))
    rows = -(-len(picks) // columns)
    pitch, tall = 5.6, 5.8
    clear_glass = pane()
    for i, name in enumerate(picks):
        at = Vector(((i % columns) * pitch, 0, -(i // columns) * tall))
        if name in ("robot", "radio"):
            build(name, getattr(props, name), at)
            if name == "robot":
                build("eye", eye, at + Vector((0, -1.14, 3.42)))
            else:
                build("lamplet", lamplet, at + Vector((1.72, -0.84, 0.72)))
            continue
        if packed:
            made = {}
            for k, me in unpack(name).items():
                made[k] = o = bpy.data.objects.new(k, me)
                scene.collection.objects.link(o)
                o.location = at
            skin = painted(name)
            for k, o in made.items():
                if k == name or k.startswith("move"):
                    o.data.materials.append(skin)
        else:
            made = assemble(name, at)
        for j, light_ in enumerate(CAST[name]["lights"]):
            o = made[f"lens{j}"]
            o.data.materials.clear()
            o.data.materials.append(glowing(light_[2], light_[3]))
        if "glass" in made:
            made["glass"].data.materials.clear()
            made["glass"].data.materials.append(clear_glass)
            made["glass"].visible_shadow = False
    cx, cz = (columns - 1) * pitch / 2, 2.6 - (rows - 1) * tall / 2
    o = box(plain("mat", 0x17302E, 0.6), cx, 1.75, cz - 40, 120, 0.1, 80)
    light("SPOT", (cx - 11, -12, cz + 10), 9000, (1, 0.76, 0.5), (cx, 0, cz), spot_size=2, shadow_soft_size=0.7)
    light("AREA", (cx + 4, -18, cz - 6), 3500, (1, 0.9, 0.8), (cx, 0, cz), size=9)
    light("AREA", (cx + 14, -9, cz + 9), 1200, (0.45, 0.62, 1), (cx, 0, cz), size=7)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    scene.collection.objects.link(cam)
    cam.location, cam.rotation_euler = (cx, -40, cz), F
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = 2 * math.atan(rows * tall / 2 / 40)
    scene.camera = cam
    render(path, int(cell * columns * pitch / tall), cell * rows, samples)


if __name__ == "__main__":
    names = sys.argv[2:] or list(CAST)
    if MODE == "probe":  # inside-out or wrongly dropped faces, without the wait for a bake
        for name in names:
            clear()
            body = assemble(name)[name]
            before = glance(body.data)
            cull(body)
            after = glance(body.data)
            print("PROBE", name, "inside out", [k for k, (_, ok) in before.items() if not ok][::7], "lost", [k for k, (y, _) in before.items() if k not in after or abs(after[k][0] - y) > 0.01][::7], flush=True)
        sys.exit()
    if MODE == "bake":
        bake_cast(names)
    elif MODE == "sheet":
        picture(names, OUT / "cast.png", True, *((len(names), 900, 48, False) if len(names) < 5 else ()))
    else:
        picture(names, OUT / "cast-preview.png", cell=900 if len(names) < 4 else 640, beside=False)
