import { FrameBudget } from "./frame-budget.js";
import { sceneryFilm } from "./scenes.js";
import { previewControls } from "./preview-controls.js";
import { backdrop } from "./showcase.js";
import avatar0 from "./op0.webp";
import avatar1 from "./op1.webp";
import avatar2 from "./op2.webp";
import { symbol as weaponShape } from "./combat-hud.js";
const faces = [avatar0, avatar1, avatar2];
import { radio } from "./announcer.js";
import { combatAudio } from "./audio.js";
import {
  alertHit,
  damageArc,
  showMedal,
  instruments,
  radar,
  clearEffects,
} from "./combat-hud.js";
import { align, alignmentError } from "./alignment.js";
import { buttonIcon, actionsList, glyph } from "./controls.js";
import { loadAndNormalizeModel, mapAnimations } from "./assets.js";
import { RoomVoice } from "./voice.js";
import { layoutController } from "./layout.js";
import { View } from "./render.js";
import {
  spec,
  tuneWeapon,
  stats,
  activate,
  maps,
  types,
  kit,
  weapons,
  Match,
  clamp,
  cap,
  clear,
  eye,
  dist,
} from "./sim.js";
import { Room, code4, cleanName, capacity } from "./network.js";
import { unlock, toggle, sound, acoustics } from "./audio.js";
const $ = (id) => document.getElementById(id),
  click = (id, fn) => ($(id).onclick = fn),
  show = (id, on) => ($(id).hidden = !on),
  txt = (id, s) => ($(id).textContent = s);
const icons = {
  full: "M3 9V3H9 M15 3H21V9 M3 15V21H9 M15 21H21V15",
  play: "M6 4L20 12L6 20Z",
  next: "M5 5L12 12L5 19M12 5L19 12L12 19",
  plus: "M12 3V21M3 12H21",
  users:
    "M12 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M1 20q0-5 7-5t7 5M16 5q6 3 0 6M17 15q5 0 5 5",
  x: "M5 5L19 19M5 19L19 5",
  pause: "M8 5V19M16 5V19",
  volume: "M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19",
  mute: "M3 9H7L12 5V19L7 15H3ZM16 9L22 15M16 15L22 9",
};
const icon = (i) =>
  '<svg viewBox="0 0 24 24"><path ' +
  (i === "play" ? 'fill="currentColor"' : "") +
  ' d="' +
  icons[i] +
  '"/></svg>';
document
  .querySelectorAll("[data-i]")
  .forEach((b) => b.insertAdjacentHTML("afterbegin", icon(b.dataset.i)));
$("solo").innerHTML += icon("next");
$("sound").innerHTML = icon("volume");
document.addEventListener(
  "pointerdown",
  (e) => {
    unlock();
    if (e.target.closest("button")) sound("ui");
  },
  true,
);
click(
  "sound",
  () => ($("sound").innerHTML = icon(toggle() ? "mute" : "volume")),
);
click("fullscreen", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    dialog(
      "Fullscreen",
      "<p>Open the downloaded game directly in a browser for fullscreen mode.</p>",
    );
  }
});
let settings = { mode: "ffa", difficulty: 1 };
let k = kit(),
  map = 4;
try {
  let saved = JSON.parse(localStorage.tacticals);
  if (saved) {
    k = { ...kit(), ...saved.k };
    if (saved.map >= 3 && Number.isInteger(saved.map) && maps[saved.map])
      map = saved.map;
    if (saved.settings) settings = saved.settings;
  }
} catch {}
let view,
  mode = "lobby",
  sim,
  id = 0,
  room = null,
  paused = false,
  dialogClose,
  mouse = false,
  touch = matchMedia("(pointer:coarse)").matches;
let pressed = {},
  edge = {},
  remote = [],
  stick = { x: 0, y: 0 },
  angleX = 0,
  angleY = 0,
  acc = 0,
  last = 0,
  net = 0,
  events = [],
  hudTime = 0,
  feed = [],
  msgTime = 0,
  flash = 0,
  hurt = 0,
  now = 0;
function dialog(title, html, close = () => show("modal", false)) {
  if (!$("boot").hidden) $("skipLoad").click();
  document.exitPointerLock?.();
  txt("title", title);
  $("content").innerHTML = html;
  show("modal", true);
  dialogClose = close;
  click("close", close);
}
const images = [
  null,
  null,
  null,
  "MAPIMG3",
  "MAPIMG4",
  "MAPIMG5",
  "MAPIMG6",
  "MAPIMG7",
  "MAPIMG8",
];
const requested = new URLSearchParams(location.search).get("map");
if (requested && +requested >= 3 && maps[+requested]) map = +requested;
const film = sceneryFilm($("fieldFilm"));
film.select(map);
try {
  const boot = $("boot");
  boot.style.setProperty(
    "--scene",
    "url(data:image/jpeg;base64," + images[map] + ")",
  );
  txt("dropMap", maps[map]);
  txt("dropType", types[map]);
  txt("bootCount", "0 / " + Object.keys(ASSET_MANIFEST).length);
  // Compositor animations keep moving while WebGL programs are compiling.
  for (let i = 0; i < 36; i++) {
    const ember = document.createElement("i");
    ember.style.cssText = `left:${(29 * i) % 100}%;bottom:${(63 * i) % 95}%;animation-delay:-${i * 0.61}s;animation-duration:${3 + (i % 5)}s`;
    $("dropDust").append(ember);
  }
  const done = () => {
    if (!boot.hidden) {
      boot.hidden = true;
      $("dropDust").replaceChildren();
      boot.style.removeProperty("--scene");
      document.body.removeAttribute("aria-busy");
    }
  };
  $("skipLoad").onclick = done;
  view = new View();
  view.film = film;
  view.assets.progress = (n, total, key) => {
    $("bootBar").style.width = (100 * n) / total + "%";
    $("bootCount").textContent = n + " / " + total;
    txt("bootPercent", Math.floor((100 * n) / total) + "%");
    const category =
      {
        weapon: "Weapons",
        actor: "Operators",
        prop: "Field props",
        light: "Lighting",
        fittings: "Attachments",
      }[ASSET_MANIFEST[key].kind] || "Assets";
    txt(
      "bootLabel",
      category +
        (view.assets.sources[key] === "procedural"
          ? " · Fallback"
          : " · Ready"),
    );
  };
  view.assets.ready.finally(() => {
    $("bootLabel").textContent = "Ready";
    done();
  });
} catch (e) {
  $("boot").hidden = true;
  dialog(
    "WebGL 2 required",
    "<p>Open in Chrome or Edge with hardware acceleration enabled.</p>",
  );
  throw e;
}
function save() {
  try {
    localStorage.tacticals = JSON.stringify({ k, map, settings });
  } catch {}
}
const weaponLabel = (k) => (k.w === 0 && k.sak ? "SAK-21" : spec(k).name);
let playType = "bot";
function refreshBoardChoice() {
  const type = playType,
    bot = type === "bot";
  txt(
    "startLabel",
    bot ? "Start" : type === "room" ? "Room menu" : "Find match",
  );
  txt(
    "fieldMode",
    bot
      ? $("match").selectedOptions[0].text +
          " · " +
          $("difficulty").selectedOptions[0].text
      : type === "room"
        ? "Private room · host map"
        : "6v6 · Host selects map",
  );
  txt("fieldName", maps[map]);
  $("fieldSelect").style.setProperty(
    "--landscape",
    "url(data:image/jpeg;base64," + images[map] + ")",
  );
  $("battle").dataset.play = type;
  $("difficulty").disabled = settings.mode === "range" && bot;
}
document.querySelectorAll("button[data-play]").forEach((button, i) => {
  button.style.setProperty(
    "--scene",
    "url(data:image/jpeg;base64," + images[[3, 8, 7][i]] + ")",
  );
  button.onclick = () => {
    playType = button.dataset.play;
    for (const node of document.querySelectorAll("button[data-play]")) {
      node.classList.toggle("chosen", node === button);
      node.setAttribute("aria-pressed", node === button);
    }
    refreshBoardChoice();
  };
});
click("fieldSelect", () => {
  $("battle").showModal();
});
for (const id of ["closeField", "fieldReady"])
  click(id, () => $("battle").close());
function choose(n) {
  if (!Number.isInteger(n) || n < 3 || !maps[n]) n = 4;
  map = n;
  if (mode === "lobby") film.select(n);
  view.load(n);
  refreshBoardChoice();
  save();
  const strip = $("maps"),
    child = strip.children[n - 3];
  if (
    child &&
    (child.offsetLeft < strip.scrollLeft ||
      child.offsetLeft + child.offsetWidth >
        strip.scrollLeft + strip.clientWidth)
  )
    strip.scrollLeft =
      child.offsetLeft - strip.clientWidth / 2 + child.offsetWidth / 2;
  txt("mode", types[n]);
  txt("sector", "Sector 0" + (n + 1) + "   /   " + maps[n]);
  $("active").innerHTML =
    weaponShape(k) + "<span>" + weaponLabel(k) + "</span>";
  $("profile").style.setProperty(
    "--face",
    "url(" + faces[k.operator || 0] + ")",
  );
  $("profile").dataset.name = ["Ranger", "Nikto", "Velikan"][k.operator || 0];

  $("kitTag").querySelector("small").textContent =
    collection.items[collection.active].name;
  document
    .querySelectorAll(".map")
    .forEach((b, i) => b.classList.toggle("on", i + 3 === map));
}
maps.forEach((name, i) => {
  if (i < 3) return;
  let b = document.createElement("button");
  b.className = "map";
  b.style.backgroundImage = "url(data:image/jpeg;base64," + images[i] + ")";
  b.innerHTML = "<span>" + name + "</span>";
  b.onclick = () => choose(i);
  $("maps").append(b);
});
function setup() {
  settings.mode = $("match").value;
  refreshBoardChoice();
  settings.difficulty = +$("difficulty").value;
  const team = ["tdm", "domination", "hardpoint"].includes(settings.mode),
    size = settings.size || 6;
  $("rules").innerHTML =
    settings.mode === "range"
      ? "5 stationary targets · no XP"
      : (settings.limit || (team ? 50 : 15)) +
        (team && settings.mode !== "tdm"
          ? " points <i></i> "
          : " kills <i></i> ") +
        (settings.duration || 300) / 60 +
        " min <i></i> " +
        (team ? size + " vs " + size : (settings.bots || 5) + 1 + " players");
  save();
}
$("match").value = settings.mode;
$("difficulty").value = settings.difficulty;
$("match").onchange = $("difficulty").onchange = setup;
setup();
const opts = [
  ["w", "Weapon class", weapons.map((w) => w.type)],
  ["minimi", "LMG model", ["MK-62", "M249"]],
  ["sak", "Rifle model", ["AK-47", "SAK-21"]],
  ["operator", "Operator", ["Ranger", "Nikto", "Velikan"]],
  ["optic", "Optic", ["Iron sights", "Mini Red Dot", "PSO-1", "Bullseye"]],
  [
    "mods",
    "Attachments",
    ["Muzzle", "NORKO foregrip", "Extended mag", "Quickdraw"],
  ],
  [
    "skin",
    "Camo",
    ["Matte", "Urban digital", "Tiger", "Metallic gold", "Dark matter"],
  ],
  ["brake", "Muzzle device", ["Ported", "Compact", "Suppressor"]],
  ["gren", "Lethal", ["Frag", "Thermite"]],
];
let collection, career;
const copy = structuredClone;
function dual(a) {
  const b = copy(a);
  b.second ??= { ...kit(), w: 1 };
  b.second.operator = b.operator;
  b.second.gren = b.gren;
  return b;
}
try {
  collection = JSON.parse(localStorage.kits7);
  career = JSON.parse(localStorage.career7 || "null");
} catch {}
if (collection?.items?.length !== 10)
  collection = {
    active: 0,
    items: Array.from({ length: 10 }, (_, i) => ({
      name: "Unit " + String(i + 1).padStart(2, "0"),
      gear: dual(i ? kit() : k),
    })),
  };
