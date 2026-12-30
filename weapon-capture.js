// Offline only. Pass the extracted Rokoko Guns folder (see CREDITS.md).
// Read the actual track times. The editorial marks below count 1/24 s,
// independent of the FBX exporter timebase. No character geometry is exported.
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
const marks = {
  RifleFight: {
    akAim: [228, 243, "up"],
    akFire: [252, 268],
    akLower: [405, 421, "down"],
    akDraw: [315, 327, "up"],
    sakAim: [348, 361, "up"],
    sakFire: [358, 375],
    sakLower: [368, 379, "down"],
    sakDraw: [536, 546, "up"],
    vectorAim: [599, 611, "up"],
    vectorFire: [544, 558],
    vectorLower: [616, 628, "down"],
    vectorDraw: [349, 358, "up"],
    locusAim: [316, 329, "up"],
    locusFire: [325, 344],
    locusLower: [337, 348, "down"],
    locusDraw: [227, 242, "up"],
    // Belt reach, return to the receiver, handover back to the fore-end.
    change: [464, 530],
    check: [94, 140],
  },
  Rifle_Heavy: {
    mkAim: [467, 488, "up"],
    mkFire: [1280, 1316],
    mkLower: [1042, 1072, "down"],
    mkDraw: [1440, 1457, "up"],
    m249Aim: [1169, 1187, "up"],
    m249Fire: [919, 939],
    m249Lower: [1421, 1440, "down"],
    m249Draw: [470, 489, "up"],
  },
};
const hashes = {
  RifleFight:
    "9e8a8805ad2f8810f6f21411d2baae8c5693df7e894f0af7db4b31b96f643c6f",
  Rifle_Heavy:
    "4506ec52baf0bc8709c45f952454b78774dacf54dc87faa98b9191b718e56656",
};
const tracks = {};
function sample(model) {
  const find = (k) => model.getObjectByName("mixamorig" + k);
  const location = (k) =>
    new T.Vector3().setFromMatrixPosition(find(k).matrixWorld);
  const a = location("RightArm"),
    b = location("LeftArm");
  const right = a.clone().sub(b).setY(0).normalize(),
    front = new T.Vector3(right.z, 0, -right.x);
  const frame = (k) => {
    const u = location(k).sub(a);
    return new T.Vector3(u.dot(right), u.y, -u.dot(front));
  };
  const r = frame("RightHand"),
    l = frame("LeftHand"),
    mid = r.clone().lerp(l, 0.28);
  const axis = l.clone().sub(r);
  const palm = frame("RightHandIndex2").sub(r);
  const link = (k) => find(k).quaternion.angleTo(new T.Quaternion());
  const lean = frame("Spine2").sub(frame("Hips"));
  return [
    mid.x,
    mid.y,
    mid.z,
    Math.atan2(axis.y, Math.hypot(axis.z, axis.x)),
    Math.atan2(-axis.x, -axis.z),
    Math.atan2(palm.y, Math.hypot(palm.x, palm.z)),
    frame("RightForeArm").x,
    frame("LeftForeArm").x,
    lean.z,
    frame("Head").x,
    link("LeftHandMiddle2"),
    link("RightHandIndex2"),
    l.x - r.x,
    l.y - r.y,
  ];
}
for (const [name, clips] of Object.entries(marks)) {
  const data = fs.readFileSync(
    path.join(process.argv[2], name + "_mixamo.fbx"),
  );
  if (createHash("sha256").update(data).digest("hex") !== hashes[name])
    throw Error("Unexpected FBX version: " + name);
  const model = new FBXLoader().parse(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    "",
  );
  const mixer = new T.AnimationMixer(model);
  mixer.clipAction(model.animations[0]).play();
  for (const [key, [start, end, direction]] of Object.entries(clips)) {
    const count = key === "change" ? 48 : key === "check" ? 30 : 16;
    const samples = Array.from({ length: count + 1 }, (_, i) => {
      mixer.setTime((start + ((end - start) * i) / count) / 24);
      model.updateMatrixWorld(true);
      return sample(model);
    });
    const min = [6, 6, 4, 0.27, 0.32, 0.3, 6, 6, 3, 4, 0.4, 0.3, 8, 10];
    const first = samples[0],
      last = samples[count];
    const shape = samples.map((row, i) =>
      row.map((x, k) => x - (first[k] + ((last[k] - first[k]) * i) / count)),
    );
    // Residuals around the socket-to-socket path preserve human arcs while
    // guaranteeing the orientation reaches its designed target at each end.
    const scale = min.map((f, k) =>
      Math.max(f, ...shape.map((row) => Math.abs(row[k]))),
    );
    tracks[key] = shape.map((row, i) => {
      const u = i / count;
      const out = row.map((v, k) => Math.round((1000 * v) / scale[k]));
      const rise = last[1] - first[1];
      if (direction && (direction === "up" ? rise : -rise) < 6)
        console.warn("review lift", key, rise);
      const t =
        direction && Math.abs(rise) > 6
          ? T.MathUtils.clamp((samples[i][1] - first[1]) / rise, 0, 1)
          : u;
      return [Math.round(t * 1000), ...out];
    });
  }
}
fs.writeFileSync("src/weapon-takes.json", JSON.stringify(tracks) + "\n");
