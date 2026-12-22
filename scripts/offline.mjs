import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rename,
  writeFile,
} from "node:fs/promises";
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
// Vite hashes imports. The optional models, textures and music are loaded by name.
const media = {};
for (const name of (await readdir("dist/detailed")).sort()) {
  if (name.startsWith(".")) continue;
  const file = join("dist/detailed", name);
  const data = await readFile(file);
  if (!data.length) throw Error(name + " is empty. Pack the artwork again.");
  const id = digest(data).slice(0, 16);
  await mkdir(join("dist/detailed", id), { recursive: true });
  await rename(file, join("dist/detailed", id, name));
  // The size lets the page show honest loading progress.
  media[name] = [id, data.length];
}
const all = [];
async function visit(directory) {
  for (const entry of await readdir(join("dist", directory), {
    withFileTypes: true,
  })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await visit(path);
    else if (
      entry.isFile() &&
      !entry.name.startsWith(".") &&
      path !== "index.html" &&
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
await visit("");
// Stamp the same ID into the running page and the online inventory. Compute
// it before stamping so the page never needs to contain its own digest.
const template = await readFile("dist/index.html", "utf8");
const build = digest(
  template + JSON.stringify(all.map((f) => [f.path, f.hash]).sort()),
).slice(0, 12);
const html = template
  .replace(
    "</head>",
    `<meta name="lf-build" content="${build}"><script type="application/json" id="lf-media">${JSON.stringify(media)}</script></head>`,
  )
  .replace(
    /href="(\.\/(?:icons\/[^"]+|manifest.webmanifest))"/g,
    `href="$1?v=${build}"`,
  );
for (const path of ["index.html", "start.html", "rain.html", "resistor.html"]) {
  await writeFile(join("dist", path), html);
  all.push({ path, size: Buffer.byteLength(html), hash: digest(html) });
}
// Network-only entry point for devices still running the original cache-first worker.
await copyFile("dist/index.html", "dist/latest.html");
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
await writeFile("dist/offline.json", JSON.stringify({ build, version, files }));
console.log(
  "Build",
  build,
  "· Offline inventory",
  version.slice(0, 12),
  files.length,
  "files,",
  files.reduce((n, f) => n + f.size, 0),
  "bytes",
);
