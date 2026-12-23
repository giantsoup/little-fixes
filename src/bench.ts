import {
  high,
  live,
  low,
  solve,
  type Live,
  type Part,
  type Result,
} from "./circuit";
import { type Kind } from "./cast";
import { drifted, jukeFaults, pin, fixtures, rigFor, type Knobs } from "./jobs";
import type { Board } from "./game";

/** Benches where something changes by itself once the power is on. */
export const lively = (k: Kind) =>
  [
    "alarm",
    "lighthouse",
    "jar",
    "doorbell",
    "jukebox",
    "watch",
    "dancer",
    "train",
    "curtain",
    "winch",
  ].includes(k);

/** Benches with a chart recorder beside them. */
export const charted = (k: Kind) =>
  k === "alarm" || k === "lighthouse" || k === "train";

type Wiring = Pick<Board, "parts" | "out" | "knob">;
/** The bench as it stands, with the probes joining in when the meter counts current. */
export function bench(
  k: Kind,
  b: Board,
  memory?: Live,
  dt = 0,
  parts = b.parts,
): Result {
  const rig = rigFor(k, b);
  if (b.mode === "A" && b.red && b.black)
    rig.meter = { red: b.red, black: b.black };
  const r = solve(drifted(parts, b.knob.drift), b.power, rig, memory, dt);
  if (memory && dt) coast(k, r, memory, dt);
  if (r.trip) r.trip = mishap(k, b, r) || r.trip;
  return r;
}
/** Says which mistake a trip came from, when the bench can tell. */
function mishap(k: Kind, b: Board, r: Result) {
  if (k === "curtain" && b.knob.open && b.knob.close)
    return "Both sides switched on at once, so +5 V ran straight down to 0 V.";
  const bypass = b.parts.some(
    (p) =>
      p.kind === "diode" &&
      r.continuity(p.a, "motorA") &&
      r.continuity(p.b, "motorK"),
  );
  return r.trip!.startsWith("Supply") && bypass
    ? "The diode let current run straight past the motor. Turn it around."
    : "";
}

// ---- things that turn ----

/** What a motor's own current makes of each gadget: seconds to pick up speed, and turns or trips a second. */
const motion: Partial<Record<Kind, [lag: number, rate: number]>> = {
  dancer: [0.45, 0.55],
  train: [0.3, 0.3],
  curtain: [0.12, 0.5],
  winch: [0.12, 0.5],
};
/** The current a motor takes with the whole supply across it, less what the transistor keeps. */
export const fullMA = 48;
const slides = (k: Kind) => k === "curtain" || k === "winch";
/** Anything heavy keeps moving for a moment after its motor stops. */
function coast(k: Kind, r: Result, m: Live, dt: number) {
  const own = motion[k];
  if (!own) return;
  const [lag, rate] = own;
  const push = (r.mA.motor ?? 0) / fullMA;
  m.speed += (push - m.speed) * (1 - Math.exp(-dt / lag));
  // It stops for good once nothing is pushing.
  if (Math.abs(push) < 0.02 && Math.abs(m.speed) < 0.004) m.speed = 0;
  m.at += m.speed * rate * dt;
  // The curtain stops at either end. The other two go round and round.
  m.at = slides(k) ? Math.max(0, Math.min(1, m.at)) : m.at % 1;
}

// ---- running a circuit without the player ----

