import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express()
  .use(express.static("dist"))
  .use("/surfaces", express.static("docs/surfaces"))
  .use("/assets", express.static("docs/assets"))
  .listen(8796);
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
    viewport: { width: 1067, height: 600 },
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
  await p.goto("http://localhost:8796/Tacticals.html?procedural&map=4");
  await p.evaluate(async () => {
    await testGame.view.assets.ready;
    await document.fonts.ready;
    skipLoad.click();
  });
  for (let [width, height] of [
    [320, 560],
    [390, 844],
    [740, 700],
    [780, 390],
    [1280, 720],
    [1366, 768],
    [720, 960],
    [896, 414],
    [390, 700],
    [926, 428],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(350);
    const issues = await p.evaluate(() => {
      const checks = [];
      for (let b of document.querySelectorAll("button[data-play]")) {
        b.click();
        const current = b.getAttribute("aria-pressed") === "true";
        if (!current) checks.push("Play not selected");
        for (let x of document.querySelectorAll(
          "button[data-play], #home nav button, #profile, #kitTag, #fieldSelect, #solo",
        )) {
          let a = x.getBoundingClientRect();
          if (!a.width) continue;
          if (
            a.x < -1 ||
            a.right > innerWidth + 1 ||
            a.bottom > innerHeight + 1 ||
            x.scrollHeight > x.clientHeight + 2 ||
            (x.scrollWidth > x.clientWidth + 2 &&
              !x.matches(".playTypes button"))
          )
            checks.push(
              (x.id || x.innerText) +
                ":" +
                x.scrollWidth +
                "/" +
                x.clientWidth +
                " " +
                x.scrollHeight +
                "/" +
                x.clientHeight,
            );
        }
        let l = startLabel.getBoundingClientRect(),
          r = solo.querySelector("svg").getBoundingClientRect();
        if (l.right > r.x)
          checks.push("Label overlaps " + startLabel.innerText);
      }
      return [...new Set(checks)];
    });
    console.log(width, height, issues);
    assert.deepEqual(issues, []);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
