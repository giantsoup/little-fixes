import { test, expect } from "@playwright/test";

test("a stale entry page refreshes once and uses the published media", async ({
  page,
}) => {
  const release = await (
    await page.request.get("offline.json?check=" + Date.now())
  ).json();
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.route("**/rain.html", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        /name="lf-build" content="[^"]+"/,
        'name="lf-build" content="000000000000"',
      ),
    });
  });
  await page.goto("rain.html");
  await expect(page).toHaveURL(
    new RegExp("rain.html\\?build=" + release.build),
  );
  await expect(page.locator("html")).toHaveClass(/detailed/, {
    timeout: 15000,
  });
  await page.locator('#welcome [data-act="settings"]').tap();
  await expect(page.locator("#release")).toHaveText(
    "Build " + release.build + " · Up to date",
  );
  expect(
    requests.some((url) => /detailed\/[0-9a-f]{16}\/shop.webp$/.test(url)),
  ).toBe(true);
  expect(requests.filter((url) => url.includes("rain.html"))).toHaveLength(2);
});

test("a saved workshop stages an update and switches offline only on request", async ({
  page,
  context,
}) => {
  const tap = async (act: string) =>
    page
      .locator('[data-act="' + act + '"]:visible')
      .first()
      .tap();
  await page.goto("./");
  await tap("lead:negative");
  await tap("settings");
  await tap("download");
  await expect(page.locator("#status")).toContainText("Ready offline", {
    timeout: 15000,
  });
  await tap("saveArt");
  await expect(page.locator("#extraStatus")).toContainText("ready offline", {
    timeout: 20000,
  });
  const old = await page.evaluate(async () => {
    // Simulate publishing changed HTML while the old release is running.
    const original = window.fetch;
    const inventory = await (await original("offline.json")).json();
    const old = inventory.build;
    inventory.build = "aabbccddeeff";
    const html = (await (await original("index.html")).text()).replaceAll(
      old,
      inventory.build,
    );
    const digest = async (s: string) =>
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
    for (const file of inventory.files)
      if (file.path.endsWith(".html")) file.hash = await digest(html);
    inventory.version = await digest(JSON.stringify(inventory.files));
    window.fetch = async (input, init) => {
      const url = new URL(String(input), location.href);
      if (
        url.pathname.endsWith("offline.json") &&
        url.searchParams.has("check")
      )
        return Response.json(inventory);
      if (url.pathname.endsWith(".html") && url.searchParams.has("v"))
        return new Response(html, { headers: { "Content-Type": "text/html" } });
      if (url.pathname.includes("/detailed/"))
        throw new Error("Unchanged artwork shouldn't download again");
      return original(input, init);
    };
    return old;
  });
  await tap("updates");
  await expect(page.locator("#release")).toHaveText(
    "Build " + old + " · Update ready",
    { timeout: 15000 },
  );
  await context.setOffline(true);
  await tap("reloadBuild");
  await expect(page.locator("#message")).toContainText("Bulb on");
  await tap("settings");
  await expect(page.locator("#release")).toContainText("Build aabbccddeeff");
  await expect(page.locator("#extraStatus")).toContainText("ready offline");
  await tap("graphics:detailed");
  await expect(page.locator("html")).toHaveClass(/detailed/);
});
