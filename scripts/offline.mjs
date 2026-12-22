import { createHash } from "node:crypto";
import { copyFile, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const digest = (data) => createHash("sha256").update(data).digest("hex");
const files = [];
async function visit(directory) {
  for (const entry of await readdir(join("dist", directory), {
    withFileTypes: true,
  })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await visit(path);
    else if (
      entry.isFile() &&
      path !== "offline.json" &&
      !path.endsWith(".map")
    ) {
      const bytes = await readFile(join("dist", path));
      files.push({
        path: path.split(/[\\/]/).map(encodeURIComponent).join("/"),
        size: bytes.length,
        hash: digest(bytes),
      });
    }
  }
}
await copyFile("dist/index.html", "dist/start.html");
await copyFile("dist/index.html", "dist/resistor.html");
await visit("");
files.sort((a, b) => (a.path < b.path ? -1 : 1));
for (const required of ["index.html", "manifest.webmanifest", "sw.js"]) {
  if (!files.some((file) => file.path === required))
    throw new Error("Missing " + required);
}
const version = digest(JSON.stringify(files));
await writeFile("dist/offline.json", JSON.stringify({ version, files }));
console.log(
  "Offline inventory",
  version.slice(0, 12),
  files.length,
  "files,",
  files.reduce((n, f) => n + f.size, 0),
  "bytes",
);
