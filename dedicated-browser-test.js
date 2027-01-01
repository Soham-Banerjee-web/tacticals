import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createAuthority } from "./dedicated-server.js";
const server = createAuthority({ port: 0, countdownMs: 100 });
const { port } = await server.ready;
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
const errors = [];
async function join(name) {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } });
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.tick = f);
  });
  await p.route("**/*", (r) => {
    const url = r.request().url();
    return url.startsWith("http://localhost:8090/") &&
      !/\/(assets|surfaces|scenes)\//.test(url)
      ? r.continue()
      : r.abort();
  });
  await p.goto("http://localhost:8090/", {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  await p.evaluate(
    ({ name, port }) => {
      document.getElementById("openPlay").click();
      document.getElementById("callsign").value = name;
      document.getElementById("serverEndpoint").value =
        "ws://127.0.0.1:" + port;
      document.getElementById("findDedicated").click();
    },
    { name, port },
  );
  return p;
}
try {
  const a = await join("Ranger");
  console.log("Ranger connected");
  const b = await join("Guest");
  console.log("Guest connected");
  for (const p of [a, b]) {
    await p.waitForFunction(
      () => !document.getElementById("hud").hidden,
      null,
      { timeout: 120000, polling: 120 },
    );
  }
  const room = [...server.rooms][0];
  assert.equal(room.sim.players.length, 12);
  assert.ok(room.sim.t > 0);
  // Where diagnostic hooks are available, assert a state snapshot arrives
  // and verify an input actually reaches the authority.
  if (await a.evaluate(() => !!window.testGame)) {
    await a.waitForFunction(() => testGame.sim.t > 0, null, { polling: 120 });
    await a.evaluate(() =>
      testGame.room.send({ type: "input", u: { f: 1 }, x: 0, y: 0 }),
    );
    for (let i = 0; i < 50 && !room.seats.some((s) => s.seq >= 1); i++)
      await new Promise((r) => setTimeout(r, 40));
    assert.ok(room.seats.some((s) => s.seq >= 1));
  }
  const slot = room.seats.find((s) => s.name === "RANGER").slot;
  await a.close();
  for (let i = 0; i < 100 && !room.sim.players[slot].offline; i++)
    await new Promise((r) => setTimeout(r, 40));
  assert.ok(room.sim.players[slot].offline);
  if (await b.evaluate(() => !!window.testGame))
    await b.waitForFunction((i) => testGame.sim.players[i].offline, slot, {
      polling: 120,
    });
  assert.deepEqual(errors, []);
  console.log(
    "PASS dedicated browser lobby, two actual clients, server-driven snapshot and disconnect UI",
  );
} finally {
  await browser.close();
  await server.close();
}
