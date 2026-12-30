import { chromium } from "playwright";
import assert from "node:assert/strict";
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
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 860, height: 420 },
  });
  let errors = [];
  const page = async () => {
    let p = await context.newPage();
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e);
    });
    p.setDefaultTimeout(180000);
    await p.addInitScript(() => {
      window.requestAnimationFrame = (f) => (window.raf = f);
      localStorage.fieldGraphics ??= JSON.stringify({
        quality: 0,
        scale: 60,
        auto: false,
      });
    });
    await p.goto("http://localhost:8090/", {
      waitUntil: "domcontentloaded",
      timeout: 240000,
    });
    return p;
  };
  let p = await page();
  let cdp = await context.newCDPSession(p);
  const tap = (sel) =>
    p.evaluate((sel) => document.querySelector(sel).click(), sel);
  const pt = async (sel, id) => {
    let r = await p.locator(sel).boundingBox();
    assert.ok(r, sel);
    return {
      x: Math.round(r.x + r.width * 0.5),
      y: Math.round(r.y + r.height * 0.5),
      id,
    };
  };
  const send = async (type, ...touchPoints) => {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touch" + type,
      touchPoints,
    });
    // CDP can acknowledge a cancellation before the renderer receives pointercancel.
    if (type === "Cancel")
      await p.waitForFunction(
        () =>
          !testGame.input().hip &&
          !testGame.input().fire &&
          !testGame.input().f,
        null,
        { polling: 25, timeout: 8000 },
      );
  };
  const fire = '[data-target="tfire"]';
  await tap("#help");
  await tap("#editHud");
  assert.equal(await p.locator(fire + " svg").count(), 1);
  for (const [key, v] of [
    ["look", 120],
    ["ads", 75],
  ]) {
    await p.locator("#" + key + "Speed").fill(String(v));
    assert.equal(await p.locator("#" + key + "Value").textContent(), v + "%");
  }
  const initial = await pt(fire, 1);
  await send("Start", initial);
  await send("Move", { x: 677, y: 262, id: 1 });
  await send("End");
  await p.evaluate(() => {
    let s = document.getElementById("hudSize");
    s.value = "126";
    s.dispatchEvent(new Event("input"));
  });
  const before = await p.locator(fire).boundingBox();
  console.log(
    "layout",
    initial,
    before,
    await p.evaluate(() => [innerWidth, innerHeight]),
  );
  assert.ok(Math.abs(before.width - (((70 * 126) / 100) * 420) / 405) < 0.5);
  assert.ok(Math.abs(before.x + before.width * 0.5 - 677) < 1);
  await tap("#hudSave");
  await p.close();
  p = await page();
  cdp = await context.newCDPSession(p);
  await tap("#help");
  await tap("#editHud");
  assert.equal(await p.locator("#lookSpeed").inputValue(), "120");
  assert.equal(await p.locator("#adsSpeed").inputValue(), "75");
  await tap("#hudReset");
  assert.equal(await p.locator("#adsSpeed").inputValue(), "100");
  await tap("#hudCancel");
  assert.deepEqual(
    await p.evaluate(() => [
      testGame.layout.sensitivity(0),
      testGame.layout.sensitivity(1),
    ]),
    [1.2, 0.75],
  );
  await p.evaluate(() => testGame.view.assets.ready);
  await tap("#solo");
  // The interactive HUD appears after the camera handoff. Drive the
  // paused test clock across that boundary before sending real touches.
  assert.ok(await p.locator("#intro7").isVisible());
  await p.evaluate(() => window.raf(performance.now() + 3150));
  assert.ok(await p.locator("#intro7").isHidden());
  assert.ok(await p.locator("#tfire").isVisible());
  assert.equal(await p.locator("#touch button[aria-label] svg").count(), 12);
  assert.equal(await p.locator("#touch").textContent(), "");
  const after = await p.locator("#tfire").boundingBox();
  for (let k of ["x", "y", "width", "height"])
    assert.ok(Math.abs(after[k] - before[k]) < 0.1);
  console.log("PASS Fire layout after page restart", before, after);
  await p.evaluate(() => {
    // Keep live bot fire from killing the player and correctly clearing ADS during gesture checks.
    for (const bot of testGame.sim.players.slice(1)) bot.bot = false;
    window.rec = [];
    for (const evt of [
      "pointerdown",
      "pointerup",
      "pointercancel",
      "lostpointercapture",
    ])
      document.addEventListener(evt, (e) =>
        rec.push([e.type, e.pointerId, e.target.id]),
      );
  });
  const j = await pt("#stick", 1),
    f = await pt("#tfire", 2),
    move = { ...j, y: j.y - 39 };
  const read = () =>
    p.evaluate(() => {
      const t = testGame,
        a = t.sim.players[0];
      t.advance(0.024);
      return {
        yaw: a.yaw,
        pitch: a.pitch,
        ammo: a.ammo,
        walk: t.input().f,
        fire: t.input().fire,
        lock: !!document.pointerLockElement,
        ads: a.ads,
      };
    });
  const hip = await pt("#thip", 3);
  assert.ok(hip.x < 860 * 0.33 && hip.y < 420 * 0.3);
  const initialAmmo = (await read()).ammo;
  await send("Start", j);
  await send("Move", move);
  await send("Start", move, hip);
  const hipStart = await read();
  await send("Move", move, { ...hip, x: hip.x + 16 });
  const hipEnd = await read();
  assert.ok(
    hipEnd.walk > 0.9 &&
      hipEnd.ammo < initialAmmo &&
      hipEnd.ads === 0 &&
      hipEnd.yaw > hipStart.yaw &&
      !hipEnd.lock,
  );
  const look = { id: 4, x: 460, y: 210 };
  await send("Start", move, hip, look);
  await send("Move", move, hip, { ...look, x: 490 });
  const hipLook = await read();
  assert.ok(hipLook.yaw > hipEnd.yaw && !hipLook.ads);
  await send("Cancel");
  assert.equal(await p.evaluate(() => testGame.input().hip), false);
  await send("Start", hip);
  await send("End");
  assert.equal(await p.evaluate(() => testGame.input().hip), true);
  assert.equal((await read()).ads, 0);
  assert.equal(await p.evaluate(() => testGame.input().hip), false);
  console.log(
    "PASS upper-left hip-fire, joystick, independent aim drag, tap and cancellation",
  );
  await send("Start", j);
  await send("Move", move);
  await send("Start", move, f);
  let start = await read();
  let last = start,
    steps = [];
  for (let k = 1; k <= 6; k++) {
    await send("Move", move, { ...f, x: f.x + k * 9, y: f.y - k * 4 });
    const current = await read(),
      delta = current.yaw - last.yaw;
    assert.ok(
      delta > 0.012 &&
        delta < 0.07 &&
        current.walk > 0.9 &&
        current.fire &&
        !current.lock,
    );
    steps.push(+delta.toFixed(4));
    last = current;
  }
  assert.ok(last.ammo < 30 && last.ads > 0 && last.pitch > start.pitch);
  await send("End", { ...f, x: f.x + 54, y: f.y - 24 });
  const stop = await read();
  console.log(stop, await p.evaluate(() => rec));
  assert.ok(!stop.fire && stop.walk > 0.9);
  await send("Cancel");
  let reset = await read();
  assert.ok(!reset.fire && reset.walk === 0 && !reset.lock);
  await send("Start", move);
  await send("Start", move, f);
  await read();
  await send("End", move);
  const onlyFire = await read();
  assert.ok(onlyFire.fire && onlyFire.walk === 0);
  await send("Cancel");
  await read();
  assert.equal((await read()).fire, false);
  console.log(
    "PASS simultaneous joystick and six Fire drag steps, ADS, shots, finger release, cancel, no pointer lock. Yaw increments",
    steps,
  );
  const adsBtn = await pt("#taim", 5);
  const swipe = async () => {
    const a = await read();
    await send("Start", look);
    await send("Move", { ...look, x: look.x + 20 });
    await send("End");
    return (await read()).yaw - a.yaw;
  };
  await p.evaluate(() => testGame.advance(0.26));
  assert.ok(Math.abs((await swipe()) - 20 * 2.15 * 0.00245 * 1.2) < 0.0001);
  await send("Start", adsBtn);
  await send("End");
  await p.evaluate(() => testGame.advance(0.26));
  assert.equal((await read()).ads, 1);
  assert.equal(await p.locator("#taim").getAttribute("aria-pressed"), "true");
  assert.ok(
    Math.abs((await swipe()) - 20 * 2.15 * 0.00245 * 0.66 * 0.75) < 0.0001,
  );
  await send("Start", f);
  await read();
  await send("End");
  await p.evaluate(() => testGame.advance(0.24));
  console.log(
    "After Fire",
    await p.evaluate(() => ({
      hp: testGame.sim.players[0].hp,
      aim: testGame.input().aim,
      paused: testGame.paused,
      actions: rec.slice(-9),
    })),
  );
  assert.equal((await read()).ads, 1);
  await send("Start", adsBtn);
  await send("End");
  await p.evaluate(() => testGame.advance(0.26));
  assert.equal((await read()).ads, 0);
  assert.equal(await p.locator("#taim").getAttribute("aria-pressed"), "false");
  console.log(
    "PASS sensitivity save, reset and cancel, measured look and ADS swipes, tap ADS stays active through firing, second tap releases",
  );
  // A resize event may be delivered after the new viewport has been
  // reported, particularly under load in the software WebGL renderer.
  await p.setViewportSize({ width: 420, height: 860 });
  await p.waitForFunction(
    () => document.getElementById("tfire").getBoundingClientRect().top > 420,
    null,
    { polling: 25 },
  );
  const portrait = await pt("#tfire", 2);
  const portraitHip = await pt("#thip", 3);
  assert.ok(portraitHip.x < 140 && portraitHip.y < 280);
  assert.ok(portrait.x < 420 && portrait.y < 860);
  await p.setViewportSize({ width: 860, height: 420 });
  await p.waitForFunction(
    () => document.getElementById("tfire").getBoundingClientRect().left > 420,
    null,
    { polling: 25 },
  );
  assert.deepEqual(await pt("#tfire", 2), f);
  await send("Start", { x: 205, y: 222, id: 41 });
  await send("Move", { x: 205, y: 172, id: 41 });
  assert.ok((await read()).walk > 0.87);
  await send("End");
  assert.equal((await read()).walk, 0);
  await send("Start", j);
  await send("Move", { ...j, y: j.y - 1 });
  assert.equal((await read()).walk, 0);
  await send("Move", move);
  assert.equal(await p.evaluate(() => testGame.input().run), true);
  await send("Move", { ...j, y: j.y - 29 });
  assert.equal(await p.evaluate(() => testGame.input().run), true);
  await send("Move", { ...j, y: j.y - 23 });
  assert.equal(await p.evaluate(() => testGame.input().run), false);
  await send("End");
  await send("Start", f);
  await send("Start", f, look);
  const fixedFire = await read();
  await send("Move", f, { ...look, x: 540 });
  const aimed = await read();
  assert.ok(aimed.yaw - fixedFire.yaw > 0.1 && aimed.fire);
  await send("Cancel");
  const a = adsBtn;
  await send("Start", a);
  await send("Move", { ...a, x: a.x + 90 });
  await send("End");
  const ads = await read();
  assert.ok(
    ads.yaw - aimed.yaw > 0.1 && (await p.evaluate(() => testGame.input().aim)),
  );
  await send("Start", a);
  await send("End");
  await send("Start", f);
  await send("Cancel");
  assert.equal(await p.evaluate(() => testGame.input().fire), false);
  console.log(
    "PASS dead zone, sprint hysteresis, stationary fire + aim, ADS drag + latch, cancelled tap",
  );
  await p.evaluate(() => {
    testGame.sim.players[0].cd = 0;
    testGame.sim.players[0].reload = 0;
  });
  const initialW = await p.evaluate(() => testGame.sim.players[0].k.w);
  await send("Start", await pt('#ammo [data-action="swap"]', 42));
  await send("End");
  await read();
  assert.notEqual(
    await p.evaluate(() => testGame.sim.players[0].k.w),
    initialW,
  );
  const grenade = await pt("#tKeyG", 44);
  await send("Start", grenade);
  assert.equal(await p.evaluate(() => testGame.input().hold), true);
  await p.evaluate(() => window.dispatchEvent(new Event("resize")));
  assert.equal(await p.evaluate(() => testGame.input().hold), true);
  await send("End");
  assert.equal(await p.evaluate(() => testGame.input().hold), false);
  console.log("PASS resize preserves a held grenade until release");
  await p.evaluate(() => testGame.layout.edit());
  await p.locator("#hudSize").fill("130");
  await p.setViewportSize({ width: 420, height: 860 });
  await p.waitForFunction(() => hudSize.value === "100", null, { polling: 25 });
  await p.locator("#hudSize").fill("85");
  await p.setViewportSize({ width: 860, height: 420 });
  await p.waitForFunction(() => hudSize.value === "130", null, { polling: 25 });
  assert.equal(await p.locator("#hudSize").inputValue(), "130");
  await tap("#hudSave");
  const profiles = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("tacticals.hud.3")),
  );
  assert.equal(profiles.portrait.tfire.size, 85);
  assert.equal(profiles.landscape.tfire.size, 130);
  console.log("PASS edit both orientations in one session");
  await p.evaluate(() => testGame.layout.edit());
  for (const preset of [2, 3, 4]) {
    const centres = await p.evaluate((n) => {
      hudScheme.value = n;
      hudScheme.onchange({ target: hudScheme });
      return ["tfire", "taim", "thip"].map((id) => {
        const b = document
          .querySelector('[data-target="' + id + '"]')
          .getBoundingClientRect();
        return [b.x + b.width / 2, b.y + b.height / 2];
      });
    }, preset);
    assert.ok(centres[0][0] > 700 && centres[2][0] < 280);
    if (preset === 4) assert.ok(centres[1][1] < 176);
  }
  console.log("PASS floating movement, reserve tile, 2/3/4 finger layouts");
  assert.equal(errors.length, 0);
  console.log("PASS orientation restore");
} finally {
  await browser.close();
}
