import { expect, test } from "@playwright/test";

test("settings fit landscape and keep touch controls apart as options change", async ({
  page,
}) => {
  const dialog = page.locator("dialog");
  const control = (id: string) => dialog.locator(`[data-act="${id}"]`);
  const checkLayout = async () => {
    const problems = await dialog.evaluate((d) => {
      const frame = d.getBoundingClientRect();
      const buttons = Array.from(d.querySelectorAll("button")).filter(
        (button) => button.offsetWidth,
      );
      const issues: string[] = [];
      for (const [i, button] of buttons.entries()) {
        const a = button.getBoundingClientRect();
        const id = button.dataset.act;
        if (a.height < 44 || a.width < 44) issues.push(`${id} too small`);
        if (
          a.left < frame.left ||
          a.right > frame.right ||
          a.top < frame.top ||
          a.bottom > frame.bottom
        )
          issues.push(`${id} clipped`);
        for (const other of buttons.slice(i + 1)) {
          const b = other.getBoundingClientRect();
          const gap = Math.max(
            a.left - b.right,
            b.left - a.right,
            a.top - b.bottom,
            b.top - a.bottom,
          );
          if (gap < 6) issues.push(`${id} too close to ${other.dataset.act}`);
        }
      }
      return issues;
    });
    expect(problems).toEqual([]);
  };
  await page.setViewportSize({ width: 1376, height: 946 });
  await page.goto("rain.html");
  await expect(page.locator("html")).toHaveClass(/detailed/, {
    timeout: 15000,
  });
  await page.locator('#welcome [data-act="settings"]').tap();
  await expect(control("updates")).toBeEnabled();
  await checkLayout();
  await page.setViewportSize({ width: 1024, height: 650 });
  await checkLayout();
  await control("download").tap();
  await expect(control("evict")).toBeVisible({ timeout: 20000 });
  await checkLayout();
  await control("graphics:simple").tap();
  await expect(control("music:soft")).toBeHidden();
  await checkLayout();
});

test("narrow settings scroll without losing the close button or toggle position", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 685 });
  await page.goto("./");
  await page.locator('[data-act="settings"]').tap();
  const dialog = page.locator("dialog");
  const close = dialog.getByRole("button", { name: "Close" });
  const sound = dialog.getByRole("switch", { name: "Sound" });
  const fresh = dialog.getByRole("button", { name: "Start fresh" });
  await fresh.scrollIntoViewIfNeeded();
  await expect(fresh).toBeInViewport({ ratio: 1 });
  await expect(close).toBeInViewport({ ratio: 1 });
  await sound.evaluate((el) => el.scrollIntoView({ block: "start" }));
  const before = await sound.boundingBox();
  await sound.tap();
  await expect(sound).toHaveAttribute("aria-checked", "false");
  // WebKit may round a fractional scroll position by a pixel.
  const after = await sound.boundingBox();
  expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(1);
  await close.tap();
  await expect(dialog).not.toBeVisible();
});
