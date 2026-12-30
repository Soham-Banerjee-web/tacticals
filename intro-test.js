import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express()
  .use(express.static("dist"))
  .use("/surfaces", express.static("docs/surfaces"))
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
  async function snap(name, fn) {
    await p.evaluate(fn);
    await p.waitForTimeout(400);
    await p.screenshot({ path: "results/" + name + "15.jpg", quality: 94 });
    console.log("Captured", name);
  }
  await snap("home", () => tick(3000));
  await p.setViewportSize({ width: 390, height: 844 });
  await snap("portrait", () => {
    dispatchEvent(new Event("resize"));
    tick(3800);
  });
  await p.setViewportSize({ width: 960, height: 540 });
  await snap("deploy", () => {
    dispatchEvent(new Event("resize"));
    solo.click();
    window.start15 = performance.now();
    tick(start15 + 1070);
  });
  assert.equal(await p.isVisible("#intro7"), true);
  await snap("equip", () => tick(start15 + 2480));
  assert.equal(await p.isVisible("#intro7"), true);
  await snap("play", () => tick(start15 + 3420));
  assert.equal(await p.isVisible("#intro7"), false);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
