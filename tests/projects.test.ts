import { repairGuide } from "../src/repair-guide";
import assert from "node:assert/strict";
import test from "node:test";
import {
  board,
  checked,
  edge,
  fits,
  fresh,
  haunt,
  jobs,
  kind,
} from "../src/game";
import {
  batch,
  beat,
  bench,
  checkKeys,
  delay,
  lap,
  tripped,
  observe,
  proven,
  sheets,
  watchTest,
  spec,
  works,
} from "../src/bench";
import {
  cap,
  diode,
  fixtures,
  jukeFaults,
  jukebox,
  pin,
  projects,
  rigFor,
} from "../src/jobs";
import { live, solve, type Part } from "../src/circuit";
import type { Kind } from "../src/cast";

const near = (v: number | null | undefined, want: number, by = 0.006) =>
  assert.ok(v != null && Math.abs(v - want) <= by, `${v} ≠ ${want}`);
const rest = (k: Kind, parts: Part[], knob = {}, out = "") =>
  solve(parts, true, rigFor(k, { out, knob }));
/** Adds and swaps parts the way a player would, checking that each one physically fits. */
function rewire(k: Kind, parts: Part[], remove: string[], add: Part[]) {
  const next = parts.filter((p) => !remove.includes(p.id));
  for (const p of add) {
    assert.equal(fits(next, p.a, p.b, p.kind, k), "", `${k}: ${p.id}`);
    next.push(p);
  }
  return next;
}
const ohms = (parts: Part[], id: string, v: number) =>
  parts.map((p) => (p.id === id ? { ...p, ohms: v } : p));

export const fixes: Record<string, () => Part[]> = {
  owl: () =>
    rewire(
      "owl",
      board("owl").parts,
      ["j", "r"],
      [edge("n", "D2", "D6", 680), edge("m", "B2", "B11", 470)],
    ),
  lantern: () => rewire("lantern", board("lantern").parts, ["x"], []),
  music: () =>
    rewire(
      "music",
      board("music").parts,
      [],
      [edge("t", "B2", "B7", 1000), edge("u", "C7", "C13", 2200)],
    ),
  torch: () =>
    rewire(
      "torch",
      ohms(board("torch").parts, "r", 470),
      ["j"],
      [diode("d", "D11", "D16")],
    ),
  badge: () => ohms(board("badge").parts, "r", 820),
  moth: () => ohms(board("moth").parts, "r", 10000),
  clock: () =>
    rewire(
      "clock",
      board("clock").parts,
      ["la", "lk"],
      [
        edge("la", "lampA", "B2"),
        edge("lk", "lampK", "A9"),
        edge("r", "D5", "D10", 1000),
        edge("e", "D11", "D16"),
      ],
    ),
  alarm: () =>
    rewire(
      "alarm",
      board("alarm").parts,
      [],
      [edge("r", "C4", "C9", 47000), cap("c", "D9", "D16", 100)],
    ),
  lighthouse: () =>
    rewire(
      "lighthouse",
      ohms(board("lighthouse").parts, "r2", 68000),
      ["v"],
      [edge("v", "P5", "A6")],
    ),
  jar: () =>
    rewire("jar", board("jar").parts, [], [edge("pb", "J6", "Q9", 10000)]),
  doorbell: () =>
    rewire(
      "doorbell",
      board("doorbell").parts,
      [],
      [edge("x", "G5", "G10"), edge("y", "I8", "I7")],
    ),
  jukebox: () => jukebox([]),
  watch: () => night(22000),
  dancer: () =>
    rewire("dancer", board("dancer").parts, [], [diode("d", "E9", "E2")]),
  train: () =>
    rewire(
      "train",
      ohms(board("train").parts, "r2", 22000),
      ["th", "c1"],
      [edge("th", "A10", "H6"), cap("c1", "I5", "Q6", 1)],
    ),
  curtain: () =>
    rewire(
      "curtain",
      board("curtain").parts,
      [],
      [
        edge("x", "G8", "G4", 1000),
        edge("y", "J3", "Q3"),
        edge("z", "D5", "D14", 1000),
      ],
    ),
};
const night = (partner: number) =>
  rewire(
    "watch",
    board("watch").parts,
    [],
    [
      edge("top", "P5", "A8", partner),
      edge("sn", "sensor", "B8"),
      edge("d", "C8", "G1"),
      edge("set", "set", "G2"),
      edge("pd", "J2", "Q5", 10000),
      edge("n1", "G3", "G4"),
      edge("n2", "H11", "H5"),
      edge("rb", "I6", "I13", 1000),
      edge("b", "H13", "D15"),
      edge("e", "D16", "Q14"),
      edge("l", "lampK", "A14"),
    ],
  );

