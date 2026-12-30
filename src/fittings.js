import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import { V, Batch } from "./models.js";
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
// Calibrated against the six normalised assets. All dimensions are in
// weapon space. Each rail has an underside, centre and measured usable length.
const seats = {
  ar: {
    stock: 0.038,
    grip: [-0.025, 0.015, 0.013, 0.35],
    top: [0.087, -0.071, 0.167],
    bottom: [0.033, -0.303, 1],
    iron: [0.1, -0.398],
    cut: -0.41,
  },
  sak: {
    stock: 0.028,
    grip: [-0.042, 0.045, 0.015, 0.23],
    top: [0.118, -0.069, 0.163],
    bottom: [0.035, -0.299, 1],
    iron: [0.116, -0.302],
    cut: -0.4,
  },
  smg: {
    stock: 0.009,
    grip: [-0.003, 0.033, 0.015, 0.34],
    top: [0.093, -0.074, 0.153],
    bottom: [0.015, -0.222, 0.68],
    iron: [0.093, -0.231],
    cut: -0.27,
  },
  sniper: {
    stock: 0.02,
    grip: [-0.006, 0.029, 0.016, 0.39],
    top: [0.082, -0.063, 0.138],
    bottom: [0.023, -0.247, 0.81],
    iron: [0.066, -0.34],
    cut: -0.41,
  },
  lmg: {
    stock: 0.04,
    grip: [-0.027, 0.017, 0.021, 0.32],
    top: [0.122, -0.002, 0.104],
    bottom: [0.013, -0.274, 1],
    iron: [0.099, -0.329],
    cut: -0.39,
  },
  minimi: {
    stock: 0.02,
    grip: [-0.024, 0.02, 0.014, 0.28],
    top: [0.111, -0.027, 0.145],
    bottom: [0.002, -0.228, 0.95],
    iron: [0.057, -0.331],
    cut: -0.386,
  },
};
// Cross-section multipliers measured along the width and height of each
// supplied receiver. Keep length and the grip-to-trigger depth unchanged.
const sections = {
  ar: [1.34, 1.17],
  sak: [1.28, 1.14],
  smg: [1.32, 1.14],
  sniper: [1.26, 1.21],
  lmg: [1.16, 1.12],
  minimi: [1.23, 1.17],
};

// Bake once before the source geometry is shared. The six exports have
// untranslated frame vertices and translation-only moving subassemblies.
// Keep their hinge pivots rigid, so opening a cover never shears its optic.
export function shapeReceiver(model, key, scale) {
  if (!Object.hasOwn(sections, key)) return;
  const [width, rise] = sections[key];
  const seat = seats[key];
  const { smoothstep, lerp } = T.MathUtils;
  const normal = V();
  model.traverse((node) => {
    if (!node.isMesh) {
      if (node.name === "Rail" || node.name === "Muzzle")
        node.position.y *= rise;
      return;
    }
    const geo = node.geometry;
    if (!/^(Frame|Hardware|Finish)$/.test(node.name)) {
      // Keep the magazine close to the original grip size. Belts,
      // bolts and feed covers follow the receiver, including their pivots.
      const mag = node.name === "Magazine";
      node.position.y *= rise;
      geo.scale(mag ? 1.08 : width, mag ? 1.04 : rise, 1);
      return;
    }
    const { position: p, normal: n } = geo.attributes;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i) * scale;
      // Match both diameters on the exposed barrel. Taper back to the
      // original handle below the trigger and the pad at the shoulder.
      const receiver = smoothstep(z, seat.cut, seat.cut + 0.07);
      const stock = smoothstep(z, 0.065, 0.165);
      const palm = smoothstep(y * scale, -0.005, 0.032);
      const sx = lerp(
        lerp(1.04, lerp(rise, width, receiver), palm),
        1.08,
        stock,
      );
      const sy = y < 0 ? 1.04 : lerp(rise, 1.06, stock);
      p.setXYZ(i, x * sx, y * sy, p.getZ(i));
      if (n) {
        normal.set(n.getX(i) / sx, n.getY(i) / sy, n.getZ(i)).normalize();
        n.setXYZ(i, normal.x, normal.y, normal.z);
      }
    }
    p.needsUpdate = true;
    if (n) n.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  });
  // Move the seating faces with the metal. Optics, rails and grips keep
  // their authored dimensions, independent of receiver thickness.
  const raised = ([y, ...rest]) => [y * rise, ...rest];
  return {
    ...seat,
    rise,
    stock: seat.stock * 1.06,
    top: raised(seat.top),
    bottom: raised(seat.bottom),
    iron: raised(seat.iron),
  };
}
const accessoryMat = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.38,
  metalness: 0.66,
});
const gunmetal = 0x22252a,
  railEdge = 0x454a4e;
