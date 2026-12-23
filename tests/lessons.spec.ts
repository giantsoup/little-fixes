import { test, expect, type Page } from "@playwright/test";
function bench(p: Page) {
  const act = (id: string) => p.locator('[data-act="' + id + '"]').first();
  const run = async (...steps: string[]) => {
    for (const id of steps) {
      if (id.startsWith("@"))
        await p.locator('[data-contact="' + id.slice(1) + '"]').tap();
      else await act(id === ">" ? "advance" : id).tap();
    }
  };
  const note = async (text: string) =>
    expect(p.locator("#note")).toContainText(text);
  const meter = async (text: string) =>
    expect(p.locator("#screen")).toContainText(text);
  return { act, run, note, meter };
}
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
});
test("all seven lessons by touch, including an unmarked probe test and the new robot fault", async ({
  page: p,
}) => {
  test.setTimeout(140000);
  const { run, note, meter, act } = bench(p);
  await note("Make it glow");
  const feedback = (state: string) =>
    p.locator('#note [data-feedback="' + state + '"]');
  await run("lead:negative", ">", "guessLesson:1");
  await expect(feedback("retry")).toContainText("isn’t used up");
  await run("guessLesson:0", ">", "guessLesson:0");
  await expect(feedback("pending")).toContainText("It stays lit");
  await run(">", "lead:positive");
  await expect(feedback("miss")).toContainText("bulb went dark");
  await run(">", "lead:positive", ">", "simulateShort", ">", "guessLesson:1");
  await expect(act("advance")).toHaveCount(0);
  await expect(feedback("retry")).toContainText("A short circuit");
  await expect(act("guessLesson:1")).toHaveClass(/answerWrong/);
  await run("guessLesson:0");
  await expect(feedback("correct")).toContainText("An open circuit");
  await expect(feedback("retry")).toHaveCount(0);
  await run(">", "@C4");
  await expect(p.locator(".spot.strip")).toHaveCount(5);
  await run(">", "@G4");
  await note("Try another letter");
  await run("@A4", ">", "guessLesson:0", ">", "@F10", ">", "@J13", ">");
  await note("Can you see a wire?");
  await run("guessLesson:0", ">", "C", ">", "black", "@B6", ">");
  await p.reload();
  await note("Listen for the path");
  await run("red", "@D6");
  await meter("CONNECTED");
  await expect(feedback("match")).toContainText("They connect");
  await run(">", "red", "@G6");
  await meter("OPEN");
  await run(">", "guessLesson:1", ">");
  await expect(p.locator(".target")).toHaveCount(0);
  await run("black", "@J14", "red", "@F14");
  await meter("CONNECTED");
  await run(
    ">",
    "guessLesson:1",
    ">",
    // Out from the supply, into the eye and home again.
    "@cathode",
  );
  await note("Follow the red cable");
  await run(
    "@+",
    ">",
    "@anode",
    ">",
    "@-",
    ">",
    "guessLesson:1",
    ">",
    "black",
    "@-",
    "red",
    "@cathode",
  );
  await meter("OPEN");
  await run(">", "return:both", "@E13", "@C12");
  await expect(act("advance")).toHaveCount(0);
  await run("black", "@-", "red", "@cathode");
  await meter("CONNECTED");
  await run(">", "power", ">", "guessLesson:0", ">");
  await run("V", "power", ">", "black", "@-", "red", "@+");
  await meter("5.00");
  await run(">", "guessLesson:2", ">", "red", "@-", "black", "@+");
  await meter("-5.00");
  await run(">", "red", "@E3");
  await meter("0.00");
  await run(">", "guessLesson:1", ">", "showLesson");
  await expect(p.locator("#message")).toContainText("0.00 mA");
  await run(
    ">",
    "showLesson",
    ">",
    "@D2",
    ">",
    "guessLesson:0",
    ">",
    "resistance:330",
  );
  await expect(p.locator("#message")).toContainText("9.09 mA");
  await run("resistance:1000");
  await expect(p.locator("#message")).toContainText("3.00 mA");
  await run(">", "black", "@D2", "red", "@D7");
  await meter("-3.00");
  await note("Swap the probes");
  await run("black", "@D7", "red", "@D2");
  await meter("3.00");
  await run(">", "guessLesson:0");
  await note("decimal point");
  await run("guessLesson:1", ">", "guessLesson:1");
  await note("≈ 667 Ω");
  await run("guessLesson:0");
  await note("= 750 Ω");
  await run("guessLesson:2");
  await note("= 600 Ω");
  await run(">", "resistance:680");
  await note("too high");
  await run("resistance:1000", ">", "resistance:1000");
  await note("too low");
  await expect(feedback("retry")).toContainText("1000 Ω");
  await run("resistance:330");
  await note("too high");
  await run("resistance:680");
  await expect(feedback("correct")).toContainText("680 Ω");
  await expect(p.locator("#message")).toContainText(
    "680 Ω · LED current · 4.41 mA",
  );
  await run(
    ">",
    "@+",
    ">",
    "@D7",
    ">",
    "@cathode",
    ">",
    "@E11",
    ">",
    "showLesson",
    ">",
    "@H6",
    ">",
    "guessLesson:1",
    ">",
  );
  await note("Pocket radio");
  await run("calc");
  const result = p.locator("#required");
  await expect(result).toContainText("≈ 667 Ω");
  await p.locator("#targetMA").fill("3");
  await expect(result).toContainText("= 1000 Ω");
  await p.locator("#supplyV").fill("9");
  await p.locator("#dropV").fill("3");
  await expect(result).toContainText("= 2000 Ω");
  await p.locator("#dropV").fill("9");
  await expect(p.locator("#dropResult")).toContainText("supply above");
  await p.locator("#dropV").fill("3");
  await p.locator("#targetMA").fill("0");
  await expect(result).toContainText("above zero");
  await run("close", "shop");
  await expect(p.locator("#shelf")).toContainText("1 of 2 restored");
});
test("one-time fresh link, reload, backup restoration and manual restart", async ({
  page: p,
}) => {
  const { run, note } = bench(p);
  await run("settings", "replay", "finishPractice");
  await note("The dark eye");
  await p.goto("./start.html");
  await note("Make it glow");
  await run("lead:negative", ">");
  await p.goto("./start.html");
  await note("There and back");
  await run("settings", "restore", "replace");
  await note("The dark eye");
  await run("settings", "fresh", "confirmFresh");
  await note("Make it glow");
  await run("shop");
  await expect(p.locator("#shelf")).toContainText("0 of 2 restored");
});
test("lessons resume offline and can be demonstrated", async ({
  page: p,
  context,
}) => {
  const { run, note } = bench(p);
  await run("lessons", "lesson:3", "showLesson", ">", "settings", "download");
  await expect(p.locator("#status")).toContainText("Ready offline", {
    timeout: 25000,
  });
  await context.setOffline(true);
  await p.reload();
  await note("Choose continuity");
  await run("showLesson", ">", "showLesson", ">", "showLesson");
  await note("CONNECTED!");
  await run("lessons", "restartLesson");
  await note("Can you see a wire?");
});