export const tick = 1 / 200;
/** The train's pulses are too quick for the usual step. */
export const pace = (k: Kind) => (k === "train" ? 1 / 1500 : tick);
/** Runs a board for a while and reports each moment. Stops early when asked to. */
export function rehearse(
  k: Kind,
  w: Wiring,
  seconds: number,
  see: (r: Result, t: number, m: Live) => unknown,
  memory = live(),
  step = pace(k),
) {
  const rig = rigFor(k, w),
    parts = drifted(w.parts, w.knob.drift);
  for (let t = 0; t < seconds; t += step)
    if (see(solve(parts, true, rig, memory, step), t, memory) === false) break;
  return memory;
}
/** One trip round the track: how often the motor is pulsed, and the speed that adds up to. */
export function lap(w: Wiring) {
  // Finer steps than the bench needs, so the share matches the arithmetic.
  const step = 1 / 5000;
  const rises: number[] = [];
  let on: boolean | undefined,
    fell = false,
    trip = "",
    now = 0,
    sum = 0,
    whole = 0;
  rehearse(
    "train",
    { ...w, out: "", knob: {} },
    3.5,
    (r, t) => {
      if (r.trip || r.undecided.length) {
        trip =
          r.trip ?? "One of the chip’s inputs isn’t connected to anything.";
        return false;
      }
      const going = (r.mA["q-c"] ?? 0) > fullMA / 4;
      // The first pulse is long, since the capacitor starts out empty.
      fell ||= !going && on === true;
      if (going && on === false && fell) {
        // Count whole beats only, from the start of one pulse to the start of another.
        if (!rises.length) sum = 0;
        rises.push(t);
        whole = sum;
        if (rises.length > 1 && t > 0.3) return false;
      }
      on = going;
      now = (r.mA.motor ?? 0) / fullMA;
      sum += now * step;
    },
    live(),
    step,
  );
  const beats = rises.length - 1,
    span = beats > 0 ? rises.at(-1)! - rises[0] : 0;
  return {
    trip,
    pulses: span ? beats / span : 0,
    speed: 100 * (span ? whole / span : now),
  };
}
/** On and off times once a blinker has settled. Null when it doesn't blink. */
export function beat(
  k: Kind,
  w: Wiring,
  level: (r: Result) => number,
  seconds = 3.6,
) {
  const edges: number[] = [];
  let was: boolean | undefined,
    clean = true,
    trip = "",
    least = Infinity,
    most = 0;
  rehearse(k, w, seconds, (r, t) => {
    if (r.trip) {
      trip = r.trip;
      return (clean = false);
    }
    if (r.undecided.length || r.partly.length) return (clean = false);
    const v = level(r),
      on = v > 1;
    least = Math.min(least, v);
    most = Math.max(most, v);
    if (was !== undefined && on !== was) edges.push(on ? t : -t);
    was = on;
  });
  const rises = edges.filter((t) => t > 0),
    period = rises.length > 1 ? rises.at(-1)! - rises.at(-2)! : null;
  return { clean, trip, period, least, most };
}

const within = (lo: number, hi: number) => (v: number) =>
  v >= lo - 1e-9 && v <= hi + 1e-9;
const led = within(4, 5);
const calm = (w: Wiring, k: Kind, knob: Knobs = {}, out = "") =>
  solve(drifted(w.parts, knob.drift), true, rigFor(k, { out, knob }));
/** Whether a capacitor-timed run reaches the alarm's 3.2 V, and when. */
export const wakeAt = 3.2;
export function delay(w: Wiring, k: Kind = "alarm") {
  let at: number | null = null;
  rehearse(k, { ...w, out: "", knob: { start: 1 } }, 12, (r, t) => {
    if (r.trip) return false;
    if ((r.voltage("wake", "-") ?? 0) >= wakeAt) {
      at = t;
      return false;
    }
  });
  return at;
}
export const ringing = within(3.5, 6.5);

/** The night watch's rule: flash only when it's dark and the watch is set. */
export const spec = [0, 1, 2].flatMap((light) =>
  [0, 1].map((set) => ({ light, set, flash: light === 2 && set === 1 })),
);
export function watchTest(
  w: Wiring,
  c: (typeof spec)[number],
  strain: Knobs = {},
) {
  const seen = beat(
    "watch",
    { ...w, out: "", knob: { ...strain, light: c.light, set: c.set } },
    (r) => r.mA.lamp ?? 0,
    c.flash ? 3.4 : 1.6,
  );
  if (!seen.clean) return seen.trip || "undecided";
  if (seen.most < 1) return "dark";
  return seen.period &&
    within(0.8, 1.25)(seen.period) &&
    seen.least < 1 &&
    seen.most > 36
    ? "flash"
    : "wrong";
}

