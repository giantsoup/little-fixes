import { test, expect, type Page } from "@playwright/test";
import { projects } from "../src/jobs";

/** Counts canvases with a WebGL context and every draw call. */
const count = (p: Page) =>
  p.addInitScript(() => {
    const seen = ((window as any).draws = {
      calls: 0,
      contexts: [] as string[],
    });
    const open = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: any, ...a: any) {
      const gl = open.apply(this, a) as any;
      if (gl && /webgl/.test(a[0]) && !seen.contexts.includes(this.id))
        seen.contexts.push(this.id);
      return gl;
    } as any;
    for (const type of [WebGLRenderingContext, WebGL2RenderingContext])
      for (const name of ["drawArrays", "drawElements"] as const) {
        const draw = type.prototype[name] as any;
        (type.prototype as any)[name] = function (...a: any) {
          seen.calls++;
          return draw.apply(this, a);
        };
      }
  });
const spend = (p: Page, ms: number) =>
  p.evaluate(async (ms) => {
    const { draws } = window as any,
      from = draws.calls;
    await new Promise((r) => setTimeout(r, ms));
    return draws.calls - from;
  }, ms);

test("a resting Detailed bench draws nothing and the workshop draws only its rain", async ({
  page: p,
}) => {
  await count(p);
  await p.goto("rain.html");
  await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  await p.locator('[data-act="enter"]:visible').tap();
  await p.waitForTimeout(500);
  expect(await spend(p, 700)).toBe(0);
  await p.locator('[data-act="shop"]:visible').tap();
  await expect(p.locator("body")).toHaveClass(/settled/, { timeout: 15000 });
  await expect(p.locator("#rain")).toBeVisible();
  await p.waitForTimeout(300);
  const drawn = await spend(p, 1000);
  expect(drawn).toBeGreaterThan(0);
  expect(drawn).toBeLessThan(40);
  // Simple's renderer never started.
  expect(await p.evaluate(() => (window as any).draws.contexts)).not.toContain(
    "scene",
  );
  await p.locator('[data-act="bench"]:visible').first().tap();
  await expect(p.locator("body")).not.toHaveClass(/gliding/);
  await expect(p.locator("#rain")).toBeHidden();
});

test("current keeps moving over a still first lesson and stops when the loop opens", async ({
  page: p,
}) => {
  await count(p);
  await p.addInitScript(() =>
    localStorage.setItem("little-fixes:graphics", "detailed"),
  );
  await p.goto("./");
  await expect(p.locator("html")).toHaveClass(/detailed/, { timeout: 15000 });
  const act = (id: string) => p.locator(`[data-act="${id}"]`).first();
  const dots = p.locator("#sparks i");
  await expect(dots).toHaveCount(0);
  await act("lead:negative").tap();
  await expect(dots).toHaveCount(14);
  const at = () => dots.first().evaluate((e) => getComputedStyle(e).transform);
  const before = await at();
  await p.waitForTimeout(300);
  expect(await at()).not.toBe(before);
  expect(await spend(p, 500)).toBe(0);
  await act("lead:negative").tap();
  await expect(dots).toHaveCount(0);
});

test("downloads stay small", async ({ page: p, browserName }) => {
  test.skip(browserName !== "chromium", "One engine is enough for file sizes");
  const list = async (name: string) =>
    (await (await p.request.get(name)).json()) as any;
  const size = (files: { size: number }[]) =>
    files.reduce((n, f) => n + f.size, 0);
  const core = (await list("offline.json")).files as {
    path: string;
    size: number;
  }[];
  // Before compression. The 3D engine belongs to the optional pack.
  expect(size(core.filter((f) => f.path.endsWith(".js")))).toBeLessThan(275e3);
  expect(size(core)).toBeLessThan(500e3);
  const pack = await list("detailed.json");
  expect(size(pack)).toBeLessThan(4.6e6);
  // One gadget's artwork is all a player waits for on the way to a new job.
  for (const k of projects.slice(2)) {
    const own = pack.filter((f: { path: string }) =>
      new RegExp(`/${k}[.-]`).test(f.path),
    );
    expect(own, k).toHaveLength(5);
    expect(size(own), k).toBeLessThan(200e3);
  }
});
