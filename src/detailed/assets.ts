import * as T from "three";
import { media, sizeOf } from "./media";
import { unpack } from "./mesh";

const atlasOf = (name: string) =>
  name === "robot" || name === "radio" ? name : "kit";

/** Reports the share of the artwork that has arrived, from 0 to 1. */
export type Progress = (share: number) => void;
/** The compressed 3D engine, which has already arrived when the artwork starts. */
const engine = 160_000;
function meter(report: Progress, already = 0) {
  let wanted = already,
    got = already;
  return {
    /** Counts a file's bytes on their way through. Every file starts before the first byte lands. */
    count(file: string, res: Response) {
      return new Response(
        res.body!.pipeThrough(
          new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>(
            {
              transform(chunk, out) {
                got += chunk.length;
                if (sizeOf(file)) report(Math.min(1, got / wanted));
                out.enqueue(chunk);
              },
            },
          ),
        ),
        { headers: res.headers },
      );
    },
    expect(file: string) {
      wanted += sizeOf(file);
    },
  };
}
let tally: ReturnType<typeof meter> | undefined;

async function get<R>(
  file: string,
  what: string,
  read: (res: Response) => Promise<R>,
) {
  const counted = tally;
  counted?.expect(file);
  try {
    const res = await fetch(media(file));
    if (!res.ok) throw Error(String(res.status));
    return await read(counted ? counted.count(file, res) : res);
  } catch {
    throw Error(
      "Could not load the " +
        what +
        " texture. Check your connection or offline artwork.",
    );
  }
}
/** Decoded away from the main thread, and dropped as soon as the GPU has its copy. */
const bitmap = (name: string, what = name) =>
  get(name + ".avif", what, async (res) =>
    createImageBitmap(await res.blob(), {
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    }),
  );
async function picture(name: string, color = true) {
  const image = await bitmap(name),
    map = new T.Texture(image);
  map.flipY = false;
  if (color) map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  map.onUpdate = () => {
    image.close();
    map.onUpdate = null;
  };
  map.needsUpdate = true;
  return map;
}
/** The room's reflections are stored as log2 light. See art/pack.py. */
async function reflections() {
  const image = await bitmap("around", "reflection"),
    { width, height } = image;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  image.close();
  const { data } = ctx.getImageData(0, 0, width, height);
  const half = Uint16Array.from({ length: 256 }, (_, i) =>
    T.DataUtils.toHalfFloat(2 ** ((i / 255) * 18 - 10)),
  );
  const light = new Uint16Array(data.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width * 4; x++)
      // Equirectangular maps are sampled with y up.
      light[(height - 1 - y) * width * 4 + x] = half[data[y * width * 4 + x]];
  const map = new T.DataTexture(
    light,
    width,
    height,
    T.RGBAFormat,
    T.HalfFloatType,
  );
  map.mapping = T.EquirectangularReflectionMapping;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const surface = ([map, orm, normalMap]: T.Texture[]) =>
  new T.MeshStandardMaterial({
    map,
    normalMap,
    aoMap: orm,
    roughnessMap: orm,
    metalnessMap: orm,
    metalness: 1,
    roughness: 1,
  });
const skin = (n: string) => [
  picture(n + "-color"),
  picture(n + "-orm", false),
  picture(n + "-normal", false),
];
const place = (
  { geometry, origin, scale }: Awaited<ReturnType<typeof unpack>>[number],
  material?: T.Material,
) => {
  const m = new T.Mesh(geometry, material);
  m.position.copy(origin);
  m.scale.setScalar(scale);
  return m;
};
let loading = 0;
/** One gadget's own artwork, fetched the first time it's needed. */
export async function piece(name: string, report: Progress) {
  if (!loading++) tally = meter(report);
  try {
    const [meshes, ...skins] = await Promise.all([
      get(name + ".mesh", name, unpack),
      ...skin(name),
    ]);
    const finish = surface(skins);
    return {
      /** A named mesh, or nothing when this gadget doesn't have it. */
      mesh(part: string, material: T.Material = finish) {
        const source = meshes.find((m) => m.name === part);
        if (!source) return;
        const m = place(source, material);
        m.castShadow = m.receiveShadow = material === finish;
        return m;
      },
      dispose() {
        for (const t of skins) t.dispose();
        finish.dispose();
      },
    };
  } finally {
    if (!--loading) tally = undefined;
  }
}
export type Piece = Awaited<ReturnType<typeof piece>>;
export async function load(report: Progress) {
  tally = meter(report, engine);
  const model = (name: string) => get(name + ".mesh", name, unpack);
  const [room, props, around, seated, above, outside, ...skins] =
    await Promise.all([
      model("room"),
      model("props"),
      reflections(),
      picture("shop"),
      picture("bench"),
      bitmap("outside"),
      ...["robot", "radio", "kit"].flatMap(skin),
    ]);
  const finish: Record<string, T.Material> = {};
  ["robot", "radio", "kit"].forEach((name, i) => {
    finish[name] = surface(skins.slice(i * 3, i * 3 + 3));
  });
  const parts = new Map(props.map((p) => [p.name, p]));
  return {
    around,
    seated,
    above,
    outside,
    room: room.map((r) => Object.assign(place(r), { name: r.name })),
    prop(name: string, material?: T.Material) {
      const source = parts.get(name);
      if (!source) throw Error("Missing model " + name);
      const inner = place(source, material ?? finish[atlasOf(name)]);
      inner.castShadow = inner.receiveShadow = true;
      const g = new T.Group();
      g.add(inner);
      return g;
    },
    dispose() {
      outside.close();
      for (const t of [around, seated, above, ...skins]) t.dispose();
      for (const m of Object.values(finish)) m.dispose();
    },
  };
}
export type Assets = Awaited<ReturnType<typeof load>>;
