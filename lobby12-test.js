import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express()
  .use(express.static("dist"))
  .use("/assets", express.static("docs/assets"))
  .listen(8104);
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const p = await browser.newPage({
    hasTouch: true,
    viewport: { width: 960, height: 540 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text().slice(0, 300));
      errors.push(m.text());
    }
  });
  p.setDefaultTimeout(180000);
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.tick = f);
    localStorage.fieldGraphics = JSON.stringify({
      quality: 0,
      scale: 100,
      auto: false,
    });
  });
  await p.goto("http://localhost:8104/Tacticals.html?local=1&map=4");
  await p.evaluate(async () => {
    await testGame.view.assets.ready;
    await document.fonts.ready;
    skipLoad.click();
  });
  async function shot(name, f = () => {}, render = true) {
    await p.evaluate(f);
    if (render)
      await p.evaluate(() => {
        tick((window.testClock = (window.testClock || 2200) + 400));
      });
    await p.waitForTimeout(520);
    await p.screenshot({ path: "results/" + name + ".jpg", quality: 94 });
    console.log("Captured", name);
  }
  if (!process.env.ONLYSHOP) {
    await shot("home12");
    await shot("map12", () => fieldSelect.click(), false);
    await p.evaluate(() => fieldReady.click());
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("portrait12", () => dispatchEvent(new Event("resize")));
  }
  if (!process.env.ONLYHOME) {
    await p.setViewportSize({ width: 860, height: 410 });
    await shot("ops12", () => {
      dispatchEvent(new Event("resize"));
      ops.click();
    });
    await shot("kit12", () => kits.click());
    await shot("smith12", () => arm.click());
    await shot("optic12", () =>
      document.querySelector("[data-cat=optic]").click(),
    );
    await shot(
      "options12",
      () => {
        deploy.click();
        graphics.click();
      },
      false,
    );
    await shot(
      "sense12",
      () => document.querySelector("[data-tab=sensitivity]").click(),
      false,
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