test("every gadget arrives broken, and the intended repair passes the whole requirement", () => {
  for (const k of projects.slice(2)) {
    assert.notEqual(works(k, board(k)), "", k + " should arrive broken");
    const b = board(k);
    b.parts = fixes[k]();
    assert.equal(works(k, b), "", k);
    const s = fresh();
    s.boards[k] = b;
    assert.deepEqual(checked(structuredClone(s)).boards[k].parts, b.parts, k);
  }
});

test("owl: one eye starves the other, and each eye then stands alone", () => {
  const b = board("owl");
  near(rest("owl", b.parts).mA.amber, 9.09);
  assert.equal(rest("owl", b.parts).mA.blue, 0);
  near(rest("owl", b.parts, {}, "amber").mA.blue, 6.06);
  const r = rest("owl", fixes.owl());
  near(r.mA.amber, 4.41);
  near(r.mA.blue, 4.26);
});

test("owl: two parallel 1 kΩ resistors carry 4 mA together, not 2 mA", () => {
  const b = board("owl");
  b.parts = rewire(
    "owl",
    fixes.owl(),
    ["m"],
    [edge("x", "B2", "B11", 1000), edge("y", "C11", "C2", 1000)],
  );
  b.power = true;
  assert.equal(works("owl", b), "");
  const read = (out: string, red = "", black = "") => {
    Object.assign(b, { out, red, black });
    return observe("owl", b, bench("owl", b));
  };
  read("amber");
  read("blue");
  assert.deepEqual(read("", "E6", "E2"), ["amber"]);
  assert.deepEqual(read("", "E6", "E11"), []);
  assert.equal(proven("owl", b), false);
  assert.deepEqual(read("", "E2", "E11"), ["blue"]);
  near(b.sheet.blue, 4);
  assert.equal(proven("owl", b), true);
});

test("owl: matching current in the other branch cannot fill both rows", () => {
  const b = board("owl");
  b.parts = rewire(
    "owl",
    fixes.owl(),
    ["m", "n"],
    [
      // Three 235 Ω sections in series give amber 705 Ω.
      edge("a1", "B2", "B10", 470),
      edge("a2", "C2", "C10", 470),
      edge("a3", "D10", "D15", 470),
      edge("a4", "E10", "E15", 470),
      edge("a5", "B15", "B6", 470),
      edge("a6", "C15", "C6", 470),
      edge("b1", "D2", "D11", 470),
    ],
  );
  b.power = true;
  b.red = "E2";
  b.black = "E11";
  const r = bench("owl", b);
  near(r.mA.amber, 4.26);
  near(r.mA.blue, 4.26);
  assert.deepEqual(observe("owl", b, r), ["blue"]);
});

test("lantern: the meter adds up the branches and its fuse protects the supply", () => {
  const b = { ...board("lantern"), power: true, mode: "A" as const };
  near(rest("lantern", b.parts).supplyMA, 19.56);
  const lead = b.parts.find((p) => p.id === "s")!;
  lead.b = "A4";
  Object.assign(b, { red: "+", black: "B2" });
  let r = bench("lantern", b);
  near(r.meterMA, 19.56);
  assert.deepEqual(observe("lantern", b, r), ["total"]);
  lead.b = "A2";
  b.parts = b.parts.filter((p) => p.id !== "x2");
  Object.assign(b, { red: "F8", black: "E16" });
  r = bench("lantern", b);
  near(r.meterMA, 15.15);
  assert.deepEqual(observe("lantern", b, r), ["other"]);
  Object.assign(b, { red: "+", black: "-" });
  r = bench("lantern", b);
  assert.ok(r.fuse);
  assert.match(r.trip!, /Fuse/);
});

