import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
let errors = [];
const wait = (p, fn, arg) =>
  p.waitForFunction(fn, arg, { polling: 120, timeout: 40000 });
const button = (p, id) =>
  p.evaluate((id) => document.getElementById(id).click(), id);
async function open() {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on("pageerror", (e) => {
    console.log("ERROR", e);
    errors.push(e);
  });
  await p.addInitScript(
    () => (window.requestAnimationFrame = (f) => (window.raf = f)),
  );
  await p.route("**/assets/**", (r) => r.abort());
  await p.goto("http://localhost:8090/", { timeout: 90000 });
  return p;
}
try {
  const a = await open(),
    g = await open(),
    h = await open(),
    j = await open();
  await button(a, "rulesBtn");
  await a.evaluate(() => {
    document.getElementById("settingmaxHP").value = "150";
  });
  await button(a, "useRules");
  await button(a, "host");
  await a.evaluate(() => {
    document.querySelector("#entry").value = "13";
    document.querySelector("#enter").click();
  });
  assert.match(await a.locator("#hint").textContent(), /whole number/);
  await a.evaluate(() => {
    document.querySelector("#entry").value = "3";
    document.querySelector("#callsign").value = "Hawk";
    document.querySelector("#enter").click();
  });
  await wait(a, () =>
    /^[A-Z]{4}$/.test(document.querySelector("#code")?.textContent || ""),
  );
  const code = await a.locator("#code").textContent();
  assert(await a.locator("#launch").isDisabled());
  console.log(
    "PASS Capacity 13 rejected, four-letter code, capacity 3 including host, solo start disabled",
  );
  const join = async (page, name) => {
    await page.evaluate(
      ([c, n]) => {
        document.querySelector("#join").click();
        document.querySelector("#entry").value = c.toLowerCase();
        document.querySelector("#callsign").value = n;
        document.querySelector("#enter").click();
      },
      [code, name],
    );
  };
  await Promise.all([join(g, "Alto"), join(h, "Flint")]);
  const size = (p, n) =>
    wait(p, (n) => document.querySelectorAll("#roster div").length === n, n);
  await size(a, 3);
  await size(g, 3);
  console.log(
    "PASS Three seats occupied via",
    await g.evaluate(() => testGame.room.transport),
  );
  await join(j, "Shade");
  await wait(j, () =>
    document.querySelector("#reason")?.textContent.includes("Room full"),
  );
  await size(a, 3);
  console.log("PASS Additional connection rejected without disturbing roster");
  await button(j, "ok");
  await button(h, "cancel");
  await size(a, 2);
  await join(j, "Shade");
  await size(a, 3);
  await size(j, 3);
  console.log("PASS Lobby departure and seat reuse");
  if (process.env.TEAM) {
    await button(a, "copyLink");
    assert.match(await a.locator("#link7").inputValue(), /room=/);
    await button(g, "ready7");
    await wait(a, () => document.querySelector("#launch").disabled);
    await button(g, "ready7");
    await wait(a, () => !document.querySelector("#launch").disabled);
    await a.evaluate((rule) => {
      const m = document.querySelector("#partyMode");
      m.value = rule;
      m.onchange();
    }, process.env.OBJECTIVE || "team");
  }
  await button(a, "launch");
  for (const p of [a, g, j])
    await wait(
      p,
      () => testGame.mode === "play" && testGame.sim.players.length === 3,
    );
  if (process.env.TEAM)
    for (const p of [a, g, j])
      assert.deepEqual(
        await p.evaluate(() => testGame.sim.players.map((q) => q.team)),
        [0, 1, 0],
      );
  if (process.env.OBJECTIVE) {
    const hostSites = await a.evaluate(() => testGame.sim.sites);
    assert.equal(hostSites.length, 3);
    for (const page of [g, j])
      assert.deepEqual(
        await page.evaluate(() => testGame.sim.sites),
        hostSites,
      );
    await a.evaluate(() => {
      const sim = testGame.sim,
        point = sim.sites.find((s) => s.active);
      Object.assign(sim.players[0], {
        x: point.x,
        z: point.z,
        y: point.y,
        inv: 0,
      });
      sim.objectives(2.1);
      testGame.advance(0.08);
    });
    for (const page of [g, j])
      await wait(page, () => testGame.sim.sites.some((s) => s.owner === 0));
    console.log("PASS host capture propagated to both guests");
  }
  const index = await a.evaluate(
    () => testGame.sim.players.find((p) => p.name === "SHADE").id,
  );
  assert.equal(index, 2);
  await j.keyboard.down("w");
  await j.evaluate(() => testGame.advance(0.04));
  await a.waitForTimeout(300);
  const moved = await a.evaluate(() => {
    let t = testGame;
    let p = t.sim.players[2];
    let z = p.z;
    t.advance(0.1);
    return [z, p.z, t.sim.t];
  });
  assert.notEqual(moved[0], moved[1]);
  for (const p of [g, j]) {
    await wait(p, (t) => testGame.sim.t === t, moved[2]);
    assert(
      Math.abs((await p.evaluate(() => testGame.sim.players[2].z)) - moved[1]) <
        1e-5,
    );
  }
  console.log("PASS Guest 2 input synchronized to host and guest 1");
  await a.evaluate(() => {
    const t = testGame,
      s = t.sim,
      [p, q] = s.players;
    for (let i = 0; i < 46; i++) t.advance(0.1);
    s.damage(p, q, 200, { x: q.x, y: q.y + 1, z: q.z }, "torso");
    t.advance(0.06);
  });
  await wait(g, () => testGame.replay.clip?.killer === 0);
  assert(
    await g.evaluate(
      () =>
        testGame.sim.maxHP === 150 &&
        testGame.replay.clip.samples.length > 30 &&
        testGame.replay.next(testGame.sim, 0.1).id === 0,
    ),
  );
  console.log("PASS human elimination replay snapshots and private health");
  await a.keyboard.press("Tab");
  await a.evaluate(
    () =>
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async () => {
          throw new DOMException("denied", "NotAllowedError");
        },
      }) && true,
  );
  await button(a, "mic");
  await wait(a, () =>
    document.querySelector("#voiceState")?.textContent.includes("denied"),
  );
  await j.keyboard.press("Tab");
  await button(j, "mic");
  await wait(j, () => testGame.room.voice.sends.size === 2);
  await j.evaluate(() => {
    let v = testGame.room.voice;
    window.captured = v.stream.getAudioTracks()[0];
    window.tx = [...v.sends.values()].map((l) => l.pc);
  });
  for (let listener of [a, g])
    await wait(listener, () => !!testGame.room.voice.receives.get(2)?.audio);
  for (let muted of [true, false]) {
    assert.equal(
      await a.evaluate(() => {
        let b = document.querySelector("#row2 button");
        b.click();
        return (
          b.getAttribute("aria-pressed") === "true" &&
          testGame.room.voice.receives.get(2).audio.muted
        );
      }),
      muted,
    );
  }
  await button(a, "backGame");
  console.log(
    "PASS denied mic, simulated Chrome mic, remote audio and scoreboard mute / unmute",
  );
  await join(h, "Late");
  await wait(h, () =>
    document.querySelector("#reason")?.textContent.includes("in progress"),
  );
  console.log("PASS Late join rejected after match launch");
  await j.evaluate(() => testGame.room.close());
  assert(
    await j.evaluate(
      () =>
        captured.readyState === "ended" &&
        tx.every((pc) => pc.connectionState === "closed"),
    ),
  );
  for (let listener of [a, g])
    await wait(listener, () => !testGame.room.voice.receives.has(2));
  console.log(
    "PASS leave stopped microphone, closed senders and removed two receivers",
  );
  await wait(a, () => testGame.sim?.players[2].offline);
  assert.equal(await a.evaluate(() => testGame.mode), "play");
  await a.evaluate(() => testGame.advance(0.1));
  await wait(g, () => testGame.sim.players[2].offline);
  console.log("PASS One disconnected player removed while others continue");
  await a.evaluate(() => testGame.room.close());
  await wait(g, () => testGame.mode === "lobby" && !testGame.room);
  console.log("PASS Host disconnect returns remaining player to lobby");
  assert.equal(errors.length, 0);
} finally {
  await b.close();
}