/** Runs the finished circuit through the job's real requirement. Empty when it passes. */
function judge(k: Kind, b: Board): string {
  const at = (knob?: Knobs, out?: string) => calm(b, k, knob, out);
  switch (k) {
    case "owl": {
      const both = at(),
        alone = [at({}, "amber").mA.blue, at({}, "blue").mA.amber];
      return led(both.mA.amber ?? 0) &&
        led(both.mA.blue ?? 0) &&
        alone.every((v) => led(v ?? 0))
        ? ""
        : "One of the eyes is out of range again. Check both with each unplugged.";
    }
    case "lantern": {
      const r = at();
      return led(r.ledMA) && r.supplyMA <= 5
        ? ""
        : r.ledMA < 0.1
          ? "Close the loop again so the lantern lights by itself."
          : "Something else is still drawing current.";
    }
    case "music":
      return within(3.2, 3.4)(at().voltage("boxA", "boxK") ?? 0)
        ? ""
        : "The voltage has moved. Measure again with the music box connected.";
    case "torch": {
      const back = at({ reverse: 1 });
      return led(at().ledMA) && !back.trip && Math.abs(back.ledMA) < 1e-6
        ? ""
        : "The torch no longer passes both ways round.";
    }
    case "badge":
      return at({ supply: 1, drift: -1 }).ledMA <= 5 &&
        at({ supply: -1, drift: 1 }).ledMA >= 3
        ? ""
        : "The worst case is outside 3–5 mA.";
    case "moth": {
      const [day, evening, night] = [0, 1, 2].map(
        (light) => at({ light }).voltage("moth", "-") ?? -1,
      );
      return within(0, 2)(day) && within(0, 2)(evening) && night >= 3
        ? ""
        : "One of the light levels is outside its limit.";
    }
    case "clock": {
      const on = at({ signal: 1 }),
        still = at({ signal: 0 });
      return within(38, 42)(on.mA.lamp ?? 0) &&
        on.mA.signal <= 5 &&
        !on.partly.length &&
        !still.trip &&
        Math.abs(still.mA.lamp ?? 0) < 0.01
        ? ""
        : "The lamp or the chime signal is outside its limit.";
    }
    case "alarm":
      return ringing(delay(b) ?? 0)
        ? ""
        : "The delay has changed. Time it again.";
    case "lighthouse": {
      const { clean, period } = beat(
        k,
        { ...b, out: "", knob: {} },
        (r) => r.ledMA,
      );
      return clean && period && within(0.9, 1.1)(period)
        ? ""
        : "The light isn’t flashing once a second.";
    }
    case "jar":
      return [0, 1, 2, 3].every((n) => {
        const r = at({ keyA: n & 1, keyB: n >> 1 });
        return !r.trip && !r.undecided.length && unlocked(r) === (n === 3);
      })
        ? ""
        : "It passed, but one input is still undecided. The cat could open it.";
    case "doorbell": {
      const memory = live();
      const lit = (knob: Knobs) => {
        let r!: Result;
        for (let i = 0; i < 3; i++)
          r = solve(b.parts, true, rigFor(k, { out: "", knob }), memory, tick);
        return r.trip || r.undecided.length ? null : glowing(r);
      };
      return [
        [{ clear: 1 }, false],
        [{}, false],
        [{ bell: 1 }, true],
        [{}, true],
        [{ clear: 1 }, false],
        [{}, false],
      ].every(([knob, want]) => lit(knob as Knobs) === want)
        ? ""
        : "It doesn’t remember every time. Check both cross links.";
    }
    case "jukebox": {
      const on = beat(k, { ...b, out: "", knob: { coin: 1 } }, (r) => r.ledMA),
        idle = beat(k, { ...b, out: "", knob: {} }, (r) => r.ledMA, 1.4);
      return on.clean &&
        idle.clean &&
        idle.most < 1 &&
        on.period &&
        within(0.9, 1.1)(on.period) &&
        led(on.most)
        ? ""
        : "Something is still wrong. It should flash once a second with a coin, and rest without one.";
    }
    case "watch":
      return watchStrain(b);
    case "dancer":
      return twirl(b);
    case "train": {
      const { trip, pulses, speed } = lap(b);
      return !trip && brisk(pulses) && steady(speed)
        ? ""
        : trip || "The train’s speed has changed. Run another lap.";
    }
    case "curtain": {
      const go = (knob: Knobs) => {
        const r = at(knob);
        return r.trip || r.partly.length ? 0 : (r.mA.motor ?? 0);
      };
      return go({ open: 1 }) > 40 &&
        go({ close: 1 }) < -40 &&
        Math.abs(at().mA.motor ?? 0) < 0.01
        ? ""
        : "The curtain no longer opens, closes and stops.";
    }
  }
  return "";
}
/** Three starts and three stops, with a look at every moment the transistor lets go. */
function twirl(b: Board) {
  const memory = live();
  for (let i = 0; i < 6; i++) {
    const turn = i % 2 ? 0 : 1;
    let r!: Result,
      kick = 0;
    for (let j = 0; j < 12; j++) {
      r = solve(
        b.parts,
        true,
        rigFor("dancer", { out: "", knob: { turn } }),
        memory,
        tick,
      );
      if (r.trip) return r.trip;
      kick = Math.max(kick, r.kick);
    }
    if (turn ? r.mA.motor < 45 || r.partly.length : Math.abs(r.mA.motor) > 1)
      return "She should spin with the signal on and stop with it off.";
    if (kick > 10) return "The kick is still too high for a tired transistor.";
  }
  return "";
}
function watchStrain(b: Board) {
  for (const c of spec)
    if (watchTest(b, c) !== (c.flash ? "flash" : "dark"))
      return "The hidden check found a case your sheet missed. Run every light level with the watch on and off.";
  for (const strain of [
    { drift: -1, supply: 1 },
    { drift: 1, supply: -1 },
  ])
    for (const c of spec.filter((c) => c.set))
      if (watchTest(b, c, strain) !== (c.flash ? "flash" : "dark"))
        return "It works with perfect parts, but fails when they drift by 5%. Give the logic levels more room.";
  return "";
}
let judged = "",
  verdict = "";
