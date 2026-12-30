// Step the real simulation at 90 Hz and sample every sixth tick. The exported
// movie shows simulation time; it is not a wall-clock performance measurement.
import { chromium } from "playwright";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
const folder = fs.mkdtempSync(join(tmpdir(), "mill-"));
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const p = await b.newPage({
    viewport: { width: 768, height: 432 },
    hasTouch: true,
  });
  p.setDefaultTimeout(180000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.tick = f);
    localStorage.fieldGraphics = JSON.stringify({
      quality: 0,
      scale: 55,
      auto: false,
    });
  });
  await p.goto("http://localhost:8090/Tacticals.html?local=1&map=4");
  await p.evaluate(async () => {
    const t = testGame;
    await t.view.assets.ready;
    await document.fonts.ready;
    skipLoad.click();
    const k = t.kit();
    k.skin = 0;
    k.operator = 0;
    k.w = 0;
    k.optic = 1;
    t.begin(4, k, null, 0, [], { mode: "tdm" });
    t.sim.players[0].pitch = -0.042;
    window.clock = performance.now();
  });
  for (let i = 0; i < 48; i++) {
    if (i === 11 || i === 17) {
      const r = await p.locator("#tfire").boundingBox();
      if (i === 11) {
        await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
        await p.mouse.down();
      } else await p.mouse.up();
    }
    await p.evaluate((i) => {
      const t = testGame;
      if (i === 0)
        dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
      if (i === 7) {
        dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
        taim.click();
      }

      if (i === 17) {
        taim.click();
      }
      if (i === 18)
        dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR" }));
      tick((window.clock += 1000 / 15));
    }, i);
    await p.screenshot({ path: join(folder, i + ".jpg"), quality: 90 });
    if (errors.length) throw Error(errors[0]);
    if (i % 6 === 0)
      console.log(
        i,
        await p.evaluate(() => {
          const a = testGame.sim.players[0];
          return [a.ammo, a.ads, a.reload];
        }),
      );
  }
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-framerate",
    "15",
    "-i",
    join(folder, "%d.jpg"),
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "20",
    "-movflags",
    "+faststart",
    "results/creek13.mp4",
  ]);
} finally {
  await b.close();
  fs.rmSync(folder, { recursive: true, force: true });
}
