import { media } from "./detailed/media";
import "./detailed.css";
import { load, type Progress } from "./detailed/assets";
import { stage, type Stage } from "./detailed/stage";
export type { Stage };

/** Resolves once every texture and model is decoded, so the switch never shows a half-built room. */
export async function prepare(report: Progress) {
  for (const name of ["robot-ink", "radio-ink", "title"])
    document.documentElement.style.setProperty(
      "--" + (name === "title" ? "title-picture" : name),
      `url("${media(name + ".avif")}")`,
    );
  const assets = await load(report);
  return (onSettle: () => void) => stage(assets, onSettle);
}
