import { solve, type Part } from "./circuit.ts";

import { leads, type Kind } from "./cast";
import {
  arrives,
  bins,
  edge,
  isProject,
  projects,
  railed,
  seated,
  type Knobs,
  type Project,
} from "./jobs";
export { edge, type Project };

export type Job = "lesson" | "practice" | "compare" | Project | `${Project}Lab`;
const first: Job[] = [
  "lesson",
  "practice",
  "robot",
  "radio",
  "robotLab",
  "radioLab",
  "compare",
];
export const jobs: Job[] = [
  ...first,
  ...projects.slice(2).flatMap((p): Job[] => [p, `${p}Lab`]),
];
export const kind = (j: Job): Kind =>
  j === "practice" || j === "lesson"
    ? "practice"
    : j === "compare"
      ? "radio"
      : (j.replace("Lab", "") as Project);
export type XY = { x: number; y: number };
const span = 17.78;
export const points: Record<string, XY> = {
  "+": { x: -span, y: -20.7 },
  "-": { x: span, y: -20.7 },
};
/** Terminals sit in one row above the board, which is taller when it has rails. */
export const boardTall = (k: Kind) => (railed(k) ? 41.8 : 35);
export const rail = 18.7;
/** Lays the terminals out for one gadget and lists every contact it offers. */
export function layTerminals(k: Kind) {
  const ids = ["+", ...leads[k], "-"],
    y = -boardTall(k) / 2 - 3.2;
  // Two leads keep the spacing they have always had.
  const at =
    ids.length === 4
      ? [-span, -5.08, 5.08, span]
      : ids.map((_, i) => -span + (2 * span * i) / (ids.length - 1));
  ids.forEach((id, i) => (points[id] = { x: at[i], y }));
  return [...ids, ...holes(railed(k))];
}
export const letters = "ABCDEFGHIJ";
for (let i = 0; i < 10; i++)
  for (let c = 1; c <= 17; c++)
    points[letters[i] + c] = {
      x: (c - 9) * 2.54,
      y: (i - (i < 5 ? 5.5 : 3.5)) * 2.54,
    };
for (const [row, y] of [
  ["P", -rail],
  ["Q", rail],
] as const)
  for (let c = 1; c <= 17; c++) points[row + c] = { x: (c - 9) * 2.54, y };
export const names: Record<string, string> = {
  "+": "+5 V",
  "-": "0 V",
  anode: "LED +",
  cathode: "LED −",
  amberA: "Amber +",
  amberK: "Amber −",
  blueA: "Blue +",
  blueK: "Blue −",
  boxA: "Box +",
  boxK: "Box −",
  sensorA: "Sensor",
  sensorK: "Sensor",
  moth: "Moth in",
  signal: "Chime",
  lampA: "Lamp +",
  lampK: "Lamp −",
  start: "Start",
  wake: "Wake",
  keyA: "Key A",
  keyB: "Key B",
  latch: "Lock",
  bell: "Bell",
  clear: "Clear",
  light: "Light",
  coin: "Coin",
  sensor: "Sensor",
  set: "Set",
  turn: "Turn",
  motorA: "Motor +",
  motorK: "Motor −",
  motorL: "Motor 1",
  motorR: "Motor 2",
  open: "Open",
  close: "Close",
};
for (const k of Object.keys(leads) as Kind[])
  for (const id of leads[k]) points[id] ??= { x: 0, y: -20.7 };
export const nameOf = (k: string) =>
  names[k] ||
  (/^P\d/.test(k)
    ? "+ rail " + k.slice(1)
    : /^Q\d/.test(k)
      ? "0 V rail " + k.slice(1)
      : k);

export const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
export const values = [330, 680, 1000];
const allOhms = new Set([
  6800,
  ...Object.values(bins).flatMap((b) => b.map(Number).filter(Boolean)),
]);
const allFarads = [1, 10, 100, 470];
export const isHole = (id: string) =>
  Object.hasOwn(points, id) && !Object.hasOwn(names, id);
