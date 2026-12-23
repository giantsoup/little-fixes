import type { Guide } from "./repair-guide";
import {
  BookA,
  Search,
  Undo2,
  Settings,
  Volume2,
  VolumeX,
  PanelLeftClose,
  PanelLeftOpen,
  Lightbulb,
  BookOpen,
  Store,
  Check,
  ArrowLeft,
  ArrowRight,
  X,
  Download,
  Upload,
  RotateCcw,
  Calculator,
  Power,
  LockKeyhole,
  Eye,
  ChevronRight,
  Unplug,
  CloudCheck,
  PlugZap,
  Wrench,
  type IconNode,
} from "lucide";
import { kind, type Board, type State, tutorial } from "./game";
import { bands, fromBin } from "./jobs";
export const icons = {
  BookA,
  Search,
  Undo2,
  Settings,
  Volume2,
  VolumeX,
  PanelLeftClose,
  PanelLeftOpen,
  Lightbulb,
  BookOpen,
  Store,
  Check,
  ArrowLeft,
  ArrowRight,
  X,
  Download,
  Upload,
  RotateCcw,
  Calculator,
  Power,
  LockKeyhole,
  Eye,
  ChevronRight,
  Unplug,
  CloudCheck,
  PlugZap,
  Wrench,
};
export function icon(id: keyof typeof icons) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    icons[id]
      .map(
        ([tag, attrs]) =>
          "<" +
          tag +
          " " +
          Object.entries(attrs)
            .map(([k, v]) => k + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>"
  );
}
export const btn = (
  act: string,
  label: string,
  cls = "",
  i?: keyof typeof icons,
  opt = "",
) =>
  '<button class="' +
  cls +
  '" data-act="' +
  act +
  '" ' +
  opt +
  ">" +
  (i ? icon(i) : "") +
  label +
  "</button>";
export const ib = (act: string, label: string, i: keyof typeof icons) =>
  btn(act, "", "", i, 'aria-label="' + label + '" title="' + label + '"');
export const escape = (x: string) =>
  x
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const outcomes = {
  correct: ["Check", "Correct!"],
  complete: ["Check", "Step complete"],
  ready: ["Eye", "Meter ready"],
  retry: ["X", "Try again"],
  demo: ["BookOpen", "Demonstration"],
  pending: ["Eye", "Prediction saved"],
  match: ["Check", "Correct prediction"],
  miss: ["X", "Different result"],
} as const;

export function feedback(
  outcome: keyof typeof outcomes,
  explanation: string,
  choice = "",
) {
  const [symbol, title] = outcomes[outcome];
  return `<div class="feedback" data-feedback="${outcome}" role="status" aria-atomic="true"><strong>${icon(symbol)}${title}</strong>${choice ? `<div><b>${escape(choice)}</b></div>` : ""}${explanation}</div>`;
}

export function predictionFeedback(
  choice: string,
  explanation: string,
  matches?: boolean,
) {
  return feedback(
    matches === undefined ? "pending" : matches ? "match" : "miss",
    explanation,
    "You predicted “" + choice + "”",
  );
}

export const ohm = (v: number) => (v >= 1000 ? v / 1000 + " kΩ" : v + " Ω");
/**
 * A labelled row of buttons that shows which position a switch is in. With no
 * key, each choice names its own action.
 */
export const knobs = (
  b: Board,
  label: string,
  choices: [number | string, string][],
  key = "",
) =>
  '<div class="knobs">' +
  (label ? "<small>" + label + "</small>" : "") +
  '<div class="row">' +
  choices
    .map(([v, text]) => {
      const on = key && (b.knob[key] ?? 0) === v;
      return btn(
        key ? "knob:" + key + "=" + v : String(v),
        text,
        on ? "dark" : "soft",
        undefined,
        key ? `aria-pressed="${!!on}"` : "",
      );
    })
    .join("") +
  "</div></div>";
