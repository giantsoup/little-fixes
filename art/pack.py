"""Compress art/out into public/detailed."""

import shutil
import subprocess

import numpy as np
from PIL import Image, ImageFilter

from pathlib import Path

HERE = Path(__file__).parent
OUT, DEST = HERE / "out", HERE.parent / "public/detailed"
DEST.mkdir(parents=True, exist_ok=True)


def webp(name, q, size=None, glow=0.0):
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
    im.save(DEST / f"{name}.webp", quality=q, method=6)


webp("shop", 84, glow=0.42)
webp("bench", 88)
webp("outside", 80)
for atlas in ("robot", "radio", "kit"):
    webp(f"{atlas}-color", 84)
    webp(f"{atlas}-orm", 80)
    webp(f"{atlas}-normal", 88)
for name in ("robot-ink", "radio-ink"):
    Image.open(OUT / f"{name}.png").save(DEST / f"{name}.webp", quality=80, method=6)
shutil.copy(OUT / "around.hdr", DEST / "around.hdr")
for name in ("room", "props"):
    subprocess.run(
        ["npx", "--yes", "@gltf-transform/cli@4", "meshopt", OUT / f"{name}-raw.glb", DEST / f"{name}.glb", "--level", "medium"],
        check=True, capture_output=True,
    )
for f in sorted(DEST.iterdir()):
    print(f"{f.stat().st_size // 1024:6} KB  {f.name}")
