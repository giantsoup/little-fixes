import { createHash } from "node:crypto";
import { copyFile, readdir, readFile, writeFile } from "node:fs/promises";
import { join, posix } from "node:path";
import { parseSync } from "vite";

const isDetailed = (path) => /^(detailed\/|assets\/detailed-)/.test(path);
const imports = new Map();
function dependencies(path, bytes) {
  const source = bytes.toString();
  const { staticImports, staticExports, dynamicImports } = parseSync(
    path,
    source,
  ).module;
  const targets = [
    ...staticImports.map((item) => item.moduleRequest.value),
    ...staticExports.flatMap((item) =>
      item.entries.map((entry) => entry.moduleRequest?.value),
    ),
    ...dynamicImports.map(({ moduleRequest: { start, end } }) =>
      source.slice(start + 1, end - 1),
    ),
  ];
  imports.set(
    path,
    targets
      .filter((target) => target?.startsWith("."))
      .map((target) => posix.join(posix.dirname(path), target)),
  );
}

const digest = (data) => createHash("sha256").update(data).digest("hex");
const all = [];
async function visit(directory) {
  for (const entry of await readdir(join("dist", directory), {
    withFileTypes: true,
  })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await visit(path);
    else if (
      entry.isFile() &&
      path !== "offline.json" &&
      path !== "detailed.json" &&
      !path.endsWith(".map")
    ) {
      const bytes = await readFile(join("dist", path));
      if (path.endsWith(".js")) dependencies(path, bytes);
      all.push({
        path: path.split(/[\\/]/).map(encodeURIComponent).join("/"),
        size: bytes.length,
        hash: digest(bytes),
      });
    }
  }
}
await copyFile("dist/index.html", "dist/start.html");
await copyFile("dist/index.html", "dist/rain.html");
await copyFile("dist/index.html", "dist/resistor.html");
await visit("");
// Shared chunks must stay in core even when the artwork also imports them.
function reachable(entries, skipDetailed) {
  const seen = new Set(entries);
  for (const path of seen) {
    for (const target of imports.get(path) ?? []) {
      if (!skipDetailed || !isDetailed(target)) seen.add(target);
    }
  }
  return seen;
}
const optional = reachable(all.map((f) => f.path).filter(isDetailed), false);
const shared = reachable(
  [...imports.keys()].filter(
    (path) => !optional.has(path) || /^assets\/index-.*\.js$/.test(path),
  ),
  true,
);
const files = [];
const detailed = [];
for (const file of all) {
  (optional.has(file.path) && !shared.has(file.path) ? detailed : files).push(
    file,
  );
}
detailed.sort((a, b) => (a.path < b.path ? -1 : 1));
const manifest = Buffer.from(JSON.stringify(detailed));
await writeFile("dist/detailed.json", manifest);
files.push({
  path: "detailed.json",
  size: manifest.length,
  hash: digest(manifest),
});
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