export function example(reverse = false, branch = false) {
  const parts = reverse
    ? [
        edge("s", "+", "A2"),
        edge("a", "anode", "A7"),
        edge("j", "E2", "E7"),
        edge("c", "cathode", "A11"),
        edge("r", "D11", "D16", 680),
        edge("g", "-", "A16"),
      ]
    : [
        edge("s", "+", "A2"),
        edge("a", "anode", "A7"),
        edge("r", "D2", "D7", 680),
        edge("c", "cathode", "A11"),
        edge("j", "E11", "E16"),
        edge("g", "-", "A16"),
      ];
  if (branch) parts.push(edge("branch", reverse ? "B11" : "B7", "B16", 330));
  return parts;
}
/** Two different faults, and never the same two twice running. */
export function haunt(last: number[] = []): number[] {
  const one = Math.floor(Math.random() * 5),
    pair = [one, (one + 1 + Math.floor(Math.random() * 4)) % 5].sort();
  return pair.join() === last.join() ? haunt(last) : pair;
}
export function board(job: Job, faults = haunt()) {
  const k = kind(job);
  const parts =
    job === "radio" || job === "lesson"
      ? []
      : (arrives[k]?.(faults) ?? example());
  if (job === "practice") parts.splice(4, 1);
  if (job === "robot") parts[4].b = "E15";
  return {
    parts,
    power: false,
    red: "",
    black: "",
    mode: (k === "practice" || k === "robot" ? "C" : "V") as "V" | "C" | "A",
    zoom: 1,
    x: 0,
    y: 0,
    trip: "",
    hint: 0,
    measured: false,
    measuredV: 0,
    guess: "",
    readings: ["", "", "", ""],
    reverse: false,
    branch: false,
    /** The gadget lead that's been unplugged at its own end. */
    out: "",
    /** Switches on the gadget and the test bench. */
    knob: {} as Knobs,
    /** Readings on the test sheet. */
    sheet: {} as Record<string, number>,
    /** The jukebox's hidden faults, and what the player blames. */
    faults: k === "jukebox" ? faults : [],
    blame: [] as number[],
  };
}
export type Board = ReturnType<typeof board>;
export function newCourse() {
  return {
    lesson: 1,
    step: 0,
    completed: [] as number[],
    back: "robot" as Job,
    positive: true,
    negative: false,
    shorted: false,
    hit: "",
    guess: "",
    prediction: "",
    shown: false,
  };
}
export type Course = ReturnType<typeof newCourse>;
export type State = {
  course: Course;
  version: 1;
  job: Job;
  returnJob: Job;
  step: number;
  shelf: boolean;
  done: Project[];
  boards: Record<Job, Board>;
  mute: boolean;
  music: "off" | "soft" | "full";
  reduced: boolean;
  collapsed: boolean;
};
export function fresh(): State {
  return {
    version: 1,
    job: "lesson",
    course: newCourse(),
    returnJob: "robot",
    step: 0,
    shelf: false,
    done: [],
    boards: Object.fromEntries(jobs.map((j) => [j, board(j)])) as Record<
      Job,
      Board
    >,
    mute: false,
    music: "soft",
    reduced: false,
    collapsed: false,
  };
}
/** Room a part's body needs between its two leads. */
const reach = { wire: 0, resistor: 7.6, diode: 7.6, cap: 4 };
export function fits(
  parts: Part[],
  a: string,
  b: string,
  body: number | Part["kind"] | undefined = "wire",
  k: Kind = "practice",
) {
  const type = typeof body === "string" ? body : body ? "resistor" : "wire";
  if (!points[a] || !points[b] || a === b) return "Choose a different contact.";
  if (parts.some((p) => [p.a, p.b].some((h) => h === a || h === b)))
    return "Contact occupied. Select a free hole.";
  if (seated(k).some((h) => h === a || h === b))
    return "That hole holds a leg. Use a free hole on the same strip.";
  if (type !== "wire" && (!isHole(a) || !isHole(b)))
    return `Seat both ${type === "cap" ? "capacitor" : type} leads in breadboard holes.`;
  if (dist(points[a], points[b]) < reach[type])
    return type === "cap"
      ? "Leave at least two hole spacings for the capacitor."
      : `Leave at least three hole spacings for the ${type} body.`;
  if (!isHole(a) && !isHole(b))
    return "Use the breadboard between the terminals.";
  return "";
}
export const lessonCount = 23;
const tally = (v: unknown, fine: (n: number) => boolean) =>
  !!v &&
  typeof v === "object" &&
  Object.keys(v).length <= 40 &&
  Object.entries(v).every(([k, n]) => /^[a-zA-Z0-9]{1,16}$/.test(k) && fine(n));
