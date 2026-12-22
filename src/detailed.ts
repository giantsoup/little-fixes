import { media } from "./detailed/media";
import "./detailed.css";
import { load } from "./detailed/assets";
import { stage, type Stage } from "./detailed/stage";
export type { Stage };

/** Resolves once every texture and model is decoded, so the switch never shows a half-built room. */
export async function prepare() {
  for (const name of ["robot-ink", "radio-ink", "title"])
    document.documentElement.style.setProperty(
      "--" + (name === "title" ? "title-picture" : name),
      `url("${media(name + ".webp")}")`,
    );
  const assets = await load();
  return (onSettle: () => void) => stage(assets, onSettle);
}
