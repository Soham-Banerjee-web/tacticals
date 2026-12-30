import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express()
  .use(express.static("dist"))
  .use("/assets", express.static("docs/assets"))
  .use("/surfaces", express.static("docs/surfaces"))
  .listen(8160);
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
    viewport: { width: 1120, height: 630 },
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
  const check = (fn, arg) =>
    p.waitForFunction(fn, arg, { polling: 100, timeout: 50000 });
  let release;
  const gate = new Promise((r) => (release = r));
  await p.route("**/assets/soldier.glb*", async (r) => {
    await gate;
    await r.continue();
  });
  await p.goto("http://localhost:8160/Tacticals.html?local=1&map=4", {
    waitUntil: "domcontentloaded",
  });
  const ready = async (name) => {
    await check(
      (n) =>
        document.body.dataset.film === n &&
        document.querySelector("video")?.currentTime > 0.04,
      name,
    );
    assert.equal(await p.locator("video").count(), 1);
    const start = await p.evaluate(
      () => document.querySelector("video").currentTime,
    );
    await check(
      (s) => Math.abs(document.querySelector("video").currentTime - s) > 0.07,
      start,
    );
    console.log(
      "Decoded",
      await p.evaluate(() => document.querySelector("video").src),
    );
  };
  async function render() {
    await p.evaluate(() =>
      tick((window.testClock = (window.testClock || 1600) + 200)),
    );
  }
  async function shot(name, time, draw = true) {
    if (time !== null)
      await p.evaluate(
        (t) =>
          new Promise((res, rej) => {
            const v = document.querySelector("video");
            v.pause();
            if (Math.abs(v.currentTime - t) < 0.03) return res();
            v.onseeked = () => res();
            v.onerror = () => rej(new Error("seek"));
            v.currentTime = t;
          }),
        time,
      );
    if (draw) await render();
    await p.waitForTimeout(380);
    await p.screenshot({ path: "results/" + name + ".jpg", quality: 93 });
    console.log("Saved", name);
  }
  await ready("mill-creek");
  assert.ok(await p.locator("#boot").isVisible());
  await shot("loader16", 4.7, false);
  release();
  await p.evaluate(async () => {
    await testGame.view.assets.ready;
    await document.fonts.ready;
  });
  await shot("home16", 5.6);
  const cdp = await p.context().newCDPSession(p);
  async function contact(type, ...coords) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touch" + type,
      touchPoints: coords.map(([x, y], i) => ({ x, y, id: i + 1 })),
    });
  }
  async function gestures() {
    const state = () =>
      p.evaluate(() => [testGame.view.angle || 0, testGame.view.zoom || 1]);
    const initial = await state();
    await contact("Start", [500, 318]);
    await contact("Move", [561, 318]);
    await contact("End");
    assert.ok(Math.abs((await state())[0] - initial[0]) > 0.4);
    await contact("Start", [500, 318], [600, 318]);
    await contact("Move", [475, 318], [625, 318]);
    await contact("End");
    const [a, z] = await state();
    assert.ok(z > 1.37 && z < 1.64, String(z));
    await contact("Start", [520, 319]);
    await contact("Cancel");
    assert.deepEqual(await state(), [a, z]);
    for (let i = 0; i < 2; i++) {
      await contact("Start", [520, 319]);
      await contact("End");
    }
    assert.deepEqual(await state(), [0, 1]);
    console.log("Drag, pinch, cancel, double-tap passed");
  }
  await gestures();
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("portrait16", 5.0);
  await p.setViewportSize({ width: 1120, height: 630 });
  for (const [id, name, out] of [
    [5, "arctic-station", "arctic16"],
    [7, "neon-exchange", "neon16"],
  ]) {
    await p.evaluate((n) => testGame.choose(n), id);
    await ready(name);
    await shot(out, 2.3);
  }
  await p.locator("#ops").tap();
  await shot("operator16", 4.8);
  await p.locator("#arm").tap();
  await shot("smith16", 3.2);
  await gestures();
  await p.locator("#in7").tap();
  assert.ok(await p.evaluate(() => testGame.view.zoom > 1));
  await p.locator("#deploy").tap();
  await p.evaluate(() => testGame.choose(3));
  assert.equal(await p.locator("video").count(), 0);
  await render();
  await p.emulateMedia({ reducedMotion: "reduce" });
  await check(() => matchMedia("(prefers-reduced-motion:reduce)").matches);
  await p.evaluate(() => testGame.choose(4));
  assert.equal(await p.locator("video").count(), 0);
  await shot("fallback16", null);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await ready("mill-creek");
  await p.locator("#solo").tap();
  assert.equal(await p.locator("video").count(), 0);
  assert.equal(await p.evaluate(() => testGame.mode), "play");
  assert.deepEqual(errors, []);
  console.log(
    "PASS loader, lobby, operator, workshop, map switches, reduced motion, combat cleanup",
  );
} finally {
  await browser.close();
  server.close();
}
