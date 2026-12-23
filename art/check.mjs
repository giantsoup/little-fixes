// Checks the packed cast against the game's own reader and lead list: node art/check.mjs [gadgets]
import { readFileSync, statSync } from "node:fs";
import { unpack } from "../src/detailed/mesh.ts";
import { leads } from "../src/cast.ts";

const spec = JSON.parse(readFileSync("src/detailed/cast.json", "utf8"));
const wanted = Object.keys(leads).filter(
  (n) => !["practice", "pair", "robot", "radio", "winch"].includes(n),
);
let all = 0,
  bad = 0;
const fail = (...why) => {
  bad++;
  console.log("  ✗", ...why);
};
for (const name of process.argv.length > 2 ? process.argv.slice(2) : wanted) {
  const s = spec[name];
  if (!s) {
    fail(name, "is not in cast.json");
    continue;
  }
  const file = (end) => `public/detailed/${name}${end}`;
  const meshes = await unpack(new Response(readFileSync(file(".mesh"))));
  const names = meshes.map((m) => m.name).sort();
  const expected = [
    name,
    ...s.lights.map((_, i) => "lens" + i),
    ...(s.moving ?? []).map((_, i) => "move" + i),
  ];
  if (names.includes("glass")) expected.push("glass");
  if (names.join() !== expected.sort().join()) fail(name, "has", names);
  const triangles = meshes.map((m) => {
    const { index, attributes: a } = m.geometry;
    if (index.array.some((i) => i >= a.position.count))
      fail(name, m.name, "has a stray index");
    if ((m.name === name || m.name.startsWith("move")) && !a.uv)
      fail(name, m.name, "has no UVs");
    return `${m.name} ${index.count / 3}`;
  });
  if (Object.keys(s.tail).join() !== leads[name].join())
    fail(name, "leads", Object.keys(s.tail), "want", leads[name]);
  const xs = Object.values(s.tail).map((t) => t[0]);
  if (xs.some((x, i) => i && x <= xs[i - 1])) fail(name, "leads cross");
  const bytes = [
    ".mesh",
    "-color.avif",
    "-orm.avif",
    "-normal.avif",
    "-ink.avif",
  ].map((end) => statSync(file(end)).size);
  const total = bytes.reduce((a, b) => a + b);
  all += total;
  if (total > 115_000) fail(name, "is over budget");
  console.log(
    name.padEnd(11),
    (total / 1000).toFixed(1).padStart(6),
    "KB ",
    bytes.map((b) => (b / 1000).toFixed(1).padStart(5)).join(" "),
    " ",
    triangles.join(", "),
  );
}
console.log("total", (all / 1000).toFixed(0), "KB");
process.exit(bad ? 1 : 0);
