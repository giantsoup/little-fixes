"""Compress art/out into public/detailed. Name some of cast.py's gadgets to pack only those."""

import subprocess
import sys

import numpy as np
from PIL import Image, ImageFilter

from pathlib import Path

HERE = Path(__file__).parent
OUT, DEST = HERE / "out", HERE.parent / "public/detailed"
DEST.mkdir(parents=True, exist_ok=True)


def avif(im, name, q, **more):
    im.save(DEST / f"{name}.avif", quality=q, speed=2, **more)


def plate(name, q, size=None, glow=0.0):
    im = Image.open(OUT / f"{name}.png").convert("RGB")
    if glow:
        # A little lens bloom around the lamp and the street lights.
        a = np.asarray(im, np.float32) / 255
        hot = Image.fromarray((np.clip((a - 0.72) / 0.28, 0, 1) * a * 255).astype(np.uint8))
        small = hot.resize((im.width // 8, im.height // 8), Image.BOX)
        b = sum(np.asarray(small.filter(ImageFilter.GaussianBlur(r)).resize(im.size, Image.BICUBIC), np.float32) / 255 * k for r, k in ((5, 0.35), (16, 0.45), (40, 0.5)))
        a = 1 - (1 - a) * (1 - np.clip(b * glow, 0, 1))
        im = Image.fromarray((a * 255).astype(np.uint8))
    if size:
        im = im.resize(size, Image.LANCZOS)
    # Projected plates are sampled with y up, and image bitmaps can't be flipped on upload.
    avif(im.transpose(Image.FLIP_TOP_BOTTOM), name, q)


def skin(name, q, size):
    im = Image.open(OUT / f"{name}.png").convert("RGB").resize((size, size), Image.LANCZOS)
    # Separate channels hold separate data, so keep them at full resolution.
    avif(im, name, q, subsampling="4:2:0" if name.endswith("color") else "4:4:4")


def reflections():
    """The room's reflections in log2 space: 8 bits cover 18 stops. src/detailed/assets.ts reads it."""
    raw = (OUT / "around.hdr").read_bytes()
    at = raw.index(b"\n", raw.index(b"-Y ")) + 1
    rows = []
    for _ in range(256):
        assert raw[at : at + 4] == bytes((2, 2, 2, 0))
        at += 4
        row = bytearray()
        while len(row) < 512 * 4:
            n = raw[at]
            if n > 128:
                row += raw[at + 1 : at + 2] * (n - 128)
                at += 2
            else:
                row += raw[at + 1 : at + 1 + n]
                at += 1 + n
        rows.append(np.frombuffer(row, np.uint8).reshape(4, 512).T)
    p = np.stack(rows).astype(np.float64)
    light = p[..., :3] * 2.0 ** (p[..., 3:] - 136)
    print("around: up to", round(light.max(), 1))
    im = Image.fromarray(np.clip(np.round((np.log2(np.maximum(light, 1e-9)) + 10) / 18 * 255), 0, 255).astype(np.uint8))
    avif(im, "around", 80, subsampling="4:4:4")


def ticket(name, q=45, size=2 / 3):
    im = Image.open(OUT / f"{name}.png")
    avif(im.resize((round(im.width * size), round(im.height * size)), Image.LANCZOS), name, q)


# Atlas sizes for the gadgets in cast.py: color, then the finer data maps. Quality drops until the maps fit.
CAST = {
    n: (768, 384)
    for n in "owl lantern music torch badge moth clock alarm lighthouse jar doorbell jukebox watch dancer train curtain".split()
}
BUDGET = 110_000


def gadget(name):
    size, fine = CAST[name]
    ticket(f"{name}-ink", 30, 0.56)
    rest = sum((DEST / f"{name}{end}").stat().st_size for end in (".mesh", "-ink.avif"))
    for drop in range(-12, 40, 4):
        skin(f"{name}-color", 60 - drop, size)
        skin(f"{name}-orm", 52 - drop, fine)
        skin(f"{name}-normal", 66 - drop, fine)
        total = rest + sum((DEST / f"{name}-{k}.avif").stat().st_size for k in ("color", "orm", "normal"))
        if total <= BUDGET:
            break
    print(f"{total / 1000:6.1f} KB  {name}, quality {-drop:+}, mesh {(DEST / f'{name}.mesh').stat().st_size / 1000:.1f}", flush=True)


def shop():
    plate("shop", 66, (3072, 1536), glow=0.42)
    plate("bench", 66, (2560, 1280))
    plate("outside", 45, (675, 512))
    for atlas, size, fine in (("robot", 1024, 512), ("radio", 1024, 512), ("kit", 1024, 1024)):
        skin(f"{atlas}-color", 62, size)
        skin(f"{atlas}-orm", 60, fine)
        skin(f"{atlas}-normal", 74, fine)
    for name in ("robot-ink", "radio-ink"):
        ticket(name)
    if (OUT / "title.png").exists():
        # The title only ever appears out of focus.
        im = Image.open(OUT / "title.png").convert("RGB").filter(ImageFilter.GaussianBlur(3.5))
        avif(im.resize((800, 555), Image.LANCZOS), "title", 50)
    reflections()


names = sys.argv[1:]
if wrong := set(names) - set(CAST):
    sys.exit(f"Not in the cast: {', '.join(sorted(wrong))}")
cast = names or [n for n in CAST if (OUT / f"{n}-raw.glb").exists()]
subprocess.run(["node", "art/mesh.mjs", *names], cwd=HERE.parent, check=True)
if not names:
    shop()
for n in cast:
    gadget(n)
for f in sorted(DEST.iterdir()):
    if names and f.name.split(".")[0].split("-")[0] not in names:
        continue
    print(f"{f.stat().st_size // 1024:6} KB  {f.name}")
