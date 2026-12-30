// Test against a DEBUG_GAME=1 build served by server.js. All signaling stays local.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = "http://127.0.0.1:" + (process.env.PORT || 8090);
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
    "--disable-background-timer-throttling",
  ],
});
const errors = [],
  clients = [];
const until = (p, fn, arg) =>
  p.waitForFunction(fn, arg, { polling: 150, timeout: 60000 });
async function open() {
  const p = await browser.newPage({ viewport: { width: 780, height: 430 } });
  clients.push(p);
  p.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e);
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.renderFrame = f);
    window.requests = 0;
    localStorage.fieldGraphics = JSON.stringify({ quality: 0, scale: 50 });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async () => {
        window.requests++;
        throw Error("No permission requested in this test");
      },
    });
  });
  await p.route("**/assets/**", (r) => r.abort());
  await p.goto(origin + "/Tacticals.html?local=1", { timeout: 90000 });
  await until(
    p,
    () => window.testGame && !!document.querySelector("#openPlay"),
  );
  return p;
}
async function search(p, name = "Falcon") {
  await p.evaluate((name) => {
    document.querySelector('[data-play="public"]').click();
    document.getElementById("solo").click();
    document.querySelector("#callsign").value = name;
    document.querySelector("#findOpen").click();
  }, name);
}
const size = (p, n) =>
  until(p, (n) => document.querySelectorAll("#roster div").length === n, n);
const click = (p, id) =>
  p.evaluate((id) => document.getElementById(id).click(), id);
const hostReady = (p) =>
  until(
    p,
    () =>
      testGame.room?.host &&
      testGame.room.peer.open &&
      document
        .querySelector("#wait")
        ?.textContent.includes("Waiting for another"),
  );
const playing = (p) =>
  until(p, () => testGame.mode === "play" && testGame.room?.started);
try {
  const a = await open(),
    b = await open(),
    third = await open();
  await search(a);
  await click(a, "cancel");
  await a.waitForTimeout(500);
  assert.equal(
    await a.evaluate(
      () => !testGame.room && document.getElementById("modal").hidden,
    ),
    true,
  );
  console.log("PASS cancel before matchmaking completes");
  await Promise.all([search(a), search(b)]);
  await Promise.all([size(a, 2), size(b, 2)]);
  const [h, g] = (await a.evaluate(() => testGame.room.host)) ? [a, b] : [b, a];
  assert.equal(await g.evaluate(() => testGame.room.host), false);
  assert.equal(
    await h.evaluate(
      () =>
        document.querySelectorAll("#launch,#code,#copyCode,#copyLink,#link7")
          .length,
    ),
    0,
  );
  assert.match(await g.locator("#roster").textContent(), /FALCON-2/);
  console.log(
    "PASS simultaneous queue, automatic host selection, no private invitation, unique callsigns",
  );
  await click(g, "cancel");
  await hostReady(h);
  await size(h, 1);
  console.log("PASS countdown resets when guest leaves");
  await search(g);
  await size(g, 2);
  await click(h, "cancel");
  await hostReady(g);
  await size(g, 1);
  console.log("PASS host departure before launch elects a new host");
  await search(h, "Spire");
  await Promise.all([size(g, 2), size(h, 2)]);
  await Promise.all([playing(g), playing(h)]);
  const summaries = await Promise.all(
    [g, h].map((p) =>
      p.evaluate(() => {
        const t = testGame,
          s = t.sim;
        return {
          mic: window.requests,
          on: !!t.room.voice.stream,
          score: s.score,
          teams: s.players.map((p) => p.team),
          names: s.players.map((p) => p.name),
          human: s.players.filter((p) => !p.bot).length,
          map: s.m.id,
        };
      }),
    ),
  );
  assert.deepEqual(summaries[0], summaries[1]);
  assert.equal(summaries[0].human, 2);
  assert.equal(summaries[0].teams.length, 12);
  assert.equal(summaries[0].teams.filter((t) => t === 0).length, 6);
  assert.deepEqual(summaries[0].teams.slice(0, 2), [0, 1]);
  assert.equal(summaries[0].mic, 0);
  assert.equal(summaries[0].on, false);
  console.log(
    "PASS automatic 6v6 deployment, 2 humans, 10 bots, no automatic microphone request",
    await h.evaluate(() => testGame.room.transport),
  );
  await search(third);
  await hostReady(third);
  await size(third, 1);
  await click(third, "cancel");
  await h.keyboard.down("w");
  await h.evaluate(() => testGame.advance(0.055));
  await g.waitForTimeout(350);
  const [z1, z2, t] = await g.evaluate(() => {
    const p = testGame.sim.players[1],
      base = p.z;
    testGame.advance(0.11);
    return [base, p.z, testGame.sim.t];
  });
  assert.notEqual(z1, z2);
  await until(h, (t) => testGame.sim?.t === t, t);
  assert.ok(
    Math.abs((await h.evaluate(() => testGame.sim.players[1].z)) - z2) <
      0.00001,
  );
  console.log(
    "PASS next lobby opens independently while existing match inputs and state remain live",
  );
  await g.evaluate(() => testGame.room.close());
  await until(h, () => !testGame.room && testGame.mode === "lobby");
  console.log("PASS host loss during active play exits cleanly");
  assert.deepEqual(errors, []);
} catch (error) {
  for (const p of clients)
    console.error(
      await p
        .evaluate(() => ({
          mode: window.testGame?.mode,
          host: window.testGame?.room?.host,
          modal: document.getElementById("content")?.innerText,
        }))
        .catch(() => null),
    );
  throw error;
} finally {
  await browser.close();
}
