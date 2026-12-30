import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express().use("/tacticals", express.static("docs")).listen(8095);
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const p = await browser.newPage({
    hasTouch: true,
    viewport: { width: 864, height: 486 },
  });
  p.setDefaultTimeout(160000);
  let errors = [],
    files = new Set();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.url().includes("/assets/")) {
      if (!r.ok()) errors.push(r.url());
      else files.add(r.url());
    }
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.frameTest = f);
    localStorage.fieldGraphics ??= JSON.stringify({ quality: 0, scale: 65 });
  });
  await p.goto("http://localhost:8095/tacticals/");
  await p.evaluate(() => {
    skipLoad.click();
    graphics.click();
  });
  const loaded = p.waitForEvent("load");
  await p.evaluate(() => {
    const form = document.querySelector("#qualityPanel form");
    for (const [key, v] of Object.entries({
      fov: 89,
      bob: 62,
      shake: 15,
      motion: 70,
    }))
      form.elements[key].value = v;
    form.oninput();
    if (form.elements.fov.parentElement.querySelector("output").value !== "89°")
      throw Error("Camera readout");
    form.requestSubmit();
  });
  await p.waitForFunction(
    () => JSON.parse(localStorage.fieldGraphics).fov === 89,
    null,
    { polling: 300 },
  );
  await loaded;
  await p.evaluate(() => {
    skipLoad.click();
    match.value = "domination";
    match.onchange();
    solo.click();
  });
  await p.waitForTimeout(1200);
  await p.evaluate(async () => {
    await document.fonts.ready;
    for (let i = 0; i < 3; i++) frameTest(performance.now() + 4000 + i * 60);
  });
  await p.screenshot({ path: "results/domination.jpg", quality: 93 });
  const state = await p.evaluate(() => [
    document.querySelector("#zone").innerText,
    document.querySelectorAll("#maps button").length,
  ]);
  console.log(state, files.size, errors);
  assert.match(state[0], /domination/i);
  assert.equal(state[1], 6);
  assert.equal(files.size, 15);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
