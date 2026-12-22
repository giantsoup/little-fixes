import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const results = [];
try {
  for (let i = 0; i < 5; i++) {
    const p = await browser.newPage({
      viewport: { width: 1376, height: 960 },
      hasTouch: true,
    });
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 40,
      downloadThroughput: 2500000,
      uploadThroughput: 1000000,
    });
    await p.addInitScript(() => {
      const observer = new MutationObserver(() => {
        if (document.querySelector("#boot[hidden]")) {
          performance.mark("bench");
          observer.disconnect();
        }
      });
      observer.observe(document, {
        attributes: true,
        childList: true,
        subtree: true,
      });
    });
    async function record(mode) {
      await p.locator('#board [data-contact="E11"]').tap();
      await p.locator('[data-contact="E11"]').tap();
      await p
        .locator("#message")
        .getByText(/choose the second contact/)
        .waitFor({ timeout: 5000 });
      results.push({
        mode,
        ...(await p.evaluate(() => ({
          firstPaint: Math.round(
            performance.getEntriesByName("first-contentful-paint")[0]
              ?.startTime || 0,
          ),
          controlsReady: Math.round(
            performance.getEntriesByName("bench")[0].startTime,
          ),
          pickup: Math.round(performance.now()),
          transferBytes: performance
            .getEntriesByType("resource")
            .concat(performance.getEntriesByType("navigation"))
            .reduce((sum, r) => sum + r.transferSize, 0),
        }))),
      });
    }
    await p.goto(process.env.LF_URL || "http://localhost:4197/little-fixes/");
    await record("cold");
    if (i === 4) {
      await p.reload();
      await p.locator('[data-contact="E11"]').tap();
      await p
        .locator("#message")
        .getByText(/choose the second contact/)
        .waitFor({ timeout: 5000 });
      results.push({
        mode: "warm",
        controlsReady: Math.round(
          await p.evaluate(
            () => performance.getEntriesByName("bench")[0].startTime,
          ),
        ),
        pickup: Math.round(await p.evaluate(() => performance.now())),
      });
    }
    await p.close();
  }
  console.table(results);
} finally {
  await browser.close();
}
