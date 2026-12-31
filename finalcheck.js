import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const server = express().use("/tacticals", express.static("docs")).listen(8095);
const live = process.env.CHECK_PAGES;
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  ...(live && process.env.HTTPS_PROXY
    ? { proxy: { server: process.env.HTTPS_PROXY } }
    : {}),
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  assert.deepEqual(
    fs.readFileSync("docs/index.html"),
    fs.readFileSync("dist/Tacticals.html"),
  );
  const p = await b.newPage({
    viewport: { width: 870, height: 414 },
    hasTouch: true,
    ignoreHTTPSErrors: !!process.env.TEST_PROXY_CERT,
  });
  p.setDefaultTimeout(180000);
  const errors = [],
    assets = new Set();
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  p.on("response", (r) => {
    if (r.url().includes("/assets/")) {
      if (r.ok()) assets.add(r.url());
      else errors.push(r.url());
    }
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.tick = f);
    try {
      localStorage.fieldGraphics ??= JSON.stringify({
        quality: 0,
        scale: 60,
        auto: false,
      });
    } catch {}
  });
  const click = (sel) => p.locator(sel).tap();
  const poll = (fn) => p.waitForFunction(fn, null, { polling: 200 });
  if (!live) {
    await p.goto(pathToFileURL("dist/Tacticals.html").href);
    await poll(() => boot.hidden);
    await click("#arm");
    await click("[data-list=weapon] button:nth-child(4)");
    await click("[data-cat=skin]");
    await click('[data-finish="3"]');
    await click("[data-cat=optic]");
    await click("[data-list=optic] button:nth-child(3)");
    await click("#kits");
    await click("[data-list=gren] button:last-child");
    await click("#save");
    const chosen = await p.evaluate(() => JSON.parse(localStorage.tacticals).k);
    assert.deepEqual(
      [chosen.w, chosen.skin, chosen.optic, chosen.gren],
      [2, 3, 2, 1],
    );
    console.log("PASS standalone sniper, PSO-1, gold, thermite");
  }
  await p.goto(live || "http://localhost:8095/tacticals/?map=4");
  await poll(() => boot.hidden && bootCount.textContent === "15 / 15");
  assert.equal(await p.evaluate(() => typeof window.testGame), "undefined");
  assert.equal(assets.size, 15);
  if (!live || new URL(live).searchParams.get("map") === "4") {
    await poll(
      () =>
        document.body.dataset.film === "mill-creek" &&
        document.querySelector("#fieldFilm video")?.currentTime > 0.05,
    );
    const movie = await p.locator("#fieldFilm video").evaluate((v) => ({
      src: new URL(v.currentSrc).pathname,
      silent: v.muted && v.loop && v.playsInline,
    }));
    assert.ok(movie.silent);
    assert.match(movie.src, /^\/tacticals\/scenes\/mill-creek\.(mp4|webm)$/);
    console.log("PASS map scene", movie.src);
  }
  await click("#fieldSelect");
  assert.equal(await p.locator("#maps button").count(), 6);
  await p.locator("#match").selectOption("tdm");
  await p.locator("#difficulty").selectOption("2");
  await click("#fieldReady");
  await click("[data-play=room]");
  await click("#solo");
  await click("#newParty");
  await p.locator("#entry").selectOption("12");
  assert.equal(await p.inputValue("#entry"), "12");
  assert.match(await p.locator("#hint").textContent(), /Mill Creek/);
  await click("#close");
  await click("[data-play=public]");
  await click("#solo");
  assert.ok(await p.locator("#findOpen").isVisible());
  await click("#close");
  console.log(
    "PASS hosted build, 15 assets, six maps, room setup and public opt-in",
  );
  await click("[data-play=bot]");
  await click("#graphics");
  await click("[data-tab=sensitivity]");
  await p.locator("[name=sensdot]").fill("145");
  await click("#qualityPanel .gold");
  await click("#graphics");
  await click("[data-tab=controls]");
  await click("#settingsHud");
  assert.equal(await p.inputValue("#dotSpeed"), "145");
  await click("#hudCancel");
  await click("#ops");
  await click("[data-list=op] button:nth-child(2)");
  await click("#arm");
  await click("[data-cat=barrel]");
  await click("[data-list=barrel] button:nth-child(2)");
  await click("[data-cat=mods]");
  await click("[data-list=mods] button:first-child");
  await click("#save");
  const k = await p.evaluate(() => JSON.parse(localStorage.tacticals).k);
  assert.equal(k.operator, 1);
  assert.equal(k.barrel, 1);
  assert.ok(k.mods[1]);
  console.log(
    "PASS settings and HUD sensitivity sync, operator, barrel and foregrip saved",
  );
  await click("#solo");
  await p.evaluate(async () => {
    await document.fonts.ready;
    const t = performance.now() + 4050;
    for (let i = 0; i < 3; i++) tick(t + 60 * i);
  });
  assert.equal(await p.locator("#fieldFilm video").count(), 0);
  assert.match(await p.locator("#score").textContent(), /50 KILLS/);
  assert.ok(await p.locator("#tfire").isVisible());
  await p.screenshot({
    path: process.env.CAPTURE_MATCH || "results/play12.jpg",
    quality: 93,
  });
  await click("#pause");
  await click("#quit");
  assert.ok(await p.locator("#solo").isVisible());
  assert.deepEqual(errors, []);
  console.log("PASS bot Veteran 6v6, combat HUD, pause and leave");
} finally {
  await b.close();
  server.close();
}