function hardware(group, asset, key, build) {
  const cache = (asset.mounts ??= new Map());
  if (!cache.has(key)) {
    const batch = new Batch(accessoryMat);
    build(batch);
    const mesh = batch.finish(new T.Group(), false);
    mesh.name = key;
    mesh.geometry.userData.shared = true;
    cache.set(key, mesh);
  }
  const item = cache.get(key).clone();
  group.add(item);
  return item;
}

// Shorten just the forward assembly, without shrinking the receiver, moving
// the bolt or changing the grip-to-trigger distance. Variants share buffers.
export function fitBarrel(gun, k, a) {
  const key = gunKey(k),
    seat = seats[key];
  const tip = a.muzzle.clone();
  if (!a.bundled || ![1, 2].includes(k.barrel)) return tip;
  const cut = seat.cut;
  const factor = k.barrel === 1 ? 1.19 : 0.68;
  const node = gun.getObjectByName(key === "lmg" ? "Hardware" : "Frame");
  if (!node || tip.z >= cut) return tip;
  const variants = (a.barrels ??= []);
  if (!variants[k.barrel]) {
    const geo = node.geometry.clone();
    const p = geo.attributes.position;
    node.updateWorldMatrix(true, false);
    const basis = node.matrixWorld,
      inverse = basis.clone().invert();
    const v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(basis);
      if (v.z >= cut) continue;
      const ring = Math.hypot(v.x - tip.x, v.y - tip.y);
      if (k.barrel === 1 && ring < 0.026) {
        v.x = tip.x + 1.17 * (v.x - tip.x);
        v.y = tip.y + 1.17 * (v.y - tip.y);
      }
      v.z = cut + factor * (v.z - cut);
      v.applyMatrix4(inverse);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    geo.userData.shared = true;
    variants[k.barrel] = geo;
  }
  node.geometry = variants[k.barrel];
  tip.z = cut + factor * (tip.z - cut);
  return tip;
}
function cradle(group, k, asset, seat) {
  const [y, z, span] = seat.top;
  const base = y + 0.013;
  const plate = hardware(
    group,
    asset,
    k.optic ? "Dovetail" : "IronPost",
    (b) => {
      b.box(gunmetal, 0, y + 0.003, z, 0.032, 0.011, span, 0, 0, 0, 0.002);
      if (k.w === 3 && k.minimi)
        for (const offset of [-0.045, 0.021])
          b.box(
            gunmetal,
            0,
            y - 0.01,
            z + offset,
            0.034,
            0.026,
            0.024,
            0,
            0,
            0,
            0.003,
          );
      for (let s of [-1, 1]) {
        b.box(railEdge, s * 0.015, y + 0.006, z, 0.005, 0.005, span * 0.96);
        for (let n of [-1, 1])
          b.cyl(
            railEdge,
            s * 0.0175,
            y + 0.002,
            z + n * span * 0.37,
            0.003,
            0.003,
            0,
            Math.PI / 2,
          );
      }
      const slots = Math.floor(span / 0.011);
      for (let i = 0; i < slots; i++)
        b.box(
          gunmetal,
          0,
          y + 0.01,
          z + (i - (slots - 1) * 0.5) * 0.011,
          0.031,
          0.006,
          0.007,
          0,
          0,
          0,
          0.001,
        );
      if (!k.optic) {
        b.box(
          gunmetal,
          0,
          base + 0.006,
          z + 0.038,
          0.036,
          0.012,
          0.024,
          0,
          0,
          0,
          0.002,
        );
        for (const s of [-1, 1]) {
          b.box(
            gunmetal,
            s * 0.012,
            base + 0.021,
            z + 0.038,
            0.006,
            0.022,
            0.018,
            0,
            0,
            0,
            0.001,
          );
          b.box(
            0xc2c99e,
            s * 0.012,
            base + 0.029,
            z + 0.047,
            0.003,
            0.003,
            0.002,
          );
        }
      }
    },
  );
  const sight = V(0, base + 0.032, z + 0.038);
  if (!k.optic) {
    const [h, front] = seat.iron;
    hardware(group, asset, "FrontPost", (b) => {
      const height = sight.y - h;
      b.box(
        gunmetal,
        0,
        h + height * 0.25 - 0.003,
        front,
        0.022,
        height * 0.5 + 0.006,
        0.024,
        0,
        0,
        0,
        0.002,
      );
      b.box(gunmetal, 0, h + height * 0.72, front, 0.005, height * 0.5, 0.011);
      b.box(0xffba64, 0, sight.y - 0.002, front, 0.005, 0.004, 0.01);
      for (const s of [-1, 1])
        b.box(
          gunmetal,
          s * 0.01,
          h + height * 0.671,
          front,
          0.003,
          height * 0.5,
          0.012,
        );
    });
  }
  return { base, z, sight, plate };
}
export function mount(group, k, a, parts) {
  if (!parts || !a) return null;
  const seat = a.seat ?? (a.bundled ? seats[gunKey(k)] : null);
  const mountPoint = seat ? cradle(group, k, a, seat) : null;
  const { x, y, z } = a.rail;
  const add = (name, p) => {
    const m = parts[name].clone();
    m.position.copy(p);
    group.add(m);
    return m;
  };
  let sight = mountPoint?.sight || V(x, y + 0.046, z);
  const muzzle = group.userData.muzzle?.clone() || a.muzzle.clone();
  let scope;
  if (k.optic) {
    const [name, rise] = optics[k.optic];
    const socket = mountPoint
      ? V(0, mountPoint.base - 0.001, mountPoint.z)
      : V(x, y + 0.011, z);
    scope = add(name, socket);
    sight = socket.clone();
    sight.y += rise;
  }
  // A top-mounted sight moves with the hinged feed cover. Its closed
  // position is restored before ADS can engage.
  const cover = seat && k.w === 3 && k.minimi && group.getObjectByName("Cover");
  if (cover) {
    cover.attach(mountPoint.plate);
    if (scope) cover.attach(scope);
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
    m.position.z += 0.002;
    muzzle.z = m.position.z + m.geometry.boundingBox.min.z;
  }
  if (k.mods[1]) {
    const [h, d, scale = 1] = seat?.bottom || undersides[gunKey(k)];
    const n = add("Norko", V(x, h - 0.003, d));
    n.scale.z = scale;
    if (seat)
      hardware(group, a, "ForearmRail", (b) => {
        b.box(
          gunmetal,
          x,
          h + 0.002,
          d,
          0.026,
          0.011,
          0.117 * scale,
          0,
          0,
          0,
          0.002,
        );
        if (gunKey(k) === "lmg")
          for (let t of [-0.044, 0.044])
            b.box(
              railEdge,
              x,
              h + 0.016,
              d + t,
              0.032,
              0.029,
              0.018,
              0,
              0,
              0,
              0.002,
            );
        for (let i = -1; i <= 1; i++)
          b.cyl(
            railEdge,
            x,
            h + 0.001,
            d + i * 0.033 * scale,
            0.003,
            0.029,
            0,
            Math.PI / 2,
          );
      });
  }
  if (seat) {
    options(group, k, a, seat);
    magazineDetail(group, k, a);
  }
  group.userData.sight = sight;
  group.userData.muzzle = muzzle;
  return sight;
}