export const css = (c: number) => "#" + c.toString(16).padStart(6, "0");
/** What a bin's part looks like. */
export function sample(bin: string) {
  const { kind, ohms } = { ohms: 0, ...fromBin(bin) };
  const art = {
    wire: '<path d="M10 32 C10 0 100 0 100 32" fill="none" stroke="#20bdf2" stroke-width="6"/><path d="M10 28v12M100 28v12" stroke="#d4e2db" stroke-width="3"/><path d="M10 22v11M100 22v11" stroke="#142b31" stroke-width="8"/>',
    diode:
      '<path stroke="#c0c9c9" stroke-width="3" d="M3 21h104"/><rect x="29" y="11" width="52" height="20" rx="3" fill="#12191c" stroke="#7b8d8c"/><rect x="66" y="11" width="7" height="20" fill="#e4e9e6"/>',
    cap: '<path stroke="#c0c9c9" stroke-width="3" d="M47 28v13M63 28v13"/><rect x="36" y="1" width="38" height="30" rx="4" fill="#3a74ad"/><rect x="62" y="1" width="7" height="30" fill="#cfdce2"/><path d="M36 6h38" stroke="#24507d" stroke-width="2"/>',
    resistor:
      '<path stroke="#c0c9c9" stroke-width="3" d="M3 21h104"/><rect x="23" y="11" width="64" height="20" rx="7" fill="#eac789"/>' +
      (ohms ? [...bands(ohms), 0xb08630] : [])
        .map(
          (c, i) =>
            `<rect x="${[30, 41, 52, 73][i]}" y="11" width="6" height="20" fill="${css(c)}"/>`,
        )
        .join(""),
  };
  return `<svg viewBox="0 0 110 42" aria-hidden="true">${art[kind]}</svg>`;
}
export const binName = (bin: string) => {
  const p = { ohms: 0, uf: 0, ...fromBin(bin) };
  return p.ohms
    ? ohm(p.ohms)
    : p.uf
      ? p.uf + " µF"
      : p.kind === "diode"
        ? "Diode"
        : "Jumper";
};
export function schematic(b: Board, radio: boolean, compare = false) {
  const r = '<path d="M-25 0h6l4 -8 7 16 8 -16 8 16 7 -16 4 8h6"/>';
  const led =
    '<path d="M-25 0h15m18 0h17M8 -11v22M-10 -10L8 0l-18 10z" fill="#e86e42"/><path d="M-4 -14l7 -7m-5 0h5v5M6 -12l7 -7m-5 0h5v5"/>';
  return `<svg class="diagram" viewBox="0 0 244 ${b.branch ? 151 : 112}" role="img" aria-label="5 volt supply, ${b.reverse ? "LED and resistor" : "resistor and LED"} in series${b.branch ? ", 330 ohm branch from midpoint to negative" : ""}">
 <rect x="1" y="1" width="242" height="99%" rx="9" fill="#f3efdb" stroke="#d8d9c9"/>
 <g stroke="#244443" stroke-width="2" stroke-linejoin="round" fill="none">
 <path d="M24 60V39h28m50 0h36m50 0h32v50H24V70m-10-10h20m-15 10h10"/>
 <g transform="translate(77,39)">${b.reverse ? led : r}</g><g transform="translate(163,39)">${b.reverse ? r : led}</g>
 ${b.branch ? '<path d="M120 39v45a5 5 0 0 1 0 10v26h20m50 0h30V89"/><circle cx="220" cy="89" r="4" fill="#244443"/><g transform="translate(165,120)">' + r + "</g>" : ""}
 <circle cx="24" cy="39" r="3" fill="#ff7143"/><circle cx="220" cy="89" r="3" fill="#25413b"/>
 ${compare ? '<circle cx="120" cy="39" r="3" fill="#ff7143"/>' : ""}</g>
 <g font-family="Space Mono" font-size="12" text-anchor="middle" fill="#29443f">
 <text x="50" y="71">5 V</text><text x="12" y="52">+</text><text x="${b.reverse ? 163 : 77}" y="20">${radio && !compare ? "R ?" : "680 Ω"}</text>
 <text x="${b.reverse ? 77 : 163}" y="67">LED</text>${compare ? '<text x="120" y="20">M</text>' : ""}
 ${b.branch ? '<text x="164" y="144">330 Ω</text>' : ""}</g></svg>`;
}
export function guideCard(g: Guide) {
  return `<div class="repairGuide small" role="status"><span class="eyebrow">Step ${g.step} of ${g.total}</span><b>${escape(g.title)}</b>${escape(g.text)}</div>`;
}

