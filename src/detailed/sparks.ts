export type Trail = { x: number; y: number }[];
const lap = 1 / 0.075;

/** Current along the first lesson's wires at rest. The compositor moves it, so nothing is redrawn. */
export function sparks(front: HTMLCanvasElement, count: number) {
  const box = document.createElement("div");
  box.id = "sparks";
  box.setAttribute("aria-hidden", "true");
  front.after(box);
  let runs: Animation[] = [];
  /** Fraction of a lap already covered by each spark, matching lamp.ts. */
  const lead = (i: number) => (i >> 1) / (count >> 1);
  function hide() {
    // Hand the clock back, so the drawn sparks carry on from the same place.
    const now = runs[0]?.currentTime;
    for (const run of runs) run.cancel();
    runs = [];
    box.replaceChildren();
    return typeof now === "number" ? now / 1000 : undefined;
  }
  return {
    get running() {
      return runs.length > 0;
    },
    show(trails: Trail[], size: number, top: number, clock: number) {
      hide();
      box.style.top = top + "px";
      runs = Array.from({ length: count }, (_, i) => {
        const dot = document.createElement("i");
        dot.style.width = dot.style.height = size + "px";
        dot.style.margin = -size / 2 + "px";
        box.append(dot);
        const run = dot.animate(
          trails[i % 2].map(({ x, y }) => ({
            transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`,
          })),
          { duration: lap * 1000, iterations: Infinity },
        );
        run.currentTime = (clock + lead(i) * lap) * 1000;
        return run;
      });
    },
    hide,
    dispose() {
      hide();
      box.remove();
    },
  };
}
