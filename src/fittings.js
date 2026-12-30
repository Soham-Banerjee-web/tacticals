import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { V } from "./models.js";
const gunKey = (k) =>
  k.w === 3 && k.minimi
    ? "minimi"
    : k.w === 0 && k.sak
      ? "sak"
      : ["ar", "smg", "sniper", "lmg"][k.w];

// Each node is baked in metres around its mounting face, muzzle toward -Z.
const optics = [null, ["MiniDot", 0.036], ["PSO", 0.09], ["Bullseye", 0.047]];
const undersides = {
  ar: [0.041, -0.321],
  sak: [0.036, -0.301],
  smg: [0.017, -0.239],
  sniper: [0.016, -0.257],
  minimi: [0.012, -0.245],
  lmg: [0.018, -0.269],
};
export async function attachmentPack(data) {
  const { scene } = await new GLTFLoader().parseAsync(data, "");
  const parts = {};
  for (const key of [
    "Suppressor",
    "Ported",
    "Compact",
    "Norko",
    "MiniDot",
    "PSO",
    "Bullseye",
  ]) {
    const mesh = scene.getObjectByName(key);
    if (!mesh && key === "Suppressor") continue;
    if (!mesh?.isMesh) throw Error("Missing attachment " + key);
    mesh.geometry.userData.shared = true;
    parts[key] = mesh;
  }
  return parts;
}
export function mount(group, k, a, parts) {
  if (!parts || !a) return null;
  const { x, y, z } = a.rail;
  const add = (name, p) => {
    const m = parts[name].clone();
    m.position.copy(p);
    group.add(m);
    return m;
  };
  let sight = V(x, y + 0.046, z),
    muzzle = a.muzzle.clone();
  if (k.optic) {
    const [name, rise] = optics[k.optic];
    const socket = V(x, y + 0.011, z);
    add(name, socket);
    sight = socket.clone();
    sight.y += rise;
  }
  if (k.mods[0]) {
    const m = add(
      k.brake === 2 && parts.Suppressor
        ? "Suppressor"
        : k.brake
          ? "Compact"
          : "Ported",
      muzzle,
    );
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    muzzle.z += m.geometry.boundingBox.min.z;
  }
  if (k.mods[1]) {
    const [h, d] = undersides[gunKey(k)];
    add("Norko", V(x, h, d));
  }
  group.userData.sight = sight;
  group.userData.muzzle = muzzle;
  return sight;
}
