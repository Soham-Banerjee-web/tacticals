import { glyph } from "./controls.js";
import { spec, cap } from "./sim.js";
const $ = (id) => document.getElementById(id);
const blue = "#72e3ff",
  red = "#ff705c",
  gold = "#ffcf60";
const paths = [
  "M2 9H22V6H24V8H49V6H74L78 9H96V12H81L79 14H56L52 17H45L40 25L34 24L37 16H32L25 24L20 23L24 14H17V13H11L2 17Z",
  "M14 6H32V4H47V6H72V9H83V13H69V17H60L62 25H55L52 17H46L42 22H35L36 13H26L23 21H16L19 12H14Z",
  "M1 10H29V8H39V6H34V2H55V1H63V7H55V6H50V8H70V10H94V9H99V13H64L53 15H49V21H40V16H34L29 22H23L24 14H17L2 19Z",
  "M2 7L18 9H26V6H57V8H76V4H79V9H97V13H80V16H54V24H39V16H33L29 24H22L25 15H15L3 18Z",
  "M2 6H18L24 9H31V5H55V7H78V10H96V13H78V15H53L49 23H42L43 15H34L29 23H24L25 14H13L2 18Z",
  "M3 6H20L25 9H28V6H43V3H55V6H61V9H77V6H80V10H99V13H76V16H52V25H36V16H32L27 24H21L24 14H13L3 18Z",
];
export const symbol = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 100 26"><path fill="currentColor" stroke="none" d="' +
  paths[k.w === 0 && k.sak ? 4 : k.w === 3 && k.minimi ? 5 : k.w] +
  '"/></svg>';
const name = (k) => (k.w === 0 && k.sak ? "SAK-21" : spec(k).name);
const badge =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#13212c" stroke="currentColor" d="M24 2L44 10 40 31 24 45 8 31 4 10Z"/><path stroke="none" fill="currentColor" d="M7 12L24 18 41 12 36 20 28 22 24 36 20 22 12 20Z"/><path d="M11 25L17 29M37 25L31 29"/></svg>';
const recon =
  '<svg viewBox="0 0 32 32"><path d="M5 11L16 15 27 11 16 26Z" fill="currentColor"/><path d="M6 7Q16 -1 26 7M10 10Q16 6 22 10"/></svg>';
const set = (id, markup) => {
  const el = $(id);
  if (el.lastMarkup !== markup) {
    el.innerHTML = markup;
    el.lastMarkup = markup;
  }
};
let lastKill = -10,
  chain = 0,
  threats = [];
