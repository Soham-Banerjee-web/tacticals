import { chromium } from "playwright";
import assert from "node:assert/strict";
const args = [
  "--no-sandbox",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--disable-dev-shm-usage",
];
if (process.env.HTTPS_PROXY)
  args.push("--proxy-server=" + process.env.HTTPS_PROXY);
const b = await chromium.launch({ executablePath: process.env.CHROME, args });
try {
  for (const mode of process.env.PUBLIC_ASSETS
    ? ["public"]
    : ["local", "procedural"]) {
    const p = await b.newPage({
      viewport: { width: 760, height: 420 },
      ignoreHTTPSErrors: !!process.env.TEST_PROXY_CERT,
    });
    const errors = [],
      status = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.addInitScript(() => {
      window.requestAnimationFrame = (f) => (window.raf = f);
      localStorage.fieldGraphics = JSON.stringify({ scale: 40, quality: 0 });
    });
    if (mode !== "local")
      await p.route("**/assets/*.{hdr,glb}", (r) =>
        r.fulfill({ status: 200, body: "corrupt optional file" }),
      );
    if (mode === "procedural") await p.route("https://**", (r) => r.abort());
    p.on("response", (r) => {
      if (r.url().startsWith("https:"))
        status.push([
          r.url().split("/").at(-1),
          r.status(),
          r.headers()["access-control-allow-origin"],
        ]);
    });
    await p.goto("http://localhost:8090/", { timeout: 90000 });
    const state = await p.evaluate(async (mode) => {
      const t = testGame,
        v = t.view,
        a = v.assets;
      await a.ready;
      const check = (ok, what) => {
        if (!ok) throw Error(what);
      };
      check(
        Object.keys(a.sources).length === 15 &&
          Object.entries(a.sources).every(
            ([key, x]) =>
              x ===
              ((key === "attachments" || key === "minimi") && mode === "public"
                ? "procedural"
                : mode),
          ),
        JSON.stringify(a.sources),
      );
      check(
        document.querySelector("#boot").hidden &&
          document.querySelector("#bootCount").textContent === "15 / 15",
        "loading completion",
      );
      const keys = ["ar", "smg", "sniper", "lmg", "sak"];
      for (const [key, m] of Object.entries(a.models)) {
        if (key === "attachments") {
          check(
            Object.values(m).filter((part) => part.isMesh).length === 7,
            "seven mounted parts",
          );
          continue;
        }
        if (key === "environment") {
          check(
            v.stage.environment === v.world.s.environment &&
              m.texture === v.stage.environment,
            "environment",
          );
          continue;
        }
        const gun = key === "minimi" || keys.includes(key);
        check(
          Math.abs((gun ? m.size.z : m.size.y) - ASSET_MANIFEST[key].target) <
            1e-4,
          key + " scale",
        );
        if (!gun) check(Math.abs(m.box.min.y) < 0.0001, key + " grounding");
        else check(m.muzzle.z < 0 && m.rail.y > 0, key + " alignment");
      }
      const map = t.mapAnimations(
        [
          "Idle",
          "walk",
          "Running",
          "Sprint",
          "Gun_Fire",
          "Reload",
          "Die",
          "Crouch",
          "Crawl",
          "Slide",
          "Jump",
        ].map((name) => ({ name, duration: 1 })),
      );
      check(Object.values(map).every(Boolean), "clip names");
      t.begin(0, t.kit());
      let [me, other] = t.sim.players;
      Object.assign(me, { x: 0, y: 0, z: 8, yaw: 0, pitch: -0.22, ads: 1 });
      Object.assign(other, { x: 0, y: 0, z: 5, yaw: Math.PI, pitch: 0 });
      const draw = () => v.play(t.sim, 0, 1, 0.016);
      draw();
      if (mode === "procedural") {
        check(v.instances[0].count === 5 && v.held, "fallback roster");
        return a.sources;
      }
      let unit = v.crowd.actors[1];
      check(
        unit.held.parent === unit.socket && /righthand/i.test(unit.socket.name),
        "hand parent",
      );
      if (mode === "local")
        check(unit.held.fitError < 0.005, "two-arm contact");
      if (mode === "public")
        check(
          unit.asset.axis === "-Z" && unit.asset.skin,
          "Three soldier facing",
        );
      else
        check(
          unit.asset.clips.reload && unit.asset.clips.shoot,
          "default animation clips",
        );
      for (let index = 0; index < keys.length; index++) {
        const w = index % 4;
        me.k.sak = other.k.sak = +(index === 4);
        me.k.w = w;
        me.k.optic = w % 2;
        me.k.skin = w;
        other.k.w = w;
        other.motion = 1;
        draw();
        const aim = v.held.userData.sight
          .clone()
          .applyMatrix4(v.held.matrixWorld)
          .project(v.handcam);
        check(
          Math.abs(aim.x) < 1e-5 && Math.abs(aim.y) < 1e-5,
          keys[index] + " ADS",
        );
        check(unit.gun === a.models[keys[index]], "third-person swap");
      }
      if (mode === "local")
        for (const [optic, node] of [
          [1, "MiniDot"],
          [2, "PSO"],
          [3, "Bullseye"],
        ]) {
          const built = v.gun(
            {
              ...me.k,
              optic,
              brake: +(optic === 3),
              mods: [true, true, false, false],
            },
            true,
          );
          check(
            built.getObjectByName(node) &&
              built.getObjectByName("Norko") &&
              built.getObjectByName(optic === 3 ? "Compact" : "Ported") &&
              built.userData.sight.y > a.models.sak.rail.y,
            "mount " + node,
          );
        }
      check(unit.clip === unit.asset.clips.walk, "walking");
      t.sim.t = 0.2;
      v.shots[1] = 0.5;
      draw();
      if (unit.asset.clips.shoot)
        check(unit.clip === unit.asset.clips.shoot, "shooting");
      other.reload = 1;
      draw();
      if (unit.asset.clips.reload)
        check(unit.clip === unit.asset.clips.reload, "reloading");
      if (mode === "local") {
        check(unit.asset.skin && unit.socket.isBone, "skeletal grip");
        for (const [i, key] of ["soldier", "nikto", "velikan"].entries()) {
          const actor = v.crowd.actors[i || 3];
          check(
            actor.asset === a.models[key] && actor.socket.isBone,
            key + " operator",
          );
          for (const clip of [
            "idle",
            "walk",
            "run",
            "sprint",
            "shoot",
            "reload",
            "crouch",
            "crawl",
            "slide",
            "jump",
          ])
            check(actor.asset.clips[clip], key + " " + clip);
        }
        other.reload = 0;
        v.shots[1] = 0;
        for (const [pose, slide, grounded, name] of [
          [1, 0, true, "crouch"],
          [2, 0, true, "crawl"],
          [1, 0.45, true, "slide"],
          [0, 0, false, "jump"],
        ]) {
          Object.assign(other, { pose, slide, grounded });
          draw();
          check(unit.clip && unit.clip === unit.asset.clips[name], name);
        }
        const part = (name) => v.held.getObjectByName(name);
        me.ads = 0;
        for (const [index, time] of [
          1.75, 1.32, 2.2, 3.3, 1.75, 3.85,
        ].entries()) {
          const w = index === 5 ? 3 : index % 4;
          me.k.minimi = +(index === 5);
          me.k.sak = +(index === 4);
          me.k.w = w;
          draw();
          const magY = () => {
            const obj = part("Magazine");
            obj.updateMatrix();
            if (!obj.geometry) return obj.position.y;
            obj.geometry.computeBoundingBox();
            return obj.geometry.boundingBox
              .getCenter(obj.position.clone())
              .applyMatrix4(obj.matrix).y;
          };
          const y = magY(),
            z = part("Bolt").position.z;
          me.ammo = 0;
          me.reload = time * 0.56;
          draw();
          check(
            Math.abs(
              y - magY() - [0.236, 0.223, 0.185, 0.218, 0.211, 0.203][index],
            ) < 0.004 &&
              part("SupportArm").position.y < -0.14 &&
              v.held.reloadPose.grab > 0.95,
            "magazine draw " +
              index +
              " " +
              (y - magY()) +
              " " +
              part("SupportArm").position.y,
          );
          if (w === 3)
            check(
              part("Cover").rotation.x < -1 && part("Belt").position.y < -0.2,
              "feed cover",
            );
          me.reload = time * 0.2;
          draw();
          check(
            Math.abs(
              part("Bolt").position.z -
                z -
                [0.061, 0.03, 0.071, 0.056, 0.056, 0.052][index],
            ) < 0.002,
            "bolt cycle " + index,
          );
          if (w < 2) {
            me.ammo = 3;
            draw();
            check(
              Math.abs(part("Bolt").position.z - z) < 0.001,
              "partial reload keeps chamber closed",
            );
          }
          me.reload = 0;
          draw();
          check(
            Math.abs(magY() - y) < 0.001 &&
              Math.abs(part("Bolt").position.z - z) < 0.001,
            "reload reset",
          );
        }
      }
      return [a.sources, unit.socket.name, unit.asset.axis];
    }, mode);
    if (mode === "public") {
      console.log(status);
      assert.equal(status.length, 13);
      assert(status.every(([key, s, c]) => s === 200 && c === "*"));
    }
    assert.deepEqual(errors, []);
    console.log("PASS", mode, "assets", state);
    await p.close();
  }
} finally {
  await b.close();
}
