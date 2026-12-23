import type { Kind } from "./cast";
import type { Fixture } from "./jobs";

// Schematics share one small kit. Supplies run along the top and 0 V along the bottom.
const line = (d: string) => `<path d="${d}"/>`;
const text = (x: number, y: number, s: string, anchor = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
const dot = (x: number, y: number) =>
  `<circle cx="${x}" cy="${y}" r="3" fill="#244443"/>`;
/** A two-legged part standing upright, 50 tall from its top leg. */
const upright = (x: number, y: number, body: string, label: string, side = 1) =>
  `<g transform="translate(${x},${y + 25})">${body}</g>` +
  text(x + 16 * side, y + 29, label, side > 0 ? "start" : "end");
const R = (x: number, y: number, label: string, side = 1) =>
  upright(x, y, line("M0-25v6l-7 4 14 7-14 7 14 7-7 4v15"), label, side);
const flashes = '<path d="M13 -4l7 -6m-5 0h5v5M13 6l7 -6m-5 0h5v5"/>';
const arrow = (fill: string) =>
  `<path d="M0-25v16m0 18v16M-10 9h20"/><path d="M-10-9h20L0 9z" fill="${fill}"/>`;
const D = (x: number, y: number, label: string) =>
  upright(x, y, arrow("#244443"), label);
const led = (x: number, y: number, label: string, fill = "#e86e42") =>
  upright(x, y, arrow(fill) + flashes, "", 1) +
  text(x + 26, y + 29, label, "start");
const C = (x: number, y: number, label: string) =>
  upright(x, y, line("M0-25v21M-12-4h24M-12 4h24M0 4v21"), label);
const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  fill = "#fffaf0",
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${fill}"/>` +
  text(x + w / 2, y + h / 2 + 4, label);
const gnd = (x: number, y: number) =>
  line(`M${x} ${y}v7m-10 0h20m-16 4h12m-8 4h4`);
const plus = (x: number, y: number) =>
  line(`M${x} ${y}v-8`) +
  `<circle cx="${x}" cy="${y - 10}" r="3" fill="#ff7143"/>` +
  text(x, y - 17, "5 V");
/** Gates point right. Inputs enter at −6 and +6 from the middle. */
const and = (x: number, y: number) =>
  `<path d="M${x} ${y - 16}h14a16 16 0 0 1 0 32h-14z" fill="#fffaf0"/>`;
const nor = (x: number, y: number) =>
  `<path d="M${x} ${y - 16}h8q16 3 22 16q-6 13 -22 16h-8q8-16 0-32z" fill="#fffaf0"/><circle cx="${x + 34}" cy="${y}" r="3.5" fill="#fffaf0"/>`;

const motor = (x: number, y: number, label = "Motor") =>
  upright(
    x,
    y,
    line("M0-25v11M0 14v11") +
      '<circle r="14" fill="#fffaf0"/>' +
      text(0, 4, "M"),
    label,
  );
/** A diode whose stripe faces up, to the supply. */
const guard = (x: number, y: number, label: string, side = 1) =>
  upright(
    x,
    y,
    `<g transform="rotate(180)">${arrow("#244443")}</g>`,
    label,
    side,
  );
/** 50 tall, with its base reaching 40 to one side. A PNP's emitter is at the top. */
const transistor = (x: number, y: number, side = -1, pnp = false) => {
  const bar = x + side * 24;
  return (
    line(
      `M${x} ${y - 25}v9L${bar} ${y - 6}M${bar} ${y - 18}v36M${bar} ${y + 6}L${x} ${y + 16}v9M${bar} ${y}h${side * 16}`,
    ) +
    (pnp
      ? `<path d="M${bar} ${y - 6}l${-side * 11} 1 ${side * 4} -9z" fill="#244443"/>`
      : `<path d="M${x} ${y + 16}l${side * 11} -1 ${-side * 4} -9z" fill="#244443"/>`)
  );
};
/** A resistor lying down, 50 wide from its left leg. */
const flat = (x: number, y: number, label: string) =>
  `<g transform="translate(${x + 25},${y}) rotate(-90)">${line("M0-25v6l-7 4 14 7-14 7 14 7-7 4v15")}</g>` +
  text(x + 25, y - 13, label);

type Drawing = [height: number, label: string, art: string];
const drawings: Partial<Record<Kind, Drawing>> = {
  owl: [
    178,
    "Two branches side by side. Each has its own resistor and LED between 5 volts and 0 volts.",
    plus(122, 32) +
      line("M62 32H182") +
      R(62, 32, "R ?") +
      led(62, 82, "Amber", "#eb9d2c") +
      R(182, 32, "R ?") +
      led(182, 82, "Blue", "#3f8fdc") +
      line("M62 132v8M182 132v8M62 140H182") +
      dot(122, 32) +
      dot(122, 140) +
      gnd(122, 140),
  ],
  lantern: [
    172,
    "5 volts, a 680 ohm resistor and the lamp in one loop, and nothing else.",
    plus(100, 32) +
      R(100, 32, "680 Ω") +
      led(100, 82, "Lamp", "#eb9d2c") +
      gnd(100, 132),
  ],
  music: [
    172,
    "Two unknown resistors in series from 5 volts to 0 volts. The music box connects beside the lower one.",
    plus(76, 32) +
      R(76, 32, "R ?", -1) +
      R(76, 82, "R ?", -1) +
      line("M76 82H138V88M138 126V132H76") +
      dot(76, 82) +
      dot(76, 132) +
      box(98, 88, 80, 38, "Music box") +
      text(184, 111, "10 kΩ", "start") +
      gnd(76, 132),
  ],
  torch: [
    222,
    "5 volts through a resistor, the lamp and a diode in one loop.",
    plus(100, 32) +
      R(100, 32, "R ?") +
      led(100, 82, "Lamp", "#eb9d2c") +
      D(100, 132, "Diode") +
      gnd(100, 182),
  ],
  badge: [
    172,
    "5 volts give or take a quarter volt, one resistor give or take 5 percent, and an LED.",
    plus(100, 32) +
      text(120, 16, "± 0.25 V", "start") +
      R(100, 32, "R ? ± 5%") +
      led(100, 82, "LED") +
      gnd(100, 132),
  ],
  moth: [
    172,
    "A resistor from 5 volts to the moth’s input, and the light sensor from there to 0 volts.",
    plus(76, 32) +
      R(76, 32, "R ?") +
      R(76, 82, "Sensor") +
      line("M76 82H146") +
      dot(76, 82) +
      box(146, 68, 76, 28, "Moth in") +
      gnd(76, 132),
  ],
  clock: [
    188,
    "The lamp hangs from 5 volts to the transistor’s collector. The chime signal reaches the base through a resistor. The emitter goes to 0 volts.",
    plus(170, 32) +
      R(170, 32, "Lamp") +
      line(
        "M170 82v16l-24 10M146 94v34M146 114l24 14v18M146 111H128M78 111H62",
      ) +
      '<path d="M170 128l-10 -1 5 -8z" fill="#244443"/>' +
      '<g transform="translate(103,111) rotate(-90)">' +
      line("M0-25v6l-7 4 14 7-14 7 14 7-7 4v15") +
      "</g>" +
      text(103, 94, "R ?") +
      box(8, 97, 54, 28, "Chime") +
      text(178, 116, "Transistor", "start").replace(
        'text-anchor="start"',
        'text-anchor="start" font-size="10"',
      ) +
      gnd(170, 146),
  ],
  alarm: [
    176,
    "The Start button feeds a resistor. A capacitor goes from its far end to 0 volts. The clock watches the point between them.",
    box(46, 10, 60, 26, "Start") +
      R(76, 36, "R ?") +
      C(76, 86, "C ?") +
      line("M76 86H146") +
      dot(76, 86) +
      box(146, 72, 60, 28, "Wake") +
      gnd(76, 136),
  ],
  lighthouse: [
    232,
    "A 555 timer. 10 kilohms from 5 volts to pin 7, an unknown resistor from pin 7 to pins 2 and 6, and 10 microfarads to 0 volts. Pin 3 drives the lamp through 680 ohms.",
    plus(52, 32) +
      line("M52 32H142V52M164 52V32H142") +
      dot(52, 32) +
      dot(142, 32) +
      R(52, 32, "10 kΩ", -1).replace('x="36"', 'x="43"') +
      R(52, 82, "R ?", -1) +
      C(52, 138, "10 µF") +
      line(
        "M52 82H122M52 132v6M52 132H108M108 112V146M108 112H122M108 146H122",
      ) +
      dot(52, 82) +
      dot(52, 132) +
      dot(108, 132) +
      gnd(52, 188) +
      box(122, 52, 54, 110, "555") +
      text(142, 66, "8") +
      text(164, 66, "4") +
      text(130, 86, "7") +
      text(130, 116, "6") +
      text(130, 150, "2") +
      text(149, 157, "1") +
      text(168, 100, "3") +
      gnd(149, 162) +
      line("M176 96H214V106") +
      R(214, 106, "680", -1).replace('x="198"', 'x="205"') +
      upright(214, 156, arrow("#eb9d2c"), "") +
      gnd(214, 206),
  ],
  jar: [
    168,
    "Two keys feed an AND gate. Each input also has a 10 kilohm resistor down to 0 volts. The gate drives the lock.",
    box(6, 20, 50, 26, "Key A") +
      box(6, 62, 50, 26, "Key B") +
      line("M56 33H120V48H150M56 75H94M94 75H120V60H150M184 54H194") +
      and(150, 54) +
      box(194, 40, 44, 28, "Lock") +
      dot(120, 33) +
      dot(94, 75) +
      line("M120 33") +
      R(94, 75, "10 kΩ") +
      gnd(94, 125) +
      line("M120 33H138V16") +
      text(144, 14, "10 kΩ to 0 V", "start"),
  ],
  doorbell: [
    184,
    "Two NOR gates. The bell and clear buttons each feed one gate, and each gate’s output feeds the other gate. The output of the gate with Clear is the light.",
    box(6, 24, 46, 26, "Clear") +
      box(6, 118, 46, 26, "Bell") +
      line(
        "M52 37H106M52 131H106M144 43H168V72L82 100V119H106M144 125H168V98L82 70V49H106M168 43H188M168 125H188",
      ) +
      nor(102, 43) +
      nor(102, 125) +
      dot(168, 43) +
      dot(168, 125) +
      box(188, 29, 50, 28, "Light") +
      line("M66 37V12M66 131V156") +
      dot(66, 37) +
      dot(66, 131) +
      text(74, 14, "10 kΩ to 0 V", "start") +
      text(74, 170, "10 kΩ to 0 V", "start"),
  ],
  jukebox: [
    132,
    "The coin and a once-a-second 555 timer feed an AND gate. Its output lights the LED through 680 ohms.",
    box(6, 12, 50, 28, "Coin") +
      box(6, 66, 50, 28, "555") +
      line("M56 26H84V46H98M56 80H84V58H98M132 52H148M198 52H210V58") +
      and(98, 52) +
      `<g transform="translate(173,52) rotate(-90)">${line("M0-25v6l-7 4 14 7-14 7 14 7-7 4v15")}</g>` +
      text(173, 36, "680 Ω") +
      upright(210, 58, arrow("#eb9d2c"), "") +
      gnd(210, 108) +
      text(31, 112, "1 flash a second", "start").replace('x="31"', 'x="8"') +
      line("M70 26V8") +
      dot(70, 26) +
      text(78, 12, "10 kΩ to 0 V", "start"),
  ],
  dancer: [
    188,
    "The motor hangs from 5 volts to the transistor’s collector, with a diode beside it whose stripe faces 5 volts. The turn signal reaches the base through 1 kilohm.",
    plus(150, 32) +
      motor(150, 32, "") +
      line("M150 32H200M150 82H200") +
      guard(200, 32, "") +
      dot(150, 32) +
      dot(150, 82) +
      text(214, 72, "?", "start") +
      line("M150 82v4") +
      transistor(150, 111) +
      flat(60, 111, "1 kΩ") +
      box(8, 97, 52, 28, "Turn") +
      line("M150 136v10") +
      gnd(150, 146),
  ],
  train: [
    196,
    "A 555 timer’s pin 3 reaches the transistor’s base through 1 kilohm. The transistor switches the motor, which has a diode beside it.",
    plus(168, 32) +
      motor(168, 32, "") +
      line("M168 32H214M168 82H214") +
      guard(214, 32, "") +
      dot(168, 32) +
      dot(168, 82) +
      line("M168 82v4") +
      transistor(168, 111) +
      flat(78, 111, "1 kΩ") +
      box(8, 90, 70, 42, "555") +
      text(72, 104, "3", "end") +
      text(8, 152, "R1 10 kΩ", "start") +
      text(8, 168, "R2 ?", "start") +
      text(8, 184, "C ?", "start") +
      line("M168 136v10") +
      gnd(168, 146),
  ],
  curtain: [
    226,
    "Four transistors around a motor. The top two go to 5 volts and the bottom two to 0 volts. Close reaches the bottom left base and Open the bottom right, each through a resistor. Each top base has a resistor to the opposite side of the motor.",
    line("M44 32H200M44 172H200") +
      plus(122, 32) +
      line("M44 32v4M200 32v4M44 86v34M200 86v34M44 170v2M200 170v2") +
      transistor(44, 61, 1, true) +
      transistor(200, 61, -1, true) +
      transistor(44, 145, 1) +
      transistor(200, 145, -1) +
      line("M44 103H108M136 103H200") +
      '<circle cx="122" cy="103" r="14" fill="#fffaf0"/>' +
      text(122, 107, "M") +
      dot(44, 103) +
      dot(200, 103) +
      text(34, 107, "1", "end") +
      text(210, 107, "2", "start") +
      text(88, 65, "R→2", "start").replace("<text", '<text font-size="11"') +
      text(156, 65, "1←R", "end").replace("<text", '<text font-size="11"') +
      text(88, 142, "Close", "start").replace("<text", '<text font-size="11"') +
      text(156, 157, "Open", "end").replace("<text", '<text font-size="11"') +
      dot(122, 172) +
      gnd(122, 172) +
      text(122, 212, "A resistor on every base").replace(
        "<text",
        '<text font-size="11"',
      ),
  ],
};
/** Lesson 23's four switches. The path the current takes is drawn in orange. */
export function bridge(shut: string[]) {
  const on = (id: string) => shut.includes(id),
    flow = (ids: string[], d: string) =>
      `<path d="${d}" ${ids.every(on) ? 'stroke="#e0562b" stroke-width="4"' : ""}/>`;
  const sw = (id: string, x: number, y: number, name: string) =>
    `<circle cx="${x}" cy="${y}" r="3.5" fill="#244443"/><circle cx="${x}" cy="${y + 34}" r="3.5" fill="#244443"/>` +
    `<path d="M${x} ${y + 34}L${on(id) ? x : x + (x < 122 ? -18 : 18)} ${on(id) ? y : y + 5}" stroke-width="4" stroke="${on(id) ? "#e0562b" : "#244443"}"/>` +
    text(x + (x < 122 ? 12 : -12), y + 21, name, x < 122 ? "start" : "end");
  const go = on("tl") && on("br") && !on("tr") && !on("bl"),
    back = on("tr") && on("bl") && !on("tl") && !on("br");
  return frame(
    192,
    `Four switches around a motor. ${shut.length ? "Closed: " + shut.map((id) => ({ tl: "top left", tr: "top right", bl: "bottom left", br: "bottom right" })[id]).join(", ") : "All open"}.`,
    plus(122, 30) +
      flow(["tl"], "M122 30H54V44") +
      flow(["tr"], "M122 30H190V44") +
      sw("tl", 54, 44, "TL") +
      sw("tr", 190, 44, "TR") +
      line("M54 78V112M190 78V112") +
      flow(go || back ? [] : ["none"], "M54 95H108M136 95H190") +
      '<circle cx="122" cy="95" r="14" fill="#fffaf0"/>' +
      text(122, 99, "M") +
      (go || back ? text(122, 74, go ? "opens →" : "← closes") : "") +
      dot(54, 95) +
      dot(190, 95) +
      sw("bl", 54, 112, "BL") +
      sw("br", 190, 112, "BR") +
      flow(["bl"], "M54 146V166H122") +
      flow(["br"], "M190 146V166H122") +
      dot(122, 30) +
      dot(122, 166) +
      gnd(122, 166),
  );
}
export const hasDiagram = (k: Kind) => !!drawings[k];
export function diagram(k: Kind) {
  const [tall, label, art] = drawings[k]!;
  return frame(tall, label, art);
}
const frame = (tall: number, label: string, art: string) =>
  `<svg class="diagram" viewBox="0 0 244 ${tall}" role="img" aria-label="${label}"><rect x="1" y="1" width="242" height="${tall - 2}" rx="9" fill="#f3efdb" stroke="#d8d9c9"/><g stroke="#244443" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none">${art.replaceAll("<text", '<text stroke="none" fill="#29443f"')}</g></svg>`.replace(
    "<g stroke",
    '<g font-family="Space Mono" font-size="12" stroke',
  );

const legs: Record<string, string[]> = {
  "555": [
    "0 V",
    "trigger",
    "out",
    "reset",
    "–",
    "threshold",
    "discharge",
    "+5 V",
  ],
  AND: [
    "in",
    "in",
    "out",
    "in",
    "in",
    "out",
    "0 V",
    "–",
    "–",
    "–",
    "–",
    "–",
    "–",
    "+5 V",
  ],
  NOR: [
    "out",
    "in",
    "in",
    "out",
    "in",
    "in",
    "0 V",
    "–",
    "–",
    "–",
    "–",
    "–",
    "–",
    "+5 V",
  ],
};
/** What each leg does, drawn the way the parts sit on the board. */
export function pinout(parts: Fixture[]) {
  let y = 14,
    art = "";
  for (const f of parts) {
    if (f.kind === "transistor") {
      art +=
        text(
          122,
          y + 8,
          parts.length > 2
            ? `${{ t: "Top", b: "Bottom" }[f.id[0]]} ${f.id[1] === "l" ? "left" : "right"} · ${f.pnp ? "PNP" : "NPN"}`
            : "Transistor",
        ) +
        ["collector", "base", "emitter"]
          .map((n, i) => {
            const x = 50 + i * 72;
            return text(x, y + 30, n) + text(x, y + 46, f.holes[i]);
          })
          .join("");
      y += 60;
      continue;
    }
    // Room above and below for the longest names.
    const half = f.pins / 2,
      room = f.pins === 8 ? 74 : 36,
      step = 218 / half,
      names = legs[f.label];
    const at = (i: number) => 13 + step * (i + 0.5);
    const name = (x: number, y: number, s: string, down: boolean) =>
      `<g transform="translate(${x + 3},${y}) rotate(-90)">${text(0, 0, s, down ? "end" : "start")}</g>`;
    art +=
      `<rect x="13" y="${y + room}" width="218" height="44" rx="4" fill="#233238"/><circle cx="13" cy="${y + room + 22}" r="6" fill="#f3efdb"/>` +
      text(122, y + room + 26, f.label).replace(
        "<text",
        '<text style="fill:#fff6dc"',
      );
    for (let i = 0; i < half; i++) {
      const up = f.pins - i;
      art +=
        line(`M${at(i)} ${y + room}v-6M${at(i)} ${y + room + 44}v6`) +
        text(at(i), y + room + 13, String(up)).replace(
          "<text",
          '<text style="fill:#b9d3cb"',
        ) +
        text(at(i), y + room + 40, String(i + 1)).replace(
          "<text",
          '<text style="fill:#b9d3cb"',
        ) +
        name(at(i), y + room - 10, names[up - 1], false) +
        name(at(i), y + room + 54, names[i], true);
    }
    y += room * 2 + 44;
  }
  return frame(
    y + 4,
    parts
      .map((f) =>
        f.kind === "chip"
          ? f.label +
            ": " +
            legs[f.label].map((n, i) => `pin ${i + 1} ${n}`).join(", ")
          : "Transistor: collector, base, emitter",
      )
      .join(". "),
    art,
  ).replace('font-size="12"', 'font-size="11"');
}