/** Cached, since the slower checks run seconds of circuit time. */
export function works(k: Kind, b: Board) {
  const key = k + JSON.stringify(b.parts);
  if (key !== judged) {
    verdict = judge(k, b);
    judged = key;
  }
  return verdict;
}

export const unlocked = (r: Result) => (r.voltage("latch", "-") ?? 0) > high;
export const glowing = (r: Result) => (r.voltage("light", "-") ?? 0) > high;

// ---- the test sheet ----

export type Row = {
  key: string;
  label: string;
  goal: string;
  unit: string;
  ok: (v: number) => boolean;
  /** What to say when a reading is outside the goal. */
  miss?: (v: number) => string;
};
const row = (
  key: string,
  label: string,
  goal: string,
  unit: string,
  ok: Row["ok"],
  miss?: Row["miss"],
): Row => ({ key, label, goal, unit, ok, miss });
const range = (v: number) =>
  v > 5 ? "Too bright. Add resistance." : "Too dim. Use less resistance.";
const twice = (v: number) => v >= 2;
const brisk = (v: number) => v >= 20,
  steady = within(55, 63);
export const sheets: Partial<Record<Kind, Row[]>> = {
  owl: [
    row("amber", "Amber eye, both plugged in", "4–5", "mA", led, range),
    row("blue", "Blue eye, both plugged in", "4–5", "mA", led, range),
    row("blueAlone", "Blue, amber unplugged", "4–5", "mA", led, range),
    row("amberAlone", "Amber, blue unplugged", "4–5", "mA", led, range),
  ],
  lantern: [
    row(
      "total",
      "Total from the supply",
      "under 5",
      "mA",
      (v) => v <= 5,
      () => "More than the lamp needs. Where else could it go?",
    ),
    row("lamp", "Through the lamp", "4–5", "mA", led, range),
  ],
  music: [
    row("alone", "Box unplugged", "measure it", "V", () => true),
    row("loaded", "Box connected", "3.2–3.4", "V", within(3.2, 3.4), (v) =>
      v < 3.2
        ? "Too low once the box takes its share."
        : "Too high for the box.",
    ),
  ],
  torch: [
    row("forward", "Batteries the right way", "4–5", "mA", led, range),
    row(
      "backward",
      "Batteries backwards",
      "0",
      "mA",
      (v) => Math.abs(v) < 1e-6,
    ),
    row("again", "Right way again", "4–5", "mA", led, range),
  ],
  badge: [
    row(
      "most",
      "Brightest it could be",
      "5 or less",
      "mA",
      (v) => v <= 5,
      () => "Over the limit. Add resistance.",
    ),
    row(
      "least",
      "Dimmest it could be",
      "3 or more",
      "mA",
      (v) => v >= 3,
      () => "Under the limit. Use less resistance.",
    ),
    row(
      "batch",
      "Badges that work",
      "all 20",
      "of 20",
      (v) => v === 20,
      () => "Every badge has to work.",
    ),
  ],
  moth: [
    row(
      "light0",
      "Bright, blind open",
      "under 2",
      "V",
      (v) => v < 2,
      (v) => `The moth ${v > 3 ? "would" : "might"} wake at lunchtime.`,
    ),
    row(
      "light1",
      "Evening, blind half shut",
      "under 2",
      "V",
      (v) => v < 2,
      (v) =>
        v > 3
          ? "Too early. It isn’t bedtime yet."
          : "It might wake early. Get it under 2 V.",
    ),
    row(
      "light2",
      "Dark, blind shut",
      "over 3",
      "V",
      (v) => v > 3,
      () => "Not surely on at bedtime.",
    ),
  ],
  clock: [
    row(
      "signal",
      "Chime signal gives",
      "5 or less",
      "mA",
      (v) => v <= 5,
      () => "The clock can’t push that much.",
    ),
    row(
      "lamp",
      "Lamp takes",
      "38–42",
      "mA",
      within(38, 42),
      () => "The lamp is only half lit.",
    ),
    row(
      "across",
      "Across the transistor",
      "under 0.3",
      "V",
      (v) => v < 0.3,
      () => "It’s half on, and wasting the rest as heat.",
    ),
    row(
      "rest",
      "Lamp with the chime off",
      "0",
      "mA",
      (v) => Math.abs(v) < 0.01,
    ),
  ],
  alarm: [1, 2, 3].map((n) =>
    row("run" + n, "Run " + n, "3.5–6.5", "s", ringing, (v) =>
      v < 3.5
        ? "Too soon. Multiply R by C, and empty the capacitor before each run."
        : "Too long a nap.",
    ),
  ),
  lighthouse: [
    row(
      "power",
      "Pin 8 to pin 1",
      "about 5",
      "V",
      (v) => v > 4.5,
      () => "The chip has no power.",
    ),
    row(
      "period",
      "One flash to the next",
      "0.9–1.1",
      "s",
      within(0.9, 1.1),
      (v) => (v < 0.9 ? "Too fast." : "Too slow."),
    ),
  ],
  jar: [
    row("k00", "No keys: locked", "twice", "of 2", twice),
    row("k10", "Key A only: locked", "twice", "of 2", twice),
    row("k01", "Key B only: locked", "twice", "of 2", twice),
    row("k11", "Both keys: open", "twice", "of 2", twice),
  ],
  doorbell: [
    "Ring: light comes on",
    "Let go: stays on",
    "Ring again: still on",
    "Clear: goes off",
    "Let go: stays off",
  ].map((label, i) => row("step" + (i + 1), label, "", "", (v) => v === 1)),
  jukebox: [
    row("named", "Both faults named", "", "", (v) => v === 1),
    row("plays", "Flashes with a coin, rests without", "", "", (v) => v === 1),
  ],
  watch: spec.map((c) =>
    row(
      `r${c.light}${c.set}`,
      `${["Bright", "Evening", "Dark"][c.light]}, watch ${c.set ? "set" : "off"}`,
      "",
      "",
      (v) => v === 1,
    ),
  ),
  dancer: [
    row(
      "motor",
      "Across the motor",
      "4.5–5",
      "V",
      within(4.5, 5),
      () => "The motor isn’t getting the whole supply.",
    ),
    row(
      "kick",
      "Highest at the collector",
      "under 10",
      "V",
      (v) => v < 10,
      () => "The kick still has nowhere to go.",
    ),
    row("turns", "Starts and stops", "3 times", "of 3", (v) => v >= 3),
  ],
  train: [
    row("pulses", "Pulses", "20 or more", "a second", brisk, (v) =>
      v
        ? "She lurches. A smaller capacitor makes each beat shorter."
        : "No pulses at all. What is holding the transistor’s base?",
    ),
    row("speed", "Speed", "55–63", "%", steady, (v) =>
      v > 63
        ? "Too fast. The motor is on for too much of each beat."
        : "Too slow. The motor is off for too much of each beat.",
    ),
  ],
  curtain: [
    row(
      "opening",
      "Opening",
      "4 to 5",
      "V",
      within(4, 5),
      () => "The motor needs most of the supply.",
    ),
    row("closing", "Closing", "−4 to −5", "V", within(-5, -4), (v) =>
      v > 0
        ? "Still the same way round."
        : "The motor needs most of the supply.",
    ),
    row("rest", "Both let go", "0", "mA", (v) => Math.abs(v) < 0.01),
  ],
};
/** The order a visitor and the owner press the doorbell's buttons. */
const visit: [Knobs, boolean][] = [
  [{ bell: 1 }, true],
  [{}, true],
  [{ bell: 1 }, true],
  [{ clear: 1 }, false],
  [{}, false],
];
const same = (a: number, z: number) => Math.abs(a - z) < 1e-6;

