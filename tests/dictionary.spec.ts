import { test, expect } from "@playwright/test";
import { terms } from "../src/dictionary";

test.beforeEach(async ({ page }) => {
  if (process.env.LF_DETAILED)
    await page.addInitScript(() =>
      localStorage.setItem("little-fixes:graphics", "detailed"),
    );
  await page.goto("./");
  await expect(page.locator("#boot")).toBeHidden({ timeout: 15000 });
});
test("tap a word and browse the dictionary without losing a measurement", async ({
  page: p,
}) => {
  const act = (name: string) => p.locator(`[data-act="${name}"]`).first();
  const note = p.locator("#note"),
    dialog = p.getByRole("dialog");
  const word = (name: string) =>
    note.getByRole("button", { name, exact: true });
  await expect(word("current")).toBeInViewport();
  await expect(note.locator(".wordHint")).toHaveCSS(
    "color",
    await word("current").evaluate((el) => getComputedStyle(el).color),
  );
  await word("current").tap();
  await expect(dialog).toHaveAccessibleName("Current");
  await expect(dialog.locator("h2")).toBeFocused();
  await p.touchscreen.tap(10, 10);
  await expect(dialog).toBeHidden();
  await act("lessons").tap();
  await act("lesson:5").tap();
  await expect(word("Voltage")).toHaveCSS("text-decoration-style", "dashed");
  await word("Voltage").tap();
  await expect(dialog).toHaveAccessibleName("Voltage");
  await expect(dialog).toContainText("electrical potential");
  await expect(dialog.locator(".wordExample")).toContainText("5 V");
  await dialog.getByText("Browse dictionary").tap();
  await expect(dialog.locator("[data-word]")).toHaveCount(terms.length);
  const search = dialog.getByRole("searchbox");
  await search.fill("PWM");
  await expect(dialog.locator("[data-word]")).toHaveCount(1);
  await dialog.locator("[data-word]").tap();
  await expect(dialog).toHaveAccessibleName("Pulse-width modulation");
  await dialog.getByText("Back to results").tap();
  await expect(search).toHaveValue("PWM");
  await search.fill("");
  await dialog.getByRole("combobox").selectOption("5");
  await expect(dialog.locator("[data-word]")).toHaveCount(
    terms.filter((t) => t.lesson === 5).length,
  );
  await act("close").tap();
  await act("V").tap();
  await act("power").tap();
  await act("advance").tap();
  await act("black").tap();
  await p.locator('[data-contact="-"]').tap();
  await act("dictionary").tap();
  await dialog.getByRole("combobox").selectOption("mine");
  await expect(dialog.locator("[data-word]")).toHaveCount(
    terms.filter((t) => t.lesson === 5).length,
  );
  await p.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(act("black")).toContainText("0 V");
  await act("red").tap();
  await p.locator('[data-contact="+"]').tap();
  await expect(p.locator("#screen")).toContainText("5.00");
  await expect(act("advance")).toBeVisible();
});
test("dictionary is available offline and fits a narrower screen", async ({
  page: p,
  context,
}) => {
  await p.locator('[data-act="settings"]').tap();
  await p.locator('[data-act="download"]').tap();
  await expect(p.locator("#status")).toContainText("Ready offline", {
    timeout: 25000,
  });
  await context.setOffline(true);
  await p.reload();
  await expect(p.locator("#boot")).toBeHidden({ timeout: 15000 });
  await p.setViewportSize({ width: 820, height: 1024 });
  await expect(p.locator("header")).toHaveJSProperty("scrollWidth", 820);
  await p.getByRole("button", { name: "Dictionary", exact: true }).tap();
  const search = p.getByRole("searchbox");
  await search.fill("does not exist");
  await expect(
    p.getByText("No matching terms.", { exact: false }),
  ).toBeVisible();
  await search.fill("ohm's law");
  await p.locator("[data-word]").tap();
  await expect(p.getByRole("dialog")).toHaveAccessibleName("Ohm’s law");
  await p.getByRole("button", { name: "Close dictionary" }).tap();
  await expect(p.locator("#note")).toContainText("Make it glow");
});

test("each lesson renders its vocabulary as buttons during a walkthrough", async ({
  page,
}) => {
  test.setTimeout(180000);
  const action = (id: string) => page.locator(`[data-act="${id}"]`).first();
  const press = (id: string) =>
    action(id).evaluate((el: HTMLElement) => el.click());
  const note = page.locator("#note");
  for (
    let lesson = 1;
    lesson <= Math.max(...terms.map((t) => t.lesson));
    lesson++
  ) {
    if (lesson > 1) {
      await press("lessons");
      await press("lesson:" + lesson);
    }
    const missing = new Set(
      terms.filter((t) => t.lesson === lesson).map((t) => t.name),
    );
    const record = async () => {
      const ids = await note
        .locator("button.term")
        .evaluateAll((buttons) =>
          buttons.map((b) => Number(b.getAttribute("data-act")!.split(":")[1])),
        );
      for (const id of ids) missing.delete(terms[id].name);
    };
    const steps = await note.locator(".step i").count();
    expect(steps).toBeGreaterThan(0);
    for (let i = 0; i < steps; i++) {
      await record();
      if (!(await action("advance").count())) await press("showLesson");
      await expect(action("advance")).toBeAttached({ timeout: 15000 });
      await record();
      if (i + 1 < steps) await press("advance");
    }
    expect([...missing], "Lesson " + lesson).toEqual([]);
  }
});
