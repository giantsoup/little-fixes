// Photographs the finished workshop for the Detailed title screen.
// Run the preview or dev server first: node art/title.mjs http://localhost:4197/little-fixes/
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:4197/little-fixes/";
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu"],
});
const page = await browser.newPage({
  viewport: { width: 1600, height: 1110 },
  hasTouch: true,
});
await page.goto(base + "rain.html");
await page.locator("html.detailed").waitFor();
await page.locator('[data-act="enter"]:visible').tap();
await page.addStyleTag({
  content: "header, #shelf, #toast { display: none !important }",
});
await page.evaluate(() => {
  document.querySelector('[data-act="shop"]').click();
  dispatchEvent(new Event("resize"));
});
await page.waitForTimeout(2500);
await page.screenshot({ path: "art/out/title.png" });
await browser.close();
execFileSync("art/.venv/bin/python", [
  "-c",
  'from PIL import Image; Image.open("art/out/title.png").convert("RGB").save("public/detailed/title.webp", quality=78, method=6)',
]);