export function checked(input: unknown): State {
  const s = input as State;
  const bad = () => {
    throw new Error("Invalid workshop data. Your current save is unchanged.");
  };
  if (!s || s.version !== 1)
    throw new Error("Unknown save format. Choose a Little Fixes v1 save.");
  if (!Object.hasOwn(s, "music")) s.music = "soft";
  if (
    !["off", "soft", "full"].includes(s.music) ||
    !jobs.includes(s.job) ||
    !jobs.includes(s.returnJob) ||
    !Number.isInteger(s.step) ||
    s.step < 0 ||
    s.step > 4 ||
    !Array.isArray(s.done) ||
    s.done.length > projects.length ||
    new Set(s.done).size !== s.done.length ||
    s.done.some((j) => !isProject(j)) ||
    [s.shelf, s.collapsed, s.mute, s.reduced].some(
      (x) => typeof x !== "boolean",
    )
  )
    bad();
  // Older workshops keep their job, shelf, stamped repairs and all board snapshots.
  if (!Object.hasOwn(s, "course")) {
    if (s.job === "lesson" || s.returnJob === "lesson" || !s.boards) bad();
    s.course = newCourse();
    s.course.back = s.job;
    s.boards.lesson = board("lesson");
  }
  const c = s.course;
  if (
    !c ||
    !Number.isInteger(c.lesson) ||
    c.lesson < 1 ||
    c.lesson > lessonCount ||
    !Number.isInteger(c.step) ||
    c.step < 0 ||
    c.step > 12 ||
    !jobs.includes(c.back) ||
    c.back === "lesson" ||
    s.returnJob === "lesson" ||
    !Array.isArray(c.completed) ||
    c.completed.length > lessonCount ||
    c.completed.some((n) => !Number.isInteger(n) || n < 1 || n > lessonCount) ||
    ![c.positive, c.negative, c.shorted, c.shown].every(
      (v) => typeof v === "boolean",
    ) ||
    typeof c.hit !== "string" ||
    !/^[A-Za-z0-9+-]{0,12}$/.test(c.hit) ||
    ![c.guess, c.prediction].every((g) => ["", "0", "1", "2"].includes(g))
  )
    bad();
  // Before the meter exercise, step 6 was a multiple-choice question.
  if (c.lesson === 6 && c.step === 5 && c.guess) {
    c.guess = "";
    c.shown = false;
  }
  // Workshops from before a chapter opened gain its benches and the newer controls.
  if (s.boards)
    for (const j of jobs) {
      const b = s.boards[j];
      if (!b && !first.includes(j)) s.boards[j] = board(j);
      else if (b && !Object.hasOwn(b, "knob")) {
        const { out, knob, sheet, faults, blame } = board(j);
        Object.assign(b, { out, knob, sheet, faults, blame });
      }
    }
  for (const j of jobs) {
    const b = s.boards?.[j],
      k = kind(j),
      spots =
        j === "lesson"
          ? Object.keys(points)
          : ["+", "-", ...leads[k], ...holes(railed(k))];
    if (
      !b ||
      !Array.isArray(b.parts) ||
      b.parts.length > 87 ||
      ![b.power, b.measured, b.reverse, b.branch].every(
        (x) => typeof x === "boolean",
      ) ||
      !["V", "C", "A"].includes(b.mode) ||
      ![b.red, b.black].every((v) => v === "" || spots.includes(v)) ||
      ![b.x, b.y, b.zoom, b.hint, b.measuredV].every(Number.isFinite) ||
      Math.abs(b.x) > 100 ||
      Math.abs(b.y) > 100 ||
      b.zoom < 1 ||
      b.zoom > 3 ||
      !Number.isInteger(b.hint) ||
      b.hint < 0 ||
      b.hint > 3 ||
      typeof b.trip !== "string" ||
      typeof b.guess !== "string" ||
      !/^[\w ,.’−%-]{0,40}$/.test(b.guess) ||
      typeof b.out !== "string" ||
      !["", "amber", "blue", "box"].includes(b.out) ||
      !tally(b.knob, (v) => Number.isInteger(v) && Math.abs(v) <= 2) ||
      !tally(b.sheet, (v) => Number.isFinite(v)) ||
      ![b.faults, b.blame].every(
        (l) =>
          Array.isArray(l) &&
          l.length <= 2 &&
          l.every((n) => Number.isInteger(n) && n >= 0 && n < 5),
      ) ||
      !Array.isArray(b.readings) ||
      b.readings.length !== 4 ||
      b.readings.some((x) => typeof x !== "string" || x.length > 80)
    )
      bad();
    // Keep v1 backups readable by older builds, but discard saved pan and zoom.
    b.x = b.y = 0;
    b.zoom = 1;
    const seen: Part[] = [];
    for (const p of b.parts) {
      if (
        !p ||
        typeof p.id !== "string" ||
        !/^[a-zA-Z0-9-]{1,48}$/.test(p.id) ||
        seen.some((v) => v.id === p.id) ||
        ![p.a, p.b].every((v) => typeof v === "string" && spots.includes(v)) ||
        !["wire", "resistor", "diode", "cap"].includes(p.kind) ||
        (p.kind === "resistor" ? !allOhms.has(p.ohms!) : p.ohms != null) ||
        (p.kind === "cap" ? !allFarads.includes(p.uf!) : p.uf != null) ||
        !Number.isFinite(p.bend ?? 0) ||
        Math.abs(p.bend ?? 0) > 12 ||
        fits(seen, p.a, p.b, p.kind, k)
      )
        bad();
      seen.push(p);
    }
    // Lessons and gadgets with their own electronics are checked when they open.
    const result =
      j === "lesson" || arrives[k] ? null : solve(b.parts, b.power);
    if (result?.trip) {
      b.power = false;
      b.trip = result.trip;
    }
  }
  return s;
}
export function midpoint(p: Part) {
  const a = points[p.a],
    b = points[p.b],
    d = dist(a, b) || 1;
  return {
    x: (a.x + b.x) / 2 + ((a.y - b.y) * (p.bend || 0)) / d,
    y: (a.y + b.y) / 2 + ((b.x - a.x) * (p.bend || 0)) / d,
  };
}
export const tutorial = [
  [
    "See inside",
    "Tap the glowing hole E11. The five holes in its strip share one metal contact underneath.",
  ],
  [
    "Bridge the gap",
    "Choose Jumper below. Tap E11, then E16, or drag between them. This connects the light back to 0 V.",
  ],
  [
    "Check the link",
    "Tap the black probe, then D11. Place the red probe on D16. A beep means the two points are connected.",
  ],
  [
    "Light it up",
    "Switch on the 5 V supply above the meter. Current can now flow around the loop.",
  ],
  [
    "You’re ready",
    "The lamp glows because the path is complete. Take your first repair ticket.",
  ],
];
/** The color of the cord on each gadget lead. */
export const leadColor = (id: string) =>
  ["+", "anode", "boxA", "motorA"].includes(id)
    ? 0xf66945
    : ["amberA", "lampA", "motorL"].includes(id)
      ? 0xf0a63a
      : ["blueA", "motorR"].includes(id)
        ? 0x41a4f0
        : id === "-" || id.endsWith("K") || id === "cathode"
          ? 0x17292d
          : 0x9a6bd0;
/** A gadget's lead keeps its color wherever it's plugged in. Rail jumpers match their rail. */
export const wireColor = ({ a, b }: Part) => {
  const lead = isHole(a) ? b : a;
  if (isHole(lead))
    return /P/.test(a + b) ? 0xe7432c : /Q/.test(a + b) ? 0x233642 : 0x008eb6;
  const known: Record<string, number> = {
    "+": 0xe7432c,
    "-": 0x233642,
    anode: 0xe66035,
    boxA: 0xe66035,
    amberA: 0xe09020,
    lampA: 0xe09020,
    motorA: 0xe66035,
    motorL: 0xe09020,
    motorR: 0x2f93d6,
    blueA: 0x2f93d6,
    cathode: 0x334653,
  };
  return known[lead] ?? (lead.endsWith("K") ? 0x334653 : 0x7d4bb0);
};

function holes(rails: boolean) {
  return Object.keys(points).filter(
    (id) => isHole(id) && (rails || !/^[PQ]/.test(id)),
  );
}
layTerminals("practice");
