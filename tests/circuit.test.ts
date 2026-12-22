import assert from "node:assert/strict";
import test from "node:test";
import { solve, type Part } from "../src/circuit.ts";

function wire(a: string, b: string): Part {
  return { id: a + b, kind: "wire", a, b };
}
function resistor(a: string, b: string, ohms: number): Part {
  return { id: a + b + ohms, kind: "resistor", a, b, ohms };
}
function near(actual: number | null, expected: number) {
  assert.ok(
    actual !== null && Math.abs(actual - expected) < 1e-8,
    `${actual} ≠ ${expected}`,
  );
}

test("all 170 holes belong to 34 distinct strips", () => {
  const { node } = solve([], false);
  const strips = new Set<string>();
  for (let i = 1; i <= 17; i++) {
    for (const rows of ["ABCDE", "FGHIJ"]) {
      const strip = node(rows[0] + i);
      for (const row of rows) assert.equal(node(row + i), strip);
      strips.add(strip);
    }
  }
  assert.equal(strips.size, 34);
});

test("only shared strips and jumper endpoints provide continuity", () => {
  const parts = [
    wire("A1", "J17"),
    wire("A17", "J1"),
    resistor("B1", "B17", 330),
  ];
  const off = solve(parts, false);
  assert.ok(off.continuity("E1", "F17"));
  assert.ok(!off.continuity("E1", "F1"));
  const joined = solve([...parts, wire("F1", "F17")], false);
  assert.ok(joined.continuity("E1", "E17"));
});

for (const first of ["resistor", "LED"]) {
  for (const branch of [false, true]) {
    test(`${first} first, branch ${branch}`, () => {
      const high = first === "resistor";
      const parts = high
        ? [resistor("+", "A2", 680), wire("C2", "anode"), wire("cathode", "-")]
        : [
            wire("+", "anode"),
            wire("cathode", "F15"),
            resistor("J15", "-", 680),
          ];
      const mid = high ? "E2" : "G15";
      if (branch) parts.push(resistor(mid, "-", 330));
      const result = solve(parts, true);
      assert.equal(result.trip, null);
      const v = high ? (branch ? (5 * 330) / 1010 : 2) : 3;
      near(result.voltage(mid, "-"), v);
      near(result.voltage("-", mid), -v);
      near(
        result.ledMA,
        branch ? (high ? 0 : 3000 / 680 + 3000 / 330) : 3000 / 680,
      );
      if (!branch)
        near(high ? result.voltage("+", mid) : result.voltage(mid, "-"), 3);
    });
  }
}

test("open return and detached islands float without disturbing the supply", () => {
  const result = solve(
    [
      resistor("+", "anode", 680),
      wire("cathode", "A1"),
      resistor("F1", "F2", 330),
      resistor("F2", "F3", 680),
      resistor("F3", "F1", 680),
    ],
    true,
  );
  assert.equal(result.trip, null);
  assert.equal(result.ledMA, 0);
  assert.equal(result.voltage("E1", "-"), null);
  assert.equal(result.voltage("F2", "F1"), null);
  near(result.voltage("anode", "-"), 5);
});

test("reverse polarity and bypass both leave the LED dark", () => {
  for (const parts of [
    [wire("+", "cathode"), wire("anode", "-")],
    [
      resistor("+", "anode", 330),
      wire("anode", "cathode"),
      wire("cathode", "-"),
    ],
  ]) {
    const result = solve(parts, true);
    assert.equal(result.trip, null);
    assert.equal(result.ledMA, 0);
  }
});

test("mixed series and parallel resistors on both sides of the LED", () => {
  const result = solve(
    [
      resistor("+", "anode", 660),
      resistor("+", "B5", 660),
      wire("E5", "anode"),
      resistor("cathode", "G7", 200),
      resistor("I7", "-", 150),
    ],
    true,
  );
  assert.equal(result.trip, null);
  near(result.ledMA, 3000 / 680);
  near(result.voltage("anode", "cathode"), 2);
  near(result.voltage("F7", "-"), (3 * 150) / 680);
});

test("power off suppresses trips and live readings, preserving the short for diagnosis", () => {
  const parts = [wire("+", "A1"), wire("E1", "-")];
  const off = solve(parts, false);
  assert.equal(off.trip, null);
  assert.equal(off.voltage("+", "-"), null);
  assert.ok(off.continuity("+", "-"));
  assert.match(solve(parts, true).trip ?? "", /short/i);
});

test("LED protection permits 20 mA and trips above it", () => {
  const loop = (ohms: number) => [
    resistor("+", "anode", ohms),
    wire("cathode", "-"),
  ];
  near(solve(loop(150), true).ledMA, 20);
  near(solve(loop(1000), true).ledMA, 3);
  for (const parts of [loop(149), [wire("+", "anode"), wire("cathode", "-")]]) {
    const result = solve(parts, true);
    assert.match(result.trip ?? "", /LED/);
    assert.equal(result.ledMA, 0);
    assert.equal(result.voltage("+", "-"), null);
  }
});

test("supply protection counts all branches including a directly fed LED", () => {
  const parts = [
    wire("+", "anode"),
    resistor("cathode", "-", 150),
    resistor("+", "-", 62.5),
  ];
  assert.equal(solve(parts, true).trip, null);
  const overloaded = solve([...parts, resistor("+", "-", 1000)], true);
  assert.match(overloaded.trip ?? "", /supply/i);
  assert.equal(overloaded.ledMA, 0);
});