career ??= { xp: 0, history: [], mastery: {} };
k = dual(collection.items[collection.active].gear);
choose(map);
let draft = copy(k),
  index = collection.active,
  slot = 0,
  page = "arm",
  title7 = "",
  candidate = null;
const operators = ["Ranger", "Nikto", "Velikan"],
  finishes = [
    "Matte",
    "Urban digital",
    "Tiger",
    "Metallic gold",
    "Dark matter",
  ],
  grades = ["Common", "Rare", "Epic", "Legendary", "Mythic"];
const readGun = () => (slot ? draft.second : draft);
const displayKit = () => candidate || readGun();
function profile() {
  const last = career.history[0];
  $("profile").innerHTML =
    "LV " +
    (1 + Math.floor(career.xp / 1000)) +
    " &nbsp; / &nbsp; " +
    career.xp +
    " XP" +
    (last
      ? " &nbsp; · &nbsp; " + last.kills + " K / " + last.deaths + " D"
      : "") +
    '<i><em style="width:' +
    (career.xp % 1000) / 10 +
    '%"></em></i>';
}
profile();
click("profile", () =>
  dialog(
    "Field record",
    "<p>Stored on this device · " +
      career.xp +
      " XP</p>" +
      table([["Weapon", "Eliminations"], ...Object.entries(career.mastery)]) +
      table([
        ["Recent matches", "K / D"],
        ...career.history
          .slice(0, 8)
          .map((r) => [maps[r.map], r.kills + " / " + r.deaths]),
      ]),
  ),
);
const names = [
  "Damage",
  "Rate / min",
  "Accuracy %",
  "Move m/s",
  "Range m",
  "Climb mrad",
  "ADS ms",
  "Reload s",
  "Magazine",
  "Sprint ms",
  "Spread mrad",
  "Sway mm",
  "Drift mrad",
];
let compareSaved = false;
function compare() {
  const a = readGun(),
    b = displayKit(),
    ref = stats(
      candidate
        ? a
        : compareSaved && page === "arm"
          ? slot
            ? k.second
            : k
          : {
              ...kit(),
              mods: [false, false, false, false],
              optic: 0,
              w: b.w,
              sak: b.sak,
              minimi: b.minimi,
            },
    ),
    next = stats(b);
  const out = $("stats");
  out.innerHTML =
    "<b>" +
    weaponLabel(b) +
    "</b><br><small>" +
    (candidate
      ? "Build → Preview"
      : compareSaved && page === "arm"
        ? weaponLabel(slot ? k.second : k) + " → Build"
        : "Base → Build") +
    "</small>";
  if (page === "ops") {
    out.innerHTML =
      "<small>Operator dossier</small><h2>" +
      operators[draft.operator] +
      "</h2><p>" +
      [
        "Patrol specialist in forest fatigues. A field scout with a preference for the wooded routes around Pine Ridge.",
        "Masked assault specialist. Trained for confined streets and low-light operations.",
        "Heavy armour silhouette and reinforced gear. Assigned to the forward station.",
      ][draft.operator] +
      "</p><p>Appearance only · equal health and movement</p>";
    return;
  }
  if (page === "arm") {
    const row = document.createElement("div");
    row.className = "compareTo";
    for (const [idx, title] of ["Base", "Equipped"].entries()) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = title;
      b.ariaLabel = "Compare with " + title;
      b.setAttribute("aria-pressed", compareSaved === !!idx);
      b.onclick = () => {
        compareSaved = !!idx;
        compare();
      };
      row.append(b);
    }
    out.querySelector("small").before(row);
  }
  let rows = "";
  next.forEach((v, i) => {
    let delta = v - ref[i],
      better = delta * ([5, 6, 7, 9, 10, 11, 12].includes(i) ? -1 : 1) > 0;
    const fmt = (x) => +x.toFixed(2);
    const col =
      Math.abs(delta) < 0.001 ? "#d2dadd" : better ? "#78e8ad" : "#ff917a";
    rows +=
      "<div><span>" +
      names[i] +
      '</span><span style="color:' +
      col +
      '">' +
      (fmt(delta) ? "<u>" + fmt(ref[i]) + " →</u> " : "") +
      fmt(v) +
      (fmt(delta) ? " (" + (delta > 0 ? "+" : "") + fmt(delta) + ")" : "") +
      '</span></div><i><em style="width:' +
      Math.min(100, (70 * v) / (ref[i] || 1)) +
      "%;background:" +
      col +
      '"></em></i>';
  });
  out.insertAdjacentHTML("beforeend", rows);
}
const extra = [
  ["barrel", "Barrel", ["Standard", "Heavy", "Short"]],
  ["stockType", "Stock", ["Standard", "Stable", "Light"]],
  ["laser", "Laser", ["Off", "Focus", "Snap"]],
  ["rear", "Rear grip", ["Standard", "Rubber", "Stippled"]],
  ["skill", "Weapon perk", ["None", "Fast mag", "Rush"]],
];
const countParts = (a) =>
  a.mods.filter(Boolean).length +
  Number(!!a.optic) +
  extra.filter(([key]) => a[key]).length;
const catalog = [
  ["AK-47", 0, 0],
  ["SAK-21", 0, 1],
  ["KRISS Vector", 1, 0],
  ["Locus Demonic", 2, 0],
  ["MK-62", 3, 0],
  ["M249", 3, 1],
];
const catList = [
  ["weapon", "Weapon"],
  ["optic", "Optic"],
  ["barrel", "Barrel"],
  ["brake", "Muzzle"],
  ["stockType", "Stock"],
  ["mods", "Equipment"],
  ["laser", "Laser"],
  ["rear", "Rear grip"],
  ["skill", "Perk"],
  ["skin", "Camo"],
];
let category = "weapon";
function groups() {
  candidate = null;
  const panel = $("groups"),
    pos = panel.scrollTop;
  panel.replaceChildren();
  const a = readGun(),
    tabs = $("partTabs"),
    slots = $("slots");
  tabs.replaceChildren();
  slots.replaceChildren();
  $("smith").dataset.view = page;
  view.category = category;
  $("bench").querySelector("h2").textContent = {
    kits: "Loadout",
    ops: "Operator",
    arm: "Gunsmith",
    arsenal: "Arsenal",
  }[page];
  $("notice7").textContent =
    page === "ops"
      ? "Drag to rotate"
      : weaponLabel(a) + "  /  " + countParts(a) + " of 5 attachments";
  const button = (where, label, on, fn) => {
    let b = document.createElement("button");
    b.textContent = label;
    b.type = "button";
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
    b.onclick = fn;
    where.append(b);
    return b;
  };
  if (page !== "ops") {
    for (const [i, gun] of [draft, draft.second].entries()) {
      const b = button(slots, weaponLabel(gun), slot === i, () => {
        slot = i;
        groups();
      });
      b.insertAdjacentHTML("afterbegin", weaponShape(gun));
      b.ariaLabel = (i ? "Reserve " : "Primary ") + weaponLabel(gun);
    }
  }
  const group = (id, name, items, active, fn, preview) => {
    const row = document.createElement("div");
    row.dataset.list = id;
    row.innerHTML = "<small>" + name + '</small><div class="options"></div>';
    items.forEach((label, i) => {
      const b = button(row.lastChild, label, active(i), () => fn(i));
      if (preview) {
        b.onpointerenter = (e) => {
          if (e.pointerType === "mouse") {
            candidate = preview(i);
            compare();
          }
        };
        b.onpointerleave = () => {
          candidate = null;
          compare();
        };
      }
    });
    panel.append(row);
    return [...row.lastChild.children];
  };
  if (page === "ops") {
    group(
      "op",
      "Select operator",
      operators,
      (i) => i === draft.operator,
      (i) => {
        draft.operator = draft.second.operator = i;
        view.angle = -0.26;
        groups();
      },
    ).forEach((button, i) =>
      button.style.setProperty("--face", "url(" + faces[i] + ")"),
    );
  } else {
    if (page === "arm") {
      const installed = {
        weapon: false,
        optic: a.optic,
        barrel: a.barrel,
        brake: a.mods[0],
        stockType: a.stockType,
        mods: a.mods.slice(1).some(Boolean),
        laser: a.laser,
        rear: a.rear,
        skill: a.skill,
        skin: a.skin,
      };
      for (const [id, title] of catList) {
        const tab = button(tabs, title, category === id, () => {
          category = id;
          groups();
          panel.scrollTop = 0;
        });
        tab.dataset.cat = id;
        tab.classList.toggle("fitted", !!installed[id]);
      }
    }
    if (page === "kits") {
      const sel = document.createElement("select");
      sel.ariaLabel = "Saved loadout";
      collection.items.forEach((v, i) =>
        sel.add(new Option(i + 1 + " / " + v.name, i)),
      );
      sel.value = index;
      sel.onchange = () => {
        index = +sel.value;
        draft = dual(collection.items[index].gear);
        title7 = collection.items[index].name;
        slot = 0;
        groups();
      };
      const field = document.createElement("input");
      field.value = title7;
      field.ariaLabel = "Loadout name";
      field.maxLength = 21;
      field.oninput = () => (title7 = field.value);
      panel.append(sel, field);
      group(
        "carry",
        "Carry perk",
        ["Compact reserve", "Overkill · −5% speed"],
        (i) => i === +!!draft.overkill,
        (i) => {
          draft.overkill = draft.second.overkill = !!i;
          if (!i) draft.second.w = 1;
          groups();
        },
      );
      group(
        "gren",
        "Lethal",
        ["Frag", "Thermite"],
        (i) => i === draft.gren,
        (i) => {
          draft.gren = draft.second.gren = i;
          groups();
        },
      );
      group(
        "tools",
        "Configure",
        ["Gunsmith", "Operator"],
        () => false,
        (i) => openBench(i ? "ops" : "arm"),
      );
    }
    if (page === "kits" || (page === "arm" && category === "weapon")) {
      if (slot && !draft.overkill)
        group(
          "restricted",
          "Overkill unlocks rifles",
          ["KRISS Vector"],
          () => true,
          () => openBench("kits"),
        );
      else {
        const withWeapon = (i) => ({
          ...a,
          w: catalog[i][1],
          sak: catalog[i][1] === 0 ? catalog[i][2] : 0,
          minimi: catalog[i][1] === 3 ? catalog[i][2] : 0,
        });
        group(
          "weapon",
          "Select weapon",
          catalog.map((x) => x[0]),
          (i) =>
            a.w === catalog[i][1] &&
            (a.w !== 0 || +!!a.sak === catalog[i][2]) &&
            (a.w !== 3 || +!!a.minimi === catalog[i][2]),
          (i) => {
            Object.assign(a, withWeapon(i));
            groups();
          },
          withWeapon,
        ).forEach((b, i) =>
          b.insertAdjacentHTML("afterbegin", weaponShape(withWeapon(i))),
        );
      }
    } else {
      const key = page === "arsenal" ? "skin" : category;
      const [, title, values] = [...opts, ...extra].find((x) => x[0] === key);
      const choices =
        key === "brake"
          ? ["Bare muzzle", ...values]
          : key === "mods"
            ? values.slice(1)
            : values;
      const apply = (i) => {
        const n = copy(a);
        if (key === "brake") {
          n.mods[0] = i !== 0;
          if (i) n.brake = i - 1;
        } else if (key === "mods") n.mods[i + 1] = !n.mods[i + 1];
        else n[key] = i;
        return n;
      };
      const equipped = (i) =>
        key === "mods"
          ? a.mods[i + 1]
          : key === "brake"
            ? (a.mods[0] ? 1 + (a.brake || 0) : 0) === i
            : (a[key] || 0) === i;
      const buttons = group(
        key,
        title,
        choices,
        equipped,
        (i) => {
          const next = apply(i);
          if (countParts(next) > 5 && countParts(next) >= countParts(a)) {
            candidate = null;
            compare();
            txt("notice7", "Five slots filled · remove an attachment");
            return;
          }
          view.fitAction = { key, slot: i + 1 };
          Object.assign(a, next);
          groups();
        },
        apply,
      );
      if (key === "skin")
        buttons.forEach((b, i) => {
          b.dataset.finish = i;
          b.title = grades[i];
        });
    }
  }
  panel.scrollTop = pos;
  compare();
}
function openBench(which) {
  if (mode !== "smith") {
    index = collection.active;
    title7 = collection.items[index].name;
    draft = dual(k);
    slot = 0;
  }
  if (page !== which || mode !== "smith") category = "weapon";
  page = which;
  menu(true);
  view.inspectOperator = page === "ops";
  film.select(view.inspectOperator ? map : 7, !view.inspectOperator);
  view.angle = 0;
  view.zoom = 1;
  for (const key of ["ops", "kits", "arm", "arsenal"])
    $(key).classList.toggle("on", key === page);
  $("groups").scrollTop = 0;
}
for (const key of ["ops", "kits", "arm", "arsenal"])
  click(key, () => openBench(key));