/** Parallel resistors share a voltage drop. The sheet converts that
 * measurement to the combined current through the group. */
export function currentSpans(b: Board, r: Result, id: string) {
  const want = Math.abs(r.mA[id] ?? 0);
  if (!b.power || want < 0.01) return [];
  const groups = new Map<string, Part[]>();
  for (const p of b.parts) {
    if (!p.ohms) continue;
    const key = [r.node(p.a), r.node(p.b)].sort().join(":");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }
  return [...groups.values()].filter((group) =>
    same(
      group.reduce((sum, p) => sum + Math.abs(r.mA[p.id] ?? 0), 0),
      want,
    ),
  );
}

/** Equal currents in different eyes aren't interchangeable. Unplugging
 * the measured eye must stop the flow through its resistor group. */
export function owlDrops(b: Board, r: Result, eye: "amber" | "blue") {
  if (b.out || b.mode !== "V") return [];
  const groups = currentSpans(b, r, eye);
  if (!groups.length) return [];
  const unplugged = calm(b, "owl", {}, eye);
  if (unplugged.trip) return [];
  return groups.filter((group) =>
    group.every((p) => same(unplugged.mA[p.id] ?? 0, 0)),
  );
}

function owlReading(b: Board, r: Result, eye: "amber" | "blue") {
  if (!b.red || !b.black) return null;
  if (b.mode === "A") return measured(b, r, eye);
  return owlDrops(b, r, eye).some(([p]) => across(b, r, p.a, p.b) !== null)
    ? r.mA[eye]
    : null;
}

