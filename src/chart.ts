/** A strip-chart recorder that draws one voltage over time, with two markers to drag. */
export type Trace = {
  /** Seconds across the paper. */
  span: number;
  /** A dashed line worth watching for. */
  line?: { volts: number; label: string };
  /** Whether the paper keeps moving once it's full, or stops. */
  roll: boolean;
  /** For beats too quick to watch. The paper waits, and each look starts with a pulse. */
  steady?: boolean;
};
const wide = 240,
  top = 12,
  base = 104,
  left = 22;
const y = (v: number) =>
  base - (Math.max(0, Math.min(5, v)) / 5) * (base - top);

export function recorder(onMove: () => void) {
  const el = document.createElement("div");
  el.className = "chart";
  let trace: Trace = { span: 4, roll: true },
    samples: [number, number][] = [],
    rises: number[] = [],
    marks = [0.25, 0.75],
    held = false,
    grabbed = -1;
  const x = (t: number) =>
    left +
    Math.max(0, Math.min(1, (t - start()) / trace.span)) * (wide - left - 4);
  const now = () => samples.at(-1)?.[0] ?? 0;
  const start = () => {
    const from = trace.roll ? Math.max(0, now() - trace.span) : 0;
    return trace.steady
      ? (rises.filter((t) => t <= from).at(-1) ?? from)
      : from;
  };
  const time = (share: number) => start() + share * trace.span;
  function snap(share: number) {
    // The start of a flash is what a player is aiming for.
    const t = time(share),
      near = rises.reduce(
        (a, r) => (Math.abs(r - t) < Math.abs(a - t) ? r : a),
        Infinity,
      );
    return Math.abs(near - t) < trace.span * 0.04
      ? (near - start()) / trace.span
      : share;
  }
  const gap = () => Math.abs(marks[1] - marks[0]) * trace.span;
  function paint() {
    const from = start(),
      first = samples.findIndex(([t]) => t >= from);
    const d = samples
      .slice(Math.max(0, first - 1))
      .map(
        ([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`,
      )
      .join("");
    const grid = [0, 1, 2, 3, 4, 5]
      .map(
        (v) =>
          `<path d="M${left} ${y(v)}H${wide - 4}" stroke="#cfd3bf"/>` +
          (v % 5
            ? ""
            : `<text x="${left - 5}" y="${y(v) + 4}" text-anchor="end">${v}</text>`),
      )
      .join("");
    const { line } = trace;
    el.querySelector("svg")!.innerHTML =
      `<rect x="1" y="1" width="238" height="124" rx="8" fill="#fbf8ea" stroke="#d3d6c2"/>${grid}` +
      (line
        ? `<path d="M${left} ${y(line.volts)}H${wide - 4}" stroke="#b7502c" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${wide - 7}" y="${y(line.volts) + 13}" text-anchor="end" fill="#a1411f">${line.label}</text>`
        : "") +
      `<path data-trace d="${d}" fill="none" stroke="#17745f" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<text x="${left}" y="119">0 s</text><text x="${wide - 6}" y="119" text-anchor="end">${trace.span} s</text>` +
      (trace.roll && !trace.steady
        ? marks
            .map((m, i) => {
              const at = left + m * (wide - left - 4);
              return `<path d="M${at} ${top - 4}V${base}" stroke="#235b78" stroke-width="2"/><circle data-mark="${"AB"[i]}" cx="${at}" cy="${top}" r="8" fill="#235b78"/><text x="${at}" y="${top + 4}" text-anchor="middle" style="fill:#fff">${"AB"[i]}</text>`;
            })
            .join("")
        : "");
  }
  el.innerHTML =
    '<svg viewBox="0 0 240 126" role="img" aria-label="Voltage over time" font-family="Space Mono" font-size="11" fill="#50625e"></svg>';
  const share = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(
        1,
        (((e.clientX - r.left) / r.width) * wide - left) / (wide - left - 4),
      ),
    );
  };
  el.addEventListener("pointerdown", (e) => {
    if (!trace.roll || trace.steady) return;
    held = true;
    const at = share(e);
    grabbed = Math.abs(at - marks[0]) <= Math.abs(at - marks[1]) ? 0 : 1;
    el.setPointerCapture(e.pointerId);
    marks[grabbed] = snap(at);
    paint();
    onMove();
  });
  el.addEventListener("pointermove", (e) => {
    if (grabbed < 0) return;
    marks[grabbed] = snap(share(e));
    paint();
    onMove();
  });
  for (const end of ["pointerup", "pointercancel"])
    el.addEventListener(end, () => (grabbed = -1));
  return {
    el,
    gap,
    paint,
    get held() {
      return held;
    },
    /** What's wrong with the markers. Empty when they sit on two flashes in a row. */
    stray() {
      if (rises.length < 2) return "The chart needs two flashes to compare.";
      const [a, z] = marks.map(time).sort((a, z) => a - z);
      const on = (t: number) =>
        rises.some((r) => Math.abs(r - t) < trace.span * 0.005);
      if (!on(a) || !on(z) || z - a < 0.03)
        return "Drag A and B to the start of two flashes first.";
      const between = rises.filter((r) => r > a + 0.03 && r < z - 0.03).length;
      return between
        ? "There’s another flash between A and B. Put them on two in a row."
        : "";
    },
    /** Freezes the paper so the markers can be lined up. */
    hold(on: boolean) {
      held = on;
      if (on) return;
      samples = [];
      rises = [];
    },
    reset(next: Trace) {
      trace = next;
      samples = [];
      rises = [];
      held = false;
      paint();
    },
    add(t: number, v: number) {
      if (held || (!trace.roll && t > trace.span)) return;
      if (samples.length && v > 2.5 && samples.at(-1)![1] <= 2.5) rises.push(t);
      // A level that hasn't moved only needs its two ends.
      const [a, z] = samples.slice(-2);
      if (z && Math.abs(v - z[1]) < 1e-3 && Math.abs(v - a[1]) < 1e-3) z[0] = t;
      else samples.push([t, v]);
      const oldest = t - trace.span * (trace.steady ? 2 : 1);
      while (trace.roll && samples[1]?.[0] < oldest) samples.shift();
      rises = rises.filter((r) => r >= oldest);
    },
  };
}