function options(group, k, a, seat) {
  const [height, depth] = seat.bottom;
  if (k.laser)
    hardware(group, a, "Emitter" + k.laser, (b) => {
      b.box(
        gunmetal,
        0.021,
        height + 0.018,
        depth,
        0.034,
        0.018,
        0.058,
        0,
        0,
        0,
        0.003,
      );
      b.cyl(railEdge, 0.04, height + 0.018, depth, 0.011, 0.074, Math.PI / 2);
      b.cyl(
        k.laser === 1 ? 0xc65543 : 0x63d879,
        0.04,
        height + 0.018,
        depth - 0.038,
        0.005,
        0.003,
        Math.PI / 2,
      );
    });
  if (k.stockType) {
    const stable = k.stockType === 1;
    const rear = a.box.max.z;
    hardware(group, a, "Buttpad" + k.stockType, (b) => {
      const y = seat.stock;
      b.box(
        0x171819,
        0,
        y,
        rear,
        0.046,
        stable ? 0.104 : 0.079,
        0.018,
        0,
        0,
        0,
        0.005,
      );
      for (let j = -3; j <= 3; j++) {
        b.box(
          stable ? 0x363837 : 0x232425,
          0,
          y + j * (stable ? 0.013 : 0.009),
          rear + 0.009,
          0.041,
          0.005,
          0.004,
          0,
          0,
          0,
          0.001,
        );
      }
    });
  }
  if (k.rear || k.mods[3]) {
    const [y, z, half, angle] = seat.grip;
    hardware(
      group,
      a,
      "Grip" + (k.rear || 0) + (+k.mods[3] ? "Fast" : ""),
      (b) => {
        for (let s of [-1, 1]) {
          const col = k.rear === 2 ? 0x5a5653 : 0x19191b;
          b.box(col, s * half, y, z, 0.006, 0.043, 0.025, -angle, 0, 0, 0.003);
          for (let i = -2; i <= 2; i++) {
            const t = i * 0.007;
            b.box(
              k.mods[3] && i === -2 ? 0xc88131 : railEdge,
              s * (half + 0.003),
              y + t,
              z - t * angle,
              0.003,
              0.002,
              0.019,
              -angle,
              0,
              0,
              0.001,
            );
          }
        }
      },
    );
  }
}