/** The current the player has actually measured through one device, by either method. */
export function measured(b: Board, r: Result, id: string): number | null {
  const want = Math.abs(r.mA[id] ?? 0);
  if (!b.power || !b.red || !b.black || want < 0.01) return null;
  if (b.mode === "A") return same(Math.abs(r.meterMA), want) ? want : null;
  if (b.mode !== "V") return null;
  return currentSpans(b, r, id).some(([p]) => across(b, r, p.a, p.b) !== null)
    ? want
    : null;
}
/** Voltage between two points, when the probes are on them. */
function across(b: Board, r: Result, hot: string, cold: string) {
  if (!b.power || b.mode !== "V" || !b.red || !b.black) return null;
  if (r.continuity(b.red, hot) && r.continuity(b.black, cold))
    return r.voltage(b.red, b.black);
  if (r.continuity(b.red, cold) && r.continuity(b.black, hot))
    return r.voltage(b.black, b.red);
  return null;
}

/** Writes down whatever the bench is showing right now. Returns the keys that changed. */
export function observe(k: Kind, b: Board, r: Result): string[] {
  const s = b.sheet,
    { knob } = b,
    news: string[] = [];
  const put = (key: string, v: number | null | undefined) => {
    if (v == null || (s[key] !== undefined && same(s[key], v))) return;
    s[key] = v;
    news.push(key);
  };
  if (!b.power || r.trip) return news;
  switch (k) {
    case "owl":
      if (!b.out) {
        put("amber", owlReading(b, r, "amber"));
        put("blue", owlReading(b, r, "blue"));
      } else {
        const other = b.out === "amber" ? "blue" : "amber";
        put(other + "Alone", r.mA[other] ?? 0);
      }
      break;
    case "lantern": {
      if (b.mode !== "A" || !b.red || !b.black) break;
      const seen = Math.abs(r.meterMA);
      if (seen < 0.01) break;
      const total = same(seen, r.supplyMA),
        lamp = same(seen, r.ledMA);
      if (total) put("total", seen);
      if (lamp) put("lamp", seen);
      if (!total && !lamp && same(seen + r.ledMA, r.supplyMA))
        put("other", seen);
      break;
    }
    case "music": {
      const v = across(b, r, "boxA", "boxK") ?? across(b, r, "boxA", "-");
      put(b.out ? "alone" : "loaded", v);
      break;
    }
    case "torch":
      if (!knob.reverse) {
        const v = measured(b, r, "led");
        if (s.backward === undefined) put("forward", v);
        else {
          put("again", r.ledMA);
          if (v) put("forward", v);
        }
      } else put("backward", r.ledMA);
      break;
    case "badge":
      if (knob.supply === 1 && knob.drift === -1) put("most", r.ledMA);
      if (knob.supply === -1 && knob.drift === 1) put("least", r.ledMA);
      break;
    case "moth":
      put("light" + (knob.light ?? 0), across(b, r, "moth", "-"));
      break;
    case "clock": {
      const [q] = fixtures.clock!;
      if (knob.signal) {
        put("signal", measured(b, r, "signal"));
        put("lamp", measured(b, r, "lamp") ?? lampByVolts(b, r));
        if ((r.mA["q-c"] ?? 0) > 1)
          put("across", across(b, r, pin(q, 1), pin(q, 3)));
      } else if (s.lamp !== undefined) put("rest", r.mA.lamp ?? 0);
      break;
    }
    case "lighthouse": {
      const [chip] = fixtures.lighthouse!;
      put("power", across(b, r, pin(chip, 8), pin(chip, 1)));
      break;
    }
    case "doorbell": {
      const next = visit.findIndex((_, i) => s["step" + (i + 1)] !== 1);
      if (next < 0) {
        if (knob.bell && knob.clear) put("both", glowing(r) ? 1 : 0);
        break;
      }
      const [want, lit] = visit[next];
      if (!!knob.bell !== !!want.bell || !!knob.clear !== !!want.clear) break;
      if (r.undecided.length || glowing(r) !== lit) {
        for (let i = 1; i <= visit.length; i++) delete s["step" + i];
        s["step" + (next + 1)] = 0;
        news.push("step");
      } else put("step" + (next + 1), 1);
      break;
    }
    case "dancer": {
      const going = (r.mA.motor ?? 0) > fullMA / 2;
      if (knob.turn) {
        put("motor", across(b, r, "motorA", "motorK"));
        if (going) s.went = 1;
      } else if (s.went) {
        s.went = 0;
        put("kick", r.kick);
        put("turns", Math.min(3, (s.turns ?? 0) + 1));
      }
      break;
    }
    case "curtain": {
      // The sign is the lesson here, so the sheet waits for red on Motor 1.
      const v =
        b.mode === "V" &&
        b.red &&
        b.black &&
        r.continuity(b.red, "motorL") &&
        r.continuity(b.black, "motorR")
          ? r.voltage(b.red, b.black)
          : null;
      if (knob.open && !knob.close) put("opening", v);
      if (knob.close && !knob.open) put("closing", v);
      if (!knob.open && !knob.close && s.opening && s.closing)
        put("rest", r.mA.motor ?? 0);
      break;
    }
  }
  return news;
}
function lampByVolts(b: Board, r: Result) {
  const v = across(b, r, "lampA", "lampK");
  return v && (r.mA.lamp ?? 0) > 0.01 ? r.mA.lamp : null;
}
/** What a trip teaches, for the jobs that ask about one. */
export function tripped(k: Kind, b: Board) {
  if (k === "dancer" && !b.knob.turn) b.sheet = { died: 1 };
  if (k !== "curtain" || !b.knob.open || !b.knob.close) return;
  b.sheet.both = 1;
  b.knob = {};
}
/** Checks one line of the cookie jar's truth table. */
export function checkKeys(b: Board, r: Result) {
  const { keyA = 0, keyB = 0 } = b.knob,
    key = `k${keyA}${keyB}`,
    code = 1 + keyA + 2 * keyB;
  if (b.sheet.last === code) return "repeat";
  b.sheet.last = code;
  const right = unlocked(r) === !!(keyA && keyB);
  b.sheet[key] = right ? Math.min(2, (b.sheet[key] ?? 0) + 1) : 0;
  return right ? "right" : "wrong";
}