click("save", () => {
  k = dual(draft);
  collection.active = index;
  collection.items[index] = {
    name: title7.trim() || "Unit " + (index + 1),
    gear: copy(k),
  };
  try {
    localStorage.kits7 = JSON.stringify(collection);
  } catch {
    txt("notice7", "Storage unavailable");
    return;
  }
  save();
  menu();
});
click("test7", () =>
  begin(map, dual(draft), null, 0, [], { mode: "range", duration: 300 }),
);
const preview = previewControls(view, $, click);
click("rulesBtn", () => {
  $("battle").close();
  const fields = [
    ["maxHP", "Health per life", [100, 125, 150]],
    ["regen", "Recovery · HP per second", [0, 8, 16, 25]],
    ["regenDelay", "Recovery delay · seconds", [2, 4, 6, 8]],
    ["duration", "Duration · seconds", [60, 180, 300, 600]],
    ["limit", "Score limit · 0 = default", [0, 10, 20, 30, 60]],
    ["size", "Team size", [1, 2, 3, 4, 5, 6]],
    ["bots", "FFA bots", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  ];
  dialog(
    "Match rules",
    fields
      .map(
        ([key, name, list]) =>
          '<label class="rule">' +
          name +
          '<select id="setting' +
          key +
          '">' +
          list.map((i) => "<option>" + i + "</option>").join("") +
          "</select></label>",
      )
      .join("") + '<button class="gold" id="useRules">Apply</button>',
  );
  fields.forEach(
    ([key], i) =>
      ($("setting" + key).value =
        settings[key] ?? [125, 16, 4, 300, 0, 6, 5][i]),
  );
  click("useRules", () => {
    for (const [key] of fields) settings[key] = +$("setting" + key).value;
    setup();
    show("modal", false);
  });
});
function menu(smith = false) {
  preview.cancel();
  $("home").classList.toggle("workshop", smith);
  $("deploy").querySelector("strong").textContent = smith
    ? "‹ Lobby"
    : "Tacticals";
  mode = smith ? "smith" : "lobby";
  show("smith", smith);
  show("lobby", !smith);
  show("kitTag", !smith);
  show("home", true);
  show("hud", false);
  show("modal", false);
  show("sparks", !smith);
  $("deploy").classList.toggle("on", !smith);
  $("arm").classList.toggle("on", smith);
  view.inspectOperator = false;
  if (smith) groups();
  else {
    choose(map);
    view.angle = 0;
    view.zoom = 1;
    candidate = null;
    for (const key of ["ops", "kits", "arm", "arsenal"])
      $(key).classList.remove("on");
  }
}

click("kitTag", () => openBench("kits"));
click("deploy", () => menu());

const controls = [
  ["Move / tactical sprint", "WASD / Shift"],
  ["Jump / stand", "Space"],
  ["Crouch / sprint slide", "C"],
  ["Prone", "Z / Hold C"],
  ["Fire + auto ADS", "Left mouse"],
  ["Toggle ADS", "Right mouse"],
  ["Reload / cycle gun", "R / Q"],
  ["Melee", "F or V"],
  ["Cook / release to throw", "G"],
  ["Recon UAV", "3 kills • Auto"],
  ["Airstrike / drone", "4 / 5"],
  ["Inspect weapon", "I"],
  ["Scoreboard / mic", "Tab / M"],
  ["Pause / menu", "Esc or P"],
];
const table = (rows) =>
  rows
    .map(
      ([a, b]) =>
        '<div class="keyrow"><span>' +
        a +
        "</span><span>" +
        b +
        "</span></div>",
    )
    .join("");
buttonIcon($("help"), "help", "Controls");
buttonIcon($("pause"), "pause", "Pause");
click("help", () => {
  dialog(
    "Field manual",
    '<button class="gold" id="editHud">Customize HUD</button>' +
      (touch
        ? '<div class="legend">' +
          actionsList
            .map(
              ([name, key]) => "<span>" + glyph("t" + key) + name + "</span>",
            )
            .join("") +
          "</div>"
        : table(controls)) +
      "<p>Aim at the strike location before pressing 4 or 5. Earn these at 5 and 7 consecutive eliminations. Hold the three rounds at the upper left to fire from the hip. Tap ADS once to aim and again to release. The right Fire button still aims automatically. A completed slide returns you to standing. Drag Fire, ADS or the open screen to aim. Push the stick fully forward to sprint.</p><p>Drag the lobby or equipment preview to rotate. Pinch or scroll to zoom. Double-tap to reset the view.</p><p><a style='color:var(--y)' href='https://github.com/Soham-Banerjee-web/tacticals/blob/main/CREDITS.md' target='_blank' rel='noopener'>Model credits</a></p>",
  );
  click("editHud", customize);
});
function reset() {
  clearTouches();
  pressed = {};
  edge = {};
  stick = { x: 0, y: 0 };
  angleX = angleY = 0;
  mouse = false;
  remote = [];
  $("stick").firstChild.style.transform = "";
}
function lock() {
  if (!touch && mode === "play" && !paused && !document.pointerLockElement) {
    try {
      lockAt = performance.now();
      firstMouse = true;
      $("screen")
        .requestPointerLock()
        ?.catch(() => {});
    } catch {}
  }
}
function clearParty() {
  view.setParty(null);
  $("modal").classList.remove("party7");
}
function closeRoom() {
  clearParty();
  if (room) {
    const gone = room;
    room = null;
    gone.send({ type: "leave" });
    gone.close();
  }
}
import { Replay } from "./replay.js";
const replay = new Replay();
function skipReplay() {
  replay.skip();
  $("hud").classList.remove("watching");
  show("replay", false);
}
click("skipReplay", skipReplay);
function playFrame(dt) {
  const frame = replay.next(sim, dt);
  if (!frame) {
    if (!$("replay").hidden) skipReplay();
    view.play(sim, id, now, dt, !!room && !room.host);
    hud(dt);
    return;
  }
  const { state, id: enemy, why } = frame;
  const actor = state.players[enemy],
    g = actor.k;
  if ($("replay").hidden) {
    $("hud").classList.add("watching");
    show("replay", true);
    view.handMotion = null;
    view.shots = [];
  }
  const parts = [
    ["Iron sights", "Mini dot", "PSO", "Bullseye"][g.optic],
    ...[
      ["Ported", "Compact", "Suppressor"][g.brake || 0],
      "Foregrip",
      "Extended",
      "Quickdraw",
    ].filter((_, i) => g.mods[i]),
    ...extra
      .filter(([key]) => g[key])
      .map(([key, label, list]) => list[g[key]]),
  ];
  txt("killer", actor.name + "   /   " + weaponLabel(g) + "   ·   " + why);
  txt("rig8", parts.join("  ·  "));
  txt("time8", "Redeploy  " + Math.ceil(Math.max(0, sim.players[id].respawn)));
  for (const e of state.events)
    if (["shot", "hit", "death", "boom"].includes(e.type)) {
      view.event(e, state, enemy);
      if (e.type === "shot" || e.type === "boom") combatAudio(e, state, enemy);
    }
  view.play(state, enemy, state.t, dt);
  $("cross").classList.toggle("aim", actor.ads > 0.6);
}
function leave() {
  radio.stop();
  skipReplay();
  if (layout.editing) layout.close();
  closeRoom();
  mode = "lobby";
  setAim(false);
  sim = null;
  paused = false;
  reset();
  document.exitPointerLock?.();
  view.load(map, true);
  menu();
}
let deployment = 0,
  rangeBuild;
function begin(n, hostKit, guestKit, who = 0, names = [], rules = settings) {
  $("skipLoad").click();
  preview.cancel();
  film.select(null);
  clearParty();
  setAim(false);
  skipReplay();
  id = who;
  sim = new Match(n, hostKit, guestKit, rules);
  sim.players.forEach((p, i) => {
    if (names[i]) p.name = names[i];
  });
  rangeBuild = sim.range ? copy(hostKit) : null;
  deployment = 0;
  show("intro7", false);
  reset();
  events = [];
  feed = [];
  clearEffects();
  net = acc = flash = hurt = msgTime = hudTime = 0;
  view.load(n, true);
  view.kickVelocity = view.kick = view.shake = 0;
  view.cycle = 1;
  view.handMotion = null;
  mode = "play";
  paused = false;
  show("modal", false);
  show("home", false);
  show("hud", true);
  show("touch", touch);
  show("voiceFlag", !!room);
  show("comms", !!room);
  show("listen", !!room);
  show("inspectGun", touch);
  if (room)
    room.voice = new RoomVoice(
      id,
      sim.players.filter((p) => !p.bot).length,
      signal,
      refreshBoard,
      room.peer.options?.config,
    );
  hud(0);
  layout.apply();
  refreshBoard();

  txt("banner", "");
  txt("message", "");
  txt("feed", "");
  frameBudget.reset();
  nextFrame=0;
  last = performance.now() / 1000;
  lock();
}
function deploy() {
  begin(map, k);
  if (sim.range) return;
  deployment = last + 3;
  const intro = $("intro7");
  intro.replaceChildren();
  intro.style.setProperty("--ready", 0);
  intro.style.setProperty("--dim", 0);
  for (const label of [
    sim.mode
      ? sim.mode.toUpperCase()
      : sim.teams
        ? "TEAM DEATHMATCH"
        : "FREE-FOR-ALL",
    maps[map],
    weaponLabel(k) + "   /   " + weaponLabel(k.second),
    ...[0, 1].slice(0, sim.teams ? 2 : 1).map((side) =>
      sim.players
        .filter((p) => !sim.teams || p.team === side)
        .map((p) => p.name)
        .join("   ·   "),
    ),
    "3",
  ]) {
    const item = document.createElement(
      label === maps[map] ? "strong" : "span",
    );
    item.textContent = label;
    intro.append(item);
  }
  show("intro7", true);
}
click("solo", () =>
  playType === "bot"
    ? deploy()
    : $(playType === "room" ? "friends" : "openPlay").click(),
);
function resume() {
  show("modal", false);
  paused = false;
  lock();
}
function customize() {
  const fromPlay = mode === "play";
  show("modal", false);
  layout.edit(() => {
    if (fromPlay && mode === "play") {
      paused = false;
      pause();
    }
  });
}
function signal(slot, data) {
  if (!room?.alive || !sim.players[slot] || sim.players[slot].offline) return;
  if (room.host)
    room.members
      .find((a) => a.slot === slot)
      ?.send({ type: "voice", from: 0, data });
  else room.send({ type: "voice", to: slot, data });
}
for (const [name, label] of [
  ["comms", "Microphone"],
  ["listen", "Mute room"],
  ["inspectGun", "Inspect weapon"],
])
  buttonIcon($(name), name, label);
$("comms").onclick = () => room?.voice?.toggle();
$("listen").onclick = () => {
  const v = room?.voice;
  if (!v) return;
  v.silent = !v.silent;
  for (const [i, l] of v.receives)
    if (l.audio) l.audio.muted = v.silent || v.muted.has(i);
  refreshBoard();
};
$("inspectGun").onclick = () => (view.inspect = view.inspect ? 0 : 2.4);
function refreshBoard() {
  const voice = room?.voice;
  if (!sim || mode !== "play") return;
  if (voice) {
    $("listen").setAttribute("aria-pressed", !!voice.silent);
    $("comms").setAttribute("aria-pressed", !!voice.stream);
    txt("voiceFlag", voice.stream ? "MIC LIVE • M TO STOP" : voice.message);
    if ($("mic")) {
      txt(
        "mic",
        voice.stream
          ? "Turn mic off"
          : voice.pending
            ? "Cancel mic"
            : "Enable mic",
      );
      $("mic").classList.toggle("active", !!voice.stream);
      txt("voiceState", voice.message);
      show("enableAudio", voice.message.includes("Enable audio"));
    }
  }
  if (!$("players") || $("modal").hidden) return;
  for (const p of sim.players) {
    const row = $("row" + p.id);
    if (!row) continue;
    row.children[1].textContent = p.kills + " / " + p.deaths;
    const b = row.querySelector("button");
    if (!b || !voice) continue;
    b.disabled = !!p.offline;
    const muted = voice.muted.has(p.id);
    b.classList.toggle("silenced", muted);
    b.textContent = p.offline
      ? "Left"
      : muted
        ? "Unmute teammate"
        : "Mute teammate";
    b.setAttribute("aria-pressed", String(muted));
    b.setAttribute("aria-label", b.textContent + " " + p.name);
  }
}
function board() {
  if (!sim || mode !== "play" || layout.editing) return;
  if ($("players") && !$("modal").hidden) {
    resume();
    return;
  }
  paused = true;
  radio.stop();
  reset();
  const v = room?.voice;
  dialog(
    "Scoreboard",
    '<button class="gold" id="backGame">Resume</button>' +
      (v
        ? '<div id="voiceControls"><button id="mic"></button><button id="enableAudio" hidden>Enable audio</button><span id="voiceState"></span></div><div class="scoreHint">Mic audio goes to everyone in this room. Mute affects only what you hear.</div>'
        : "") +
      '<div class="small">Operator &nbsp; / &nbsp; Kills &nbsp; / &nbsp; Deaths</div><div id="players"></div>',
    resume,
  );
  for (const p of [...sim.players].sort(
    (a, b) => b.kills - a.kills || a.deaths - b.deaths,
  )) {
    const row = document.createElement("div");
    row.id = "row" + p.id;
    row.className = "player" + (id === p.id ? " self" : "");
    row.append(document.createElement("span"), document.createElement("span"));
    row.firstChild.textContent =
      (sim.teams ? (p.team ? "Red • " : "Blue • ") : "") + p.name;
    if (v && id !== p.id) {
      const b = document.createElement("button");
      b.className = "muter";
      b.onclick = () => v.mute(p.id);
      row.append(b);
    }
    $("players").append(row);
  }
  if (v) {
    click("mic", () => v.toggle());
    click("enableAudio", () => v.resume());
  }
  click("backGame", resume);
  refreshBoard();
}
click("score", board);

function pause() {
  if (!sim || mode !== "play" || paused) return;
  paused = true;
  radio.stop();
  reset();
  dialog(
    room ? "Match live" : "Paused",
    '<button class="gold" id="resume">Resume</button><button id="boardOpen">Scoreboard</button><button id="editHud">Customize HUD</button><button class="alt" id="quit">Leave match</button>' +
      table(controls.slice(0, 9)),
    resume,
  );
  click("resume", resume);
  click("editHud", customize);
  click("boardOpen", board);
  click("quit", leave);
}
click("pause", pause);
function end() {
  radio.end(sim, id);
  skipReplay();
  if (layout.editing) layout.close();
  room?.voice?.close();
  clearTouches();
  mode = "done";
  paused = false;
  let rank = [...sim.players].sort(
    (a, b) => b.kills - a.kills || a.deaths - b.deaths,
  );
  let solo = !room;
  const me = sim.players[id],
    xp = sim.range ? 0 : me.kills * 100 + me.assists * 40 + 50;
  if (!sim.range) {
    career.xp += xp;
    career.history.unshift({
      map: sim.m.id,
      kills: me.kills,
      deaths: me.deaths,
    });
    career.history.length = Math.min(50, career.history.length);
    for (const [name, total] of Object.entries(me.byWeapon || {}))
      career.mastery[name] = (career.mastery[name] || 0) + total;
    try {
      localStorage.career7 = JSON.stringify(career);
    } catch {}
    profile();
  }
  const report =
    "<p>" +
    Math.round(sim.t) +
    " s · " +
    Math.round(me.dealt) +
    " damage · " +
    me.assists +
    " assists · " +
    Math.round((100 * me.hits) / Math.max(1, me.shots)) +
    "% accuracy · +" +
    xp +
    " XP</p>";

  if (room) {
    let completed = room;
    room = null;
    setTimeout(() => completed.close(), 550);
  }
  dialog(
    sim.teams
      ? sim.score[0] === sim.score[1]
        ? "Draw"
        : sim.score[me.team] > sim.score[1 - me.team]
          ? "Victory"
          : "Defeat"
      : rank[0].kills === rank[1].kills && rank[0].deaths === rank[1].deaths
        ? "Draw"
        : rank[0].id === id
          ? "Victory"
          : "Match over",
    table([
      [
        sim.teams
          ? "Blue " + sim.score[0] + "  /  Red " + sim.score[1]
          : "Operator",
        "Kills / Deaths",
      ],
      ...rank.map((a) => [
        (sim.teams ? (a.team ? "Red · " : "Blue · ") : "") +
          a.name +
          (a.offline ? " (left)" : ""),
        a.kills + " / " + a.deaths,
      ]),
    ]) +
      report +
      '<button class="alt" id="modify7">Change loadout</button>' +
      (solo ? '<button class="gold" id="again">Play again</button>' : "") +
      '<button class="alt" id="lobbyBtn">Return to lobby</button>',
    leave,
  );
  click("modify7", () => {
    leave();
    openBench("kits");
  });
  click("lobbyBtn", leave);
  if (solo)
    click("again", () =>
      rangeBuild
        ? begin(map, rangeBuild, null, 0, [], { mode: "range", duration: 300 })
        : deploy(),
    );
}
function fail(reason) {
  if (mode === "done") return;
  leave();
  dialog(
    "Room closed",
    '<p id="reason"></p><button class="gold" id="ok">Return to lobby</button>',
  );
  txt("reason", reason);
  click("ok", () => show("modal", false));
}
import {cleanKit,snapshotFields,packPlayer} from "./authority-protocol.js";
import {DedicatedClient,validEndpoint} from "./dedicated-client.js";
import {
  OPEN_LIMIT,
  PublicSearch,
  publicRules,
  validPublicState,
} from "./public-play.js";

// All quick matches share a single discoverable lobby independent of the private
// invitation namespace. Each participant explicitly opts in with a callsign.
function applySnapshot(msg, publicGame=false) {
  if (!sim || mode !== "play" || !Array.isArray(msg.players) || msg.players.length!==sim.players.length || !Array.isArray(msg.events)) return;
      if (
        (publicGame && !validPublicState(msg)) ||
        !msg.players.every(
          (row) =>
            Array.isArray(row) && row.length === 1 + snapshotFields.length,
        )
      )
        return;
      msg.players.forEach((row, i) => {
        const p = sim.players[i];
        if (!p.slots) p.k.w = [0, 1, 2, 3].includes(row[0]) ? row[0] : 0;
        snapshotFields.forEach((f, j) => (p[f] = Number(row[j + 1]) || 0));
        p.vault = clamp(Number(msg.vaults?.[i]) || 0, 0, 255) / 255;
        if (msg.over) {
          p.byWeapon = {};
          for (const gun of [...weapons.map((w) => w.name), "M249", "SAK-21"]) {
            const total = msg.mastery?.[i]?.[gun];
            if (Number.isSafeInteger(total) && total > 0 && total <= p.kills)
              p.byWeapon[gun] = total;
          }
        }
        activate(p, p.slot);
        if (p.offline && room.voice?.slots.has(i)) room.voice.remove(i,!!room.dedicated);
      });
      Object.assign(sim, {
        score: msg.score || sim.score,
        sites: Array.isArray(msg.sites) ? msg.sites.slice(0, 3) : sim.sites,
        t: msg.t,
        bombs: msg.bombs,
        strikes: msg.strikes,
        over: msg.over,
      });
      replay.record(sim, id, msg.events);
      for (let e of msg.events) feedback(e);
      if (sim.over) end();
}
function connectDedicated(endpoint,name) {
  if(!validEndpoint(endpoint)) { txt("serverStatus","Use a secure wss:// endpoint (ws://localhost for local testing)."); return; }
  dialog("Dedicated match", '<p id="wait" role="status">Connecting…</p><button id="cancel" class="alt">Leave</button>',()=>{closeRoom();show("modal",false);});
  click("cancel",()=>{closeRoom();show("modal",false);});
  room=new DedicatedClient(endpoint,{type:"join",name,map,k},msg=>{
    if(msg.type==="start" && mode!=="play" && maps[msg.map] && msg.map>=3 && Number.isInteger(msg.slot) && msg.slot>=0 && msg.slot<=msg.guests?.length) {
      room.lock(); begin(msg.map,cleanKit(msg.k),msg.guests.map(cleanKit),msg.slot,msg.names.map(n=>cleanName(n,"GUEST")),msg.rules);
    } else if(msg.type==="state") applySnapshot(msg);
    else if(msg.type==="voice") room?.voice?.receive(msg.from,msg.data);
    else if(msg.type==="voiceLeft") room?.voice?.remove(msg.slot,true);
    else if(msg.type==="voiceReady") room?.voice?.add(msg.slot);
    else if(msg.type==="voiceRoster") for(const i of msg.slots) room?.voice?.add(i);
  },fail,status=>{
    if($("wait") && mode!=="play") txt("wait",status);
    if(mode==="play") {txt("message",status);msgTime=3;}
  });
}
function configureOpen() {
  if (room || mode !== "lobby") return;
  dialog(
    "Open to All",
    "<p>6v6 Team Deathmatch · Host’s map · 5 minutes</p>" +
      "<p>Play with anyone. The countdown starts with two players. Bots fill empty seats.</p>" +
      '<label for="callsign">Public callsign</label><input id="callsign" maxlength="14" autocomplete="off" placeholder="Random callsign">' +
      "<p>Peer-to-peer game. Your mic starts off. If enabled, everyone in the match can hear you.</p>" +
      '<button class="gold" id="findOpen">Find match</button>' +
      '<label for="serverEndpoint">Optional dedicated server</label><input id="serverEndpoint" type="url" placeholder="wss://your-server.example"><p id="serverStatus" role="status">Requires a separately hosted match server.</p><button class="alt" id="findDedicated">Connect dedicated server</button>',
  );
  click("findOpen", () => {
    if (room) return;
    const name = cleanName($("callsign").value, "OP-" + code4());
    const queue = new PublicSearch(
      (host, search) => connect(host, null, name, OPEN_LIMIT, search),
      (status) => txt("wait", status),
      fail,
    );
    queue.seek();
  });
  $("serverEndpoint").value=new URLSearchParams(location.search).get("server")||"";
  click("findDedicated",()=>{if(!room) connectDedicated($("serverEndpoint").value.trim(),cleanName($("callsign").value,"OP-"+code4()));});
  $("callsign").onkeydown = (e) => {
    if (e.key === "Enter") $("findOpen").click();
  };
}
$("openPlay")?.addEventListener("click", configureOpen);

function connect(host, code, name, limit = 4, queue = null) {
  const stop = () => {
    queue?.stop();
    closeRoom();
    show("modal", false);
  };
  dialog(
    queue ? "Open to All" : host ? "Friend room" : "Join room",
    queue
      ? '<p id="wait" role="status">Finding a public match…</p><div class="row" id="occupancy"></div><div id="roster"></div><button class="alt" id="cancel">Cancel search</button>'
      : '<p id="wait">Connecting to room service…</p><div id="code"></div><div class="row" id="occupancy"></div><div id="roster"></div>' +
          '<div class="options"><button id="copyCode">Copy code</button><button id="copyLink">Invite link</button><button id="ready7">Unready</button></div><input id="link7" readonly hidden aria-label="Room invite">' +
          (host
            ? '<label class="rule">Rules<select id="partyMode"><option value="ffa">Free-for-all</option><option value="team">Team deathmatch</option><option value="hardpoint">Hardpoint</option><option value="domination">Domination</option></select></label><label class="rule">Fill seats with bots<input id="botFill" type="checkbox"></label>'
            : "") +
          (host
            ? '<button id="launch" class="gold" disabled>Start match</button>'
            : "") +
          '<button class="alt" id="cancel">Leave room</button>',
    stop,
  );
  click("cancel", stop);
  if (!window.RTCPeerConnection) {
    queue?.stop();
    fail("WebRTC is unavailable in this browser.");
    return;
  }
  $("modal").classList.add("party7");
  let ready = true,
    teamMode = !!queue,
    botFill = !!queue;
  if (!queue) {
    const link = new URL(location.href);
    link.searchParams.set("room", code);
    for (const [key, value] of [
      ["copyCode", code],
      ["copyLink", link.href],
    ])
      click(key, async () => {
        const out = $("link7");
        out.hidden = false;
        out.value = value;
        out.select();
        try {
          await navigator.clipboard.writeText(value);
        } catch {}
      });
    click("ready7", () => {
      ready = !ready;
      txt("ready7", ready ? "Unready" : "Ready");
      if (host) sync();
      else room.send({ type: "ready", ready });
    });
    if (host) {
      $("partyMode").onchange = () => {
        teamMode = $("partyMode").value !== "ffa";
        sync();
      };
      $("botFill").onchange = () => {
        botFill = $("botFill").checked;
        sync();
      };
    }
  }
  function showList(
    list,
    cap,
    n,
    seats = [],
    party = false,
    fill = false,
    rule = "",
  ) {
    view.setParty(seats.map((v) => cleanKit(v.k)));

    if (!queue) txt("code", code);
    txt(
      "occupancy",
      list.length +
        " / " +
        cap +
        " PLAYERS   ·   " +
        maps[n] +
        (["hardpoint", "domination"].includes(rule)
          ? " · " + rule.toUpperCase()
          : party
            ? " · Teams"
            : " · FFA") +
        (fill ? " + bots" : ""),
    );
    if (!queue)
      txt(
        "wait",
        host
          ? "Share the code. Start with at least two players."
          : "Waiting for the host to start.",
      );
    $("roster").replaceChildren();
    list.forEach((v, i) => {
      let line = document.createElement("div");
      line.textContent = (i ? String(i + 1).padStart(2, "0") : "★") + "  " + v;
      const info = seats[i];
      if (info) {
        const load = cleanKit(info.k);
        line.textContent +=
          "  ·  " +
          operators[load.operator] +
          " / " +
          weaponLabel(load) +
          "  ·  " +
          (info.ready ? "Ready" : "Waiting") +
          "  " +
          (info.transport === "rtc"
            ? "P2P"
            : info.transport === "relay"
              ? "Relay"
              : "");
        if (party) {
          const side = info.team ? "Red" : "Blue";
          if (host && i && !queue) {
            const b = document.createElement("button");
            b.textContent = side + " ⇄";
            b.onclick = () => {
              room.members[i - 1].team = 1 - info.team;
              sync();
            };
            line.append(b);
          } else line.textContent += " · " + side;
        }
      }
      $("roster").append(line);
    });
    if (host && !queue) {
      const reds = seats.filter((a) => a.team).length;
      const invalid =
        party &&
        ((!reds && (!fill || cap === list.length)) ||
          reds > 6 ||
          list.length - reds > 6);
      $("launch").disabled =
        list.length < 2 || invalid || seats.some((a) => !a.ready);
      if (invalid && list.length > 1)
        txt(
          "wait",
          "Assign an opponent or leave a free seat for bots. Six players per side maximum.",
        );
    }
  }
  function sync() {
    const names = [name, ...room.members.map((a) => a.name)];
    const seats = [
      { k, ready, team: 0 },
      ...room.members.map((a, i) => ({
        k: a.k,
        ready: a.ready !== false,
        team: a.team ?? (i + 1) % 2,
        transport: a.transport,
      })),
    ];
    const rule = queue ? "team" : $("partyMode").value;
    showList(names, limit, map, seats, teamMode, botFill, rule);
    const remaining = queue?.roster(names.length, start);
    room.send({
      type: "seats",
      rule,
      remaining,
      names,
      limit,
      map,
      seats,
      party: teamMode,
      fill: botFill,
    });
  }
  function start() {
    const peers = room.members;
    if (!peers.length || room.started || (!queue && $("launch").disabled))
      return;
    const rules = queue
      ? publicRules(peers.length + 1)
      : {
          mode: $("partyMode").value,
          regen: settings.regen,
          regenDelay: settings.regenDelay,
          party: teamMode,
          fill: botFill ? limit : 0,
          sides: [0, ...peers.map((a, i) => a.team ?? (i + 1) % 2)],
          difficulty: settings.difficulty,
          maxHP: settings.maxHP,
          duration: settings.duration,
          limit: settings.limit,
        };
    queue?.stop();
    room.lock();
    const guests = peers.map((a) => a.k),
      names = [name, ...peers.map((a) => a.name)];
    peers.forEach((a, i) => {
      a.slot = i + 1;
      a.send({ type: "start", map, k, guests, names, rules, slot: a.slot });
    });
    begin(map, k, guests, 0, names, rules);
  }
  if (host && !queue) click("launch", start);
  function departure(a) {
    if (!room) return;
    if (!room.started) {
      sync();
      return;
    }
    if (!sim || mode !== "play") return;
    const p = sim.players[a.slot];
    if (p) {
      p.offline = true;
      room.voice?.remove(a.slot);
      room.send({ type: "voiceLeft", slot: a.slot });
      p.hp = 0;
      p.cook = 0;
      remote[a.slot] = {};
      feed.unshift({ t: now + 5, line: p.name + " disconnected" });
    }
    if (!room.members.length) fail("All guests disconnected.");
  }
  const receive = (msg, a) => {
    if (msg.type === "voiceLeft" && !host) {
      room?.voice?.remove(msg.slot);
      return;
    }
    if (msg.type === "voice") {
      if (!room?.voice || mode !== "play") return;
      if (host) {
        if (
          !a.joined ||
          !a.slot ||
          !Number.isInteger(msg.to) ||
          msg.to === a.slot
        )
          return;
        if (msg.to === 0) room.voice.receive(a.slot, msg.data);
        else
          room.members
            .find((b) => b.slot === msg.to)
            ?.send({ type: "voice", from: a.slot, data: msg.data });
      } else room.voice.receive(msg.from, msg.data);
      return;
    }
    if (host) {
      if (!queue && msg.type === "ready" && !room.started) {
        a.ready = !!msg.ready;
        sync();
        return;
      }
      if (msg.type === "join") {
        a.k = cleanKit(msg.k);
        let base = cleanName(msg.name, "GUEST"),
          nick = base,
          j = 2;
        while (
          nick === name ||
          room.members.some((b) => b !== a && b.name === nick)
        )
          nick = base.slice(0, 10) + "-" + j++;
        a.name = nick;
        sync();
      } else if (msg.type === "input" && mode === "play" && a.slot) {
        let u = msg.u || {},
          input = (remote[a.slot] ??= {});
        for (let f of ["f", "r"]) input[f] = clamp(Number(u[f]) || 0, -1, 1);
        for (let f of ["run", "hold", "fire", "hip", "aim", "low"])
          input[f] = !!u[f];
        for (let f of oneShots) if (u[f]) input[f] = true;
        const p = sim.players[a.slot];
        p.yaw += clamp(+msg.x || 0, -4, 4);
        p.pitch = clamp(p.pitch + clamp(+msg.y || 0, -3, 3), -1.48, 1.48);
      }
      return;
    }
    if (
      msg.type === "seats" &&
      mode !== "play" &&
      Array.isArray(msg.names) &&
      capacity(msg.limit)
    ) {
      if (queue) {
        if (
          msg.names.length < 2 ||
          msg.names.length > OPEN_LIMIT ||
          !Array.isArray(msg.seats) ||
          msg.seats.length !== msg.names.length ||
          !msg.seats.every((v) => v?.k) ||
          !Number.isInteger(msg.map) ||
          msg.map < 3 ||
          !maps[msg.map]
        )
          return;
        queue.roster(msg.names.length, null, msg.remaining);
      }
      showList(
        msg.names.slice(0, 12).map((n) => cleanName(n, "GUEST")),
        msg.limit,
        msg.map,
        Array.isArray(msg.seats) ? msg.seats.slice(0, 12) : [],
        !!msg.party,
        !!msg.fill,
        msg.rule,
      );
    } else if (
      msg.type === "start" &&
      mode !== "play" &&
      Number.isInteger(msg.map) &&
      msg.map >= 3 &&
      !!maps[msg.map] &&
      Array.isArray(msg.guests) &&
      msg.guests.length <= 11 &&
      Number.isInteger(msg.slot) &&
      msg.slot > 0 &&
      msg.slot <= msg.guests.length &&
      Array.isArray(msg.names)
    ) {
      if (queue && msg.names.length !== msg.guests.length + 1) return;
      queue?.stop();
      room.lock();
      begin(
        msg.map,
        cleanKit(msg.k),
        msg.guests.map(cleanKit),
        msg.slot,
        msg.names.map((n) => cleanName(n, "GUEST")),
        queue
          ? publicRules(msg.guests.length + 1)
          : {
              mode: msg.rules?.mode,
              regen: msg.rules?.regen,
              regenDelay: msg.rules?.regenDelay,
              party: msg.rules?.party === true,
              fill: capacity(msg.rules?.fill) ? +msg.rules.fill : 0,
              sides: msg.rules?.sides,
              maxHP: msg.rules?.maxHP,
              duration: msg.rules?.duration,
              limit: msg.rules?.limit,
              difficulty: msg.rules?.difficulty,
            },
      );
    } else if (
      sim &&
      mode === "play" &&
      msg.type === "state" &&
      Array.isArray(msg.players) &&
      msg.players.length === sim.players.length
    ) {
      applySnapshot(msg, !!queue);
    }
  };
  try {
    room = new Room(
      host,
      code,
      () => {
        if (!host) room.send({ type: "join", k, name });
      },
      receive,
      (reason, type) => {
        if (!queue || !queue.running || room?.started) return fail(reason);
        room = null;
        view.setParty(null);
        txt("occupancy", "");
        $("roster").replaceChildren();
        queue.lost(type);
      },
      () => {
        if (host) sync();
        else txt("wait", "Waiting for the host…");
      },
      limit,
      departure,
      !!queue,
    );
  } catch {
    queue?.stop();
    fail("The room service is unavailable.");
  }
}
function configureRoom(host) {
  const label = host
    ? "Room capacity · 2–12 including you"
    : "Four-letter room code";
  dialog(
    host ? "Create room" : "Join room",
    '<label for="callsign">Callsign</label><input id="callsign" maxlength="14" placeholder="' +
      (host ? "Host" : "Guest") +
      '" autocomplete="off"><label for="entry">' +
      label +
      "</label>" +
      (host
        ? '<select id="entry" aria-label="Room capacity">' +
          Array.from(
            { length: 11 },
            (_, i) =>
              '<option value="' +
              (i + 2) +
              '"' +
              (i === 2 ? " selected" : "") +
              ">" +
              (i + 2) +
              " players</option>",
          ).join("") +
          "</select>"
        : '<input id="entry" maxlength="4" placeholder="ABCD" autocapitalize="characters" autocomplete="off">') +
      '<p id="hint">' +
      (host
        ? "Free-for-all on " + maps[map] + ". The host starts the match."
        : "Use the code from your friend.") +
      '</p><button class="gold" id="enter">' +
      (host ? "Create room" : "Connect") +
      "</button>",
  );
  $("entry").focus();
  click("enter", () => {
    const value = $("entry").value.trim().toUpperCase();
    if (
      host
        ? !/^[0-9]{1,2}$/.test(value) || !capacity(value)
        : !/^[A-Z]{4}$/.test(value)
    ) {
      txt(
        "hint",
        host ? "Enter a whole number from 2 to 12." : "Enter four letters A–Z.",
      );
      $("entry").focus();
      return;
    }
    connect(
      host,
      host ? code4() : value,
      cleanName($("callsign").value, host ? "HOST" : "GUEST"),
      host ? capacity(value) : 4,
    );
  });
  for (let id of ["entry", "callsign"])
    $(id).onkeydown = (e) => {
      if (e.key === "Enter") $("enter").click();
    };
}
click("host", () => configureRoom(true));
click("join", () => configureRoom(false));
click("friends", () => dialogFriends());
function dialogFriends() {
  dialog(
    "Private multiplayer",
    '<p>Share a four-letter invitation with up to eleven friends.</p><button class="gold" id="newParty">Host room</button><button class="alt" id="joinParty">Join room</button>',
  );
  click("newParty", () => configureRoom(true));
  click("joinParty", () => configureRoom(false));
}
const invite = new URLSearchParams(location.search).get("room");
if (/^[A-Z]{4}$/.test(invite || "")) {
  configureRoom(false);
  $("entry").value = invite;
}

window.addEventListener("pagehide", closeRoom);
document.addEventListener(
  "pointerdown",
  () => {
    if (room?.voice?.message.includes("Enable audio")) room.voice.resume();
  },
  true,
);
const oneShots = [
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
const actions = {
  Space: "jump",
  KeyZ: "prone",
  KeyC: "crouch",
  KeyQ: "swap",
  KeyR: "reload",
  KeyF: "melee",
  KeyV: "melee",
  KeyG: "pin",
  Digit4: "air",
  Digit5: "drone",
};
let aimLocked = false;
function setAim(value) {
  aimLocked = value;
  $("taim").setAttribute("aria-pressed", String(value));
  $("taim").classList.toggle("active", value);
}
function toggleAim() {
  if (mode === "play" && !paused && sim?.players[id]?.hp > 0)
    setAim(!aimLocked);
}
function key(code, down) {
  if (code === "aim") {
    if (down) toggleAim();
    return;
  }
  pressed[code] = down;
  if (code === "fire" && down) edge.tap = true;
  if (code === "hip" && down) edge.hipTap = true;
  if (down && actions[code]) edge[actions[code]] = true;
}
onkeydown = (e) => {
  if (document.querySelector("dialog[open]")) return;
  if (replay.clip && e.code === "Space") {
    skipReplay();
    return;
  }
  if (layout.editing) {
    if (e.code === "Escape") layout.close();
    return;
  }
  if (e.code === "F3" && mode === "play") {
    e.preventDefault();
    $("fps").hidden = !$("fps").hidden;
    return;
  }
  if (e.code === "Tab" && mode === "play") {
    e.preventDefault();
    if (!e.repeat) board();
    return;
  }
  if (e.code === "KeyI" && mode === "play" && !paused && !e.repeat) {
    view.inspect = view.inspect ? 0 : 2.4;
    return;
  }
  if (e.repeat) return;
  if (e.code === "KeyM" && mode === "play" && room?.voice) {
    room.voice.toggle();
    return;
  }
  if (e.code === "Escape" && document.pointerLockElement) {
    document.exitPointerLock();
    return;
  }
  if (e.code === "Escape" || (e.code === "KeyP" && mode === "play")) {
    if (!$("modal").hidden) dialogClose();
    else if (mode === "play") pause();
    else if (mode === "smith") menu();
    return;
  }
  if (mode === "play" && !paused) {
    e.preventDefault();
    key(e.code, true);
  }
};
onkeyup = (e) => key(e.code, false);
oncontextmenu = (e) => e.preventDefault();
let lockAt = 0,
  firstMouse = true;
document.onpointerlockchange = () => {
  if (document.pointerLockElement) lockAt = performance.now();
  if (!document.pointerLockElement && mode === "play" && !touch && !paused)
    pause();
};
window.onblur = () => {
  reset();
  if (mode === "play" && !room) pause();
};
function look(x, y) {
  if (!sim || paused || mode !== "play") return;
  const p = sim.players[id],
    s =
      0.00245 *
      layout.sensitivity(p.ads, p.k.optic) *
      (1 - p.ads * (p.k.optic === 2 ? 0.74 : p.k.optic === 3 ? 0.57 : 0.34));
  let factor = 1;
  if (touch && p.ads > 0 && view.config.assist) {
    const origin = eye(p);
    for (const q of sim.players) {
      if (q === p || q.hp <= 0 || sim.allies(p, q)) continue;
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, -dz) - p.yaw;
      const angle = Math.hypot(
        Math.atan2(Math.sin(yaw), Math.cos(yaw)),
        Math.atan2(q.y + 0.72 * q.h - origin.y, d) - p.pitch,
      );
      const cone = Math.min(0.14, 0.029 + 0.27 / Math.max(d, 1));
      if (angle < cone && clear(sim.m, origin, eye(q)))
        factor = Math.min(factor, 1 - 0.37 * p.ads * (1 - angle / cone));
    }
  }
  angleX += x * s * factor;
  angleY -= y * s * factor;
}
// Pointer capture keeps Fire active outside its circle. Each finger owns one
// role. A Fire drag takes priority over background look without stealing Move.
const touches = new Map();
let stickId = null,
  fireId = null,
  aimId = null,
  steeringId = null,
  sprinting = false;
const dragPriority = { hip: 1, look: 2, aim: 3, fire: 4 };
// A stationary fire finger must not block a separate look swipe. Keep
// the losing pointer's baseline current so a handoff never jumps.
function aimDrag(e, a) {
  const dx = e.clientX - a.x,
    dy = e.clientY - a.y;
  if (!dx && !dy) return;
  if (!a.dragging && a.role !== "look" && Math.hypot(dx, dy) < 2) return;
  a.dragging = true;
  a.x = e.clientX;
  a.y = e.clientY;
  const owner = touches.get(steeringId),
    now = performance.now();
  if (
    owner &&
    owner !== a &&
    now - owner.lastSwipe < 85 &&
    dragPriority[owner.role] > dragPriority[a.role]
  )
    return;
  steeringId = e.pointerId;
  a.lastSwipe = now;
  look(dx * 2.15, dy * 2.15);
}
function grab(e, role, el) {
  if (paused || mode !== "play" || layout.editing || touches.has(e.pointerId))
    return false;
  if (e.pointerType === "touch" && !touch) {
    touch = true;
    show("touch", true);
    document.exitPointerLock?.();
  }
  e.preventDefault();
  el.setPointerCapture(e.pointerId);
  if (el.tagName === "BUTTON") el.classList.add("held");
  touches.set(e.pointerId, { role, x: e.clientX, y: e.clientY, el });
  return true;
}
function release(e) {
  const n = e.pointerId,
    a = touches.get(n);
  if (!a) return false;
  touches.delete(n);
  a.el.classList.remove("held");
  if (steeringId === n) steeringId = null;
  if (e.type === "pointercancel") {
    if (a.role === "fire") edge.tap = false;
    if (a.role === "hip") edge.hipTap = false;
  }
  if (stickId === n) {
    stickId = null;
    stick = { x: 0, y: 0 };
    const stickEl = $("stick");
    sprinting = false;
    stickEl.classList.remove("moving", "sprinting");
    stickEl.firstChild.style.transform = "";
    if (a.origin) [stickEl.style.left, stickEl.style.top] = a.origin;
  }
  if (fireId === n) fireId = null;
  if (aimId === n) aimId = null;
  if (!["move", "look"].includes(a.role)) key(a.role, false);
  return true;
}
function clearTouches() {
  for (const [pointerId, a] of touches) {
    release({ pointerId });
    if (a.el.hasPointerCapture(pointerId))
      a.el.releasePointerCapture(pointerId);
  }
}
function steer(e) {
  const el = $("stick"),
    r = el.getBoundingClientRect();
  const x = e.clientX - (r.left + r.width / 2),
    y = e.clientY - (r.top + r.height / 2);
  const distance = Math.hypot(x, y),
    radius = r.width * 0.35;
  const deadZone = radius * 0.065;
  const magnitude = Math.min(
    1,
    Math.max(0, (distance - deadZone) / (radius - deadZone)),
  );
  const gain = distance > 0 ? magnitude / distance : 0;
  stick = { x: x * gain, y: -y * gain };
  // Hysteresis prevents the sprint pose from flickering at the threshold.
  sprinting = stick.y > (sprinting ? 0.77 : 0.87);
  el.classList.toggle("sprinting", sprinting);
  el.firstChild.style.transform =
    "translate(" + stick.x * 30 + "px," + -stick.y * 30 + "px)";
}
$("screen").onpointerdown = (e) => {
  if (mode !== "play" || paused) return;
  if (e.pointerType !== "mouse") {
    const el = $("stick"),
      box = el.getBoundingClientRect();
    const center = box.left + box.width / 2;
    if (
      stickId === null &&
      e.clientY > innerHeight * 0.36 &&
      Math.abs(center - e.clientX) < innerWidth * 0.175 &&
      grab(e, "move", el)
    ) {
      stickId = e.pointerId;
      touches.get(stickId).origin = [el.style.left, el.style.top];
      el.style.left = e.clientX + "px";
      el.style.top = e.clientY + "px";
      el.classList.add("moving");
      steer(e);
      return;
    }
    if (aimId === null && grab(e, "look", $("screen"))) aimId = e.pointerId;
    return;
  }
  if (!document.pointerLockElement) {
    lock();
    mouse = true;
  }
  if (e.button === 0) pressed.fire = edge.tap = true;
  if (e.button === 2) toggleAim();
};
document.addEventListener("pointermove", (e) => {
  const a = touches.get(e.pointerId);
  if (a) {
    if (e.pointerId === stickId) steer(e);
    else if (dragPriority[a.role]) aimDrag(e, a);
    return;
  }
  if (
    e.pointerType === "mouse" &&
    fireId === null &&
    !pressed.hip &&
    aimId === null &&
    (document.pointerLockElement || mouse)
  ) {
    const warp =
      (firstMouse || performance.now() - lockAt < 220) &&
      Math.hypot(e.movementX, e.movementY) > 90;
    firstMouse = false;
    if (!warp) look(e.movementX, e.movementY);
  }
});
function up(e) {
  if (release(e) || e.pointerType !== "mouse") return;
  mouse = false;
  if (e.button === 0 && fireId === null) pressed.fire = false;
}
document.addEventListener("pointerup", up);
document.addEventListener("pointercancel", up);
document.addEventListener("lostpointercapture", release);
for (const [label, code] of actionsList) {
  const b = document.createElement("button");
  b.id = "t" + code;
  buttonIcon(b, b.id, label);
  if (code === "aim")
    b.onclick = (e) => {
      if (e.detail === 0 && !e.pointerType) toggleAim();
    };
  b.onpointerdown = (e) => {
    if ([...touches.values()].some((a) => a.role === code) || !grab(e, code, b))
      return;
    if (code === "fire") fireId = e.pointerId;
    key(code, true);
  };
  $("touch").append(b);
}
$("stick").onpointerdown = (e) => {
  if (stickId === null && grab(e, "move", $("stick"))) {
    stickId = e.pointerId;
    $("stick").classList.add("moving");
    steer(e);
  }
};
const layout = layoutController();
// The address bar can resize the viewport mid-gesture. Keep all held
// inputs alive and restore the newly laid-out joystick after release.
addEventListener("resize", () => {
  const move = touches.get(stickId);
  if (!move?.origin) return;
  const style = $("stick").style;
  move.origin = [style.left, style.top];
  style.left = clamp(move.x, 0, innerWidth) + "px";
  style.top = clamp(move.y, 0, innerHeight) + "px";
});
view.controls = { ...layout, open: customize };
for (const group of [$("ammo"), $("bars")]) {
  group.onpointerdown = (e) => {
    const b = e.target.closest("button[data-action]");
    if (
      !b ||
      b.disabled ||
      mode !== "play" ||
      paused ||
      layout.editing ||
      replay.clip
    )
      return;
    e.preventDefault();
    edge[b.dataset.action] = true;
  };
}
let gyro = false;
$("gyroBtn").onclick = async () => {
  const b = $("gyroBtn");
  try {
    if (!window.DeviceMotionEvent || !isSecureContext) throw Error();
    if (
      !gyro &&
      DeviceMotionEvent.requestPermission &&
      (await DeviceMotionEvent.requestPermission()) !== "granted"
    )
      throw Error();
    gyro = !gyro;
    b.textContent = gyro ? "Disable gyro" : "Enable gyro";
  } catch {
    b.textContent = "Gyro unavailable";
  }
};
addEventListener("devicemotion", (e) => {
  if (!gyro || !e.rotationRate || layout.editing || paused || !sim) return;
  const { alpha, beta, gamma } = e.rotationRate,
    r = ((screen.orientation?.angle || 0) * Math.PI) / 180;
  const scale = layout.gyro() * Math.min(50, e.interval || 16) * 0.00712;
  look(
    -(alpha || 0) * scale,
    ((gamma || 0) * Math.sin(r) - (beta || 0) * Math.cos(r)) * scale,
  );
});
function input() {
  return {
    ...edge,
    r: stick.x + !!pressed.KeyD - !!pressed.KeyA,
    f: stick.y + !!pressed.KeyW - !!pressed.KeyS,
    run: pressed.ShiftLeft || pressed.ShiftRight || sprinting,
    fire: !!pressed.fire || !!edge.tap,
    hip: !!pressed.hip || !!edge.hipTap,
    aim: aimLocked && !paused,
    hold: !!pressed.KeyG,
    low: !!pressed.KeyC,
  };
}
function feedback(e) {
  radio.event(e, sim, id);
  let p = sim.players[e.id],
    self = e.id === id;
  if (!replay.clip) view.event(e, sim, id);
  if (e.type === "hit") {
    if (e.victim === id) {
      hurt = 0.82;
      alertHit(sim.players[id], p);
    }
    if (self && e.victim !== id) {
      flash = 0.16;
      alertHit(null, null, e.why === "head");
      msgTime = 0.58;
      txt("message", e.why + "   +" + e.amount);
      sound("hit");
    }
  } else if (e.type === "death") {
    if (e.victim === id) setAim(false);
    let q = sim.players[e.victim];
    feed.unshift({
      t: now + 4,
      line: p.name + "  /  " + e.why + "  /  " + q.name,
    });
    if (self && q !== p) {
      msgTime = 1.4;
      showMedal(e, sim, p);
      txt("message", "+100   " + q.name + " eliminated");
      sound("award", 0.72);
    }
  } else if ((e.type === "award" && self) || e.type === "inbound") {
    let b = $("banner");
    b.textContent = e.text || (e.drone ? "Drone" : "Airstrike") + " inbound";
    b.style.animation = "none";
    void b.offsetWidth;
    b.style.animation = "award 2.2s both";
    sound(e.type);
  } else if (!replay.clip) combatAudio(e, sim, id);
}
function compass(p, m) {
  const ctx = $("heading").getContext("2d"),
    a = ((((p.yaw * 180) / Math.PI) % 360) + 360) % 360;
  ctx.clearRect(0, 0, 900, 62);
  ctx.textAlign = "center";
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 4;
  const cardinal = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  for (let i = Math.floor(a / 5) * 5 - 70; i < a + 70; i += 5) {
    const x = 450 + (i - a) * 6.7,
      d = (i + 360) % 360;
    if (Math.abs(x - 450) < 38) continue;
    ctx.fillStyle = d % 15 ? "#fffa" : "#fff";
    ctx.fillRect(x, 3, 2, d % 15 ? 8 : 15);
    if (!(d % 15)) {
      ctx.font = d % 45 ? "23px UI" : "bold 28px UI";
      ctx.fillText(d % 45 ? d : cardinal[d / 45], x, 47);
    }
  }
  ctx.fillStyle = "#ffcb64";
  ctx.font = "bold 32px UI";
  ctx.fillText(String(Math.round(a) % 360).padStart(3, "0"), 450, 47);
  ctx.beginPath();
  ctx.moveTo(441, 2);
  ctx.lineTo(459, 2);
  ctx.lineTo(450, 14);
  ctx.fill();
  const zone =
    m.id === 3
      ? Math.abs(p.x) > 10
        ? p.x < 0
          ? "West Woods"
          : "East Woods"
        : Math.abs(p.z) < 12
          ? "Checkpoint"
          : "Access Road"
      : m.id === 4
        ? Math.abs(p.x) < 6
          ? "Main Street"
          : p.x * p.z < 0
            ? "Fuel Station"
            : "Motel"
        : null;
  if (sim.mode) {
    const sites = sim.sites.filter((a) => a.active);
    txt(
      "zone",
      sim.mode.toUpperCase() +
        (sim.mode === "hardpoint"
          ? " " + Math.ceil(30 - (sim.t % 30)) + "s"
          : "") +
        " · " +
        sites
          .map(
            (a) =>
              a.name +
              " " +
              (a.contested
                ? "CONTESTED"
                : a.owner === p.team
                  ? "HELD"
                  : a.owner === -1
                    ? Math.abs(a.progress) > 0.01
                      ? Math.floor(100 * Math.abs(a.progress)) + "%"
                      : "OPEN"
                    : "ENEMY") +
              " " +
              Math.round(dist(a, p)) +
              "m",
          )
          .join("   "),
    );
  } else txt("zone", maps[m.id] + (zone ? "  /  " + zone : ""));
  return zone || maps[m.id];
}
function hud(dt) {
  const p = sim.players[id],
    m = sim.m;
  const district = compass(p, m);
  flash = Math.max(0, flash - dt);
  hurt = Math.max(0, hurt - dt * 1.7);
  msgTime -= dt;
  $("mark").style.opacity = flash * 9;
  $("hurt").style.opacity = hurt;
  damageArc(p.yaw, hurt);
  $("cross").classList.toggle("aim", p.ads > 0.6);
  if (msgTime <= 0) txt("message", "");
  if ((hudTime -= dt) > 0) return;
  hudTime = 0.065;
  acoustics(sim.m, p);
  radio.update(sim, id, view.config.announcer && !paused);
  if (room && paused) refreshBoard();
  if (sim.teams && !touch) {
    const squad = $("squad");
    if (squad.childElementCount !== 5)
      squad.replaceChildren(
        ...Array.from({ length: 5 }, () => {
          const span = document.createElement("span");
          span.append(document.createTextNode(""), document.createElement("i"));
          return span;
        }),
      );
    let i = 0;
    for (const a of sim.players)
      if (sim.allies(p, a)) {
        const row = squad.children[i++];
        row.firstChild.nodeValue =
          a.name + "   " + (a.hp ? Math.round(dist(p, a)) + " m" : "×");
        row.style.setProperty("--hp", (100 * a.hp) / sim.maxHP + "%");
      }
  } else if ($("squad").childElementCount) $("squad").replaceChildren();
  const s = Math.max(0, Math.ceil(sim.duration - sim.t));
  instruments(sim, p, s);
  txt("dead", p.hp ? "" : "Redeploying in " + Math.ceil(p.respawn));
  $("progress").classList.toggle("loading", !!p.reload);
  $("progress").style.setProperty(
    "--percent",
    100 * (1 - p.reload / tuneWeapon(p.k).reload) + "%",
  );
  txt(
    "progress",
    p.blocked
      ? "Stance blocked"
      : p.reload
        ? "Reloading…"
        : p.cook
          ? p.k.gren
            ? "Release thermite"
            : "Fuse   " + Math.max(0, 3.5 - p.cook).toFixed(1) + " s"
          : !p.ammo && !p.stock
            ? "Q   Switch weapon"
            : "",
  );
  $("tKeyR").style.setProperty(
    "--arc",
    100 * (1 - p.reload / tuneWeapon(p.k).reload) + "%",
  );
  $("tKeyG").classList.toggle("active", p.cook > 0);
  $("tKeyG").style.setProperty(
    "--arc",
    Math.min(100, (100 * p.cook) / 3.5) + "%",
  );
  if (touch) {
    show("tDigit4", p.air);
    show("tDigit5", p.drone);
    buttonIcon(
      $("tKeyG"),
      p.k.gren ? "heat" : "tKeyG",
      p.k.gren ? "Thermite" : "Frag grenade",
    );
    $("taim").classList.toggle("active", aimLocked || p.ads > 0.65);
    $("tKeyR").classList.toggle("active", p.reload > 0);
    const rapid = p.sprinting || p.slide > 0;
    buttonIcon(
      $("tKeyC"),
      rapid ? "tKeyC" : "crouch",
      rapid ? "Slide" : "Crouch · hold for prone",
    );
    $("tKeyC").classList.toggle("active", p.pose === 1 || p.slide > 0);
    $("hud").classList.toggle("zoomed", p.ads > 0.6);
    $("taim").setAttribute("aria-pressed", String(aimLocked));
    $("tKeyZ").classList.toggle("active", p.pose === 2);
  }
  feed = feed.filter((f) => f.t > now).slice(0, 4);
  const recent = feed.map((f) => f.line).join("\n");
  if ($("feed").textContent !== recent) $("feed").textContent = recent;
  radar(sim, p, district);
}
function advance(dt) {
  let p = sim.players[id];
  net -= dt;
  if (id > 0 || room?.dedicated) {
    if (net <= 0) {
      room.send({ type: "input", u: input(), x: angleX, y: angleY });
      angleX = angleY = 0;
      net = 1 / 45;
      edge = {};
    }
    return;
  }
  p.yaw += angleX;
  p.pitch = clamp(p.pitch + angleY, -1.48, 1.48);
  angleX = angleY = 0;
  acc += dt;
  while (acc >= 1 / 90 && !sim.over) {
    remote[0] = input();
    sim.step(remote, 1 / 90);
    edge = {};
    for (let j = 1; j < remote.length; j++)
      if (remote[j]) for (let k of oneShots) remote[j][k] = false;
    acc -= 1 / 90;
  }
  replay.record(sim, id, sim.events);
  for (let e of sim.events) feedback(e);
  if (room) {
    events.push(...sim.events);
    if (net <= 0 || sim.over) {
      room.send({
        type: "state",
        score: sim.score,
        sites: sim.sites,
        players: sim.players.map(packPlayer),
        vaults: sim.players.map((p) => Math.round(255 * (p.vault || 0))),
        bombs: sim.bombs,
        strikes: sim.strikes,
        t: sim.t,
        events,
        mastery: sim.over
          ? sim.players.map((p) => p.byWeapon || {})
          : undefined,
        over: sim.over,
      });
      net = 1 / 30;
      events = [];
    }
  }
  sim.events.length = 0;
  if (sim.over) end();
}
let dust = Array.from({ length: 88 }, () => [
  Math.random(),
  Math.random(),
  Math.random(),
  Math.random(),
]);
function embers(t) {
  let c = $("sparks").getContext("2d");
  if (c.canvas.width !== innerWidth || c.canvas.height !== innerHeight) {
    c.canvas.width = innerWidth;
    c.canvas.height = innerHeight;
  }
  c.clearRect(0, 0, innerWidth, innerHeight);
  if (document.body.dataset.film) return;
  c.shadowColor = "#ff8e1c";
  c.shadowBlur = 6;
  c.fillStyle = "#ffac34";
  for (let [x, y, r, f] of dust) {
    c.globalAlpha = r * (0.55 + 0.42 * Math.sin(t * 2 + f * 7));
    c.fillRect(
      (x * innerWidth + t * f * 16) % innerWidth,
      innerHeight - ((y * innerHeight + t * (12 + f * 21)) % innerHeight),
      r * 3,
      r * 1.9,
    );
  }
}
const frameBudget=new FrameBudget();
let performanceLog = [],
  prevFly = -1, nextFrame=0;
function frame(ms) {
  requestAnimationFrame(frame);
  now = ms / 1000;
  if(mode==="play"){
    const interval=1/view.config.rate;
    if(!nextFrame || now-nextFrame>interval*2)nextFrame=now;
    if(now+0.0008<nextFrame)return;
    nextFrame+=interval;
  } else nextFrame=0;
  let raw = now - last,
    dt = clamp(raw, 0, 0.12);
  last = now;
  if (mode === "lobby") {
    if (
      $("boot").hidden &&
      now - prevFly > (preview.moving ? 0.014 : view.lite ? 0.065 : 0.031)
    ) {
      backdrop(view, now);
      if (view.party?.length) view.partyFrame(now);
      else if (view.assets.models[["soldier", "nikto", "velikan"][k.operator]])
        view.preview(k, now, true);
      embers(now);
      prevFly = now;
    }
  } else if (mode === "smith") {
    backdrop(view, now, true);
    view.preview(displayKit(), now);
  } else if (mode === "play" && (!paused || room)) {
    if (deployment) {
      if (now < deployment) {
        const intro = $("intro7");
        const remain = deployment - now;
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        intro.lastChild.textContent = Math.ceil(remain);
        intro.style.setProperty("--ready", 1 - remain / 3);
        intro.style.setProperty(
          "--dim",
          reduced ? 0 : Math.max(0, 1 - Math.abs(remain - 0.87) / 0.17),
        );
        if (remain > 0.87 || reduced)
          view.fly(now, false, reduced ? 0.57 : (3 - remain) / 2.13);
        else {
          // Warm the active world and actual player viewmodel before the
          // first live shot. The match clock stays at zero throughout.
          view.insertion = clamp((0.87 - remain) / 0.64, 0, 1);
          try {
            view.play(sim, id, now, dt, !!room && !room.host);
          } finally {
            view.insertion = undefined;
          }
        }
        return;
      }
      show("intro7", false);
      deployment = 0;
      dt = 0;
      raw = 0;
    }
    advance(dt);
    playFrame(dt);
    const measured=frameBudget.sample(raw,view.config.rate,view.scale,view.config.auto,view.lite);
    if(measured.fps!==undefined) {
      performanceLog.push([measured.fps,view.r.info.render.calls,measured.p95]);
      if(performanceLog.length>60) performanceLog.shift();
      if(!$("fps").hidden) txt("fps",Math.round(measured.fps)+" FPS • P95 "+measured.p95.toFixed(1)+" ms • "+Math.round(measured.scale*100)+"%");
      if(measured.scale!==view.scale){view.scale=measured.scale;view.resize();}
    }
  }
}
window.onresize = () => view.resize();
if (DEBUG)
  window.testGame = {
    align,
    alignmentError,
    replay,
    playFrame,
    loadAndNormalizeModel,
    mapAnimations,
    get sim() {
      return sim;
    },
    get room() {
      return room;
    },
    get mode() {
      return mode;
    },
    view,
    begin,
    leave,
    kit,
    choose,
    performanceLog,
    get paused() {
      return paused;
    },
    feedback,
    advance,
    input,
    layout,
  };
requestAnimationFrame(frame);
