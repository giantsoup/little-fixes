import type { XY } from "./game";

type Box = { x: number; y: number; w: number; h: number };
export type Feed = {
  id: "+" | "-";
  /** A start, then three cubic curves: up, across the mat and down to the terminal. */
  points: XY[];
};
/**
 * The supply's two cables, in screen pixels. Red carries current out to +5 V.
 * Black brings it back from 0 V. Red passes behind whatever is being repaired.
 */
export function feeds(
  supply: Box,
  ends: Record<"+" | "-", XY>,
  gadget: Box,
  space: Box,
): Feed[] {
  if (!supply.w) return [];
  const roof = Math.min(ends["+"].y, ends["-"].y) - 24,
    port = (share: number) => ({
      x: supply.x,
      y: supply.y + supply.h * share,
    }),
    ceiling = space.y + 12,
    home = Math.max(ceiling + 16, Math.min(port(0.7).y, roof)),
    out = Math.max(
      ceiling,
      Math.min(
        port(0.3).y,
        home - 16,
        gadget.w ? gadget.y + gadget.h * 0.62 : roof,
      ),
    );
  return (["+", "-"] as const).flatMap((id): Feed[] => {
    const end = ends[id],
      a = port(id === "+" ? 0.3 : 0.7),
      run = id === "+" ? out : home;
    // Only route cables when there is room between the supply and terminals.
    if (
      end.x < space.x ||
      end.x > a.x - 24 ||
      end.y < run ||
      end.y > space.y + space.h
    )
      return [];
    const r = Math.min(46, (a.x - end.x) / 2),
      // Both cables change height before 0 V, so red stays clear above black.
      level = Math.max(end.x + r, Math.min(ends["-"].x + 24, a.x - 24)),
      d = (a.x - level) * 0.5,
      along = (x: number) => ({ x, y: run });
    return [
      {
        id,
        points: [
          a,
          { x: a.x - d, y: a.y },
          along(level + d),
          along(level),
          along((2 * level + end.x + r) / 3),
          along((level + 2 * (end.x + r)) / 3),
          along(end.x + r),
          along(end.x + r * 0.2),
          { x: end.x, y: run + (end.y - run) * 0.3 },
          end,
        ],
      },
    ];
  });
}