export function note(
  s: State,
  b: Board,
  pass: boolean,
  ma: number,
  hints: string[],
  reveal: string,
  schem: boolean,
  guide?: Guide,
) {
  if (s.collapsed) return ib("collapse", "Open notebook", "PanelLeftOpen");
  const j = s.job,
    practice = j === "practice",
    radio = j === "radio",
    compare = j === "compare",
    lab = j.endsWith("Lab");
  const title = practice
    ? "Practice"
    : compare
      ? "Experiment"
      : lab
        ? "Free play"
        : radio
          ? "Job 02"
          : "Job 01";
  let html =
    '<div class="topline"><span class="eyebrow tag">' +
    title +
    "</span>" +
    ib("collapse", "Collapse notebook", "PanelLeftClose") +
    "</div>";
  if (practice) {
    const [heading, info] = tutorial[s.step];
    html +=
      '<div class="topline"><span class="eyebrow">Step ' +
      Math.min(4, s.step + 1) +
      ' of 4</span></div><div class="step">' +
      [0, 1, 2, 3]
        .map((i) => '<i class="' + (i <= s.step ? "on" : "") + '"></i>')
        .join("") +
      "</div><h2>" +
      heading +
      "</h2><p>" +
      info +
      "</p>";
    html += schematic(b, false);
    html +=
      "<small>" +
      [
        "Letters run down the board. Numbers run across. The middle gap separates the two halves.",
        "Follow the loop from +5 V through the resistor and LED to 0 V.",
        "Use continuity mode with power off. Leave both probes in place.",
        "The resistor limits current through the LED.",
        "Ready to find a missing connection on your own?",
      ][s.step] +
      '</small><div class="rule"></div>';
    return (
      html +
      (s.step === 4
        ? btn("finishPractice", "Finish practice", "orange wide", "ArrowRight")
        : btn("skip", "Skip step", "soft wide", "ChevronRight") +
          btn("finishPractice", "Skip tutorial", "under wide"))
    );
  }
  if (compare) {
    const i = Number(b.reverse) + 2 * Number(b.branch);
    html +=
      '<h2>Same light?</h2><p class="small">Does moving the resistor change the brightness? Pick an order, turn on power and compare. M is the point between the parts.</p><details><summary>Reading branches</summary><p class="small">With the branch off, current has one path through both parts in series. Switch it on to add a second path from M to 0 V. Current splits at the dot and rejoins at the return. A dot joins wires. Where one line hops over another without a dot, they cross without connecting.</p></details>' +
      schematic(b, false, true);
    html +=
      '<div class="row">' +
      btn("swap", b.reverse ? "LED first" : "Resistor first", "soft") +
      btn(
        "branch",
        b.branch ? "Branch on" : "Branch off",
        b.branch ? "dark" : "soft",
      ) +
      "</div>";
    const compared = !!(b.readings[0] && b.readings[1]);
    if (!b.guess && !compared)
      html +=
        '<h3 class="small">With the branch off, will brightness change?</h3><div class="row">' +
        btn("guess:Same", "Same", "soft") +
        btn("guess:Different", "Different", "soft") +
        "</div>";
    else if (b.guess)
      html += predictionFeedback(
        b.guess + " brightness",
        compared
          ? "Both orders give the same LED current with the branch off."
          : "Record both orders with the branch off to check.",
        compared ? b.guess === "Same" : undefined,
      );
    html +=
      '<p class="small">Measure M relative to 0 V. Try D7 or D11 for M. Check the voltage across the 680 Ω resistor too.</p>' +
      btn(
        "log",
        "Record readings",
        "orange wide",
        undefined,
        b.power ? "" : "disabled",
      );
    html += b.readings
      .map(
        (v, k) =>
          '<small style="margin-top:5px">' +
          (k === i ? "▸ " : "") +
          (k % 2 ? "LED" : "R") +
          " first" +
          (k >= 2 ? " + branch" : "") +
          " · " +
          escape(v || "—") +
          "</small>",
      )
      .join("");
    if (compared)
      html +=
        '<p class="small">In series, both orders give the same current. M changes because the voltage drop before it changes.</p>';
    if (b.readings[2] && b.readings[3])
      html +=
        '<p class="small">Across the LED, the branch pulls M below 2 V. Across the resistor, it adds 9.09 mA to 4.41 mA through the LED.</p>';
    return (
      html +
      btn(
        "back",
        s.done.includes("radio") ? "Workshop" : "Back to job",
        "under wide",
      )
    );
  }
  html +=
    "<h2>" + (kind(j) === "robot" ? "The dark eye" : "Pocket radio") + "</h2>";
  if (lab)
    html += "<p>Experiment on this copy. Your stamped repair stays safe.</p>";
  else
    html +=
      "<p>" +
      (radio
        ? "Rebuild the radio’s power indicator. Pick a part and tap two contacts."
        : "“He used to wink when I turned him on.” Find the misplaced jumper and get the eye glowing.") +
      "</p>";
  html +=
    btn(
      "diagram",
      schem ? "Hide schematic" : "Show schematic",
      "soft wide",
      "BookOpen",
    ) + (schem ? schematic(b, kind(j) === "radio") : "");
  if (lab)
    return (
      html +
      "<p>LED current · " +
      ma.toFixed(2) +
      " mA</p>" +
      btn("reset", "Reset copy", "soft wide", "RotateCcw") +
      btn(
        "back",
        s.done.includes("radio") ? "Workshop" : "Back to job",
        "under wide",
      )
    );
  if (radio) {
    if (guide && !pass) html += guideCard(guide);
    html += btn("calc", "Resistor calculator", "under wide", "Calculator");
    html +=
      "<small>LED drop 2 V · " +
      (b.power ? ma.toFixed(2) + " mA" : "power off") +
      "</small>";
    if (!b.guess && !b.measured)
      html +=
        '<h3 class="small">Optional prediction · resistor voltage</h3><div class="row">' +
        ["0 V", "2 V", "3 V", "5 V"]
          .map((v) => btn("guess:" + v, v, "soft small"))
          .join("") +
        "</div>";
    else if (b.guess)
      html += predictionFeedback(
        b.guess,
        b.measured
          ? "You measured " + b.measuredV.toFixed(2) + " V across the resistor."
          : "Check the voltage across the resistor with the V setting.",
        b.measured
          ? Math.abs(parseInt(b.guess) - b.measuredV) < 0.01
          : undefined,
      );
  }
  if (pass)
    return (
      html +
      (guide ? guideCard(guide) : "<h3>It works!</h3>") +
      btn("stamp", "Stamp ticket", "orange wide", "Check")
    );
  html += '<div class="rule"></div>';
  if (b.hint)
    html +=
      '<p class="small"><b>Hint ' +
      b.hint +
      "</b> · " +
      hints[b.hint - 1] +
      "</p>";
  return (
    html +
    btn(
      "hint",
      b.hint === 0 ? "Get a hint" : b.hint === 3 ? "Hide hint" : "Next hint",
      "dark wide",
      "Lightbulb",
    ) +
    btn("reset", "Restart job", "under wide")
  );
}