test("the playtest link can start from a previous release with a restored robot", async ({
  page: p,
}) => {
  const { run, note } = bench(p);
  await run(
    "settings",
    "replay",
    "finishPractice",
    "@E15",
    "@E16",
    "power",
    "stamp",
  );
  await expect(p.locator("#shelf")).toContainText("1 of 2 restored");
  // Simulate the recovery record left by a pre-course browser on close.
  const download = p.waitForEvent("download");
  await run("settings", "export");
  const { readFile } = await import("node:fs/promises");
  const legacy = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  delete legacy.course;
  delete legacy.boards.lesson;
  await p.evaluate(
    (data) =>
      localStorage.setItem("little-fixes:pending", JSON.stringify(data)),
    legacy,
  );
  await p.goto("./start.html");
  await note("Make it glow");
  await run("shop");
  await expect(p.locator("#shelf")).toContainText("0 of 2 restored");
  await run("settings", "restore", "replace");
  await expect(p.locator("#shelf")).toContainText("1 of 2 restored");
  await run("job:robotLab");
  await note("Free play");
  await expect(p.locator("#note")).toContainText("4.41 mA");
});

test("resistor lesson shortcut and Show me fit a working part after the 1 kΩ example", async ({
  page: p,
}) => {
  const { run, note } = bench(p);
  await p.goto("./resistor.html#calculate");
  await run("learnResistance");
  await note("Which voltage counts?");
  await run(
    "showLesson",
    ">",
    "showLesson",
    ">",
    "showLesson",
    ">",
    "showLesson",
    ">",
  );
  await expect(p.locator("#message")).toContainText(
    "1000 Ω · LED current · 3.00 mA",
  );
  await run("calc");
  await expect(p.locator("#dialog")).not.toContainText(/radio/i);
  await p.locator("#targetMA").fill("3");
  await run("calc:1000");
  await expect(p.locator("#result")).toContainText("Matches the target.");
  await run("close", "showLesson");
  await expect(p.locator("#message")).toContainText(
    "680 Ω · LED current · 4.41 mA",
  );
  await note("4.41 mA");
  await expect(p.locator("[data-feedback=demo]")).toBeVisible();
  await p.reload();
  await note("Choose the LED resistor");
  await expect(p.locator("#message")).toContainText(
    "680 Ω · LED current · 4.41 mA",
  );
  await expect(p.locator("#dialog")).not.toBeVisible();
  const notebook = p.locator("#note");
  expect(
    await notebook.evaluate((e) => e.scrollHeight - e.clientHeight),
  ).toBeLessThanOrEqual(1);
});

