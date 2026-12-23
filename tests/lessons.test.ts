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
import {
  courseView,
  advanceLesson,
  rewindLesson,
  replayDemo,
  demonstrate,
  setupLesson,
} from "../src/lessons";
import { onward } from "../src/onward";
import {
  afterLesson,
  lessonKind,
  lessonEvent,
  opened,
  remembers,
} from "../src/advanced";
import { bench, lively } from "../src/bench";
import { live } from "../src/circuit";
import { lessonFor, projects } from "../src/jobs";
import type { State } from "../src/game";

/** The lesson's bench as the game would run it. */
const running = (s: State, memory = live()) => {
  const b = s.boards.lesson,
    k = lessonKind(s.course.lesson);
  return courseView(s, b, bench(k, b, memory, lively(k) ? 0.005 : 0));
};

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
  for (let i = 0; i < 8; i++) {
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
        for (const [index, option] of card.options.entries()) {
          if (String(index) === right) continue;
          s.course.guess = String(index);
          const retry = view();
          assert.match(retry.html, /data-feedback="retry"/);
          assert.ok(retry.card.fail);
          assert.ok(retry.html.includes("<b>" + option + "</b>"));
          assert.doesNotMatch(retry.html, /data-act="advance"/);
        }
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
  assert.equal(quizzes, 7);
});

test("lessons 8 to 23 can be finished step by step, and saved at every one", () => {
  for (let l = 8; l <= 23; l++) {
    let s = fresh();
    s.done = [...projects.slice(0, l - 6)];
    setupLesson(s, l);
    s.job = "lesson";
    const memory = live();
    let quizzes = 0;
    for (let i = 0; i < 12; i++) {
      const where = `Lesson ${l} step ${i + 1}`;
      const { card } = running(s, memory);
      assert.equal(card.done, false, where + " starts finished");
      if (card.options && !card.prediction) {
        quizzes++;
        replayDemo(s, card, memory);
        const right = s.course.guess;
        for (const index of card.options.keys()) {
          if (String(index) === right) continue;
          s.course.guess = String(index);
          const retry = running(s, memory);
          assert.ok(retry.card.fail, where + " needs a hint");
          assert.match(retry.html, /data-feedback="retry"/);
          assert.doesNotMatch(retry.html, /data-act="advance"/);
        }
        s.course.guess = right;
      } else replayDemo(s, card, memory);
      s = checked(structuredClone(s));
      const { card: after, last, html } = running(s, memory);
      assert.ok(after.done, `${where}: ${after.title}`);
      assert.doesNotMatch(html, /undefined|NaN/, where);
      s.job = advanceLesson(s, last);
      if (last) break;
    }
    assert.ok(quizzes, `Lesson ${l} asks something`);
    assert.equal(s.job, projects[l - 6]);
    assert.ok(s.course.completed.includes(l));
  }
});

test("every lesson can be stepped back through and picked up where it was", () => {
  // “Saved” drops what the game remembers of the earlier steps, as a reload does.
  for (const saved of [false, true])
    for (let l = 1; l <= 23; l++) {
      let s = fresh();
      s.done = [...projects.slice(0, Math.max(1, l - 6))];
      setupLesson(s, l);
      s.job = "lesson";
      assert.doesNotMatch(running(s).html, /data-act="rewind"/);
      const memory = live();
      for (let i = 0; ; i++) {
        const where = `Lesson ${l} step ${i + 1}${saved ? " after a reload" : ""}`;
        if (i) {
          if (saved) s = checked(structuredClone(s));
          const course = structuredClone(s.course),
            board = structuredClone(s.boards.lesson);
          assert.match(running(s).html, /data-act="rewind"/, where);
          for (let n = i; n--;) {
            rewindLesson(s);
            assert.equal(s.course.step, n, where);
            // The game relights Lesson 18's lamp in the same way.
            const now = live(),
              knob = s.boards.lesson.knob,
              { bell = 0 } = knob;
            if (remembers(s.course, s.boards.lesson)) {
              knob.bell = 1;
              running(s, now);
              knob.bell = bell;
            }
            const { card, html } = running(s, now);
            assert.ok(card.done, `${where} back to ${n + 1}: ${card.title}`);
            assert.doesNotMatch(html, /data-feedback="retry"/);
            checked(structuredClone(s));
          }
          rewindLesson(s);
          assert.equal(s.course.step, 0);
          for (let n = 0; n < i; n++) advanceLesson(s, false);
          if (saved) course.prediction = s.course.prediction;
          assert.deepEqual(s.course, course, where);
          assert.deepEqual(s.boards.lesson, board, where);
        }
        const { card } = running(s, memory);
        replayDemo(s, card, memory);
        const { last, html } = running(s, memory);
        // Every button says where it leads.
        assert.doesNotMatch(html, />Next<|undefined/, where);
        if (last) assert.equal(onward[l].length, i, `Lesson ${l}’s buttons`);
        else assert.ok(html.includes(onward[l][i] + "</button>"), where);
        advanceLesson(s, last);
        if (last) break;
      }
    }
});

