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
};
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
        text(122, y + 8, "Transistor") +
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