test("answer feedback stays visible with reduced motion, after reload and on a shorter screen", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1180, height: 740 });
  const { run, act } = bench(p);
  await run("settings", "motion", "close", "lessons", "lesson:7");
  for (let n = 0; n < 6; n++) await run("showLesson", ">");
  await run("guessLesson:0");
  const reply = p.locator("#note .feedback");
  await expect(reply).toHaveAttribute("data-feedback", "retry");
  await expect(reply.locator("svg")).toBeInViewport({ ratio: 1 });
  await expect(reply).toContainText("Every part’s position");
  await p.reload();
  await expect(reply).toBeInViewport({ ratio: 0.99 });
  await expect(reply.locator("strong")).toContainText("Try again");
  await run("guessLesson:1");
  await expect(reply).toHaveAttribute("data-feedback", "correct");
  await expect(reply).toContainText("The electrical connections");
  await expect(reply).toBeInViewport({ ratio: 0.99 });
  await expect(act("advance")).toBeInViewport({ ratio: 0.99 });
  await expect(reply.locator("svg")).toBeVisible();
});

test("Back returns to an earlier step with its answer, and Next picks up again", async ({
  page: p,
}) => {
  const { run, note, act, meter } = bench(p);
  await note("Make it glow");
  await expect(act("rewind")).toHaveCount(0);
  await run("lessons", "lesson:3", "guessLesson:0", ">", "C", ">");
  await run("black", "@B6", ">");
  await note("Listen for the path");
  await run("red", "@D6");
  await meter("CONNECTED");
  await run("rewind");
  await note("The black tip stays on B6");
  await run("rewind", "rewind");
  await note("Step 1 of");
  await expect(act("rewind")).toHaveCount(0);
  await run(">", ">", ">");
  await note("Listen for the path");
  await meter("CONNECTED");
  await p.reload();
  await note("Listen for the path");
  await run("rewind");
  await note("The black tip stays on B6");
  await run(">");
  await meter("CONNECTED");
});

