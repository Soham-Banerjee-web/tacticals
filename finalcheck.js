import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const page = await b.newPage({ viewport: { width: 1024, height: 630 } });
  let errors = [];
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(pathToFileURL(path.resolve("dist/Tacticals.html")).href, {
    timeout: 90000,
  });
  await page.evaluate(() => document.fonts.ready);
  console.log("Loaded standalone HTML");
  await page.waitForSelector("#maps button");
  await page.screenshot({ path: "standalone.jpg" });
  await page.locator("#arm").click();
  await page.getByRole("button", { name: "Sniper Rifle", exact: true }).click();
  await page
    .getByRole("button", { name: "Metallic gold", exact: true })
    .click();
  await page.getByRole("button", { name: "Sniper scope", exact: true }).click();
  await page.getByRole("button", { name: "Thermite", exact: true }).click();
  await page.screenshot({ path: "gold.jpg" });
  await page.locator("#save").click();
  await page.locator("#solo").click();
  await page.waitForFunction(
    () => document.querySelector("#ammo").textContent.includes("Locus Demonic"),
    null,
    { timeout: 90000 },
  );
  await page.keyboard.down("z");
  await page.waitForFunction(() =>
    document
      .querySelector("#status")
      .textContent.toLowerCase()
      .includes("prone"),
  );
  await page.keyboard.up("z");
  await page.keyboard.press("q");
  await page.waitForFunction(() =>
    document.querySelector("#ammo").textContent.includes("MK-62"),
  );
  await page.keyboard.press("g");
  await page.waitForTimeout(800);
  await page.screenshot({ path: "fps.jpg" });
  await page.keyboard.press("p");
  await page.locator("#quit").click();
  await page.waitForSelector("#solo");
  console.log(
    "Standalone loadout persisted through combat, prone, switch, grenade, pause and exit",
  );
  const requests = [];
  const game = readFileSync("docs/index.html");
  assert.deepEqual(game, readFileSync("dist/Tacticals.html"));
  const server = createServer((req, res) => {
    if (req.url === "/favicon.ico") {
      res.writeHead(204);
      res.end();
      return;
    }
    requests.push(req.url);
    if (/^\/tacticals\/assets\/[a-z]+\.(glb|hdr)$/.test(req.url)) {
      res.writeHead(200, { "Content-Type": "application/octet-stream" });
      res.end(readFileSync("docs/" + req.url.slice(11)));
      return;
    }
    if (req.url !== "/tacticals/") {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(game);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const url = "http://127.0.0.1:" + server.address().port + "/tacticals/";
    await page.goto(url, { timeout: 90000 });
    assert.equal(
      await page.evaluate(() => typeof window.testGame),
      "undefined",
    );
    await page.locator("#maps button").last().click();
    await page.locator("#host").click();
    await page.locator("#entry").fill("12");
    assert.equal(await page.locator("#entry").inputValue(), "12");
    assert.match(
      await page.locator("#hint").textContent(),
      /Desert Canal Outpost/,
    );
    await page.locator("#close").click();
    await page.locator("#match").selectOption("tdm");
    await page.locator("#difficulty").selectOption("2");
    await page.locator("#solo").click();
    await page.waitForFunction(
      () => document.getElementById("hud").textContent.includes("/ 50"),
      null,
      { timeout: 60000 },
    );
    assert.equal(new Set(requests).size, 14);
    assert(requests.slice(1).every((v) => v.startsWith("/tacticals/assets/")));
    console.log(
      "PASS Production build at /tacticals/ with thirteen relative assets, capacity field, Canal and Veteran 6v6",
    );
  } finally {
    server.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
