import assert from "node:assert/strict";
import test from "node:test";
import { fresh, checked } from "../src/game";
import { solve } from "../src/circuit";
import {
  resistanceFor,
  currentFor,
  inRange,
  resistorVolts,
  targetMA,
} from "../src/resistance";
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
      if (l === 6) assert.doesNotMatch(view().html, /radio/i);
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

test("a previous step 6 demonstration resumes at the measurement and updates the actual 1 kΩ part", () => {
  let s = fresh();
  setupLesson(s, 6);
  s.course.step = 5;
  s.course.shown = true;
  s.course.guess = "1";
  s.boards.lesson.parts.find((p) => p.id === "r")!.ohms = 1000;
  s = checked(structuredClone(s));
  const b = s.boards.lesson;
  function view() {
    return courseView(s, b, solve(b.parts, b.power));
  }
  assert.equal(view().card.done, false);
  assert.equal(s.course.guess, "");
  assert.equal(s.course.shown, false);
  for (let step = 5; step < 9; step++) {
    view().card.demo();
    advanceLesson(s, false);
  }
  assert.equal(solve(b.parts, true).ledMA, 3);
  view().card.demo();
  assert.equal(b.parts.find((p) => p.id === "r")!.ohms, 680);
  assert.match(view().message, /4\.41 mA/);
});

test("the calculated LED range agrees with the simulated current at both limits", () => {
  const s = fresh();
  setupLesson(s, 6);
  const b = s.boards.lesson;
  const part = b.parts.find((p) => p.id === "r")!;
  assert.equal(resistorVolts, 3);
  assert.equal(Math.round(resistanceFor(resistorVolts, targetMA)), 667);
  for (const [ma, ohms] of [
    [5, 600],
    [4, 750],
    [3, 1000],
  ]) {
    assert.equal(resistanceFor(resistorVolts, ma), ohms);
  }
  for (const ohms of [330, 599, 600, 680, 750, 751, 1000]) {
    part.ohms = ohms;
    const measured = solve(b.parts, true);
    assert.ok(
      Math.abs(measured.ledMA - currentFor(resistorVolts, ohms)) < 1e-8,
    );
    assert.equal(inRange(measured.ledMA), ohms >= 600 && ohms <= 750);
  }
});

test("every quiz shows the choice and a retry hint, then confirms a correction", () => {
  const s = fresh();
  let quizzes = 0;
  for (let lesson = 1; lesson <= 7; lesson++) {
    setupLesson(s, lesson);
    const b = s.boards.lesson;
    const view = () => courseView(s, b, solve(b.parts, b.power));
    for (let i = 0; i < 12; i++) {
      const { card, last } = view();
      card.demo();
      if (card.options && !card.prediction) {
        quizzes++;
        const right = s.course.guess;
        const wrong = right === "0" ? "1" : "0";
        s.course.guess = wrong;
        const retry = view();
        assert.match(retry.html, /data-feedback="retry"/);
        assert.ok(retry.card.fail);
        assert.ok(
          retry.html.includes("<b>" + card.options[Number(wrong)] + "</b>"),
        );
        assert.doesNotMatch(retry.html, /data-act="advance"/);
        s.course.guess = right;
        const result = view();
        assert.match(result.html, /data-feedback="correct"/);
        assert.ok(
          result.html.includes("<b>" + card.options[Number(right)] + "</b>"),
        );
        assert.doesNotMatch(result.html, /answerWrong|data-feedback="retry"/);
      }
      if (last) break;
      advanceLesson(s, false);
    }
  }
  assert.equal(quizzes, 6);
});