test("drag meter leads from the meter and move a placed grip", async ({
  page: p,
  browserName,
}) => {
  const { run, meter, act } = bench(p);
  await run("lessons", "lesson:3", "guessLesson:0", ">", "C", ">");
  const point = async (selector: string) => {
    const box = (await p.locator(selector).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const touch =
    browserName === "chromium" ? await p.context().newCDPSession(p) : null;
  type Point = { x: number; y: number };
  const drag = async (a: Point, z: Point, target?: string) => {
    if (touch) {
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [a],
      });
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [z],
      });
    } else {
      await p.mouse.move(a.x, a.y);
      await p.mouse.down();
      await p.mouse.move(z.x, z.y, { steps: 4 });
    }
    if (target) await expect(p.locator("#glass")).toContainText(target);
    await expect(p.locator("#floating > svg > circle")).toBeVisible();
    await meter("— —");
    if (touch)
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    else await p.mouse.up();
    await expect(p.locator("#floating > svg > circle")).toHaveCount(0);
  };
  const hole = (id: string) => point(`[data-contact="${id}"]`);
  await drag(await point('[data-probe="black"]'), await hole("B6"), "B6");
  await expect(act("black")).toContainText("B6");
  await run(">");
  await drag(await point('[data-probe="red"]'), await hole("D6"), "D6");
  await meter("CONNECTED");
  await run(">");
  const d = await hole("D6");
  const grip = process.env.LF_DETAILED
    ? { x: d.x + 90, y: d.y + 80 }
    : { x: d.x + 42, y: d.y + 46 };
  await drag(grip, { x: 20, y: 20 });
  await meter("CONNECTED");
  await drag(grip, await hole("G6"), "G6");
  await expect(act("red")).toContainText("G6");
  await meter("OPEN");
});

test("voltage setup distinguishes a ready meter from a measured voltage", async ({
  page: p,
}) => {
  const { run, meter, act, note } = bench(p);
  await run("lessons", "lesson:5");
  const black = act("black");
  const box = (await black.boundingBox())!;
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x - 120, box.y + 30);
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.up();
  await run("power");
  await expect(act("advance")).toHaveCount(0);
  await run("V", "power");
  await note("Meter ready");
  await meter("— —");
  expect(await p.locator("#note").innerText()).not.toContain(
    "Now the meter measures a difference",
  );
  await note("No reading yet");
  await run(">");
  await expect(act("advance")).toHaveCount(0);
  await run("black", "@-");
  await expect(act("advance")).toHaveCount(0);
  await run("red", "@+");
  await meter("5.00");
  await expect(act("advance")).toBeVisible();
});

test("return one or both probes in a single tap and recheck a live measurement", async ({
  page: p,
}) => {
  const { run, act, meter } = bench(p);
  await p.setViewportSize({ width: 1194, height: 760 });
  await run("lessons", "lesson:5", "V", "power", ">");
  const controls = p.getByRole("group", { name: "Return probes" });
  await expect(controls).toBeHidden();
  const home = await act("black").boundingBox();
  await run("black", "@-");
  await expect(act("return:black")).toBeInViewport({ ratio: 1 });
  await expect(act("return:red")).toBeDisabled();
  await expect(act("return:both")).toBeDisabled();
  expect(await act("black").boundingBox()).toEqual(home);
  await run("red", "@+");
  await meter("5.00");
  await run("return:black");
  await meter("— —");
  await expect(act("advance")).toHaveCount(0);
  await expect(act("black")).toHaveText("Black");
  await expect(act("red")).toContainText("+5 V");
  await run("black", "@-", "return:red");
  await meter("— —");
  await expect(act("black")).toContainText("0 V");
  await expect(act("red")).toHaveText("Red");
  await run("red", "@+", "return:both");
  await expect(controls).toBeHidden();
  await p.reload();
  await meter("— —");
  await expect(act("black")).toHaveText("Black");
  await expect(act("red")).toHaveText("Red");
  await run("black", "@-", "red", "@+");
  await meter("5.00");
  await expect(act("advance")).toBeVisible();
});
