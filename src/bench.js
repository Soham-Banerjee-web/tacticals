import { Vector3, MathUtils } from "three";

// Points are evaluated from the fitted asset. Labels remain readable even when
// the projected grip and optic approach the same pixel in an end-on view.
const pins = [
  ["brake", "Muzzle", "MuzzleSocket", -0.14, -0.138],
  ["optic", "Optic", "SightAlignment", 0.008, -0.138],
  ["stockType", "Stock", "ShoulderStock", 0.149, -0.138],
  ["mods", "Equipment", "ForegripSocket", -0.107, 0.119],
  ["rear", "Rear grip", "RightHandGrip", 0.084, 0.119],
];
const $ = (id) => document.getElementById(id);
const V = () => new Vector3();
const socketFor = Object.fromEntries(pins.map(([key, , node]) => [key, node]));
function links() {
  const root = document.createElement("div");
  root.id = "railLinks";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  root.append(svg);
  let items = pins.map(([key, title, socket, x, y]) => {
    const line = document.createElementNS(svg.namespaceURI, "path");
    const point = document.createElementNS(svg.namespaceURI, "circle");
    point.setAttribute("r", "3");
    svg.append(line, point);
    const label = document.createElement("button");
    label.textContent = title;
    label.type = "button";
    label.ariaLabel = "Inspect " + title;
    label.dataset.pin = key;
    label.onpointerdown = (e) => e.stopPropagation();
    label.onclick = () =>
      document.querySelector('[data-cat="' + key + '"]')?.click();
    root.append(label);
    return { key, line, point, label, x, y, socket };
  });
  $("smith").append(root);
  return { root, items };
}
const directions = {
  optic: [0, 0.12, 0],
  brake: [0, 0, -0.14],
  rear: [0, -0.09, 0],
  mods: [0, -0.13, 0],
  stockType: [0, 0, 0.123],
  laser: [0.084, 0.02, 0],
};
function part(g, k, which, slot) {
  const name = {
    optic: ["", "MiniDot", "PSO", "Bullseye"][k.optic],
    brake: k.mods[0] && ["Ported", "Compact", "Suppressor"][k.brake || 0],
    mods:
      slot === 1
        ? k.mods[1] && "Norko"
        : slot === 2
          ? k.mods[2] && "Magazine"
          : k.mods[3] && "Grip" + (k.rear || 0) + "Fast",
    rear: k.rear && "Grip" + k.rear + (k.mods[3] ? "Fast" : ""),
    laser: k.laser && "Emitter" + k.laser,
    stockType: k.stockType && "Buttpad" + k.stockType,
  }[which];
  return name ? g.getObjectByName(name) : null;
}
export function workbench(view, gun, k, c, t, lobby) {
  const active =
    !lobby && !view.inspectOperator && $("smith").dataset.view === "arm";
  const bench = (view.bench ??= { ...links(), pan: V(), mag: 1 });
  const nodes = gun.grips?.nodes;
  if (!active || !nodes) {
    bench.root.hidden = true;
    bench.mag = 1;
    bench.pan.set(0, 0, 0);
    bench.time = 0;
    view.fitAction = null;
    return;
  }
  const key = view.category;
  const focus =
    socketFor[key] || { barrel: "MuzzleSocket", laser: "ForegripSocket" }[key];
  const dt = Math.max(0, t - (bench.time || 0));
  bench.time = t;
  const action = view.fitAction;
  if (action) {
    view.fitAction = null;
    const node = part(gun, k, action.key, action.slot);
    if (node && directions[action.key]) {
      bench.anim = {
        node,
        from: node.position.clone(),
        start: t,
        dir: new Vector3(...directions[action.key]),
      };
    }
  }
  const a = bench.anim;
  if (a) {
    const f = MathUtils.clamp((t - a.start) / 0.31, 0, 1);
    a.node.position
      .copy(a.from)
      .addScaledVector(a.dir, (1 - f) ** 2 * Math.cos(f * 2.62));
    if (f === 1) bench.anim = null;
  }
  const compact = c.aspect < 0.8;
  const center = focus && nodes[focus];
  const blend = 1 - Math.exp(-12 * dt);
  let selection = V();
  if (center) {
    selection.copy(center.position);
    if (key === "barrel") selection.lerp(nodes.ForegripSocket.position, 0.47);
    if (key === "mods") selection.lerp(nodes.RightHandGrip.position, 0.27);
    if (key === "stockType") selection.z -= 0.081;
    if (key === "brake") selection.z += 0.066;
    if (key === "optic") selection.y -= 0.012;
  }
  // Pan in receiver space to keep the part in view as the user rotates it.
  const size = gun.scale.x;
  const q = gun.quaternion;
  const home = gun.position
    .clone()
    .multiplyScalar(1 / size)
    .applyQuaternion(q.clone().invert());
  const magnification = compact
    ? 1.52
    : Math.max(1.45, Math.min(1.93, 3.6 / c.aspect));
  bench.pan.lerp(center ? selection.negate().sub(home) : V(), blend);
  bench.mag = MathUtils.lerp(bench.mag, center ? magnification : 1, blend);
  gun.scale.setScalar(size * bench.mag);
  gun.position
    .copy(home.add(bench.pan).applyQuaternion(q))
    .multiplyScalar(gun.scale.x);
  if (!compact) gun.position.y += 0.023;
  if (!focus && bench.mag < 1.08) {
    bench.root.hidden = false;
    gun.updateMatrixWorld(true);
    c.updateMatrixWorld(true);
    const w = innerWidth,
      h = innerHeight;
    for (const { key: cat, socket, line, point, label, x, y } of bench.items) {
      const pos = nodes[socket].getWorldPosition(V()).project(c);
      const u = (pos.x + 1) * w * 0.5,
        v = (1 - pos.y) * h * 0.5;
      const px = w * (0.5 + x * (compact ? 1.98 : 1)),
        py = h * ((compact ? 0.23 : 0.479) + y * (compact ? 0.622 : 1));
      const end = py + (y > 0 ? -1 : 1) * Math.min(12, h * 0.02);
      line.setAttribute(
        "d",
        "M" + px + " " + end + "V" + (v + end) * 0.5 + "L" + u + " " + v,
      );
      point.setAttribute("cx", u);
      point.setAttribute("cy", v);
      label.style.left = px + "px";
      label.style.top = py + "px";
      label.classList.toggle(
        "ready",
        !!(cat === "brake" ? k.mods[0] : cat === "mods" ? k.mods[1] : k[cat]),
      );
    }
  } else bench.root.hidden = true;
}
