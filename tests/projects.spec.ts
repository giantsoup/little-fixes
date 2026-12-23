import { test, expect, type Page } from "@playwright/test";
import { board, fresh } from "../src/game";
import { chapterOf, projects, type Project } from "../src/jobs";
import { titleOf } from "../src/ticket";

/** Starts from a workshop where everything before `next` is finished. */
async function arrive(p: Page, next: Project, faults = [0, 4], gold = false) {
  const s = fresh(),
    i = projects.indexOf(next);
  s.done = projects.slice(0, i);
  s.course.completed = Array.from({ length: i + 5 }, (_, n) => n + 1);
  s.job = "radioLab";
  s.shelf = true;
  s.boards.jukebox = board("jukebox", faults);
  if (gold) s.boards.jukebox.sheet.earned = 1;
  await p.locator('[data-act="settings"]').tap();
  await p.locator("#file").setInputFiles({
    name: "save.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await p.locator('[data-act="replace"]').tap();
}
function bench(p: Page) {
  const act = (id: string) =>
    p.locator('[data-act="' + id + '"]:visible').first();
  const run = async (...steps: string[]) => {
    for (const id of steps)
      await (
        id[0] === "@"
          ? p.locator('[data-contact="' + id.slice(1) + '"]')
          : act(id)
      ).tap();
  };
  return {
    act,
    run,
    /** Turns the shelf to a chapter, one page at a time. */
    turn: async (to: number) => {
      const at = p.locator("#shelf .pager span");
      for (;;) {
        const now = Number((await at.innerText())[0]) - 1;
        if (now === to) return;
        await run("page:" + (now < to ? now + 1 : now - 1));
      }
    },
    fit: (bin: string, a: string, z: string) =>
      run("part:" + bin, "@" + a, "@" + z),
    move: (from: string, to: string) => run("@" + from, "@" + to),
    take: (hole: string) => run("@" + hole, "remove"),
    probe: async (mode: string, red: string, black: string) => {
      await run(mode);
      for (const [lead, hole] of [
        ["red", red],
        ["black", black],
      ]) {
        if (!/active/.test((await act(lead).getAttribute("class")) ?? ""))
          await run(lead);
        await run("@" + hole);
      }
    },
    row: (label: string) =>
      p.locator("#note tr", { hasText: label }).locator(".mark"),
    note: p.locator("#note"),
  };
}
type Bench = ReturnType<typeof bench>;

/** Each repair as a player does it, by touch, up to the moment it can be stamped. */
const repairs: Partial<Record<Project, (b: Bench, p: Page) => Promise<void>>> =
  {
    owl: async ({ run, fit, take, probe, row, note, act }) => {
      const guide = note.locator(".repairGuide");
      await expect(guide).toContainText("Step 1 of 6");
      await run("guess:Light up", "power", "unplug:amber");
      await expect(note).toContainText("Amber held that shared point");
      await run("unplug:amber", "power");
      await take("C6");
      await take("D2");
      await fit("680", "D2", "D6");
      await fit("470", "B2", "B11");
      await run("power");
      await expect(guide).toContainText("Step 2 of 6");
      await expect(guide).toContainText("3.00 V");
      await probe("V", "E2", "E6");
      await expect(row("Amber eye")).toHaveText("✓");
      await expect(guide).toContainText("Step 3 of 6");
      await expect(guide).toContainText("2.00 V");
      await probe("V", "E2", "E11");
      await expect(row("Blue eye")).toHaveText("✓");
      await expect(guide).toContainText("Step 4 of 6");
      await expect(guide).toContainText("Tap Unplug amber");
      await run("unplug:amber");
      await expect(guide).toContainText("Step 5 of 6");
      await expect(guide).toContainText("Tap Plug in amber");
      await run("unplug:amber");
      await expect(guide).toContainText("Tap Unplug blue");
      await run("unplug:blue");
      await expect(guide).toContainText("Step 6 of 6");
      await expect(note).toContainText("Tap Plug in blue");
      await expect(act("stamp")).toHaveCount(0);
      await run("unplug:blue");
    },
    lantern: async ({ run, move, take, probe, row, note }) => {
      await expect(note.locator(".repairGuide")).toContainText("Make a gap");
      await move("A2", "A4");
      await expect(note.locator(".repairGuide")).toContainText("black to B2");
      await run("power");
      await probe("A", "+", "B2");
      await expect(note).toContainText("19.56 mA");
      await expect(row("Total from")).toHaveText("✗");
      await run("power");
      await take("I2");
      await run("power");
      await expect(row("Total from")).toHaveText("✓");
      await expect(row("Through the lamp")).toHaveText("✓");
      await expect(note.locator(".repairGuide")).toContainText(
        "put the red supply lead back",
      );
      await run("power");
      await move("A4", "A2");
      await run("power");
    },
    music: async ({ run, fit, probe, row }) => {
      await fit("1000", "B2", "B7");
      await fit("2200", "C7", "C13");
      await run("power", "unplug:box");
      await probe("V", "E7", "D16");
      await run("unplug:box");
      await expect(row("Box connected")).toHaveText("✓");
    },
    torch: async ({ run, fit, take, probe, row, note }) => {
      await run("power", "knob:reverse=1");
      await expect(note.page().locator("body")).toContainText(/backwards/i);
      await run("knob:reverse=0");
      await take("E11");
      await fit("diode", "D11", "D16");
      await take("D2");
      await fit("470", "D2", "D7");
      await run("power");
      await probe("V", "E2", "E7");
      await expect(row("Batteries the right way")).toHaveText("✓");
      await run("knob:reverse=1", "knob:reverse=0");
      await expect(row("Right way again")).toHaveText("✓");
    },
    badge: async ({ run, fit, take, row }) => {
      await run("guess:No", "power", "knob:supply=1", "knob:drift=-1");
      await expect(row("Brightest")).toHaveText("✗");
      await run("power");
      await take("D2");
      await fit("820", "D2", "D7");
      await run("power", "knob:supply=1", "knob:drift=-1");
      await run("knob:supply=-1", "knob:drift=1", "twenty");
      await expect(row("Badges that work")).toHaveText("✓");
    },
    moth: async ({ run, fit, take, probe, row }) => {
      await take("D2");
      await fit("10000", "D2", "D7");
      await run("power");
      await probe("V", "E7", "D16");
      await run("knob:light=0", "knob:light=1", "knob:light=2");
      await expect(row("Dark, blind shut")).toHaveText("✓");
    },
    clock: async ({ run, fit, move, probe, row }) => {
      await move("B5", "B2");
      await move("A14", "A9");
      await fit("1000", "D5", "D10");
      await fit("wire", "D11", "D16");
      await run("power", "knob:signal=1");
      await probe("V", "E5", "E10");
      await expect(row("Chime signal")).toHaveText("✓");
      await probe("V", "E2", "E9");
      await expect(row("Lamp takes")).toHaveText("✓");
      await probe("V", "E9", "E11");
      await expect(row("Across the")).toHaveText("✓");
      await run("knob:signal=0");
    },
    alarm: async ({ run, fit, take, act, row }) => {
      await fit("47000", "C4", "C9");
      await fit("c100", "D9", "D16");
      // With no capacitor there's nothing to wait for, and the run still ends.
      await take("D9");
      await run("power", "start");
      await expect(act("start")).toBeEnabled({ timeout: 4000 });
      await expect(row("Run 1")).toHaveText("✗");
      await run("power");
      await fit("c100", "D9", "D16");
      await run("power");
      for (const n of [1, 2, 3]) {
        await run("empty", "start");
        await expect(row("Run " + n)).toHaveText("✓", { timeout: 12000 });
        await expect(act("start")).toBeEnabled();
      }
    },
    lighthouse: async ({ run, fit, move, take, probe, row }, p) => {
      await move("A5", "A6");
      await take("A7");
      await fit("68000", "A7", "A12");
      await run("power");
      await probe("V", "B6", "H6");
      await expect(row("Pin 8")).toHaveText("✓");
      await p.waitForTimeout(3600);
      await run("holdChart");
      // Put A and B on two rising edges by reading the drawn line, as an eye would.
      await p.evaluate(() => {
        const svg = document.querySelector("#chart svg")!,
          line = svg.querySelector<SVGPathElement>("[data-trace]")!,
          box = svg.getBoundingClientRect(),
          view = (svg as SVGSVGElement).viewBox.baseVal,
          pts = line
            .getAttribute("d")!
            .slice(1)
            .split("L")
            .map((v) => v.split(/[ ,]/).map(Number)),
          mid = view.height / 2,
          rises = pts.flatMap(([x, y], i) =>
            i && y < mid && pts[i - 1][1] >= mid ? [x] : [],
          );
        (window as any).rises = rises.map(
          (x) => box.left + (x * box.width) / view.width,
        );
      });
      const rises: number[] = await p.evaluate(() => (window as any).rises);
      for (const [i, name] of ["A", "B"].entries()) {
        const grip = p.locator(`#chart [data-mark="${name}"]`),
          at = (await grip.boundingBox())!;
        await p.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
        await p.mouse.down();
        await p.mouse.move(rises[i], at.y + at.height / 2, { steps: 4 });
        await p.mouse.up();
      }
      await run("useMarks");
      await expect(row("One flash")).toHaveText("✓");
    },
    jar: async ({ run, fit, row }, p) => {
      await fit("10000", "J6", "Q9");
      await run("power");
      for (const _ of [1, 2])
        for (const n of [0, 1, 3, 2])
          await run(
            "knob:keyA=" + (n & 1),
            "knob:keyB=" + (n >> 1),
            "checkKeys",
          );
      await expect(p.locator("#note .mark.no")).toHaveCount(0);
      await expect(row("Both keys")).toHaveText("✓");
    },
    doorbell: async ({ run, fit, row }) => {
      await fit("wire", "G5", "G10");
      await fit("wire", "I8", "I7");
      await run("power", "knob:clear=1", "knob:clear=0");
      await run("knob:bell=1", "knob:bell=0", "knob:bell=1", "knob:bell=0");
      await run("knob:clear=1", "knob:clear=0");
      await expect(row("Let go: stays off")).toHaveText("✓");
    },
    jukebox: async ({ run, fit, move, note, act }) => {
      await run("blame:1", "blame:2", "name");
      await expect(note).toContainText("At least one of those isn’t it");
      await run("blame:0", "blame:4", "name");
      // Undo puts wiring back without forgetting what's been worked out.
      await fit("wire", "B15", "B17");
      await expect(act("undo")).toBeEnabled();
      await run("undo");
      await expect(note.page().locator("body")).not.toContainText("No wiring");
      await expect(act("name")).toHaveCount(0);
      await move("H10", "H11");
      await fit("10000", "J12", "Q9");
      await run("power", "knob:coin=1", "play");
      await expect(note).toContainText("Both faults found and fixed");
    },
    watch: async ({ run, fit, note }) => {
      await fit("22000", "P5", "A8");
      await fit("wire", "sensor", "B8");
      await fit("wire", "C8", "G1");
      await fit("wire", "set", "G2");
      await fit("10000", "J2", "Q5");
      await fit("wire", "G3", "G4");
      await fit("wire", "H11", "H5");
      await fit("1000", "I6", "I13");
      await fit("wire", "H13", "D15");
      await fit("wire", "D16", "Q14");
      await fit("wire", "lampK", "A14");
      for (const c of ["00", "01", "10", "11", "20", "21"])
        await run("expect:" + c);
      // Undo is about wiring. The expectations stay.
      await fit("wire", "J15", "J17");
      await run("undo", "power");
      for (const c of ["00", "01", "10", "11", "20"]) await run("expect:" + c);
      await run("runTests");
      await expect(note).toContainText("passed your tests and the hidden ones");
    },
    dancer: async ({ run, fit, probe, row, note }, p) => {
      await run("guess:Keep going", "power", "knob:turn=1");
      await expect(p.locator("#message")).toContainText("She’s spinning");
      await run("knob:turn=0");
      await expect(p.locator("body")).toContainText("the transistor died");
      await expect(note).toContainText("A coil pushes back");
      await fit("diode", "E9", "E2");
      await run("power", "knob:turn=1");
      await probe("V", "motorA", "motorK");
      await expect(row("Across the motor")).toHaveText("✓");
      await run("knob:turn=0");
      await expect(row("Highest at the collector")).toHaveText("✓");
      await run("knob:turn=1", "knob:turn=0", "knob:turn=1", "knob:turn=0");
      await expect(row("Starts and stops")).toHaveText("✓");
    },
    train: async ({ run, fit, move, take, row }, p) => {
      await run("power", "lap");
      await expect(row("Pulses")).toHaveText("✗");
      await expect(p.locator("#message")).toContainText("Speed · 9");
      await run("power");
      await move("P10", "H6");
      await take("A5");
      await fit("22000", "A5", "A9");
      await take("I5");
      await fit("c1", "I5", "Q6");
      await run("power");
      await expect(p.locator("#message")).toContainText(
        /Speed · (5[6-9]|6[0-3])%/,
      );
      await run("lap");
      await expect(row("Pulses")).toHaveText("✓");
      await expect(row("Speed")).toHaveText("✓");
    },
    curtain: async ({ run, fit, probe, row }, p) => {
      await run("power");
      await probe("V", "motorL", "motorR");
      await run("knob:open=1");
      await expect(p.locator(".repairGuide")).toContainText(
        "Let go under Open",
      );
      await expect(row("Opening")).toHaveText("✓");
      await expect(p.locator("#message")).toContainText("The curtain is open.");
      await run("knob:open=0", "power");
      await fit("1000", "G8", "G4");
      await fit("wire", "J3", "Q3");
      await fit("1000", "D5", "D14");
      await run("power", "knob:open=1", "knob:close=1");
      await expect(p.locator("body")).toContainText("Both sides switched on");
      await run("power", "knob:open=1", "knob:open=0", "knob:close=1");
      await expect(row("Closing")).toHaveText("✓");
      await expect(p.locator(".repairGuide")).toContainText("Let go for both");
      await run("knob:close=0");
      await expect(row("Both let go")).toHaveText("✓");
    },
  };

test.beforeEach(async ({ page: p }) => {
  p.on("pageerror", (e) => {
    throw e;
  });
  if (process.env.LF_DETAILED)
    await p.addInitScript(() => {
      localStorage.setItem("little-fixes:graphics", "detailed");
    });
  await p.goto("./");
  if (process.env.LF_DETAILED)
    await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  await expect(p.locator("#boot")).toBeHidden({ timeout: 15000 });
  const enter = p.locator('[data-act="enter"]:visible');
  if (await enter.count()) await enter.tap();
});

test("owl: resume after both unplug tests and finish with two voltage readings", async ({
  page: p,
}) => {
  const { run, act, note, row } = bench(p);
  await p.setViewportSize({ width: 1366, height: 1024 });
  await arrive(p, "owl");
  await bench(p).turn(chapterOf("owl"));
  await run("lesson:8");
  while (!(await note.locator(".quote").count()))
    await run("showLesson", "advance");
  await run(
    "guess:Light up",
    "@C6",
    "remove",
    "@D2",
    "remove",
    "part:680",
    "@D2",
    "@D6",
    "part:470",
    "@B2",
    "@B11",
    "power",
    "unplug:blue",
    "unplug:blue",
    "unplug:amber",
  );
  await p.reload();
  await expect(row("Blue, amber unplugged")).toHaveText("✓");
  await expect(row("Amber, blue unplugged")).toHaveText("✓");
  const next = note.locator(".repairGuide");
  await expect(next).toContainText("Tap Plug in amber");
  await expect(note).not.toContainText("Correct prediction");
  await run("unplug:amber", "C");
  await expect(next).toContainText("Select V on the meter");
  await run("V");
  await expect(act("stamp")).toHaveCount(0);
  await expect(next).toContainText("red to E2 and black to E6");
  await expect(p.locator('[data-contact="E6"]')).toHaveClass(/target/);
  await run("red", "@E2", "@E6");
  await expect(row("Amber eye")).toHaveText("✓");
  await expect(next).toContainText("Leave red in place. Drag black to E11");
  await expect(act("stamp")).toHaveCount(0);
  await run("black", "@E11");
  await expect(row("Blue eye")).toHaveText("✓");
  await expect(next).toContainText("All four checks passed");
  await expect(act("stamp")).toBeInViewport({ ratio: 0.99 });
  await run("stamp");
  await expect(act("job:owlLab")).toBeVisible();
});

for (const k of projects.slice(2))
  test(`${k}: learn it, repair it, stamp it`, async ({ page: p }) => {
    test.setTimeout(120000);
    const b = bench(p),
      lesson = projects.indexOf(k) + 6;
    await arrive(p, k);
    // The shelf offers the lesson, not the job.
    await b.turn(chapterOf(k));
    await expect(b.act("job:" + k)).toHaveCount(0);
    await b.run("lesson:" + lesson);
    await expect(b.note).toContainText(`Lesson ${lesson} of 23`, {
      ignoreCase: true,
    });
    for (let step = 1; !(await b.note.locator(".quote").count()); step++) {
      // No step may open by calling the last one's correct answer a mistake.
      await expect(b.note).not.toContainText("Try again");
      await b.run("showLesson");
      if (process.env.LF_SHOTS && process.env.LF_STEPS)
        await p.screenshot({
          path: `${process.env.LF_SHOTS}/lesson${lesson}-${step}.png`,
        });
      await b.run("advance");
    }
    await expect(b.note).toContainText(titleOf(k));
    const guide = b.note.locator(".repairGuide");
    await expect(guide).toContainText("Step 1 of");
    await expect(guide).not.toContainText("undefined");
    if (process.env.LF_SHOTS)
      await p.screenshot({ path: `${process.env.LF_SHOTS}/${k}-ticket.png` });
    await expect(b.act("stamp")).toHaveCount(0);
    await repairs[k]!(b, p);
    await expect(guide).toContainText("It works!");
    await expect(guide).toContainText(/Tap (Stamp ticket|Gold stamp)/);
    await expect(b.act("stamp")).toBeInViewport({ ratio: 0.99 });
    if (process.env.LF_SHOTS)
      await p.screenshot({ path: `${process.env.LF_SHOTS}/${k}.png` });
    await b.run("stamp");
    await expect(b.act(`job:${k}Lab`)).toBeVisible();
    if (process.env.LF_SHOTS) {
      await p.waitForTimeout(1200);
      await p.screenshot({ path: `${process.env.LF_SHOTS}/${k}-shelf.png` });
    }
    await p.reload();
    await expect(p.locator("#boot")).toBeHidden({ timeout: 15000 });
    await expect(p.locator("body")).toContainText(titleOf(k));
  });

test("Detailed fetches a gadget only when it's needed, and a failed download doesn't stop the repair", async ({
  page: p,
}) => {
  test.setTimeout(90000);
  const asked: string[] = [];
  let broken = true;
  p.on("request", (r) => {
    const name = /detailed\/.*\/(\w+)\.mesh/.exec(r.url())?.[1];
    if (name) asked.push(name);
  });
  await p.addInitScript(() =>
    localStorage.setItem("little-fixes:graphics", "detailed"),
  );
  await p.route(/lantern\.mesh/, async (r) => {
    if (broken) return r.abort();
    await new Promise((done) => setTimeout(done, 900));
    await r.continue();
  });
  await p.reload();
  await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  await expect(p.locator("#boot")).toBeHidden({ timeout: 15000 });
  expect(asked.sort()).toEqual(["props", "room"]);
  const { act, run, note, fit, turn } = bench(p);
  await arrive(p, "torch");
  await turn(1);
  // Only the chapter on show is fetched.
  await expect.poll(() => new Set(asked).size).toBeGreaterThan(2);
  expect(asked).not.toContain("jukebox");
  await expect(p.locator("#toast")).toContainText("Part of the artwork");
  await run("job:lanternLab");
  await expect(note).toContainText("The thirsty lantern");
  await fit("wire", "C3", "C4");
  await expect(act("undo")).toBeVisible();
  broken = false;
  await p.waitForTimeout(4100);
  await run("power");
  await expect(p.locator("#artLoading progress")).toBeVisible();
  await expect(p.locator("#artLoading")).toBeHidden({ timeout: 8000 });
});

/** Opens a lesson and shows every step before `step`. */
async function openStep(p: Page, k: Project, step: number) {
  const b = bench(p);
  await arrive(p, k);
  await b.turn(chapterOf(k));
  await b.run("lesson:" + (projects.indexOf(k) + 6));
  for (let i = 0; i < step; i++) await b.run("showLesson", "advance");
  return b;
}

test("a lesson's meter check wants the red and black tips the right way round", async ({
  page: p,
}) => {
  const { run, act } = await openStep(p, "music", 0);
  await run("showLesson", "advance");
  const put = async (lead: string, hole: string) => {
    if (!/active/.test((await act(lead).getAttribute("class")) ?? ""))
      await run(lead);
    await run("@" + hole);
  };
  await put("red", "-");
  await put("black", "E7");
  await expect(p.locator("body")).toContainText(/[-−]2\.50/);
  await expect(act("advance")).toHaveCount(0);
  await put("red", "E7");
  await put("black", "-");
  await expect(act("advance")).toBeVisible();
});

const putting = (p: Page, { act, run }: Bench) =>
  async function put(lead: string, hole: string) {
    if (!/active/.test((await act(lead).getAttribute("class")) ?? ""))
      await run(lead);
    await run("@" + hole);
  };

test("lesson 9 recovers from a trip on any metering step", async ({
  page: p,
}) => {
  const b = await openStep(p, "lantern", 4),
    put = putting(p, b);
  await put("red", "+");
  await put("black", "-");
  await expect(b.note).toContainText("the supply switched off");
  await put("black", "D2");
  await expect(b.note).toContainText("The tips are right now");
  await b.run("power");
  await expect(b.act("advance")).toBeVisible();
  await b.run("advance");
  // Straight across the LED trips the supply without blowing the fuse.
  await put("red", "D7");
  await put("black", "D11");
  await put("red", "+");
  await put("black", "-");
  if (!(await b.act("advance").count())) await b.run("power");
  await expect(b.act("advance")).toBeVisible();
});

test("lesson 9's fuse demonstration shows on the meter", async ({
  page: p,
}) => {
  const b = await openStep(p, "lantern", 5);
  await b.run("showLesson");
  await expect(p.locator("body")).toContainText("FUSE");
  await expect(b.act("advance")).toBeVisible();
});

test("a changed divider only counts with the meter on it", async ({
  page: p,
}) => {
  const b = await openStep(p, "music", 5),
    put = putting(p, b);
  await put("red", "+");
  await b.run("try:load");
  await expect(b.note).toContainText("Put the probes back to see it");
  await expect(b.act("advance")).toHaveCount(0);
  await put("red", "E7");
  await expect(p.locator("body")).toContainText("2.04");
  await expect(b.act("advance")).toBeVisible();
});

test("lesson 18 keeps its light on until clear is pressed", async ({
  page: p,
}) => {
  const { run, note } = await openStep(p, "doorbell", 0),
    on = () => expect(p.locator("body")).toContainText("The light is on."),
    off = () => expect(p.locator("body")).toContainText("The light is off.");
  await off();
  await run("knob:bell=1");
  await on();
  await run("advance");
  await note.getByText("Stay on").tap();
  await run("advance", "knob:bell=0");
  await on();
  const again = async () => {
    await p.reload();
    await expect(p.locator("#boot")).toBeHidden({ timeout: 15000 });
  };
  await again();
  await on();
  // Really clearing it is remembered too.
  await openStep(p, "doorbell", 2);
  await run("knob:clear=1", "knob:bell=0", "knob:clear=0");
  await off();
  await again();
  await off();
  // However the light came back, it stays.
  await run("showLesson");
  await on();
  await again();
  await on();
  await openStep(p, "doorbell", 2);
  await run("knob:clear=1", "knob:clear=0", "knob:bell=0");
  await again();
  await on();
  await run("advance");
  await expect(note).toContainText("And forgets");
  await on();
  await again();
  await on();
  await run("knob:clear=1");
  await off();
  await run("advance");
  // The question says nobody is pressing anything and the light is on.
  await on();
});

test("lesson 9 wants the meter in the gap, not around the LED", async ({
  page: p,
}) => {
  const { run, act } = await openStep(p, "lantern", 2);
  const put = async (lead: string, hole: string) => {
    if (!/active/.test((await act(lead).getAttribute("class")) ?? ""))
      await run(lead);
    await run("@" + hole);
  };
  await put("black", "D16");
  await put("red", "D7");
  await run("power");
  await expect(p.locator("body")).toContainText("7.35");
  await expect(p.locator("#note")).toContainText("bridge the gap");
  await expect(act("advance")).toHaveCount(0);
});

test("lesson 18's demonstration restores the light it talks about", async ({
  page: p,
}) => {
  const { run, act } = await openStep(p, "doorbell", 2);
  await run("knob:clear=1", "knob:bell=0", "knob:clear=0");
  await expect(p.locator("body")).toContainText("The light is off.");
  await run("showLesson");
  await expect(p.locator("body")).toContainText("The light is on.");
  await expect(act("advance")).toBeVisible();
});

test("lesson 18 isn't fooled by pressing both buttons", async ({ page: p }) => {
  const { run, act } = await openStep(p, "doorbell", 0);
  await expect(p.locator("body")).toContainText("The light is off.");
  await run("knob:clear=1", "knob:bell=1");
  await expect(p.locator("#note")).toContainText("Clear is pressed too");
  await run("knob:clear=0");
  await expect(act("advance")).toBeVisible();
});

test("later chapters stay locked, and the jukebox can be haunted again", async ({
  page: p,
}) => {
  const { act, run, note, turn } = bench(p);
  await arrive(p, "lantern");
  await turn(1);
  await expect(act("lesson:9")).toHaveText(/Learn: Counting current/);
  await expect(act("lesson:10")).toHaveCount(0);
  await expect(act("job:lantern")).toHaveCount(0);
  await turn(4);
  await expect(p.locator('#shelf [data-act^="job:"]')).toHaveCount(0);

  await arrive(p, "watch", [0, 4], true);
  await turn(4);
  await expect(p.locator("#shelf .gold")).toHaveCount(1);
  await run("job:jukeboxLab", "again");
  await expect(note).toContainText("What’s wrong? Pick two.");
  await expect(act("stamp")).toHaveCount(0);
  await run("shop");
  await expect(p.locator("#shelf .gold")).toHaveCount(1);
});

test("a save from the shelf opens on the shelf in Detailed", async ({
  page: p,
}) => {
  await p.addInitScript(() =>
    localStorage.setItem("little-fixes:graphics", "detailed"),
  );
  await p.reload();
  await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  await expect(p.locator("#boot")).toBeHidden({ timeout: 15000 });
  await arrive(p, "torch");
  await expect(p.locator("body")).toHaveClass(/settled/);
  await expect(p.locator("#shelf article").first()).toHaveCSS("opacity", "1");
});

test("with everything repaired the shop runs together", async ({ page: p }) => {
  await arrive(p, "watch");
  const { act, run, turn } = bench(p);
  await expect(act("finale")).toHaveCount(0);
  await run("settings");
  const s = fresh();
  s.done = [...projects];
  s.course.completed = Array.from({ length: 23 }, (_, n) => n + 1);
  s.job = "watchLab";
  s.shelf = true;
  await p.locator("#file").setInputFiles({
    name: "save.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await run("replace", "finale");
  await expect(act("finale")).toHaveText("Lights up");
  await turn(2);
  await run("finale");
  await expect(act("finale")).toHaveText("Run everything");
});

test("lesson 15 waits for charge even during a demonstration", async ({
  page,
}) => {
  const { run, act } = await openStep(page, "alarm", 0);
  await run("showLesson");
  await expect(act("advance")).toHaveCount(0);
  await expect(act("advance")).toBeVisible();
  await run(
    "advance",
    "showLesson",
    "advance",
    "showLesson",
    "advance",
    "showLesson",
  );
  await expect(act("advance")).toHaveCount(0);
  await expect(act("advance")).toBeVisible({ timeout: 9000 });
});
test("lesson 22 waits for the meter to average the pulses", async ({
  page,
}) => {
  const b = await openStep(page, "train", 4);
  const put = putting(page, b);
  await put("black", "-");
  await put("red", "J6");
  await expect(b.act("advance")).toHaveCount(0);
  await expect(b.act("advance")).toBeVisible();
  await expect(page.locator("#screen")).toContainText(/3\.[1234]/);
});
test("lesson 23 rejects the right hand short and lets you retry", async ({
  page,
}) => {
  const { run, act } = await openStep(page, "curtain", 4);
  await run("try:tr", "try:br");
  await expect(act("advance")).toHaveCount(0);
  await run("try:br", "try:tr", "try:tl", "try:bl");
  await expect(act("advance")).toBeVisible();
});
