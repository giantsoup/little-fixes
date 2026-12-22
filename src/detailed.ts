import { media } from "./detailed/media";
import "./detailed.css";
import { load, type Progress } from "./detailed/assets";
import { stage, type OnPiece, type Stage } from "./detailed/stage";
import cast from "./detailed/cast.json";
export type { Stage };

/** Resolves once every texture and model is decoded, so the switch never shows a half-built room. */
export async function prepare(report: Progress) {
  for (const name of [
    ...["robot", "radio", ...Object.keys(cast)].map((n) => n + "-ink"),
    "title",
  ])
    document.documentElement.style.setProperty(
      "--" + (name === "title" ? "title-picture" : name),
      `url("${media(name + ".avif")}")`,
    );
  const assets = await load(report);
  return (onSettle: () => void, onPiece: OnPiece) =>
    stage(assets, onSettle, onPiece);
}
