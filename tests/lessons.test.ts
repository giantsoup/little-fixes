import assert from "node:assert/strict";
import test from "node:test";
import { fresh, checked } from "../src/game";
import { solve } from "../src/circuit";
import { courseView, advanceLesson, setupLesson } from "../src/lessons";

test("each demonstration produces a valid, resumable result without skipping its explanation", () => {
  let s = fresh();
  for (let l = 1; l <= 7; l++) {
    for (let i = 0; i < 12; i++) {
      assert.equal(s.course.lesson, l);
      assert.equal(s.course.step, i);
      const view = () => {
        const b = s.boards.lesson;
        return courseView(s, b, solve(b.parts, b.power));
      };
      assert.equal(view().card.done, false, view().card.title);
      view().card.demo();
      s = checked(structuredClone(s));
      const { card, last } = view();
      assert.ok(card.done, card.title);
      assert.ok(card.success);
      s.job = advanceLesson(s, last);
      if (last) break;
    }
  }
  assert.equal(s.job, "radio");
  assert.deepEqual(s.course.completed, [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(s.done, ["robot"]);
});
test("lesson replays preserve the player's own completed board and its sandbox", () => {
  const s = fresh();
  s.done.push("robot");
  const original = structuredClone(s.boards.robot);
  const lab = structuredClone(s.boards.robotLab);
  setupLesson(s, 4);
  for (let i = 0; i < 5; i++) {
    const b = s.boards.lesson;
    const { card, last } = courseView(s, b, solve(b.parts, b.power));
    card.demo();
    advanceLesson(s, last);
  }
  assert.deepEqual(s.boards.robot, original);
  assert.deepEqual(s.boards.robotLab, lab);
});
