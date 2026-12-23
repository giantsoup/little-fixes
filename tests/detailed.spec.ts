import { test, expect, type Page } from "@playwright/test";
import { fresh } from "../src/game";

const action = (p: Page, id: string) =>
  p.locator('[data-act="' + id + '"]:visible').last();
const hole = (p: Page, id: string) => p.locator('[data-contact="' + id + '"]');
async function enter(p: Page) {
  await p.goto("rain.html");
  await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  await action(p, "enter").tap();
}
test("rain playtest keeps the regular save, supports a live graphics switch and preserves undo", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (err) => errors.push(err.message));
  const tap = async (id: string) => action(p, id).tap();
  await p.goto("./");
  await tap("lead:negative");
  await expect(p.locator("#message")).toContainText("Bulb on");
  await enter(p);
  await expect(p.locator("#note")).toContainText("The dark eye");
  await tap("black");
  await hole(p, "D11").tap();
  await hole(p, "D16").tap();
  await expect(p.locator("#screen")).toContainText("OPEN");
  await hole(p, "E15").tap();
  await hole(p, "E16").tap();
  await expect(p.locator("#screen")).toContainText("CONNECTED");
  await tap("settings");
  await tap("graphics:simple");
  await expect(p.locator("html")).not.toHaveClass(/detailed/);
  await expect(p.locator("#screen")).toContainText("CONNECTED");
  await tap("graphics:detailed");
  await expect(p.locator("html")).toHaveClass(/detailed/);
  await tap("close");
  await tap("undo");
  await expect(p.locator("#screen")).toContainText("OPEN");
  const from = await hole(p, "E15").boundingBox(),
    to = await hole(p, "E16").boundingBox();
  await p.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await p.mouse.down();
  await p.mouse.move(to!.x + to!.width / 2, to!.y + to!.height / 2, {
    steps: 5,
  });
  await expect(p.locator("#glass")).toContainText("E16");
  await p.mouse.up();
  await expect(p.locator("#screen")).toContainText("CONNECTED");
  await tap("power");
  await expect(p.locator("#note")).toContainText("It works!");
  await tap("stamp");
  await expect(action(p, "job:robotLab")).toBeVisible();
  await tap("job:radio");
  await expect(p.locator("#note")).toContainText("Pocket radio");
  await tap("settings");
  await tap("graphics:simple");
  await tap("close");
  await p.reload();
  await expect(action(p, "enter")).toHaveText("Continue");
  await tap("enter");
  await expect(p.locator("#note")).toContainText("Pocket radio");
  await expect(p.locator("html")).not.toHaveClass(/detailed/);
  await p.goto("./");
  await expect(p.locator("#message")).toContainText("Bulb on");
  await expect(p.locator("html")).not.toHaveClass(/detailed/);
  expect(errors).toEqual([]);
});
test("core works independently, artwork installs, launches offline and can be removed", async ({
  page: p,
  context,
}) => {
  const requests: string[] = [];
  p.on("request", (r) => requests.push(r.url()));
  await p.goto("./");
  await action(p, "settings").tap();
  await action(p, "download").tap();
  await expect(p.locator("#status")).toContainText("Ready offline", {
    timeout: 18000,
  });
  expect(
    requests.filter((r) => /\/(detailed\/|assets\/detailed-)/.test(r)),
  ).toEqual([]);
  await action(p, "saveArt").tap();
  await expect(p.locator("#extraStatus")).toContainText("ready offline", {
    timeout: 15000,
  });
  await context.setOffline(true);
  try {
    const offline = await context.newPage();
    const music = offline.waitForResponse((r) =>
      r.url().endsWith("/ease-into-night.mp3"),
    );
    await enter(offline);
    expect((await music).ok()).toBe(true);
    await expect(offline.locator("#note")).toContainText("The dark eye");
    await action(offline, "settings").tap();
    await action(offline, "removeArt").tap();
    await expect(offline.locator("#extraStatus")).toContainText(
      "Save the artwork",
    );
    await expect(offline.locator("#status")).toContainText("Ready offline");
    await offline.close();
  } finally {
    await context.setOffline(false);
  }
});
test("a missing texture leaves the current game playable", async ({
  page: p,
}) => {
  await p.route("**/detailed/**/shop.avif", (route) => route.abort());
  await p.goto("rain.html");
  await expect(p.locator("#welcome [data-graphics-status]")).toContainText(
    "Simple is active",
  );
  await action(p, "enter").click();
  await expect(p.locator("html")).not.toHaveClass(/detailed/);
  await action(p, "power").tap();
  await expect(p.locator("#message")).toContainText("dark");
});
test("short landscape layout keeps the full board in reach with reduced motion", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1194, height: 760 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await enter(p);
  const tap = async (id: string) => action(p, id).tap();
  const board = p.locator("#space");
  const box = await board.boundingBox();
  for (const contact of [
    "A1",
    "A17",
    "J1",
    "J17",
    "+",
    "-",
    "anode",
    "cathode",
  ]) {
    const r = await hole(p, contact).boundingBox();
    expect(r!.x).toBeGreaterThanOrEqual(box!.x);
    expect(r!.x + r!.width).toBeLessThanOrEqual(box!.x + box!.width);
    expect(r!.y).toBeGreaterThanOrEqual(box!.y);
    expect(r!.y + r!.height).toBeLessThanOrEqual(box!.y + box!.height);
  }
  await expect(p.locator('[data-act="zoom"], [data-act="fit"]')).toHaveCount(0);
  const width = (await hole(p, "E11").boundingBox())!.width;
  await tap("shop");
  await expect(p.locator("body")).toHaveClass(/still/);
  expect(
    await p.locator("#bench").evaluate((el) => el.getAnimations().length),
  ).toBe(0);
  await p.locator("#shelf .resume").tap();
  expect((await hole(p, "E11").boundingBox())!.width).toBeCloseTo(width);
  await tap("collapse");
  await hole(p, "E15").tap();
  await hole(p, "E16").tap();
  await tap("power");
  await tap("collapse");
  await expect(action(p, "stamp")).toBeVisible();
});

