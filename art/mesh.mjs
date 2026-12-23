// Simplifies the exported models and packs them for the game: node art/mesh.mjs [gadgets from cast.py]
// Quantized, delta-coded and gzipped, in a layout src/detailed/mesh.ts reads.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { MeshoptSimplifier, MeshoptEncoder } from "meshoptimizer";

await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const unused = new Set(["filament", "glass", "socket"]);

function read(file, skip = unused) {
  const data = readFileSync(file);
  const size = data.readUInt32LE(12);
  const doc = JSON.parse(data.subarray(20, 20 + size));
  const bin = data.subarray(28 + size);
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const values = (i) => {
    const a = doc.accessors[i],
      view = doc.bufferViews[a.bufferView];
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const Type = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[
      a.componentType
    ];
    const n = a.count * width[a.type];
    return Array.from(
      new Type(
        bin.buffer.slice(
          bin.byteOffset + start,
          bin.byteOffset + start + n * Type.BYTES_PER_ELEMENT,
        ),
      ),
    );
  };
  return doc.nodes
    .filter((n) => n.mesh !== undefined && !skip.has(n.name))
    .map((n) => {
      if (n.rotation || n.scale || n.matrix)
        throw Error(n.name + " has an unapplied transform");
      const { primitives } = doc.meshes[n.mesh];
      if (primitives.length !== 1)
        throw Error(n.name + " has several materials");
      const { attributes: at, indices } = primitives[0];
      return {
        name: n.name,
        origin: n.translation ?? [0, 0, 0],
        position: values(at.POSITION),
        normal: at.NORMAL === undefined ? [] : values(at.NORMAL),
        uv: at.TEXCOORD_0 === undefined ? [] : values(at.TEXCOORD_0),
        index: values(indices),
      };
    });
}

function octahedral(x, y, z) {
  const k = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z) || 1);
  x *= k;
  y *= k;
  if (z < 0)
    [x, y] = [
      (1 - Math.abs(y)) * (x < 0 ? -1 : 1),
      (1 - Math.abs(x)) * (y < 0 ? -1 : 1),
    ];
  return [x, y].map((v) => Math.round((v * 0.5 + 0.5) * 1023));
}

/**
 * Backs and undersides only ever cast shadows, so they lose most of their triangles first.
 * Their edge with the visible side stays put.
 */
function rough(index, place, error) {
  const seen = [],
    away = [];
  for (let i = 0; i < index.length; i += 3) {
    const tri = index.slice(i, i + 3);
    const [a, b, c] = tri.map((v) => place.subarray(v * 3, v * 3 + 3));
    const u = [0, 1, 2].map((k) => b[k] - a[k]),
      w = [0, 1, 2].map((k) => c[k] - a[k]);
    const n = [0, 1, 2].map(
      (k) => u[(k + 1) % 3] * w[(k + 2) % 3] - u[(k + 2) % 3] * w[(k + 1) % 3],
    );
    const size = Math.hypot(...n) || 1;
    const hidden =
      n[2] < -0.3 * size || (n[1] < -0.6 * size && n[2] < 0.25 * size);
    (hidden ? away : seen).push(...tri);
  }
  if (!away.length) return index;
  const [less] = MeshoptSimplifier.simplify(
    new Uint32Array(away),
    place,
    3,
    0,
    error,
    ["LockBorder", "Permissive"],
  );
  return [...seen, ...less];
}

