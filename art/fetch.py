"""Fetch the CC0 material scans and set dressing used by room.py and props.py (polyhaven.com)."""

import hashlib
import json
import pathlib
import urllib.request

CACHE = pathlib.Path(__file__).parent / "cache"
TEXTURES = [
    "dark_wood", "dark_wooden_planks", "rough_wood", "green_metal_rust", "rust_coarse_01",
    "brown_leather", "metal_plate_02", "clay_plaster", "fine_grained_wood",
]
MODELS = [
    "vintage_wooden_drawer_01", "binder_notebook", "planter_pot_clay", "stationery_supplies",
    "screwdrivers_02", "small_oil_can_01", "clipboard", "lightbulb_01",
]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "little-fixes-art/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def save(item, path):
    if path.exists():
        return
    data = get(item["url"])
    if hashlib.md5(data).hexdigest() != item["md5"]:
        raise SystemExit(f"checksum mismatch: {item['url']}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    print(path.relative_to(CACHE), len(data) // 1024, "KB")


for name in TEXTURES:
    files = json.loads(get(f"https://api.polyhaven.com/files/{name}"))
    for kind in ("Diffuse", "nor_gl", "Rough"):
        save(files[kind]["2k"]["jpg"], CACHE / "textures" / f"{name}_{kind}.jpg")
for name in MODELS:
    item = json.loads(get(f"https://api.polyhaven.com/files/{name}"))["blend"]["2k"]["blend"]
    save(item, CACHE / "models" / name / f"{name}.blend")
    for path, extra in item["include"].items():
        save(extra, CACHE / "models" / name / path)