test("a project opens only after its lesson and the repair before it", () => {
  const s = fresh();
  assert.equal(opened(s, "robot"), true);
  assert.equal(opened(s, "radio"), false);
  s.done = ["robot", "radio"];
  assert.equal(opened(s, "owl"), false);
  s.course.completed = [8, 9];
  assert.equal(opened(s, "owl"), true);
  assert.equal(opened(s, "lantern"), false);
  // Reading ahead leads back to the repair that's waiting.
  assert.equal(afterLesson(s, 9), "owl");
  s.done.push("owl");
  assert.equal(afterLesson(s, 9), "lantern");
  s.done.push("lantern");
  assert.equal(afterLesson(s, 8), lessonFor("music"));
});

test("all lesson measurements require both probes and the right meter state", () => {
  const failures: string[] = [];
  const audited = new Set<number>();
  for (let l = 1; l <= 23; l++) {
    const s = fresh();
    setupLesson(s, l);
    const memory = live();
    for (let i = 0; i < 12; i++) {
      const { card, last } = running(s, memory);
      replayDemo(s, card, memory);
      const b = s.boards.lesson;
      if (
        card.measure ||
        ([3, 4, 5].includes(l) && b.red && b.black && !card.options)
      ) {
        audited.add(l);
        const reject = (label: string, patch: Partial<typeof b>) => {
          const copy = structuredClone(s);
          Object.assign(copy.boards.lesson, patch);
          const view = running(copy);
          if (view.card.done || view.html.includes('data-act="advance"'))
            failures.push(l + " " + card.title + " " + label);
        };
        reject("missing black", { black: "" });
        reject("missing red", { red: "" });
        reject("same point", { red: b.black });
        reject("wrong mode", { mode: b.mode === "V" ? "C" : "V" });
        if (!(l === 9 && i === 5)) reject("wrong power", { power: !b.power });
      }
      if (last) break;
      advanceLesson(s, false);
    }
  }
  assert.deepEqual([...audited], [3, 4, 5, 6, 9, 10, 11, 13, 19, 20, 22]);
  assert.deepEqual(failures, []);
});

test("a powered result needs a working circuit, even with the requested controls set", () => {
  const cases = new Map([
    [4, [6]],
    [6, [0, 1]],
    [7, [4]],
    [8, [0, 2, 3]],
    [12, [0, 2, 3]],
    [14, [0, 2, 4]],
    [17, [0, 3, 4]],
    [19, [5]],
    [21, [0]],
    [23, [0, 1, 2]],
  ]);
  const failures: string[] = [];
  for (const [l, steps] of cases) {
    const s = fresh(),
      memory = live();
    setupLesson(s, l);
    for (let i = 0; i <= Math.max(...steps); i++) {
      const { card } = running(s, memory);
      replayDemo(s, card, memory);
      if (steps.includes(i)) {
        const copy = structuredClone(s);
        copy.boards.lesson.power = false;
        if (running(copy).card.done) failures.push(l + " " + card.title);
      }
      advanceLesson(s, false);
    }
  }
  assert.deepEqual(failures, []);
});

test("the missed jumper must be identified at its plug", () => {
  const s = fresh();
  setupLesson(s, 19);
  s.course.step = 5;
  running(s).card.tap!("A12");
  assert.equal(running(s).card.done, false);
  running(s).card.tap!("C12");
  assert.equal(running(s).card.done, true);
});

test("the motor demonstration needs a real protected shutdown", () => {
  const s = fresh(),
    memory = live();
  setupLesson(s, 21);
  for (let step = 0; step < 5; step++) {
    replayDemo(s, running(s, memory).card, memory);
    advanceLesson(s, false);
  }
  const b = s.boards.lesson;
  const { card } = running(s, memory);
  demonstrate(s, card, memory);
  const idle = bench("dancer", b, live(), 0.005);
  lessonEvent(s.course, b, idle);
  assert.equal(courseView(s, b, idle).card.done, false);
  const stop = bench("dancer", b, memory, 0.005);
  assert.equal(stop.kick, 5.7);
  lessonEvent(s.course, b, stop);
  assert.equal(courseView(s, b, stop).card.done, true);
});

test("old zoomed saves reopen at full board size without losing progress", () => {
  const original = fresh();
  original.course.completed = [1, 2];
  original.boards.lesson.black = "B6";
  const old = structuredClone(original);
  for (const board of Object.values(old.boards))
    Object.assign(board, { zoom: 2, x: 9, y: -6 });
  assert.deepEqual(checked(old), original);
});
