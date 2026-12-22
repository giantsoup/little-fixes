import { expect, test } from "@playwright/test";

test("rain and music continue across camera moves, with independent music and master mute", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Observe the native sources without replacing the browser's audio engine.
  await page.addInitScript(() => {
    const loops: AudioBufferSourceNode[] = [];
    const playing = new Set<AudioBufferSourceNode>();
    let drips = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        loops.push(this);
        playing.add(this);
        this.addEventListener("ended", () => playing.delete(this));
      } else drips++;
      start.apply(this, args);
    };
    Object.assign(window, {
      mix: () => ({
        started: loops.length,
        active: playing.size,
        drips,
        music: loops.find((n) => n.loopEnd > 100)?.loopEnd,
        state: loops[0]?.context.state,
      }),
    });
  });
  const mix = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          mix: () => {
            started: number;
            active: number;
            drips: number;
            music: number;
            state: string;
          };
        }
      ).mix(),
    );
  const tap = async (id: string) =>
    page
      .locator('[data-act="' + id + '"]:visible')
      .last()
      .tap();
  await page.goto("rain.html");
  await expect(page.locator("html")).toHaveClass(/detailed/, {
    timeout: 15000,
  });
  expect((await mix()).started).toBe(0);
  await tap("enter");
  await expect
    .poll(mix, { timeout: 15000 })
    .toMatchObject({ active: 2, started: 2, state: "running" });
  expect((await mix()).music).toBeGreaterThan(145);
  await tap("shop");
  await expect(page.locator("body")).toHaveClass(/settled/);
  await tap("bench");
  await expect(page.locator("body")).not.toHaveClass(/gliding/);
  await tap("lessons");
  await page.locator("dialog .courseLink").first().tap();
  await tap("lead:negative");
  await expect.poll(async () => (await mix()).drips).toBeGreaterThan(1);
  expect(await mix()).toMatchObject({ active: 2, started: 2 });
  await tap("settings");
  await tap("music:full");
  await expect(page.locator('[data-act="music:full"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect((await mix()).started).toBe(2);
  await tap("music:off");
  await expect.poll(mix).toMatchObject({ active: 1, started: 2 });
  await tap("sound");
  await expect.poll(mix).toMatchObject({ active: 0 });
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/detailed/, {
    timeout: 15000,
  });
  await tap("enter");
  await tap("settings");
  await expect(page.locator('[data-act="music:off"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect((await mix()).started).toBe(0);
  await tap("sound");
  await expect.poll(mix).toMatchObject({ active: 1, state: "running" });
  await tap("music:soft");
  await expect.poll(mix, { timeout: 15000 }).toMatchObject({ active: 2 });
  await tap("graphics:simple");
  await expect.poll(mix).toMatchObject({ active: 0 });
  expect(errors).toEqual([]);
});