test("music box: a perfect unloaded divider sags, a stiffer one holds", () => {
  const at = (top: number, bottom: number, out = "") =>
    rest(
      "music",
      [
        ...board("music").parts,
        edge("t", "B2", "B7", top),
        edge("u", "C7", "C13", bottom),
      ],
      {},
      out,
    ).voltage("boxA", "boxK");
  near(at(3300, 6800), 2.75);
  near(
    solve(
      [
        ...board("music").parts,
        edge("t", "B2", "B7", 3300),
        edge("u", "C7", "C13", 6800),
      ],
      true,
      rigFor("music", { out: "box", knob: {} }),
    ).voltage("B7", "-"),
    3.37,
  );
  near(at(330, 680), 3.29);
  near(at(1000, 2200), 3.22);
  near(at(2200, 6800), 3.24);
});

test("torch: a diode costs 0.7 V, and going without one costs an LED", () => {
  const b = board("torch");
  assert.match(rest("torch", b.parts, { reverse: 1 }).trip!, /backwards/);
  const parts = fixes.torch();
  near(rest("torch", parts).ledMA, 4.89);
  near(rest("torch", ohms(parts, "r", 680)).ledMA, 3.38);
  assert.equal(rest("torch", parts, { reverse: 1 }).ledMA, 0);
  const wrongWay = parts.map((p) =>
    p.id === "d" ? { ...p, a: p.b, b: p.a } : p,
  );
  assert.equal(rest("torch", wrongWay).ledMA, 0);
});

test("badges: only 820 Ω survives both corners, and the batch shows the rest failing", () => {
  const b = board("badge");
  for (const [v, most, least] of [
    [680, 5.03, 3.85],
    [820, 4.17, 3.19],
    [1000, 3.42, 2.62],
  ]) {
    b.parts = ohms(b.parts, "r", v);
    Object.assign(b, { power: true, knob: { supply: 1, drift: -1 } });
    near(bench("badge", b).ledMA, most);
    b.knob = { supply: -1, drift: 1 };
    near(bench("badge", b).ledMA, least);
    const good = batch(b).filter((ma) => ma >= 3 && ma <= 5).length;
    assert.equal(good === 20, v === 820);
  }
});

test("moth and night watch: the sensor's partner decides who wakes", () => {
  for (const [v, ...want] of [
    [1000, 2.5, 4.17, 4.95],
    [10000, 0.45, 1.67, 4.55],
    [100000, 0.05, 0.24, 2.5],
  ])
    want.forEach((volts, light) =>
      near(
        rest("moth", ohms(board("moth").parts, "r", v), { light }).voltage(
          "moth",
          "-",
        ),
        volts,
      ),
    );
  const b = board("watch");
  b.parts = night(10000);
  // An evening room leaves the chip undecided at 1.67 V.
  assert.equal(watchTest(b, spec[3]), "undecided");
  assert.notEqual(works("watch", b), "");
  b.parts = night(22000);
  assert.deepEqual(
    spec.map((c) => watchTest(b, c)),
    ["dark", "dark", "dark", "dark", "dark", "flash"],
  );
});

test("clock: the base resistor decides between half on, right and overloaded", () => {
  const at = (v: number) =>
    rest("clock", ohms(fixes.clock(), "r", v), { signal: 1 });
  const weak = at(10000);
  near(weak.mA.lamp, 21.5);
  near(weak.voltage("A9", "A11"), 2.42);
  assert.deepEqual(weak.partly, ["q"]);
  near(at(680).mA.signal, 6.32);
  for (const v of [1000, 2200]) {
    near(at(v).mA.lamp, 40);
    near(at(v).voltage("A9", "A11"), 0.2);
    assert.ok(at(v).mA.signal < 5);
  }
  near(rest("clock", fixes.clock(), { signal: 0 }).mA.lamp, 0);
  assert.match(
    rest("clock", board("clock").parts, { signal: 1 }).trip!,
    /42 mA/,
  );
});

test("alarm: resistance times capacitance sets the nap, and a full capacitor shortens it", () => {
  const b = board("alarm");
  b.parts = fixes.alarm();
  near(delay(b), 4.8, 0.03);
  const [r, c] = [
    b.parts.find((p) => p.id === "r")!,
    b.parts.find((p) => p.id === "c")!,
  ];
  r.ohms = 10000;
  near(delay(b), 1.02, 0.02);
  c.uf = 470;
  near(delay(b), 4.8, 0.03);
});

