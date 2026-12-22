import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const base = import.meta.env.BASE_URL + "detailed/";
const atlasOf = (name: string) =>
  name === "robot" || name === "radio" ? name : "kit";
const missing = (name: string) =>
  Error(
    "Could not load the " +
      name +
      " texture. Check your connection or offline artwork.",
  );

async function picture(name: string, color = true) {
  const img = new Image();
  img.src = base + name + ".webp";
  try {
    await img.decode();
  } catch {
    throw missing(name);
  }
  const map = new T.Texture(img);
  map.flipY = false;
  if (color) map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

export async function load() {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const model = (name: string) =>
    gltf.loadAsync(base + name + ".glb").catch(() => {
      throw missing(name);
    });
  const [room, props, around, seated, above, outside, ...skins] =
    await Promise.all([
      model("room"),
      model("props"),
      new HDRLoader().loadAsync(base + "around.hdr").catch(() => {
        throw missing("reflection");
      }),
      picture("shop"),
      picture("bench"),
      picture("outside"),
      ...["robot", "radio", "kit"].flatMap((n) => [
        picture(n + "-color"),
        picture(n + "-orm", false),
        picture(n + "-normal", false),
      ]),
    ]);
  around.mapping = T.EquirectangularReflectionMapping;
  // Projected plates are sampled with y up.
  for (const map of [seated, above, outside]) {
    map.flipY = true;
    map.needsUpdate = true;
  }
  const finish: Record<string, T.Material> = {};
  ["robot", "radio", "kit"].forEach((name, i) => {
    const [map, orm, normalMap] = skins.slice(i * 3, i * 3 + 3);
    orm.channel = 0;
    finish[name] = new T.MeshStandardMaterial({
      map,
      normalMap,
      aoMap: orm,
      roughnessMap: orm,
      metalnessMap: orm,
      metalness: 1,
      roughness: 1,
    });
  });
  const parts = new Map<string, T.Mesh>();
  props.scene.updateMatrixWorld(true);
  props.scene.traverse((o) => {
    if (o instanceof T.Mesh) parts.set(o.name || o.parent!.name, o);
  });
  const rooms: T.Mesh[] = [];
  room.scene.updateMatrixWorld(true);
  room.scene.traverse((o) => {
    if (o instanceof T.Mesh) rooms.push(o);
  });
  for (const m of rooms) {
    // Quantized positions carry their scale on the node.
    m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
  }
  return {
    around,
    seated,
    above,
    outside,
    room: rooms,
    prop(name: string, material?: T.Material) {
      const source = parts.get(name);
      if (!source) throw Error("Missing model " + name);
      const inner = new T.Mesh(
        source.geometry,
        material ?? finish[atlasOf(name)],
      );
      source.matrixWorld.decompose(
        inner.position,
        inner.quaternion,
        inner.scale,
      );
      inner.castShadow = inner.receiveShadow = true;
      const g = new T.Group();
      g.add(inner);
      return g;
    },
    dispose() {
      for (const t of [around, seated, above, outside, ...skins]) t.dispose();
      for (const m of Object.values(finish)) m.dispose();
    },
  };
}
export type Assets = Awaited<ReturnType<typeof load>>;