test("the owl's black probe covers the blue jumper until returned", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1366, height: 1024 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await enter(p);
  const save = fresh();
  save.step = 4;
  save.job = save.returnJob = "owl";
  save.done = ["robot", "radio"];
  save.course.completed = [1, 2, 3, 4, 5, 6, 7, 8];
  save.boards.owl.black = "D6";
  save.boards.owl.red = "D2";
  await action(p, "settings").tap();
  await p.locator("#file").setInputFiles({
    name: "owl.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(save)),
  });
  await action(p, "replace").tap();
  await expect(action(p, "black")).toContainText("D6");
  await expect(p.locator("#artLoading")).toBeHidden();
  // The grip crosses the C6–C11 jumper just right of C7. Sample a strip
  // along the wire, allowing for small differences in lighting and antialiasing.
  const c7 = (await hole(p, "C7").boundingBox())!;
  const clip = {
    x: Math.round(c7.x + c7.width / 2),
    y: Math.round(c7.y + c7.height / 2) - 1,
    width: 14,
    height: 3,
  };
  const bluePixels = async () => {
    const png = await p.screenshot({ clip, scale: "css" });
    return p.evaluate(
      async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        const { data } = ctx.getImageData(0, 0, image.width, image.height);
        let blue = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i + 2] - data[i] > 60) blue++;
        return blue;
      },
      "data:image/png;base64," + png.toString("base64"),
    );
  };
  await expect.poll(bluePixels).toBeLessThan(18);
  await action(p, "return:black").tap();
  await expect(action(p, "red")).toContainText("D2");
  await expect.poll(bluePixels).toBeGreaterThan(35);
});