export function clearEffects() {
  lastKill = -10;
  chain = 0;
  threats.length = 0;
  $("direction").replaceChildren();
  $("medal").replaceChildren();
  $("direction").style.opacity = 0;
}
export function alertHit(p, attacker, isHead) {
  if (p && attacker && attacker !== p) {
    // Remember individual incoming bearings. Multiple directions persist
    // independently when surrounded or crossing a second line of fire.
    const angle = Math.atan2(attacker.x - p.x, p.z - attacker.z);
    const index = threats.findIndex((item) => item.id === attacker.id);
    const threat =
      index >= 0
        ? threats.splice(index, 1)[0]
        : threats.length >= 4
          ? threats.shift()
          : { node: document.createElement("i") };
    if (!threat.node.isConnected) $("direction").append(threat.node);
    Object.assign(threat, { id: attacker.id, angle, at: performance.now() });
    threats.push(threat);
  }
  if (!p) {
    const mark = $("mark");
    mark.classList.toggle("critical", isHead);
    mark.getAnimations().forEach((a) => a.cancel());
    mark.animate([{ scale: 1.28 }, { scale: 0.96 }, { scale: 1 }], {
      duration: 152,
      easing: "ease-out",
    });
  }
}
export function showMedal(e, s, p) {
  chain = s.t - lastKill < 3.5 ? chain + 1 : 1;
  lastKill = s.t;
  const label =
    chain > 1
      ? chain + "× CHAIN"
      : e.why === "head"
        ? "DEAD CENTRE"
        : p.streak >= 5
          ? "RELENTLESS"
          : e.why === "melee"
            ? "CLOSE QUARTERS"
            : "CONFIRMED";
  const medal = $("medal");
  medal.innerHTML = badge + "<b>" + label + "</b>";
  medal.getAnimations().forEach((a) => a.cancel());
  medal.animate(
    [
      { opacity: 0, transform: "translateX(-50%) scale(1.45)" },
      { opacity: 1, transform: "translateX(-50%) scale(1)", offset: 0.13 },
      { opacity: 1, offset: 0.74 },
      { opacity: 0, transform: "translate(-50%,-12%)" },
    ],
    { duration: 1410, easing: "ease-out" },
  );
}
export function damageArc(yaw, hurt) {
  const el = $("direction");
  const now = performance.now();
  el.style.opacity = threats.length ? Math.min(1, hurt * 3) : 0;
  for (let i = threats.length - 1; i >= 0; i--) {
    const { node, at, angle } = threats[i];
    const age = (now - at) / 530;
    if (!hurt || age >= 1) {
      node.remove();
      threats.splice(i, 1);
      continue;
    }
    node.style.opacity = Math.min(1, (1 - age) * 2);
    node.style.transform =
      "rotate(" +
      (angle - yaw) +
      "rad) scale(" +
      (1 - 0.13 * Math.min(1, age * 4)) +
      ")";
  }
}
export function instruments(sim, p, s) {
  const ours = sim.teams ? sim.score[p.team] : p.kills;
  const other = sim.teams
    ? sim.score[1 - p.team]
    : Math.max(0, ...sim.players.filter((q) => q !== p).map((q) => q.kills));
  const line = (v, c) =>
    '<div style="color:' +
    c +
    '"><b>' +
    v +
    '</b><i style="--fill:' +
    Math.min(100, (100 * v) / sim.limit) +
    '%"></i></div>';
  set(
    "score",
    badge +
      "<section>" +
      line(ours, blue) +
      line(other, red) +
      "<footer>" +
      Math.floor(s / 60) +
      ":" +
      String(s % 60).padStart(2, "0") +
      " &nbsp; / &nbsp; " +
      sim.limit +
      " " +
      (sim.mode ? "PTS" : "KILLS") +
      "</footer></section>",
  );
  const posture = p.vault
    ? "VAULT"
    : p.slide
      ? "SLIDE"
      : p.sprinting
        ? "SPRINT"
        : ["STAND", "CROUCH", "PRONE"][p.pose];
  set(
    "status",
    "<b>" +
      Math.ceil(p.hp) +
      ' HP</b><section><div><i style="width:' +
      (100 * p.hp) / sim.maxHP +
      '%"></i></div><div class="stam"><i style="width:' +
      p.stamina +
      '%"></i></div></section><b>' +
      posture +
      "</b>",
  );
  const reserve = p.slots?.[1 - p.slot] || { ...p.k, w: (p.k.w + 1) % 4 };
  const warn = p.ammo <= cap(p) * 0.22;
  set(
    "ammo",
    '<button data-action="reload" aria-label="Reload ' +
      name(p.k) +
      '" class="' +
      (warn ? "dry" : "") +
      '"><section>' +
      symbol(p.k) +
      "<small>" +
      name(p.k) +
      "</small></section><span><strong>" +
      p.ammo +
      "</strong> / " +
      p.stock +
      '</span></button><button data-action="swap" aria-label="Switch to ' +
      name(reserve) +
      '"><section>' +
      symbol(reserve) +
      "<small>" +
      name(reserve) +
      "</small></section></button><span>" +
      glyph(p.k.gren ? "heat" : "tKeyG") +
      p.grenades +
      "</span>",
  );
  set(
    "bars",
    [p.uav, p.air, p.drone]
      .map((on, i) => {
        const count = [3, 5, 7][i],
          title = ["Auto UAV", "Precision airstrike", "Drone strike"][i];
        const content =
          [recon, glyph("tDigit4"), glyph("tDigit5")][i] +
          "<small>" +
          (i === 0 && on
            ? Math.ceil(on) + "s"
            : on
              ? "[" + (i + 3) + "]"
              : Math.max(count - p.streak, 0)) +
          "</small>";
        const style =
          ' class="' +
          (on ? "earned" : "") +
          '" style="--charge:' +
          Math.min(100, (p.streak * 100) / count) +
          '%" title="' +
          title +
          '"';
        return !i
          ? "<span" + style + ">" + content + "</span>"
          : '<button aria-label="' +
              title +
              '" data-action="' +
              (i === 1 ? "air" : "drone") +
              '" ' +
              (on ? "" : "disabled") +
              style +
              ">" +
              content +
              "</button>";
      })
      .join(""),
  );
}
const bases = new WeakMap();
function chart(m) {
  const c = document.createElement("canvas");
  c.width = c.height = 768;
  const ctx = c.getContext("2d"),
    u = 356 / Math.max(m.X, m.Z);
  ctx.translate(384, 384);
  ctx.scale(u, u);
  ctx.fillStyle =
    ["#273c3b", "#374144", "#394c5f", "#233c43", "#283448", "#473f3a"][
      m.id - 3
    ] || "#26383b";
  ctx.fillRect(-m.X, -m.Z, 2 * m.X, 2 * m.Z);
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = "#ffffff29";
  for (let i = -50; i <= 50; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, -m.Z);
    ctx.lineTo(i, m.Z);
    ctx.moveTo(-m.X, i);
    ctx.lineTo(m.X, i);
    ctx.stroke();
  }
  for (const a of m.boxes) {
    if (a.base >= 2 || a.h < 0.16) continue;
    const x = a.x - a.w / 2,
      z = a.z - a.d / 2;
    ctx.fillStyle = a.h > 1.6 ? "#8b999f" : "#556770";
    ctx.strokeStyle = "#c5d4d7a0";
    ctx.fillRect(x, z, a.w, a.d);
    ctx.strokeRect(x, z, a.w, a.d);
  }
  bases.set(m, c);
  return c;
}
export function radar(sim, p, zone) {
  const m = sim.m,
    c = $("radar").getContext("2d"),
    base = bases.get(m) || chart(m),
    u = 356 / Math.max(m.X, m.Z),
    scale = 6;
  // Bias the window into the playable area. Rotate around that same origin
  // for terrain, contacts, objective markers and the view cone.
  const anchor = (v, r) => Math.max(-r + 10, Math.min(r - 10, v));
  const ox = anchor(p.x, m.X),
    oz = anchor(p.z, m.Z),
    cs = Math.cos(p.yaw),
    sn = Math.sin(p.yaw);
  c.clearRect(0, 0, 220, 220);
  c.fillStyle = "#081118de";
  c.fillRect(0, 0, 220, 220);
  c.save();
  c.translate(110, 97);
  c.rotate(-p.yaw);
  c.drawImage(
    base,
    (-384 / u - ox) * scale,
    (-384 / u - oz) * scale,
    (768 / u) * scale,
    (768 / u) * scale,
  );
  c.restore();
  c.strokeStyle = "#fff3";
  c.beginPath();
  c.arc(110, 97, 76, 0, 7);
  c.stroke();
  const spot = (a, col, r, label, angle) => {
    let x = (a.x - ox) * scale,
      y = (a.z - oz) * scale;
    const d = Math.max(1, Math.hypot(x, y) / 84);
    c.save();
    c.translate(
      110 + (x * Math.cos(p.yaw) + y * Math.sin(p.yaw)) / d,
      97 + (y * Math.cos(p.yaw) - x * Math.sin(p.yaw)) / d,
    );
    c.fillStyle = col;
    c.strokeStyle = "#0b1418";
    c.lineWidth = 2;
    c.beginPath();
    if (angle != null) {
      c.rotate(angle - p.yaw);
      c.moveTo(0, -r);
      c.lineTo(r * 0.75, r * 0.8);
      c.lineTo(0, r * 0.48);
      c.lineTo(-r * 0.75, r * 0.8);
      c.closePath();
    } else c.arc(0, 0, r, 0, 7);
    c.fill();
    c.stroke();
    if (label) {
      c.font = "bold 18px UI";
      c.fillStyle = "#07121b";
      c.textAlign = "center";
      c.fillText(label, 0, 6);
    }
    c.restore();
  };
  for (const a of sim.sites || [])
    if (a.active)
      spot(
        a,
        a.contested
          ? gold
          : a.owner === p.team
            ? blue
            : a.owner === -1
              ? "#f3f4ec"
              : red,
        12,
        a.name,
      );
  for (const q of sim.players)
    if (q !== p && q.hp && (p.uav || q.action || sim.allies(p, q)))
      spot(
        q,
        sim.allies(p, q) ? blue : red,
        7,
        "",
        sim.allies(p, q) ? q.yaw : null,
      );
  const px = 110 + ((p.x - ox) * cs + (p.z - oz) * sn) * scale,
    py = 97 + ((p.z - oz) * cs - (p.x - ox) * sn) * scale;
  c.fillStyle = "#fff3";
  c.beginPath();
  c.moveTo(px, py);
  c.arc(px, py, 61, -2.14, -1);
  c.fill();
  spot(p, gold, 12, "", p.yaw);
  c.fillStyle = "#fff";
  c.font = "bold 17px UI";
  c.textAlign = "center";
  c.fillText("N", 110 - 86 * Math.sin(p.yaw), 103 - 86 * Math.cos(p.yaw));
  c.fillStyle = "#0a111cc7";
  c.fillRect(0, 194, 220, 26);
  c.fillStyle = "#f1efed";
  c.font = "bold 19px UI";
  c.fillText(zone.toUpperCase(), 110, 213, 212);
}