test("lighthouse: a tiny timing resistor only looks steady", () => {
  const b = board("lighthouse");
  b.parts = fixes.lighthouse();
  near(beat("lighthouse", b, (r) => r.ledMA).period, 1.012, 0.03);
  b.parts = ohms(b.parts, "r2", 6800);
  near(beat("lighthouse", b, (r) => r.ledMA).period, 0.164, 0.02);
});

test("cookie jar: a floating input is undecided and passes only by luck", () => {
  const b = { ...board("jar"), power: true, knob: { keyA: 1, keyB: 0 } };
  const m = live();
  const [chip] = fixtures.jar!;
  assert.deepEqual(bench("jar", b, m).undecided, [pin(chip, 2)]);
  m.noise[pin(chip, 2)] = true;
  assert.equal(checkKeys(b, bench("jar", b, m)), "wrong");
  b.parts = fixes.jar();
  assert.deepEqual(bench("jar", b).undecided, []);
  for (const twice of [0, 1])
    for (const n of [0, 1, 2, 3]) {
      b.knob = { keyA: n & 1, keyB: n >> 1 };
      assert.equal(checkKeys(b, bench("jar", b)), "right", String(twice));
      assert.equal(checkKeys(b, bench("jar", b)), "repeat");
    }
  assert.ok(proven("jar", b));
});

test("doorbell: two gates remember the last button", () => {
  const b = { ...board("doorbell"), power: true };
  b.parts = fixes.doorbell();
  const m = live();
  const press = (knob: Record<string, number>) => {
    b.knob = knob;
    return observe("doorbell", b, bench("doorbell", b, m, 1 / 60));
  };
  press({ clear: 1 });
  for (const knob of [{ bell: 1 }, {}, { bell: 1 }, {}, { clear: 1 }, {}])
    press(knob as any);
  assert.ok(proven("doorbell", b), JSON.stringify(b.sheet));
  press({ bell: 1, clear: 1 });
  assert.equal(b.sheet.both, 0);
});

test("jukebox: every pair of faults breaks it, and only the clean circuit plays", () => {
  for (let i = 0; i < jukeFaults.length; i++) {
    const one = board("jukebox", [i, i]);
    assert.notEqual(works("jukebox", one), "", jukeFaults[i]);
    for (let j = i + 1; j < jukeFaults.length; j++) {
      const b = board("jukebox", [i, j]);
      assert.notEqual(works("jukebox", b), "", jukeFaults[i] + jukeFaults[j]);
      const s = fresh();
      s.boards.jukebox = b;
      checked(structuredClone(s));
    }
  }
});

