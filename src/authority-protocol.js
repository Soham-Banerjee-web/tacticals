import { kit, clamp } from "./sim.js";
const cleanGun = (a) => ({
  w: [0, 1, 2, 3].includes(a?.w) ? a.w : 0,
  brake: [1, 2].includes(a?.brake) ? a.brake : 0,
  optic: [0, 1, 2, 3].includes(a?.optic) ? a.optic : 0,
  skin: [0, 1, 2, 3, 4].includes(a?.skin) ? a.skin : 0,
  mods: [0, 1, 2, 3].map((i) => !!a?.mods?.[i]),
  operator: [0, 1, 2].includes(a?.operator) ? a.operator : 0,
  minimi: +!!a?.minimi,
  sak: +!!a?.sak,
  gren: +!!a?.gren,
});
export const cleanKit = (a) => {
  const sanitize = (q) => {
    const x = cleanGun(q);
    for (const key of ["stockType", "barrel", "laser", "rear", "skill"])
      x[key] = [1, 2].includes(q?.[key]) ? q[key] : 0;
    if (
      x.mods.filter(Boolean).length +
        Number(!!x.optic) +
        ["stockType", "barrel", "laser", "rear", "skill"].filter(
          (key) => x[key],
        ).length >
      5
    )
      return kit();
    return x;
  };
  const g = sanitize(a);
  if (a?.second) {
    g.overkill = !!a.overkill;
    g.second = sanitize(a.second);
    if (!g.overkill) g.second.w = 1;
  }
  return g;
};
// Room loadouts, names and IDs arrive once at launch. Only the equipped
// weapon index, pose, HUD and animation data change between snapshots.
export const snapshotFields =
  "x y z h yaw pitch pose legYaw hp kills deaths ammo stock grenades streak stamina ads air drone sprint sprinting motion seq action roll dip cook reload slash slide respawn uav blocked offline grounded slot hits dealt shots assists".split(
    " ",
  );
export function packPlayer(p) {
  const data = [p.k.w];
  for (const f of snapshotFields) {
    let v = p[f];
    data.push(
      typeof v === "number" && !Number.isInteger(v)
        ? Math.round(v * 100000) / 100000
        : v || 0,
    );
  }
  return data;
}

export const edgeFields = [
  "jump",
  "prone",
  "crouch",
  "swap",
  "reload",
  "melee",
  "pin",
  "air",
  "drone",
];
export function cleanInput(u) {
  const out = {};
  for (const f of ["f", "r"])
    out[f] = Number.isFinite(u?.[f]) ? clamp(u[f], -1, 1) : 0;
  for (const f of ["run", "hold", "fire", "hip", "aim", "low", ...edgeFields])
    out[f] = u?.[f] === true;
  return out;
}
export function snapshot(sim, events) {
  return {
    type: "state",
    score: sim.score,
    sites: sim.sites,
    players: sim.players.map(packPlayer),
    vaults: sim.players.map((p) => Math.round(255 * (p.vault || 0))),
    bombs: sim.bombs,
    strikes: sim.strikes,
    t: sim.t,
    events,
    mastery: sim.over ? sim.players.map((p) => p.byWeapon || {}) : undefined,
    over: sim.over,
  };
}
