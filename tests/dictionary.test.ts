import assert from "node:assert/strict";
import test from "node:test";
import { findTerms, matches, terms } from "../src/dictionary";
import { fresh } from "../src/game";
import {
  advanceLesson,
  courseView,
  replayDemo,
  setupLesson,
  titles,
} from "../src/lessons";
import { lessonKind } from "../src/advanced";
import { bench, tick } from "../src/bench";
import { live } from "../src/circuit";

test("every lesson has vocabulary and every entry occurs in lesson prose", () => {
  const s = fresh();
  for (let l = 1; l <= titles.length; l++) {
    const linked = new Set<string>();
    setupLesson(s, l);
    const b = s.boards.lesson,
      memory = live();
    const vocabulary = findTerms("", String(l), s.course);
    assert.ok(vocabulary.length, "Lesson " + l);
    for (let step = 0; step < 12; step++) {
      const { card, last } = courseView(
        s,
        b,
        bench(lessonKind(l), b, memory, tick),
        memory,
      );
      for (const prose of [
        card.why,
        card.task,
        card.success,
        card.fail ?? "",
      ]) {
        for (const text of prose.split(/<[^>]+>/)) {
          for (const { term } of matches(text, l)) linked.add(term.name);
        }
      }
      replayDemo(s, card, memory);
      if (last) break;
      advanceLesson(s, false);
    }
    for (const t of vocabulary)
      assert.ok(linked.has(t.name), t.name + " missing from lesson " + l);
  }
  for (const t of terms) {
    assert.ok(t.definition.trim() && t.example.trim(), t.name);
    for (const name of [t.name, ...(t.aliases ?? []), ...(t.searchOnly ?? [])])
      assert.equal(findTerms(name, "all", s.course)[0], t, name);
  }
});

test("whole phrases and units have the right meaning", () => {
  const names = (text: string, l = 1) =>
    Array.from(matches(text, l), (m) => m.term.name);
  assert.deepEqual(names("A, F, F10, A3 and R16"), []);
  assert.deepEqual(names("forward voltage, voltage divider, voltage"), [
    "Forward voltage",
    "Voltage divider",
    "Voltage",
  ]);
  assert.deepEqual(names("5.00 V, 0.004 A, 4 mA, 1 kΩ, 5 Ω, 10 µF"), [
    "Volt",
    "Ampere",
    "Milliamp",
    "Kiloohm",
    "Ohm",
    "Microfarad",
  ]);
  assert.deepEqual(
    names(
      "plugs into COM, switches off, switch itself off, switches a coil, Switch the signal off, Use V, leads toward, leads the current back",
    ),
    ["COM", "Coil", "Signal", "Current"],
  );
  assert.deepEqual(names("two switches, two plugs, swap the leads"), [
    "Switch",
    "Plug",
    "Lead",
  ]);
  assert.deepEqual(names("LED −, the cathode", 7), ["LED −", "LED −"]);
  assert.deepEqual(names("LED + and LED −"), ["LED +", "LED −"]);
  assert.deepEqual(names("an AND gate and a NOR gate"), [
    "AND gate",
    "NOR gate",
  ]);
  assert.deepEqual(names("Floating", 19), ["Floating strip"]);
  assert.deepEqual(names("floating", 17), ["Floating input"]);
});
test("review includes completed lessons and the current lesson when jumping around", () => {
  const { course } = fresh();
  course.completed = [1, 5, 12];
  course.lesson = 3;
  const review = findTerms("", "mine", course);
  assert.deepEqual(
    [...new Set(review.map((t) => t.lesson))].sort((a, b) => a - b),
    [1, 3, 5, 12],
  );
  assert.equal(findTerms("PWM", "mine", course).length, 0);
  assert.equal(
    findTerms("pwm", "all", course)[0].name,
    "Pulse-width modulation",
  );
});