// The four detachable magazines have different pivots and curved bodies.
// Sample the top rim in the source mesh's own axes. Parenting the feed lips
// and cartridge to that mesh preserves their seating on extended magazines.
function magazineDetail(group, k, asset) {
  const magazine = group.getObjectByName("Magazine");
  if (k.w === 3 || !magazine?.geometry?.attributes?.position) return;
  hardware(magazine, asset, "FeedLips", (batch) => {
    const geo = magazine.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const p = geo.attributes.position;
    const top = geo.boundingBox.max.y;
    const rim = new T.Box3(),
      point = V();
    for (let j = 0; j < p.count; j++) {
      point.fromBufferAttribute(p, j);
      if (point.y >= top - 0.012) rim.expandByPoint(point);
    }
    const center = rim.getCenter(V());
    const span = rim.getSize(V());
    const x = center.x,
      y = top - 0.002,
      z = center.z;
    const length = Math.min(
      span.z * 0.82,
      k.w === 1 ? 0.032 : k.w === 2 ? 0.066 : 0.053,
    );
    const r = Math.min(0.0054, span.x * 0.21);
    for (const s of [-1, 1]) {
      batch.box(
        railEdge,
        x + s * r * 1.23,
        y,
        z,
        r * 0.53,
        0.007,
        length * 0.84,
        0,
        0,
        s * 0.1,
        0.001,
      );
    }
    batch.cyl(
      0xc78c42,
      x,
      y + 0.001,
      z + length * 0.115,
      r,
      length * 0.68,
      Math.PI / 2,
      0,
      r,
      10,
    );
    batch.cyl(
      0x94612f,
      x,
      y + 0.001,
      z - length * 0.255,
      r,
      length * 0.08,
      Math.PI / 2,
      0,
      r * 0.72,
      10,
    );
    batch.cyl(
      0xd88551,
      x,
      y + 0.001,
      z - length * 0.395,
      r * 0.72,
      length * 0.22,
      Math.PI / 2,
      0,
      0.0012,
      10,
    );
    batch.cyl(
      0xe2aa61,
      x,
      y + 0.001,
      z + length * 0.465,
      r * 1.08,
      0.0016,
      Math.PI / 2,
      0,
      r * 1.08,
      10,
    );
  });
}