/** `coarse` rounds normals to about a degree and UVs to half a texel, which gzips far better. */
function pack(
  mesh,
  { bits, error, normals, uvs, coarse = false, whole = false },
) {
  const snap = (v, step) => (coarse ? Math.round(v / step) * step : v);
  const min = [0, 1, 2].map((k) =>
      mesh.position.reduce(
        (m, v, i) => (i % 3 === k ? Math.min(m, v) : m),
        1e9,
      ),
    ),
    max = [0, 1, 2].map((k) =>
      mesh.position.reduce(
        (m, v, i) => (i % 3 === k ? Math.max(m, v) : m),
        -1e9,
      ),
    );
  const span = Math.max(...max.map((v, i) => v - min[i]));
  const steps = 2 ** bits - 1;
  // Weld on the quantized values, so the seams the exporter split can close.
  const seen = new Map(),
    rows = [];
  let index = mesh.index.map((v) => {
    const row = [0, 1, 2].map((k) =>
      Math.round(((mesh.position[v * 3 + k] - min[k]) / span) * steps),
    );
    if (normals)
      row.push(
        ...octahedral(...mesh.normal.slice(v * 3, v * 3 + 3)).map((n) =>
          snap(n, 16),
        ),
      );
    if (uvs)
      row.push(
        ...[0, 1].map((k) =>
          Math.min(
            8191,
            snap(
              Math.round(Math.min(1, Math.max(0, mesh.uv[v * 2 + k])) * 8191),
              5,
            ),
          ),
        ),
      );
    const key = row.join();
    if (!seen.has(key)) {
      seen.set(key, rows.length);
      rows.push({ row, v });
    }
    return seen.get(key);
  });
  const before = index.length / 3;
  const place = new Float32Array(rows.flatMap(({ row }) => row.slice(0, 3)));
  const extra = new Float32Array(
    rows.flatMap(({ v }) => [
      ...(normals ? mesh.normal.slice(v * 3, v * 3 + 3) : [0, 0, 0]),
      ...(uvs ? mesh.uv.slice(v * 2, v * 2 + 2) : [0, 0]),
    ]),
  );
  if (coarse && !whole) index = rough(index, place, error * 14);
  [index] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(index),
    place,
    3,
    extra,
    5,
    coarse ? [0.25, 0.25, 0.25, 0.5, 0.5] : [0.35, 0.35, 0.35, 1, 1],
    null,
    0,
    error,
    [],
  );
  const [remap, count] = MeshoptEncoder.reorderMesh(index, true, true);
  const ordered = [];
  remap.forEach((to, from) => {
    if (to !== 0xffffffff) ordered[to] = rows[from].row;
  });
  if (count > 65535)
    throw Error(mesh.name + " is too large for 16-bit indices");
  const words = [];
  for (let k = 0; k < ordered[0].length; k++) {
    let last = 0;
    for (const row of ordered) {
      const d = row[k] - last;
      last = row[k];
      words.push(d < 0 ? -2 * d - 1 : 2 * d);
    }
  }
  // Each index as its distance from the next unused vertex.
  let next = 0;
  for (const i of index) {
    words.push(next - i);
    if (i === next) next++;
  }
  console.log(mesh.name.padEnd(12), before, "→", index.length / 3, "triangles");
  return {
    head: {
      name: mesh.name,
      origin: mesh.origin.map((v, i) => +(v + min[i]).toFixed(5)),
      span: +span.toFixed(6),
      bits,
      normals: +normals,
      uvs: +uvs,
      vertices: count,
      indices: index.length,
    },
    words,
  };
}

function write(name, meshes, most = Infinity) {
  const head = Buffer.from(JSON.stringify(meshes.map((m) => m.head)));
  const words = meshes.flatMap((m) => m.words);
  // Low bytes, then high bytes: the high plane is nearly all zero.
  const out = Buffer.alloc(4 + head.length + words.length * 2);
  out.writeUInt32LE(head.length);
  head.copy(out, 4);
  words.forEach((v, i) => {
    out[4 + head.length + i] = v & 255;
    out[4 + head.length + words.length + i] = v >> 8;
  });
  const zipped = gzipSync(out, { level: 9 });
  writeFileSync(`public/detailed/${name}.mesh`, zipped);
  console.log(name, Math.round(zipped.length / 1024), "KB\n");
  return zipped.length <= most;
}

const E = Number(process.env.ERROR ?? 0.0009);
const names = process.argv.slice(2);
if (!names.length) {
  write(
    "props",
    read("art/out/props-raw.glb").map((m) =>
      pack(m, {
        bits: 12,
        // The robot's vent slats are finer than the rest.
        error: m.name === "robot" ? E / 3 : E,
        normals: true,
        uvs: m.uv.length > 0,
      }),
    ),
  );
  write(
    "room",
    read("art/out/room-raw.glb").map((m) =>
      // The walls take all their shading from the plates.
      pack(m, {
        bits: 14,
        error: E / 2.5,
        normals: false,
        uvs: m.name === "panes",
      }),
    ),
  );
}
const cast = names.length
  ? names
  : readdirSync("art/out")
      .map((f) => f.match(/^(\w+)-raw\.glb$/)?.[1])
      .filter((n) => n && n !== "props" && n !== "room");
for (const name of cast) {
  const file = `art/out/${name}-raw.glb`;
  if (!existsSync(file)) throw Error("Bake " + name + " first");
  const models = read(file, new Set());
  // Fine gadgets give up a little shape until the file is small enough.
  for (let error = E * 0.6; ; error *= 1.25) {
    const meshes = models.map((m) =>
      pack(m, {
        bits: 11,
        coarse: true,
        // A piece that turns shows its back as well.
        whole: m.name.startsWith("move"),
        error: /^(lens|glass)/.test(m.name) ? E * 2 : error,
        normals: true,
        uvs: m.uv.length > 0,
      }),
    );
    if (write(name, meshes, 51_000) || error > E * 6) break;
  }
}
