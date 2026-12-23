import { test, expect, type Page } from "@playwright/test";
const ui = (p: Page) => {
  const act = (id: string) => p.locator('[data-act="' + id + '"]').first();
  const touch = async (id: string) => act(id).tap();
  const hole = (id: string) => p.locator('[data-contact="' + id + '"]');
  const tap = async (id: string) => hole(id).tap();
  const drag = async (a: string, b: string) => {
    await p
      .locator("#bench")
      .evaluate((el) =>
        Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}),
      );
    const q = await hole(a).boundingBox(),
      z = await hole(b).boundingBox();
    await p.mouse.move(q!.x + q!.width / 2, q!.y + q!.height / 2);
    await p.mouse.down();
    await p.mouse.move(z!.x + z!.width / 2, z!.y + z!.height / 2, { steps: 5 });
    await expect(p.locator("#glass")).toBeVisible();
    await p.mouse.up();
  };
  const step = async (n: string) => expect(p.locator("#note")).toContainText(n);
  const play = async () => {
    await tap("E11");
    await step("Bridge the gap");
    await touch("part:wire");
    await tap("E11");
    await tap("E16");
    await step("Check the link");
    await touch("black");
    await tap("D11");
    await touch("red");
    await tap("D16");
    await step("Light it up");
    await expect(p.locator("#screen")).toContainText("CONNECTED");
    await touch("power");
    await step("You’re ready");
    await touch("finishPractice");
    await step("The dark eye");
  };
  const repair = async () => {
    await touch("power");
    await expect(p.locator("#message")).toContainText("dark");
    await touch("power");
    await touch("hint");
    await touch("hint");
    await step("Hint 2");
    await touch("black");
    await tap("D11");
    await tap("D16");
    await expect(p.locator("#screen")).toContainText("OPEN");
    await drag("E15", "E16");
    await expect(p.locator("#screen")).toContainText("CONNECTED");
    await touch("power");
    await step("It works!");
    await touch("stamp");
    await expect(act("job:radio")).toBeVisible();
  };
  const build = async () => {
    await touch("job:radio");
    await step("Pocket radio");
    await touch("calc");
    await expect(p.locator("#result")).toContainText("4.41 mA");
    await touch("calc:330");
    await expect(p.locator("#result")).toContainText("9.09 mA");
    await touch("close");
    await touch("guess:3 V");
    await step("Prediction saved");
    await tap("+");
    await tap("A2");
    await touch("part:680");
    await tap("D2");
    await tap("D7");
    await tap("anode");
    await tap("A7");
    await p.reload();
    await step("Pocket radio");
    await tap("cathode");
    await tap("A11");
    await tap("-");
    await tap("A16");
    await drag("E11", "E16");
    await touch("power");
    await step("4.41 mA");
    await step("Drag red to D2 and black to D7");
    await touch("red");
    await tap("D2");
    await tap("D7");
    await expect(p.locator("#screen")).toContainText("3.00");
    await step("Correct prediction");
    await step("It works!");
    await touch("stamp");
    await expect(p.locator("#shelf")).toContainText("2 of 2 restored");
  };
  return { act, touch, hole, tap, drag, step, play, repair, build };
};
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
  if (process.env.LF_DETAILED)
    await page.addInitScript(() => {
      localStorage.setItem("little-fixes:graphics", "detailed");
    });
  await page.goto("./");
  if (process.env.LF_DETAILED)
    await expect(page.locator("html")).toHaveClass(/detailed/, {
      timeout: 15000,
    });
  await expect(page.locator("#boot")).toBeHidden({ timeout: 15000 });
  await ui(page).touch("settings");
  await ui(page).touch("replay");
});
test("practice, repair, rebuild, comparison and sandbox", async ({
  page: p,
}) => {
  const { play, repair, build, touch, step, act } = ui(p);
  await play();
  await repair();
  await build();
  await touch("job:compare");
  await step("Same light?");
  await touch("guess:Different");
  await step("Prediction saved");
  for (const [index, expected] of [
    "2.00 V / 4.41",
    "3.00 V / 4.41",
    "3.00 V / 13.50",
    "1.63 V / 0.00",
  ].entries()) {
    if (index) await touch(index === 2 ? "branch" : "swap");
    await touch("power");
    await touch("log");
    await step(expected);
    if (index === 1) await step("Different result");
    await touch("power");
  }
  await touch("shop");
  await touch("job:robotLab");
  await step("Free play");
  await touch("power");
  await touch("part:wire");
  await touch("cancel");
  await touch("shop");
  await expect(act("job:radioLab")).toBeVisible();
});
test("skipping, short protection, undo, return to bin and settings", async ({
  page: p,
}) => {
  const { step, touch, act, tap } = ui(p);
  for (const heading of [
    "Bridge the gap",
    "Check the link",
    "Light it up",
    "You’re ready",
  ]) {
    await touch("skip");
    await step(heading);
  }
  await touch("finishPractice");
  await tap("A2");
  await touch("remove");
  await touch("undo");
  await tap("B2");
  await tap("B16");
  await touch("power");
  await expect(p.locator("#message")).toContainText("Short circuit");
  await touch("undo");
  await touch("power");
  await expect(p.locator("#message")).toContainText("dark");
  await touch("settings");
  await touch("motion");
  await touch("replay");
  await step("See inside");
  await touch("finishPractice");
  await step("The dark eye");
  await expect(act("power")).toContainText("ON");
});
test("download and offline cold start before opening any job", async ({
  page: p,
  context,
}) => {
  const { touch, play, repair, build } = ui(p);
  await touch("settings");
  await touch("download");
  await expect(p.locator("#status")).toContainText("Ready offline", {
    timeout: 25000,
  });
  const url = p.url();
  await p.close();
  await context.setOffline(true);
  const fresh = await context.newPage();
  await fresh.goto(url);
  await expect(fresh.locator("#boot")).toBeHidden();
  const run = ui(fresh);
  await run.play();
  await run.repair();
  await run.build();
  await run.touch("job:compare");
  await run.step("Same light?");
  await run.touch("settings");
  await run.touch("verify");
  await expect(fresh.locator("#status")).toContainText("Ready offline");
});
test("export, restore in another browser context and reject damaged data", async ({
  page: p,
  browser,
}) => {
  const { touch } = ui(p);
  await touch("finishPractice");
  await touch("settings");
  const downloaded = p.waitForEvent("download");
  await touch("export");
  const save = await (await downloaded).path();
  const dest = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
  });
  await dest.goto(p.url());
  const ui2 = ui(dest);
  await ui2.touch("settings");
  await dest.locator("#file").setInputFiles(save);
  await expect(dest.locator("#dialog")).toContainText("Incoming");
  await ui2.touch("replace");
  await ui2.step("The dark eye");
  await ui2.touch("settings");
  await dest.locator("#file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":9}'),
  });
  await expect(dest.locator("#dialog")).toContainText("Unknown save format");
  await dest.reload();
  await ui2.step("The dark eye");
  await dest.close();
});
test("mouse play, tablet layout, magnifier, alternative build and reversed probes", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1180, height: 780 });
  const { act, hole, drag, step } = ui(p);
  const click = async (id: string) => act(id).click();
  const point = async (id: string) => hole(id).click();
  const board = p.locator("#board");
  const base = await board.boundingBox();
  await expect(p.locator('[data-act="zoom"], [data-act="fit"]')).toHaveCount(0);
  await hole("E11").hover();
  await p.mouse.wheel(0, -400);
  await p.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  expect(await board.boundingBox()).toEqual(base);
  await click("collapse");
  await click("collapse");
  await click("finishPractice");
  await point("E15");
  await point("C16");
  await click("power");
  await click("stamp");
  await click("job:radio");
  await drag("+", "J3");
  await drag("anode", "G3");
  await drag("cathode", "F7");
  await click("part:680");
  await point("I7");
  await point("I13");
  await drag("-", "J13");
  await click("power");
  await step("4.41 mA");
  await click("red");
  await point("F13");
  await point("H7");
  await expect(p.locator("#screen")).toContainText("-3.00");
  await step("It works!");
});
test("offline interrupted download, retry and removal preserve the workshop", async ({
  page: p,
}) => {
  const { touch, step } = ui(p);
  await touch("finishPractice");
  await touch("settings");
  // Page routing in WebKit misses requests once the service worker controls the page.
  await p.evaluate(() => {
    const real = window.fetch;
    window.fetch = (input, init) => {
      if (
        new URL(String(input), location.href).pathname.endsWith(
          "/icons/icon-512.png",
        )
      ) {
        window.fetch = real;
        return Promise.reject(new Error("Simulated connection loss"));
      }
      return real(input, init);
    };
  });
  await touch("download");
  await expect(p.locator("#status")).toContainText("Could not save", {
    timeout: 12000,
  });
  await expect(p.locator("#status")).toContainText("Simulated connection loss");
  await touch("download");
  await expect(p.locator("#status")).toContainText("Ready offline", {
    timeout: 12000,
  });
  p.once("dialog", (dialog) => dialog.accept());
  await touch("evict");
  await expect(p.locator("#status")).toContainText("removed");
  await p.reload();
  await step("The dark eye");
});
test("two-finger gesture cancels a pending drag without editing the circuit", async ({
  page: p,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Multi-touch injection uses the Chromium debugging protocol",
  );
  const { touch, hole } = ui(p);
  await touch("finishPractice");
  const session = await p.context().newCDPSession(p);
  const a = (await hole("E15").boundingBox())!,
    z = (await hole("E5").boundingBox())!;
  const event = (
    type: "touchStart" | "touchMove" | "touchEnd",
    touchPoints: { x: number; y: number; id: number }[],
  ) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
  const fingers = [
    { x: a.x + 10, y: a.y + 10, id: 0 },
    { x: z.x + 10, y: z.y + 10, id: 1 },
  ];
  await event("touchStart", fingers.slice(0, 1));
  await event("touchStart", fingers);
  await event("touchMove", [{ ...fingers[0], x: a.x + 90 }, fingers[1]]);
  await event("touchEnd", []);
  expect(await hole("E5").boundingBox()).toEqual(z);
  await expect(p.locator("#glass")).toBeHidden();
  await touch("power");
  await expect(p.locator("#message")).toContainText("dark");
});
test("finger drag snaps to the preview, cancels outside and survives a reload", async ({
  page: p,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Native touch injection uses the Chromium debugging protocol",
  );
  const { touch, hole, step } = ui(p);
  await touch("finishPractice");
  const c = await p.context().newCDPSession(p);
  const pt = async (id: string) => {
    const r = (await hole(id).boundingBox())!;
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  const a = await pt("E15"),
    z = await pt("E16");
  for (const cancel of [true, false]) {
    await c.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [a],
    });
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [z],
    });
    await expect(p.locator("#glass")).toContainText("E16");
    await c.send("Input.dispatchTouchEvent", {
      type: cancel ? "touchCancel" : "touchEnd",
      touchPoints: [],
    });
    await touch("power");
    if (cancel) {
      await expect(p.locator("#message")).toContainText("dark");
      await touch("power");
    } else {
      await step("It works!");
      await p.reload();
      await step("It works!");
    }
  }
});
test("an interrupted release update preserves the previous offline build", async ({
  page: p,
  context,
}) => {
  const { touch, step } = ui(p);
  await touch("finishPractice");
  await touch("settings");
  await touch("download");
  await expect(p.locator("#status")).toContainText("Ready offline", {
    timeout: 15000,
  });
  await p.evaluate(async () => {
    const real = window.fetch;
    const inventory = await (await real("offline.json")).json();
    inventory.files.push({
      path: "missing-new-model.glb",
      size: 45,
      hash: "bad",
    });
    const bytes = new TextEncoder().encode(JSON.stringify(inventory.files));
    inventory.version = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (byte) => byte.toString(16).padStart(2, "0"),
    ).join("");
    window.fetch = async (input, init) => {
      if (
        new URL(String(input), location.href).pathname.endsWith("offline.json")
      )
        return Response.json(inventory);
      if (new URL(String(input), location.href).pathname.endsWith(".glb"))
        throw Error("Connection dropped");
      return real(input, init);
    };
  });
  await touch("download");
  await expect(p.locator("#status")).toContainText("missing-new-model.glb", {
    timeout: 15000,
  });
  await context.setOffline(true);
  await p.reload();
  await step("The dark eye");
});
