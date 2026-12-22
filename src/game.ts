import { solve, type Part } from "./circuit.ts";

export type Job =
  | "lesson"
  | "practice"
  | "robot"
  | "radio"
  | "robotLab"
  | "radioLab"
  | "compare";
export const jobs: Job[] = [
  "lesson",
  "practice",
  "robot",
  "radio",
  "robotLab",
  "radioLab",
  "compare",
];
export const kind = (j: Job) =>
  j === "practice" || j === "lesson"
    ? "practice"
    : j.startsWith("robot")
      ? "robot"
      : "radio";
export type XY = { x: number; y: number };
export const points: Record<string, XY> = {
  "+": { x: -17.78, y: -20.7 },
  anode: { x: -5.08, y: -20.7 },
  cathode: { x: 5.08, y: -20.7 },
  "-": { x: 17.78, y: -20.7 },
};
export const letters = "ABCDEFGHIJ";
for (let i = 0; i < 10; i++)
  for (let c = 1; c <= 17; c++)
    points[letters[i] + c] = {
      x: (c - 9) * 2.54,
      y: (i - (i < 5 ? 5.5 : 3.5)) * 2.54,
    };
export const names: Record<string, string> = {
  "+": "+5 V",
  "-": "0 V",
  anode: "LED +",
  cathode: "LED −",
};
export const nameOf = (k: string) => names[k] || k;
export const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
export const values = [330, 680, 1000];
export const edge = (
  id: string,
  a: string,
  b: string,
  ohms?: number,
  bend = 0,
): Part => ({ id, a, b, kind: ohms ? "resistor" : "wire", ohms, bend });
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
export function board(job: Job) {
  const parts = job === "radio" || job === "lesson" ? [] : example();
  if (job === "practice") parts.splice(4, 1);
  if (job === "robot") parts[4].b = "E15";
  return {
    parts,
    power: false,
    red: "",
    black: "",
    mode: (kind(job) === "radio" ? "V" : "C") as "V" | "C",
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
  done: ("robot" | "radio")[];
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
export function fits(parts: Part[], a: string, b: string, ohms?: number) {
  if (!points[a] || !points[b] || a === b) return "Choose a different contact.";
  if (parts.some((p) => [p.a, p.b].some((h) => h === a || h === b)))
    return "Contact occupied. Select a free hole.";
  if (ohms && (!isHole(a) || !isHole(b)))
    return "Seat both resistor leads in breadboard holes.";
  if (ohms && dist(points[a], points[b]) < 7.6)
    return "Leave at least three hole spacings for the resistor body.";
  if (!isHole(a) && !isHole(b))
    return "Use the breadboard between the terminals.";
  return "";
}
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
    s.done.length > 2 ||
    s.done.some((j) => j !== "robot" && j !== "radio") ||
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
    c.lesson > 7 ||
    !Number.isInteger(c.step) ||
    c.step < 0 ||
    c.step > 12 ||
    !jobs.includes(c.back) ||
    c.back === "lesson" ||
    s.returnJob === "lesson" ||
    !Array.isArray(c.completed) ||
    c.completed.length > 7 ||
    c.completed.some((n) => !Number.isInteger(n) || n < 1 || n > 7) ||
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
  for (const j of jobs) {
    const b = s.boards?.[j];
    if (
      !b ||
      !Array.isArray(b.parts) ||
      b.parts.length > 87 ||
      ![b.power, b.measured, b.reverse, b.branch].every(
        (x) => typeof x === "boolean",
      ) ||
      !["V", "C"].includes(b.mode) ||
      ![b.red, b.black].every((v) => v === "" || Object.hasOwn(points, v)) ||
      ![b.x, b.y, b.zoom, b.hint, b.measuredV].every(Number.isFinite) ||
      Math.abs(b.x) > 100 ||
      Math.abs(b.y) > 100 ||
      b.zoom < 1 ||
      b.zoom > 3 ||
      !Number.isInteger(b.hint) ||
      b.hint < 0 ||
      b.hint > 3 ||
      typeof b.trip !== "string" ||
      !["", "0 V", "2 V", "3 V", "5 V", "Same", "Different"].includes(
        b.guess,
      ) ||
      !Array.isArray(b.readings) ||
      b.readings.length !== 4 ||
      b.readings.some((x) => typeof x !== "string" || x.length > 80)
    )
      bad();
    const seen: Part[] = [];
    for (const p of b.parts) {
      if (
        !p ||
        typeof p.id !== "string" ||
        !/^[a-zA-Z0-9-]{1,48}$/.test(p.id) ||
        seen.some((v) => v.id === p.id) ||
        ![p.a, p.b].every(
          (v) => typeof v === "string" && Object.hasOwn(points, v),
        ) ||
        !["wire", "resistor"].includes(p.kind) ||
        (p.kind === "resistor" ? !values.includes(p.ohms!) : p.ohms != null) ||
        !Number.isFinite(p.bend ?? 0) ||
        Math.abs(p.bend ?? 0) > 12 ||
        fits(seen, p.a, p.b, p.ohms)
      )
        bad();
      seen.push(p);
    }
    const result = solve(b.parts, b.power);
    if (result.trip) {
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
export const wireColor = (p: Part) =>
  [p.a, p.b].includes("+")
    ? 0xe7432c
    : [p.a, p.b].includes("-")
      ? 0x233642
      : [p.a, p.b].includes("anode")
        ? 0xe66035
        : [p.a, p.b].includes("cathode")
          ? 0x334653
          : 0x008eb6;
