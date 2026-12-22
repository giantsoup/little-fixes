import { test, expect, type Page } from "@playwright/test";

/** Keeps one large picture back, so the bar has to stop partway. */
async function hold(p: Page) {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await p.route("**/detailed/**/shop.avif", async (route) => {
    await held;
    await route.continue();
  });
  return release;
}
const share = (p: Page, where: string) =>
  p.locator(where + " progress").evaluate((e: HTMLProgressElement) => e.value);

test("a Detailed launch shows its progress and lets you start in Simple", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    if (!localStorage.getItem("little-fixes:graphics"))
      localStorage.setItem("little-fixes:graphics", "detailed");
  });
  const release = await hold(p);
  await p.goto("./");
  await expect.poll(() => share(p, "#wait")).toBeGreaterThan(75);
  expect(await share(p, "#wait")).toBeLessThan(100);
  await expect(p.locator("#wait b")).toHaveText(/^\d\d%$/);
  await p.getByRole("button", { name: "Start in Simple" }).tap();
  await expect(p.locator("#boot")).toBeHidden();
  await expect(p.locator("html")).not.toHaveClass(/detailed/);
  // The bench is playable, and the header still says how long is left.
  await expect(p.locator("#artLoading progress")).toBeVisible();
  await p.locator('[data-act="lead:negative"]').first().tap();
  await expect(p.locator("#note")).toContainText("Step complete");
  release();
  await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  await expect(p.locator("#artLoading")).toBeHidden();
  await expect(p.locator("#note")).toContainText("Step complete");
});

test("waiting on the title opens straight into Detailed", async ({
  page: p,
}) => {
  const release = await hold(p);
  await p.goto("rain.html");
  await expect.poll(() => share(p, "#welcome")).toBeGreaterThan(75);
  await expect(p.locator("#welcome [data-graphics-status]")).toContainText(
    "You can play in Simple",
  );
  release();
  await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  await expect(p.locator("#welcome progress")).toBeHidden();
});

test("changing your mind twice joins the same download", async ({
  page: p,
}) => {
  const release = await hold(p);
  let asked = 0;
  p.on("request", (r) => {
    if (r.url().endsWith("/shop.avif")) asked++;
  });
  await p.goto("./");
  await p.locator('[data-act="settings"]').first().tap();
  const choose = (mode: string) =>
    p.locator(`dialog [data-act="graphics:${mode}"]`).tap();
  await choose("detailed");
  await expect(p.locator("dialog progress")).toBeVisible();
  await expect.poll(() => share(p, "dialog")).toBeGreaterThan(75);
  await choose("simple");
  await expect(p.locator("dialog progress")).toBeHidden();
  await choose("detailed");
  await expect(p.locator("dialog progress")).toBeVisible();
  release();
  await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  expect(asked).toBe(1);
});
