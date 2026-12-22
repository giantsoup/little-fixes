"""Trim the interface fonts to the characters the game writes."""

import re
import subprocess
import sys

from pathlib import Path

ROOT = Path(__file__).parent.parent
seen = set(map(chr, range(0x20, 0x7F))) | set("‘’“”–—…·×−≈→←↑↓✓°µΩ±÷")
for f in [ROOT / "index.html", *ROOT.glob("src/**/*.ts"), *ROOT.glob("src/*.css")]:
    text = f.read_text()
    seen |= {c for c in text if ord(c) > 0x7E}
    seen |= {chr(int(c, 16)) for c in re.findall(r"\\u([0-9a-f]{4})", text)}
    seen |= {chr(int(c)) for c in re.findall(r"&#(\d+);", text)}
(ROOT / "src/fonts").mkdir(exist_ok=True)
for name, source in {
    "dm-sans": "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
    "space-mono": "@fontsource/space-mono/files/space-mono-latin-700-normal.woff2",
    "zilla-slab": "@fontsource/zilla-slab/files/zilla-slab-latin-700-normal.woff2",
}.items():
    out = ROOT / f"src/fonts/{name}.woff2"
    subprocess.run(
        [sys.executable, "-m", "fontTools.subset", ROOT / "node_modules" / source, "--text=" + "".join(sorted(seen)),
         "--layout-features=kern,liga,mark,mkmk,ccmp,locl", "--flavor=woff2", f"--output-file={out}"],
        check=True,
    )
    print(name, out.stat().st_size // 1024, "KB")