/** Twenty badges from a box of real parts, including the worst pair the box allows. */
export function batch(b: Board, random = Math.random) {
  const lean = () => Math.cos(Math.PI * random());
  return Array.from({ length: 20 }, (_, i) => {
    const supply = i === 3 ? 1 : i === 11 ? -1 : lean(),
      drift = i === 3 ? -1 : i === 11 ? 1 : lean();
    return calm(b, "badge", { supply, drift }).ledMA;
  });
}

export const filled = (k: Kind, b: Board) =>
  (sheets[k] ?? []).every(
    ({ key, ok }) => b.sheet[key] !== undefined && ok(b.sheet[key]),
  );
/** Ready for its stamp: every line on the sheet passes, and so does the circuit itself. */
export const proven = (k: Kind, b: Board) =>
  !!sheets[k] &&
  b.power &&
  !b.out &&
  !b.knob.reverse &&
  filled(k, b) &&
  !works(k, b);

/** How brightly each of a gadget's lights should shine. 1 is as designed. */
export function glowOf(k: Kind, b: Board, r: Result, m = live()): number[] {
  switch (k) {
    case "dancer":
    case "train":
      return [Math.min(1, Math.abs(m.speed) * 1.3)];
    case "curtain":
    case "winch":
      return [m.at];
    case "pair":
    case "owl":
      return [(r.mA.amber ?? 0) / 4.4, (r.mA.blue ?? 0) / 4.3];
    case "music": {
      const v = r.voltage("boxA", "boxK") ?? 0;
      return [b.out ? 0 : within(3.2, 3.4)(v) ? 1 : v > 1 ? 0.2 : 0];
    }
    case "moth": {
      const v = r.voltage("moth", "-");
      return [v === null || v < 2 ? 0 : v > 3 ? 1 : 0.35];
    }
    case "clock":
    case "watch":
      return [(r.mA.lamp ?? 0) / 40];
    case "alarm":
      return [b.sheet.ring ? 1 : 0];
    case "jar":
      return [unlocked(r) ? 1 : 0];
    case "doorbell":
      return [glowing(r) ? 1 : 0];
  }
  return [r.ledMA / 4];
}
/** The line beneath the board that says what the gadget is doing. */
export function status(k: Kind, b: Board, r: Result, m = live()): string {
  const mA = (v = 0) => v.toFixed(2) + " mA";
  switch (k) {
    case "dancer":
      return (
        (b.knob.turn && (r.mA.motor ?? 0) > 1
          ? "She’s spinning."
          : m.speed > 0.05
            ? "She’s slowing down."
            : "She’s standing still.") +
        ` Motor · ${mA(r.mA.motor)}${r.partly.length ? " · half on" : ""}`
      );
    case "train":
      return `Speed · ${Math.round(m.speed * 100)}%${unsure(r)}`;
    case "curtain":
    case "winch": {
      const i = r.mA.motor ?? 0,
        half = r.partly.length ? " A transistor is only half on." : "";
      return (
        (Math.abs(i) > 1
          ? i > 0
            ? m.at < 1
              ? "The curtain is opening."
              : "The curtain is open. The motor’s clutch is slipping."
            : m.at > 0
              ? "The curtain is closing."
              : "The curtain is closed. The motor’s clutch is slipping."
          : m.at === 1
            ? "The curtain is open."
            : m.at
              ? "The curtain has stopped part way."
              : "The curtain is closed.") + half
      );
    }
    case "pair":
    case "owl":
      return `Amber · ${b.out === "amber" ? "unplugged" : mA(r.mA.amber)}　Blue · ${b.out === "blue" ? "unplugged" : mA(r.mA.blue)}`;
    case "music": {
      if (b.out) return "Music box unplugged";
      const v = r.voltage("boxA", "boxK");
      return v === null
        ? "The music box has no voltage."
        : within(3.2, 3.4)(v)
          ? "The music box is playing."
          : "The music box sulks.";
    }
    case "moth": {
      const v = r.voltage("moth", "-");
      return v === null
        ? "The moth can’t tell. Its input isn’t connected."
        : v < 2
          ? "The moth is asleep."
          : v > 3
            ? "The moth is glowing."
            : "The moth can’t decide.";
    }
    case "clock":
      return `Lamp · ${mA(r.mA.lamp)}${r.partly.length ? " · half on" : ""}`;
    case "watch":
      return (r.mA.lamp ?? 0) > 1 ? "Harbor lamp on" : "Harbor lamp off";
    case "alarm":
      return b.knob.start
        ? "Dozing…"
        : b.sheet.ring
          ? "Ringing!"
          : "Ready. Press Start.";
    case "jar":
      return (
        (unlocked(r) ? "The jar is open." : "The jar is locked.") + unsure(r)
      );
    case "doorbell":
      return (
        (glowing(r) ? "The light is on." : "The light is off.") + unsure(r)
      );
    case "jukebox":
    case "lighthouse":
      return (
        (r.ledMA > 0.1 ? "The light is on." : "The light is off.") + unsure(r)
      );
  }
  return "LED current · " + mA(r.ledMA);
}
const unsure = (r: Result) =>
  r.undecided.length ? " An input is undecided." : "";
export { jukeFaults, low, high };
export type { Part };