test("a save from before the new chapters keeps its progress and gains the new benches", () => {
  const old = JSON.parse(JSON.stringify(fresh()));
  old.done = ["robot", "radio"];
  old.course.completed = [1, 2, 3, 4, 5, 6, 7];
  for (const j of jobs) {
    if (projects.slice(2).includes(kind(j) as any)) delete old.boards[j];
    else
      for (const key of ["out", "knob", "sheet", "faults", "blame", "log"])
        delete old.boards[j][key];
  }
  const s = checked(old);
  assert.deepEqual(s.done, ["robot", "radio"]);
  assert.deepEqual(s.course.completed, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(s.boards.owl.parts.length, 10);
  assert.deepEqual(s.boards.radio.knob, {});
  assert.ok(
    Object.keys(sheets).every((k) =>
      (projects as readonly string[]).includes(k),
    ),
  );
});

test("overloads blame the part that's really unprotected, and two blocked parts just stay dark", () => {
  const dark = rewire(
    "torch",
    board("torch").parts,
    ["j"],
    [diode("d", "D16", "D11")],
  );
  const r = rest("torch", dark);
  assert.equal(r.trip, null);
  assert.equal(r.ledMA, 0);
  const bare = fixes
    .clock()
    .map((p) => (p.id === "r" ? edge("r", p.a, p.b) : p));
  assert.match(rest("clock", bare, { signal: 1 }).trip!, /transistor’s base/);
  assert.match(
    rest("torch", [
      ...board("torch").parts,
      edge("x", "E2", "F2"),
      diode("d", "G2", "G8"),
      edge("y", "H8", "C16"),
    ]).trip!,
    /Diode overload/,
  );
  assert.match(
    rest("torch", [
      ...board("torch").parts.filter((p) => p.id !== "r"),
      edge("r", "D2", "D7"),
    ]).trip!,
    /LED overload/,
  );
});

test("night watch: one gate driving the timer's reset pin is a fair design", () => {
  const b = board("watch");
  b.parts = rewire(
    "watch",
    b.parts,
    ["re"],
    [
      edge("top", "P5", "A8", 22000),
      edge("sn", "sensor", "B8"),
      edge("d", "C8", "G1"),
      edge("set", "set", "G2"),
      edge("pd", "J2", "Q5", 10000),
      edge("n1", "G3", "I12"),
      edge("rb", "I11", "E15", 1000),
      edge("e", "D16", "Q14"),
      edge("l", "lampK", "A14"),
    ],
  );
  assert.deepEqual(
    spec.map((c) => watchTest(b, c)),
    ["dark", "dark", "dark", "dark", "dark", "flash"],
  );
  assert.equal(works("watch", b), "");
});

test("jukebox: a new haunting never repeats the last one", () => {
  let last = haunt();
  for (let i = 0; i < 400; i++) {
    const next = haunt(last);
    assert.notDeepEqual(next, last);
    assert.notEqual(next[0], next[1]);
    last = next;
  }
});

test("night watch: a trip is named, not called half on", () => {
  const b = board("watch");
  b.parts = night(22000).filter((p) => p.id !== "rb");
  b.parts.push(edge("rb", "I6", "I13"));
  b.power = true;
  assert.match(
    watchTest(
      b,
      spec.find((c) => c.flash)!,
    ),
    /overload|resistor/i,
  );
});

/** Runs the bench for a while with its own memory. */
const run = (
  k: Kind,
  b: ReturnType<typeof board>,
  memory: ReturnType<typeof live>,
  seconds: number,
  dt = 0.005,
) => {
  let r = bench(k, b, memory, dt);
  for (let t = dt; t < seconds; t += dt) r = bench(k, b, memory, dt);
  return r;
};

test("dancer: the kick kills a bare transistor, and a diode tames it", () => {
  const b = { ...board("dancer"), power: true },
    memory = live();
  b.knob = { turn: 1 };
  near(run("dancer", b, memory, 1).mA.motor, 48, 0.2);
  assert.ok(memory.speed > 0.8);
  b.knob = { turn: 0 };
  const dead = bench("dancer", b, memory, 0.005);
  assert.match(dead.trip ?? "", /kick went past 40 V/);
  tripped("dancer", b);
  assert.deepEqual(b.sheet, { died: 1 });

  b.parts = fixes.dancer();
  const fresh = live();
  b.sheet = {};
  Object.assign(b, { red: "motorA", black: "motorK" });
  for (let i = 0; i < 3; i++) {
    b.knob = { turn: 1 };
    observe("dancer", b, run("dancer", b, fresh, 0.2));
    b.knob = { turn: 0 };
    const off = bench("dancer", b, fresh, 0.005);
    assert.equal(off.trip, null);
    near(off.kick, 5.7);
    observe("dancer", b, off);
  }
  near(b.sheet.motor, 4.8, 0.02);
  near(b.sheet.kick, 5.7);
  assert.equal(b.sheet.turns, 3);
  assert.ok(proven("dancer", b));

  // The wrong way round, the diode is a short circuit.
  b.parts = rewire(
    "dancer",
    board("dancer").parts,
    [],
    [diode("d", "E2", "E9")],
  );
  b.knob = { turn: 1 };
  assert.match(
    bench("dancer", b, live(), 0.005).trip ?? "",
    /diode let current/,
  );
});

test("train: the share sets the speed and the capacitor sets the beat", () => {
  const b = board("train");
  assert.deepEqual(lap(b), { trip: "", pulses: 0, speed: lap(b).speed });
  assert.ok(lap(b).speed > 95);
  b.parts = fixes.train();
  let { pulses, speed } = lap(b);
  near(pulses, 1 / (0.693 * 54000 * 1e-6), 1);
  near(speed, 59, 2);
  // Ten times the capacitor is the same speed, but she lurches.
  const slow = b.parts.map((p) => (p.id === "c1" ? { ...p, uf: 10 } : p));
  ({ pulses, speed } = lap({ ...b, parts: slow }));
  near(pulses, 2.7, 0.2);
  near(speed, 59, 3);
  for (const [r2, inside] of [
    [10000, false],
    [22000, true],
    [68000, false],
  ] as const) {
    const at = lap({ ...b, parts: ohms(b.parts, "r2", r2) }).speed;
    assert.equal(at >= 55 && at <= 63, inside, r2 + " gives " + at);
  }
  // Without its diode the pulsing motor kills the transistor.
  const bare = b.parts.filter((p) => p.kind !== "diode");
  assert.match(lap({ ...b, parts: bare }).trip, /kick/);
});

test("curtain: two buttons, two directions, and never both", () => {
  const b = { ...board("curtain"), power: true };
  near(rest("curtain", b.parts, { open: 1 }).mA.motor, 46, 0.5);
  near(rest("curtain", b.parts, { close: 1 }).mA.motor, 0, 0.01);
  b.parts = fixes.curtain();
  Object.assign(b, { red: "motorL", black: "motorR" });
  const memory = live(),
    hold = (knob: Record<string, number>, seconds = 0.1) => {
      b.knob = knob;
      const r = run("curtain", b, memory, seconds);
      observe("curtain", b, r);
      return r;
    };
  hold({ open: 1 }, 4);
  assert.equal(memory.at, 1);
  hold({});
  hold({ close: 1 }, 1);
  assert.ok(memory.at > 0 && memory.at < 1);
  hold({}, 2);
  assert.equal(memory.speed, 0);
  near(b.sheet.opening, 4.6, 0.05);
  near(b.sheet.closing, -4.6, 0.05);
  assert.equal(b.sheet.rest, 0);
  assert.ok(proven("curtain", b));
  assert.match(hold({ open: 1, close: 1 }).trip ?? "", /Both sides/);
  tripped("curtain", b);
  assert.deepEqual(b.knob, {});
  assert.equal(b.sheet.both, 1);
  // The probes the wrong way round would teach the wrong sign.
  Object.assign(b, { red: "motorR", black: "motorL", sheet: {} });
  hold({ open: 1 });
  assert.deepEqual(b.sheet, {});
  // A weaker push leaves a transistor half on.
  const weak = ohms(b.parts, "z", 10000);
  assert.notEqual(works("curtain", { ...b, parts: weak }), "");
});
test("repair guides follow the checks still missing after power cycling or resuming", () => {
  for (const k of projects.slice(2)) {
    const b = board(k);
    b.parts = fixes[k]();
    const rows = sheets[k]!;
    const guide = () => repairGuide(k, b, bench(k, b))!;
    assert.equal(guide().step, k === "owl" ? 2 : 1, k);
    b.power = true;
    const valid = [0, 1, 2, 3, 3.3, 4, 4.5, 5, 20, 40, 60, -4.5];
    for (const row of rows) {
      const value = valid.find((v) => row.ok(v));
      assert.notEqual(value, undefined, k + " " + row.key);
      b.sheet[row.key] = value!;
    }
    if (k === "watch")
      for (const { key } of rows) b.sheet["e" + key.slice(1)] = 1;
    assert.equal(proven(k, b), true, k);
    assert.equal(guide().step, guide().total, k);
    b.power = false;
    assert.equal(proven(k, b), false, k);
    assert.match(guide().text, /Turn on/i, k);
    b.power = true;
    for (const { key } of rows) {
      const saved = b.sheet[key];
      delete b.sheet[key];
      assert.equal(proven(k, b), false, k + " " + key);
      assert.equal(guide().row, key, k + " " + key);
      assert.doesNotMatch(
        guide().text,
        /undefined|NaN|Stamp ticket/,
        k + " " + key,
      );
      b.sheet[key] = saved;
    }
  }
});

test("the music box needs reconnecting even when both readings passed", () => {
  const b = board("music");
  b.parts = fixes.music();
  Object.assign(b, { power: true, mode: "V", red: "boxA", black: "-" });
  const guide = () => {
    const r = bench("music", b);
    observe("music", b, r);
    return repairGuide("music", b, r)!;
  };
  assert.match(guide().text, /Unplug the music box/);
  b.out = "box";
  assert.match(guide().text, /Plug in the music box/);
  assert.equal(proven("music", b), false);
  b.out = "";
  guide();
  assert.equal(proven("music", b), true);
});

test("cookie jar instructions never suggest repeating the same pair", () => {
  const b = board("jar");
  b.parts = fixes.jar();
  b.power = true;
  for (let i = 1; i <= 8; i++) {
    const g = repairGuide("jar", b, bench("jar", b))!;
    assert.equal(g.step, i);
    const [, a, z] = g.row!;
    b.knob = { keyA: Number(a), keyB: Number(z) };
    assert.equal(checkKeys(b, bench("jar", b)), "right");
  }
  assert.equal(proven("jar", b), true);
  b.sheet.k11 = 1;
  b.sheet.last = 4;
  assert.match(repairGuide("jar", b, bench("jar", b))!.text, /different pair/);
});

test("clock guide's probe targets actually record each measurement", () => {
  const b = board("clock");
  b.parts = fixes.clock();
  b.power = true;
  b.knob.signal = 1;
  for (const key of ["signal", "lamp", "across"]) {
    b.red = b.black = "";
    const g = repairGuide("clock", b, bench("clock", b))!;
    [b.red, b.black] = g.targets;
    assert.deepEqual(observe("clock", b, bench("clock", b)), [key]);
  }
  assert.match(
    repairGuide("clock", b, bench("clock", b))!.text,
    /Chime to Off/,
  );
  b.knob.signal = 0;
  observe("clock", b, bench("clock", b));
  assert.ok(proven("clock", b));
});

test("a working torch with two 1 kΩ resistors can record its 4.6 mA and finish", () => {
  const b = board("torch");
  b.parts = rewire(
    "torch",
    fixes.torch(),
    ["r"],
    [edge("r1", "D2", "D7", 1000), edge("r2", "C7", "C2", 1000)],
  );
  b.power = true;
  assert.equal(works("torch", b), "");
  [b.red, b.black] = repairGuide("torch", b, bench("torch", b))!.targets;
  for (const reverse of [0, 1, 0]) {
    b.knob.reverse = reverse;
    observe("torch", b, bench("torch", b));
  }
  near(b.sheet.forward, 4.6);
  assert.ok(proven("torch", b));
});

test("the curtain guide corrects reversed probes and releases Open before Close", () => {
  const b = board("curtain");
  b.parts = fixes.curtain();
  Object.assign(b, {
    power: true,
    knob: { open: 1 },
    red: "motorR",
    black: "motorL",
  });
  const memory = live();
  const guide = () => {
    const r = run("curtain", b, memory, 0.1);
    observe("curtain", b, r);
    return repairGuide("curtain", b, r)!;
  };
  [b.red, b.black] = guide().targets;
  assert.deepEqual([b.red, b.black], ["motorL", "motorR"]);
  assert.match(guide().text, /Let go under Open/);
  b.knob.open = 0;
  assert.match(guide().text, /Hold Close/);
  b.knob.close = 1;
  assert.match(guide().text, /Let go for both/);
  assert.equal(proven("curtain", b), false);
  b.knob.close = 0;
  guide();
  assert.ok(proven("curtain", b));
});

test("the moth guide follows the missing light level when tested out of order", () => {
  const b = board("moth");
  b.parts = fixes.moth();
  b.power = true;
  b.mode = "C";
  const guide = () => {
    const r = bench("moth", b);
    observe("moth", b, r);
    return repairGuide("moth", b, r)!;
  };
  assert.match(guide().text, /Select V/);
  b.mode = "V";
  [b.red, b.black] = guide().targets;
  b.knob.light = 2;
  assert.match(guide().text, /Blind to Open/);
  b.knob.light = 0;
  assert.match(guide().text, /Blind to Half/);
  b.knob.light = 1;
  guide();
  assert.ok(proven("moth", b));
});
