import assert from "node:assert/strict";
import test from "node:test";
import {
  example,
  checked,
  fresh,
  board,
  points,
  dist,
  fits,
  edge,
} from "../src/game.ts";
import { solve } from "../src/circuit.ts";

test("all 170 holes line up with real strips and the isolation gap", () => {
  const keys = Object.keys(points).filter((k) => /^[A-J]\d+$/.test(k));
  assert.equal(keys.length, 170);
  const r = solve([], false);
  for (const k of keys) {
    const strip = keys.filter((a) => r.continuity(a, k));
    assert.equal(strip.length, 5);
    for (const a of strip) assert.equal(a.slice(1), k.slice(1));
  }
  assert.ok(Math.abs(dist(points.E1, points.F1) - 7.62) < 1e-6);
  assert.ok(Math.abs(dist(points.A1, points.A17) - 16 * 2.54) < 1e-6);
});
test("one wrong return lead causes the robot fault", () => {
  const b = board("robot");
  assert.equal(solve(b.parts, true).ledMA, 0);
  b.parts.find((p) => p.id === "j")!.b = "B16";
  assert.ok(solve(b.parts, true).ledMA > 4);
});
test("component constraints are physical, and shorts can be built and diagnosed", () => {
  assert.match(fits([], "A4", "A5", 330), /spacings/);
  assert.match(fits([], "+", "A5", 680), /breadboard/);
  assert.match(fits(example(), "A2", "B4"), /occupied/);
  assert.equal(fits(example(), "B2", "C16"), "");
  assert.ok(solve([...example(), edge("short", "B2", "C16")], true).trip);
});
test("round trips all four comparison setups and rejects an invalid file", () => {
  for (const a of [true, false])
    for (const b of [true, false]) {
      const s = fresh();
      s.boards.compare.parts = example(a, b);
      const saved = JSON.parse(JSON.stringify(s));
      assert.deepEqual(checked(saved), saved);
    }
  for (const id of ["K1", "A18", "__proto__", "A0", "<script>"]) {
    const s = fresh();
    s.boards.robot.parts[0].a = id;
    assert.throws(() => checked(s));
  }
  const s = fresh();
  s.boards.robot.parts[0].b = "A7";
  assert.throws(() => checked(s));
});

test("pre-lesson workshops keep the saved repair and sandbox", () => {
  const legacy = JSON.parse(JSON.stringify(fresh()));
  legacy.job = "robotLab";
  legacy.done = ["robot"];
  legacy.step = 4;
  legacy.boards.robotLab.parts = example(true, true);
  delete legacy.course;
  delete legacy.boards.lesson;
  const migrated = checked(legacy);
  assert.deepEqual(migrated.boards.robotLab.parts, example(true, true));
  assert.deepEqual(migrated.done, ["robot"]);
  assert.equal(migrated.course.back, "robotLab");
  assert.equal(migrated.job, "robotLab");
  assert.equal(migrated.course.lesson, 1);
});
