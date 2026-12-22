"""Modelling, material and render helpers shared by room.py and props.py."""

import math
import pathlib
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = pathlib.Path(__file__).parent
CACHE = HERE / "cache"
OUT = HERE / "out"
OUT.mkdir(exist_ok=True)
rnd = random.Random(7)


def reset(samples=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 7
    s.cycles.sample_clamp_indirect = 4
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.view_settings.view_transform = "Khronos PBR Neutral"
    s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[1].default_value = 0
    return s


def srgb(h):
    c = [((h >> k) & 255) / 255 for k in (16, 8, 0)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]


# ---- node graph shorthand ----
class Graph:
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new("ShaderNodeOutputMaterial")
        self.p = self.t.nodes.new("ShaderNodeBsdfPrincipled")
        self.t.links.new(self.p.outputs[0], self.out.inputs[0])

    def put(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        elif isinstance(v, (int, float)) and socket.type in ("RGBA", "VECTOR"):
            socket.default_value = [v, v, v, 1][: len(socket.default_value)]
        else:
            socket.default_value = v

    def set(self, **kw):
        names = dict(
            color="Base Color", rough="Roughness", metal="Metallic", normal="Normal",
            coat="Coat Weight", coat_rough="Coat Roughness", glass="Transmission Weight",
            ior="IOR", glow="Emission Color", power="Emission Strength", spec="Specular IOR Level",
            sss="Subsurface Weight", alpha="Alpha", sheen="Sheen Weight",
        )
        for k, v in kw.items():
            self.put(self.p.inputs[names[k]], v)
        return self

    def node(self, kind, out=0, props=None, **inputs):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in inputs.items():
            key = int(k[1:]) if k[0] == "i" and k[1:].isdigit() else k.replace("_", " ")
            self.put(n.inputs[key], v)
        return n.outputs[out]

    def coord(self, kind="Object"):
        n = self.t.nodes.new("ShaderNodeTexCoord")
        return n.outputs[kind]

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        return self.node("Math", props=dict(operation=op, use_clamp=clamp), i0=a, i1=b, i2=c)

    def mix(self, f, a, b, mode="MIX"):
        n = self.t.nodes.new("ShaderNodeMix")
        n.data_type = "RGBA"
        n.blend_type = mode
        self.put(n.inputs[0], f)
        self.put(n.inputs[6], a)
        self.put(n.inputs[7], b)
        return n.outputs[2]

    def noise(self, scale, detail=6, rough=0.6, vec=None, out=0, distort=0.0):
        return self.node(
            "TexNoise", out, Vector=vec or self.coord(), Scale=scale, Detail=detail,
            Roughness=rough, Distortion=distort,
        )

    def ramp(self, v, lo, hi, a=0.0, b=1.0):
        n = self.t.nodes.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        for k, x in zip((0, 1, 2, 3, 4), (v, lo, hi, a, b)):
            self.put(n.inputs[k], x)
        return n.outputs[0]

    def bump(self, h, strength=0.3, distance=0.05, normal=None):
        n = self.t.nodes.new("ShaderNodeBump")
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = distance
        self.put(n.inputs["Height"], h)
        if normal:
            self.put(n.inputs["Normal"], normal)
        return n.outputs[0]

    def edge(self, radius=0.08, lo=0.02, hi=0.25):
        """1 on convex or concave edges."""
        a = self.node("Bevel", Radius=radius)
        b = self.node("NewGeometry", 1)
        d = self.node("VectorMath", 1, props=dict(operation="DOT_PRODUCT"), i0=a, i1=b)
        return self.ramp(self.math("SUBTRACT", 1.0, d), lo, hi)

    def cavity(self, distance=0.5):
        return self.node("AmbientOcclusion", 1, props=dict(samples=8), Distance=distance)

    def scan(self, name, scale=0.2, rot=(0, 0, 0), kind="Diffuse"):
        img = bpy.data.images.load(str(CACHE / "textures" / f"{name}_{kind}.jpg"), check_existing=True)
        if kind != "Diffuse":
            img.colorspace_settings.name = "Non-Color"
        n = self.t.nodes.new("ShaderNodeTexImage")
        n.image = img
        n.projection = "BOX"
        n.projection_blend = 0.25
        m = self.t.nodes.new("ShaderNodeMapping")
        m.inputs["Scale"].default_value = (scale,) * 3 if isinstance(scale, (int, float)) else scale
        m.inputs["Rotation"].default_value = rot
        self.t.links.new(self.coord(), m.inputs[0])
        self.t.links.new(m.outputs[0], n.inputs[0])
        return n.outputs[0]

    def grey(self, c):
        return self.node("RGBToBW", Color=c)


def plain(name, color, rough=0.5, metal=0.0, **kw):
    return Graph(name).set(color=srgb(color), rough=rough, metal=metal, **kw).m


def wood(name, tex="dark_wood", tint=0x8A5A3A, scale=0.12, rot=(0, 0, 0), rough=0.42, gain=1.6, bump=0.25, wear=True):
    g = Graph(name)
    c = g.scan(tex, scale, rot)
    v = g.grey(c)
    r = g.scan(tex, scale, rot, "Rough")
    # Rebuild the hue from the grain so every timber in the room belongs together.
    dark = [x * 0.12 for x in srgb(tint)[:3]] + [1]
    light = [min(1, x * gain) for x in srgb(tint)[:3]] + [1]
    col = g.mix(g.ramp(v, 0.02, 0.42), dark, light)
    col = g.mix(0.35, col, c, "OVERLAY")
    if wear:
        scuffs = g.ramp(g.noise(0.9, 11, 0.8), 0.56, 0.86)
        col = g.mix(g.math("MULTIPLY", scuffs, 0.16), col, [min(1, x * 1.5) for x in light[:3]] + [1])
        col = g.mix(g.math("MULTIPLY", g.edge(0.12), 0.45), col, light)
    ro = g.math("ADD", g.math("MULTIPLY", g.grey(r), 0.45), rough - 0.18, clamp=True)
    return g.set(color=col, rough=ro, normal=g.bump(v, bump, 0.06)).m


def brass(name="brass", color=0xC08A3E, rough=0.27, patina=0.8, scale=1.0):
    g = Graph(name)
    n = g.noise(1.6 * scale, 8, 0.68)
    fine = g.noise(14 * scale, 5, 0.7)
    crease = g.math("SUBTRACT", 1.0, g.ramp(g.cavity(0.35 / scale), 0.35, 0.92))
    dirt = g.math("MULTIPLY", g.math("MAXIMUM", crease, g.ramp(n, 0.5, 0.72)), patina, clamp=True)
    col = g.mix(dirt, srgb(color), srgb(0x3A2412))
    col = g.mix(g.math("MULTIPLY", g.edge(0.06 / scale), 0.6), col, srgb(0xF2C983))
    ro = g.math("ADD", rough, g.math("MULTIPLY", dirt, 0.33))
    ro = g.math("ADD", ro, g.math("MULTIPLY", g.math("SUBTRACT", fine, 0.5), 0.25), clamp=True)
    return g.set(color=col, metal=1.0, rough=ro, normal=g.bump(fine, 0.06, 0.02)).m


def enamel(name, color, under=0x6A4A34, chips=0.55, scale=1.0, rough=0.28, deep=None, metal_under=0.85):
    """Gloss paint chipped to metal along edges and in clustered specks."""
    g = Graph(name)
    big = g.noise(1.3 * scale, 5, 0.6)
    small = g.noise(9 * scale, 9, 0.78)
    e = g.edge(0.07 / scale)
    spots = g.ramp(
        g.math("ADD", g.math("MULTIPLY", small, 0.72), g.math("MULTIPLY", big, 0.4)),
        0.765 - 0.13 * chips, 0.79 - 0.13 * chips,
    )
    edges = g.ramp(g.math("MULTIPLY", e, g.ramp(small, 0.3, 0.65, 0.35, 1.25)), 0.42, 0.55)
    chip = g.math("MAXIMUM", spots, g.math("MULTIPLY", edges, min(1, chips * 1.8)), clamp=True)
    crease = g.math("SUBTRACT", 1.0, g.ramp(g.cavity(0.45 / scale), 0.3, 0.95))
    paint = g.mix(g.math("MULTIPLY", big, 0.55), srgb(color), srgb(deep or color))
    paint = g.mix(g.math("MULTIPLY", crease, 0.75), paint, srgb(0x140D09))
    metal = g.mix(g.noise(5 * scale), srgb(under), srgb(0xB99A7C))
    col = g.mix(chip, paint, metal)
    ro = g.math("ADD", g.math("ADD", rough, g.math("MULTIPLY", chip, 0.2)), g.math("MULTIPLY", big, 0.12))
    h = g.math("SUBTRACT", g.math("MULTIPLY", g.noise(3 * scale), 0.25), chip)
    return g.set(
        color=col, metal=g.math("MULTIPLY", chip, metal_under), rough=ro, normal=g.bump(h, 0.35, 0.02 / scale),
    ).m


def tin(name="tin", color=0xA79A8C, scale=1.0, rough=0.33):
    g = Graph(name)
    n = g.noise(2.2 * scale, 8, 0.7)
    fine = g.noise(18 * scale, 6, 0.75)
    crease = g.math("SUBTRACT", 1.0, g.ramp(g.cavity(0.4 / scale), 0.3, 0.95))
    stain = g.math("MAXIMUM", g.ramp(n, 0.52, 0.76), crease)
    col = g.mix(g.math("MULTIPLY", stain, 0.72), srgb(color), srgb(0x4C3222))
    col = g.mix(g.math("MULTIPLY", g.edge(0.05 / scale), 0.6), col, srgb(0xEFE2D0))
    ro = g.math("ADD", g.math("ADD", rough, g.math("MULTIPLY", stain, 0.28)), g.math("MULTIPLY", g.math("SUBTRACT", fine, 0.5), 0.3), clamp=True)
    return g.set(color=col, metal=1.0, rough=ro, normal=g.bump(g.math("ADD", n, g.math("MULTIPLY", fine, 0.3)), 0.12, 0.03 / scale)).m


def paper(name="paper", scale=1.0, tint=0xF2DDB4):
    g = Graph(name)
    fibre = g.noise(24 * scale, 6, 0.8)
    blot = g.noise(0.9 * scale, 7, 0.65)
    e = g.math("SUBTRACT", 1.0, g.ramp(g.cavity(0.6 / scale), 0.4, 1.0))
    col = g.mix(g.ramp(blot, 0.42, 0.78, 0, 0.5), srgb(tint), srgb(0xC99A5C))
    col = g.mix(g.math("MULTIPLY", g.math("SUBTRACT", fibre, 0.4), 0.45, clamp=True), col, srgb(0xB88B55))
    col = g.mix(g.math("MULTIPLY", g.edge(0.12 / scale), 0.6), col, srgb(0x8A5A30))
    return g.set(color=col, rough=0.78, normal=g.bump(fibre, 0.14, 0.01), sheen=0.1).m


# ---- geometry ----
def add(name, mesh, mat=None, smooth=35):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        mesh.materials.append(mat)
    if smooth:
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(smooth))
    return o


def mesh_from(verts, faces, name="m"):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    return me


def box(mat, x, y, z, w, d, h, r=0.0, rot=(0, 0, 0), seg=2, name="box"):
    """Centered on x, y, resting on z."""
    v = [(sx * w / 2, sy * d / 2, sz * h / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = add(name, mesh_from(v, f), mat)
    o.location = (x, y, z + h / 2)
    o.rotation_euler = rot
    if r:
        bevel(o, r, seg)
    return o


def bevel(o, r, seg=2):
    m = o.modifiers.new("b", "BEVEL")
    m.width = r
    m.segments = seg
    m.limit_method = "ANGLE"
    m.harden_normals = False


def lathe(mat, profile, x=0, y=0, z=0, rot=(0, 0, 0), n=48, scale=1.0, smooth=35, name="lathe"):
    """Profile of (radius, height) pairs revolved around z."""
    v, f = [], []
    k = len(profile)
    for i in range(n):
        a = 2 * math.pi * i / n
        v += [(r * math.cos(a) * scale, r * math.sin(a) * scale, h * scale) for r, h in profile]
    for i in range(n):
        j = (i + 1) % n
        f += [(i * k + q, j * k + q, j * k + q + 1, i * k + q + 1) for q in range(k - 1)]
    me = mesh_from(v, f)
    import bmesh

    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=1e-6)
    b.to_mesh(me)
    b.free()
    o = add(name, me, mat, smooth)
    o.location = (x, y, z)
    o.rotation_euler = rot
    return o


def cyl(mat, x, y, z, r, h, rot=(0, 0, 0), n=40, e=0.0, name="cyl"):
    e = min(e, r * 0.45, h * 0.45)
    p = [(0, 0), (r - e, 0), (r, e), (r, h - e), (r - e, h), (0, h)] if e else [(0, 0), (r, 0), (r, h), (0, h)]
    return lathe(mat, p, x, y, z, rot, n, name=name)


def ball(mat, x, y, z, r, n=24, squash=1.0, name="ball"):
    p = [(r * math.sin(a), -r * math.cos(a) * squash) for a in np.linspace(0, math.pi, n // 2 + 1)]
    return lathe(mat, p, x, y, z, n=n, smooth=80, name=name)


def tube(mat, pts, r, res=8, ring=6, closed=False, name="tube", taper=None):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = r
    c.bevel_resolution = ring // 2
    c.resolution_u = res
    c.use_fill_caps = True
    s = c.splines.new("BEZIER" if len(pts) > 2 else "POLY")
    if s.type == "BEZIER":
        s.bezier_points.add(len(pts) - 1)
        for i, (p, q) in enumerate(zip(s.bezier_points, pts)):
            p.co = q
            p.handle_left_type = p.handle_right_type = "AUTO"
            p.radius = taper[i] if taper else 1
        s.use_cyclic_u = closed
    else:
        s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts):
            p.co = (*q, 1)
    o = bpy.data.objects.new(name, c)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    return add(name, me, mat, 60)


def torus(mat, x, y, z, R, r, rot=(0, 0, 0), n=48, m=12, arc=2 * math.pi, name="torus"):
    v, f = [], []
    full = abs(arc - 2 * math.pi) < 1e-6
    k = n if full else n + 1
    for i in range(k):
        a = arc * i / n
        for j in range(m):
            b = 2 * math.pi * j / m
            v.append(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
    for i in range(n):
        for j in range(m):
            i2, j2 = (i + 1) % k, (j + 1) % m
            f.append((i * m + j, i2 * m + j, i2 * m + j2, i * m + j2))
    o = add(name, mesh_from(v, f), mat, 80)
    o.location = (x, y, z)
    o.rotation_euler = rot
    return o


def slab(mat, w, d, h, corner, x=0, y=0, z=0, r=0.03, n=8, name="slab"):
    """Rounded rectangle plate."""
    pts = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((sx * (w / 2 - corner) + corner * math.cos(a), sy * (d / 2 - corner) + corner * math.sin(a)))
    k = len(pts)
    v = [(p, q, 0) for p, q in pts] + [(p, q, h) for p, q in pts]
    f = [tuple(range(k))[::-1], tuple(range(k, 2 * k))] + [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)]
    o = add(name, mesh_from(v, f), mat)
    o.location = (x, y, z)
    if r:
        bevel(o, r, 2)
    return o


def text(mat, s, font, size, x, y, z, rot=(0, 0, 0), depth=0.02, name="text", spacing=1.0):
    c = bpy.data.curves.new(name, "FONT")
    c.body = s
    c.font = bpy.data.fonts.load(str(font), check_existing=True)
    c.size = size
    c.extrude = depth
    c.align_x = "CENTER"
    c.align_y = "CENTER"
    c.space_line = 0.82 * spacing
    c.space_character = 0.97
    o = bpy.data.objects.new(name, c)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    o = add(name, me, mat, 30)
    o.location = (x, y, z)
    o.rotation_euler = rot
    return o


def model(name, *parts):
    path = CACHE / "models" / name / f"{name}.blend"
    with bpy.data.libraries.load(str(path)) as (a, b):
        b.objects = [o for o in a.objects if not parts or o in parts]
    for o in b.objects:
        bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    return b.objects


def place(objects, loc, scale=1.0, rot=(0, 0, 0)):
    from mathutils import Euler

    m = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(scale, 4)
    for o in objects:
        o.matrix_world = m @ o.matrix_world
    return objects


def group(fn, loc, rot=(0, 0, 0), scale=1.0):
    """Run a builder at the origin, then move everything it made."""
    before = set(bpy.data.objects)
    fn()
    bpy.context.view_layer.update()
    made = [o for o in bpy.data.objects if o not in before]
    return place(made, loc, scale, rot)


def light(kind, loc, power, color, target=None, **kw):
    d = bpy.data.lights.new("l", kind)
    d.energy = power
    d.color = color
    for k, v in kw.items():
        setattr(d, k, v)
    o = bpy.data.objects.new("light", d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if target is not None:
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def render(path, w, h, samples=None):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100
    if samples:
        s.cycles.samples = samples
    s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
