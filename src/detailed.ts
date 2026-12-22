import "./detailed.css";
import * as T from "three";
export {
  robot,
  radio,
  meter,
  breadboard,
  probe,
  shelf,
} from "./detailed-models";

// A small studio light map for reflections on curved metal and enamel.
export function studio() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const glow = ctx.createLinearGradient(0, 0, 0, 128);
  for (const [stop, color] of [
    [0, "#ffeec8"],
    [0.43, "#cab493"],
    [0.52, "#332620"],
    [0.77, "#967656"],
    [1, "#161415"],
  ] as const)
    glow.addColorStop(stop, color);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 128);
  for (const x of [8, 50, 130, 157, 185, 220]) {
    ctx.fillStyle = x === 220 ? "#bbdcff" : "#fff9e6";
    ctx.fillRect(x, 10, 12, 50);
  }
  const map = new T.CanvasTexture(canvas);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export async function prepare() {
  document.documentElement.style.setProperty(
    "--sketch",
    "url(" + import.meta.env.BASE_URL + "detailed/robot.svg)",
  );
  const texture = async (name: string) => {
    const img = new Image();
    img.src = import.meta.env.BASE_URL + "detailed/" + name + ".webp";
    try {
      await img.decode();
    } catch {
      throw Error(
        "Could not load the " +
          name +
          " texture. Check your connection or offline artwork.",
      );
    }
    document.documentElement.style.setProperty(
      "--" + name + "-image",
      'url("' + img.src + '")',
    );
  };
  await Promise.all([texture("mat"), texture("window")]);
}
