import { stride, restoreLegs } from "./src/stride.js";
import { anatomy, restore, animateBody } from "./src/motion.js";
import * as T from "three";
import { loadAndNormalizeModel, equipped, gunKey } from "./src/assets.js";
import { carry, arms } from "./src/grips.js";
import { attachmentPack } from "./src/fittings.js";
import { animateReload } from "./src/reload.js";
import { kit, tuneWeapon } from "./src/sim.js";
import { align, alignmentError } from "./src/alignment.js";
window.run = async function (capture = false) {
  const names = [
    "soldier",
    "nikto",
    "velikan",
    "ar",
    "sak",
    "smg",
    "sniper",
    "lmg",
    "minimi",
  ];
  const all = await Promise.all(
    names.map((n, i) =>
      loadAndNormalizeModel(
        "./assets/" + n + ".glb",
        ASSET_MANIFEST[n].target,
        "auto",
        i < 3 ? "actor" : "weapon",
      ),
    ),
  );
  const parts = await attachmentPack(
    await (await fetch("./assets/attachments.glb")).arrayBuffer(),
  );
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1, 0.008, 20),
    r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  const light = new T.DirectionalLight(0xfff7e9, 2);
  light.position.set(2, 4, -4);
  scene.background = new T.Color(0x747e88);
  scene.add(light, new T.HemisphereLight(0xffffff, 0xc5cbd5, 2.1));
  if (capture) {
    const { root, clips } = all[0],
      mix = new T.AnimationMixer(root);
    const k = kit();
    k.w = 0;
    k.sak = 0;
    k.mods[1] = true;
    const gun = equipped(all[3], k, false, parts);
    scene.add(root);
    r.setSize(480, 320);
    cam.aspect = 1.5;
    cam.fov = 38;
    cam.updateProjectionMatrix();
    const idle = mix.clipAction(clips.idle).play();
    const reload = mix
      .clipAction(clips.reload)
      .setDuration(tuneWeapon(k).reload)
      .setLoop(T.LoopOnce, 1);
    reload.clampWhenFinished = true;
    const pictures = [];
    for (let i = 0; i < 96; i++) {
      const t = i / 16;
      if (i === 48) reload.reset().play().crossFadeFrom(idle, 0.16);
      if (i === 76) idle.reset().play().crossFadeFrom(reload, 0.18);
      mix.update(1 / 16);
      const p = {
        k,
        ads: t < 1.5 ? Math.sin((t * Math.PI) / 1.5) ** 2 : 0,
        reload: t >= 3 ? Math.max(0, tuneWeapon(k).reload - (t - 3)) : 0,
        ammo: 0,
      };
      root.updateMatrixWorld(true);
      carry(
        root,
        gun,
        p,
        t > 1.5 && t < 3 ? Math.sin(((t - 1.5) * Math.PI) / 1.5) ** 2 : 0,
        animateReload(gun, p),
      );
      const angle = 1.1 - t * 0.44;
      cam.position.set(
        1.56 * Math.sin(angle),
        1.39,
        -0.24 - 1.56 * Math.cos(angle),
      );
      cam.lookAt(0, 1.33, -0.24);
      r.render(scene, cam);
      pictures.push(r.domElement.toDataURL("image/jpeg", 0.9).split(",")[1]);
    }
    return { pictures };
  }
  const n = 256,
    canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  canvas.width = n * 4;
  canvas.height = n * 6;
  r.setSize(n, n);
  let directions = 0,
    maxSoleError = 0,
    maxGripError = 0,
    thumbChecks = 0;
  const sheet = document.createElement("canvas"),
    out = sheet.getContext("2d");
  sheet.width = n * 6;
  sheet.height = n * 3;
  const poseList = [
    "idle",
    "walk",
    "run",
    "sprint",
    "jump",
    "slide",
    "crawl",
    "crouch",
    "shoot",
    "reload",
    "aim",
    "inspect",
  ];
  const report = {},
    pictures = [];
  const poses = document.createElement("canvas"),
    row = poses.getContext("2d");
  poses.width = n * 5;
  poses.height = n * 6;
  let seating = 0,
    swing = 0,
    aim = 0,
    count = 0,
    worst = [];
  for (let o = 0; o < 3; o++) {
    const { root, clips } = all[o],
      mix = new T.AnimationMixer(root),
      rig = arms(root);
    scene.add(root);
    for (let i = 0; i < 6; i++) {
      const k = {
        ...kit(),
        operator: o,
        w: [0, 0, 1, 2, 3, 3][i],
        sak: +(i === 1),
        minimi: +(i === 5),
      };
      const asset = all[i + 3];
      for (const mod of [false, true]) {
        k.mods[1] = mod;
        const gun = equipped(asset, k, false, parts);
        rig.right.hand.add(gun);
        for (const pose of poseList) {
          const action = mix
            .clipAction(clips[pose] || clips.idle)
            .reset()
            .play();
          for (let j = 0; j <= 8; j++) {
            const u = j / 8;
            mix.setTime(action.getClip().duration * u);
            root.updateMatrixWorld(true);
            const p = {
              k,
              ads: +(pose === "aim"),
              pitch: pose === "aim" ? 0.65 * (u - 0.5) : 0,
              pose: pose === "crawl" ? 2 : pose === "crouch" ? 1 : 0,
              sprint: +(pose === "sprint"),
              action: pose === "shoot" ? 0.09 * (1 - u) : 0,
              reload: pose === "reload" ? (1 - u) * tuneWeapon(k).reload : 0,
              ammo: 0,
            };
            const lift = animateReload(gun, p);
            if (
              !carry(
                root,
                gun,
                p,
                pose === "inspect" ? Math.sin(Math.PI * u) : 0,
                lift,
              )
            )
              throw Error("No rig");
            seating = Math.max(seating, gun.seating);
            if (pose === "aim") swing = Math.max(swing, Math.abs(gun.swing));
            const err = gun.fitError * 1000;
            if (!Number.isFinite(err)) throw Error("Bad matrix");
            count++;
            if (err > (report[pose] || 0)) report[pose] = +err.toFixed(4);
            if (err > 1) worst.push([err, names[o], gunKey(k), pose, mod, j]);
            const column = [
              "aim",
              "sprint",
              "crawl",
              "reload",
              "inspect",
            ].indexOf(pose);
            if (o === i % 3 && mod && column >= 0 && j === 4) {
              cam.fov = 46;
              cam.position.set(-1.62, pose === "crawl" ? 0.85 : 1.5, -0.48);
              cam.lookAt(0, pose === "crawl" ? 0.35 : 1.26, -0.26);
              cam.updateProjectionMatrix();
              r.render(scene, cam);
              row.drawImage(r.domElement, column * n, i * n);
            }
            if (mod && pose === "idle" && j === 3) {
              for (const [idx, a] of [
                -0.49,
                Math.PI / 2,
                Math.PI + 0.7,
              ].entries()) {
                cam.fov = 32;
                cam.position.set(
                  1.62 * Math.sin(a),
                  1.43,
                  -1.62 * Math.cos(a) - 0.12,
                );
                cam.lookAt(0, 1.37, -0.12);
                cam.updateProjectionMatrix();
                r.render(scene, cam);
                ctx.drawImage(r.domElement, idx * n, i * n);
              }
            }
          }
          action.stop();
        }
        if (mod) {
          const actor = { g: root, body: root, rig: anatomy(root) };
          for (let dir = 0; dir < 8; dir++) {
            const sprint = dir % 2;
            const angle = (dir * Math.PI) / 4,
              dx = (Math.sin(angle) * (sprint ? 8 : 4.5)) / 60,
              dz = (-Math.cos(angle) * (sprint ? 8 : 4.5)) / 60;
            const action = mix
              .clipAction(sprint ? clips.sprint : clips.walk)
              .reset()
              .play();
            actor.gait = null;
            const p = {
              k,
              y: 0,
              grounded: true,
              pose: 0,
              sprint,
              ads: sprint ? 0 : 0.35,
            };
            for (let j = 0; j < 60; j++) {
              restoreLegs(actor);
              restore(actor.rig);
              mix.update(1 / 60);
              animateBody(actor.rig, null, null, j / 60, 1 / 60, true);
              root.position.set(j * dx, 0, j * dz);
              stride(actor, p, { id: 4, boxes: [] }, 1 / 60, dx, dz);
              carry(root, gun, p);
              maxGripError = Math.max(maxGripError, gun.fitError);
              for (const leg of actor.gait.legs) {
                maxSoleError = Math.max(maxSoleError, leg.error);
                if (!Number.isFinite(maxSoleError + maxGripError))
                  throw Error(
                    "Foot " +
                      [actor.gait.skip, leg.error, gun.fitError, i, j, o, dir],
                  );
              }
              if (dir === (i + o * 2) % 8 && j === 37) {
                const a = root.position;
                cam.fov = 41;
                cam.position.set(a.x - 1.15, 1.07, a.z - 2.65);
                cam.lookAt(a.x, 0.9, a.z);
                cam.updateProjectionMatrix();
                r.render(scene, cam);
                out.drawImage(r.domElement, i * n, o * n);
              }
            }
            restoreLegs(actor);
            restore(actor.rig);
            action.stop();
            root.position.set(0, 0, 0);
            directions++;
          }
        }
        gun.removeFromParent();
      }
      root.visible = false;
      for (let optic = 0; optic < 4; optic++) {
        k.optic = optic;
        const view = equipped(asset, k, true, parts);
        scene.add(view);
        for (const arm of ["TriggerArm", "SupportArm"]) {
          const skeleton = view.getObjectByName(arm).skeleton;
          if (
            !skeleton.getBoneByName("Thumb") ||
            !skeleton.getBoneByName("Wrist")
          )
            throw Error("Missing hand joints");
          thumbChecks++;
        }
        cam.position.set(0, 0, 0);
        cam.rotation.set(0, 0, 0);
        cam.fov = 58;
        cam.updateProjectionMatrix();
        align(view, gunKey(k), optic, 1, 0);
        aim = Math.max(aim, alignmentError(view, cam));
        if (optic === 1) {
          view.position.set(0.15, -0.21, -0.39);
          view.rotation.set(0.05, 0.11, -0.08);
          r.render(scene, cam);
          ctx.drawImage(r.domElement, 3 * n, i * n);
        }
        scene.remove(view);
      }
      root.visible = true;
    }
    pictures.push(canvas.toDataURL("image/jpeg", 0.92).split(",")[1]);
    scene.remove(root);
  }
  pictures.push(poses.toDataURL("image/jpeg", 0.92).split(",")[1]);
  pictures.push(sheet.toDataURL("image/jpeg", 0.92).split(",")[1]);
  if (
    !Number.isFinite(maxSoleError) ||
    !Number.isFinite(maxGripError) ||
    directions !== 144 ||
    thumbChecks !== 144
  )
    throw Error(
      "Locomotion checks " +
        [maxSoleError, maxGripError, directions, thumbChecks],
    );
  return {
    directions,
    thumbChecks,
    maxGripError,
    maxSoleError,
    seating,
    swing,
    count,
    report,
    aim,
    failures: worst.length,
    worst: worst.sort((a, b) => b[0] - a[0]).slice(0, 4),
    pictures,
  };
};
