import { View } from "./render.js";
import { maps, types, kit, weapons, Match, clamp, cap, dist } from "./sim.js";
import { Room, code4, cleanName, capacity } from "./network.js";
import { unlock, toggle, sound } from "./audio.js";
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
  map = 0;
try {
  let saved = JSON.parse(localStorage.tacticals);
  if (saved) {
    k = saved.k;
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
  document.exitPointerLock?.();
  txt("title", title);
  $("content").innerHTML = html;
  show("modal", true);
  dialogClose = close;
  click("close", close);
}
try {
  view = new View();
} catch (e) {
  dialog(
    "WebGL 2 required",
    "<p>Open in Chrome or Edge with hardware acceleration enabled.</p>",
  );
  throw e;
}
const images = ["MAPIMG0", "MAPIMG1", "MAPIMG2"];
function save() {
  try {
    localStorage.tacticals = JSON.stringify({ k, map, settings });
  } catch {}
}
function choose(n) {
  map = n;
  view.load(n);
  save();
  txt("mode", types[n]);
  txt("sector", "Sector 0" + (n + 1) + "   /   " + maps[n]);
  txt("active", weapons[k.w].name + "   +");
  document
    .querySelectorAll(".map")
    .forEach((b, i) => b.classList.toggle("on", i === map));
}
maps.forEach((name, i) => {
  let b = document.createElement("button");
  b.className = "map";
  b.style.backgroundImage = "url(data:image/jpeg;base64," + images[i] + ")";
  b.innerHTML = "<span>" + name + "</span>";
  b.onclick = () => choose(i);
  $("maps").append(b);
});
choose(map);
function setup() {
  settings.mode = $("match").value;
  settings.difficulty = +$("difficulty").value;
  $("rules").innerHTML =
    settings.mode === "tdm"
      ? "50 team kills <i></i> 5 minutes <i></i> 6 vs 6"
      : "15 eliminations <i></i> 5 minutes <i></i> 6 players";
  save();
}
$("match").value = settings.mode;
$("difficulty").value = settings.difficulty;
$("match").onchange = $("difficulty").onchange = setup;
setup();
const opts = [
  ["w", "Weapon class", weapons.map((w) => w.type)],
  ["optic", "Optic", ["Iron sights", "Holographic", "Sniper scope"]],
  [
    "mods",
    "Attachments",
    ["Muzzle brake", "Foregrip", "Extended mag", "Quickdraw"],
  ],
  [
    "skin",
    "Camo",
    ["Matte", "Urban digital", "Tiger", "Metallic gold", "Dark matter"],
  ],
  ["gren", "Lethal", ["Frag", "Thermite"]],
];
function groups() {
  $("groups").replaceChildren();
  for (let [key, name, items] of opts) {
    let el = document.createElement("div");
    el.style.margin = "0 0 1.2vh";
    el.innerHTML = "<small>" + name + '</small><div class="options"></div>';
    items.forEach((item, i) => {
      let b = document.createElement("button"),
        active = key === "mods" ? k.mods[i] : k[key] === i;
      b.classList.toggle("on", active);
      b.setAttribute("aria-pressed", active);
      b.innerHTML =
        (key === "skin"
          ? '<i style="background:' +
            ["#656d6a", "#c8d0cf", "#cd692c", "#fab930", "#9652dc"][i] +
            '"></i>'
          : "") + item;
      b.onclick = () => {
        if (key === "mods") k.mods[i] = !k.mods[i];
        else k[key] = i;
        save();
        groups();
      };
      el.lastChild.append(b);
    });
    $("groups").append(el);
  }
  let w = weapons[k.w];
  $("stats").innerHTML =
    '<b class="yellow">' +
    w.name +
    "</b> &nbsp; / &nbsp; " +
    w.rpm +
    " RPM &nbsp; / &nbsp; " +
    cap({ k }) +
    " RDS &nbsp; / &nbsp; " +
    Math.round(1000 / w.ads / (k.mods[3] ? 1.52 : 1)) +
    ' MS ADS<br><span class="small">Drag to rotate</span>';
}
function menu(smith = false) {
  $("home").classList.toggle("workshop", smith);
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
  if (smith) groups();
  else choose(map);
}
click("arm", () => menu(true));
click("kitTag", () => menu(true));
click("deploy", () => menu());
click("save", () => menu());
let drag = null;
$("smith").onpointerdown = (e) => {
  if (e.target.closest("#bench")) return;
  drag = e.clientX;
  $("smith").setPointerCapture(e.pointerId);
};
$("smith").onpointermove = (e) => {
  if (drag !== null) {
    view.angle += (e.clientX - drag) * 0.015;
    drag = e.clientX;
  }
};
$("smith").onlostpointercapture = () => (drag = null);
const controls = [
  ["Move / tactical sprint", "WASD / Shift"],
  ["Jump / stand", "Space"],
  ["Crouch / sprint slide", "C"],
  ["Prone", "Z / Hold C"],
  ["Fire + auto ADS", "Left mouse"],
  ["Manual ADS", "Right mouse"],
  ["Reload / cycle gun", "R / Q"],
  ["Melee", "F or V"],
  ["Cook / release to throw", "G"],
  ["Recon UAV", "3 kills • Auto"],
  ["Airstrike / drone", "4 / 5"],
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
click("help", () =>
  dialog(
    "Field manual",
    table(controls) +
      "<p>Aim at the strike location before pressing 4 or 5. Earn these at 5 and 7 consecutive eliminations. On touch screens, drag the right side to look and push the stick fully forward to sprint.</p>",
  ),
);
function reset() {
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
function closeRoom() {
  if (room) {
    const gone = room;
    room = null;
    gone.send({ type: "leave" });
    gone.close();
  }
}
function leave() {
  closeRoom();
  mode = "lobby";
  sim = null;
  paused = false;
  reset();
  document.exitPointerLock?.();
  view.load(map, true);
  menu();
}
function begin(n, hostKit, guestKit, who = 0, names = []) {
  id = who;
  sim = new Match(n, hostKit, guestKit, settings);
  sim.players.forEach((p, i) => {
    if (names[i]) p.name = names[i];
  });
  reset();
  events = [];
  feed = [];
  net = acc = flash = hurt = msgTime = hudTime = 0;
  view.load(n, true);
  view.kick = view.shake = 0;
  mode = "play";
  paused = false;
  show("modal", false);
  show("home", false);
  show("hud", true);
  show("touch", touch);
  txt("banner", "");
  txt("message", "");
  txt("feed", "");
  last = performance.now() / 1000;
  lock();
}
click("solo", () => begin(map, k));
function resume() {
  show("modal", false);
  paused = false;
  lock();
}
function pause() {
  if (!sim || mode !== "play" || paused) return;
  paused = true;
  reset();
  dialog(
    room ? "Match live" : "Paused",
    '<button class="gold" id="resume">Resume</button><button class="alt" id="quit">Leave match</button>' +
      table(controls.slice(0, 9)),
    resume,
  );
  click("resume", resume);
  click("quit", leave);
}
click("pause", pause);
function end() {
  mode = "done";
  paused = false;
  let rank = [...sim.players].sort(
    (a, b) => b.kills - a.kills || a.deaths - b.deaths,
  );
  let solo = !room;
  if (room) {
    let completed = room;
    room = null;
    setTimeout(() => completed.close(), 550);
  }
  dialog(
    sim.teams
      ? sim.score[0] === sim.score[1]
        ? "Draw"
        : sim.score[0] > sim.score[1]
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
      (solo ? '<button class="gold" id="again">Play again</button>' : "") +
      '<button class="alt" id="lobbyBtn">Return to lobby</button>',
    leave,
  );
  click("lobbyBtn", leave);
  if (solo) click("again", () => begin(map, k));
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
const cleanKit = (a) => ({
  w: [0, 1, 2, 3].includes(a?.w) ? a.w : 0,
  optic: [0, 1, 2].includes(a?.optic) ? a.optic : 0,
  skin: [0, 1, 2, 3, 4].includes(a?.skin) ? a.skin : 0,
  mods: [0, 1, 2, 3].map((i) => !!a?.mods?.[i]),
  gren: +!!a?.gren,
});
// Room loadouts, names and IDs arrive once at launch. Only the equipped
// weapon index, pose, HUD and animation data change between snapshots.
const snapshotFields =
  "x y z h yaw pitch pose legYaw hp kills deaths ammo stock grenades streak stamina ads air drone sprint sprinting motion seq action roll dip cook reload slash slide respawn uav blocked offline".split(
    " ",
  );
function packPlayer(p) {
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
function connect(host, code, name, limit = 4) {
  const stop = () => {
    closeRoom();
    show("modal", false);
  };
  dialog(
    host ? "Friend room" : "Join room",
    '<p id="wait">Connecting to room service…</p><div id="code"></div><div class="row" id="occupancy"></div><div id="roster"></div>' +
      (host
        ? '<button id="launch" class="gold" disabled>Start match</button>'
        : "") +
      '<button class="alt" id="cancel">Leave room</button>',
    stop,
  );
  click("cancel", stop);
  if (!window.RTCPeerConnection) {
    fail("WebRTC is unavailable in this browser.");
    return;
  }
  function showList(list, cap, n) {
    txt("code", code);
    txt(
      "occupancy",
      list.length + " / " + cap + " PLAYERS   ·   " + maps[n] + "   ·   FFA",
    );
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
      $("roster").append(line);
    });
    if (host) $("launch").disabled = list.length < 2;
  }
  function sync() {
    const names = [name, ...room.members.map((a) => a.name)];
    showList(names, limit, map);
    room.send({ type: "seats", names, limit, map });
  }
  function start() {
    const peers = room.members;
    if (!peers.length || room.started) return;
    room.started = true;
    const guests = peers.map((a) => a.k),
      names = [name, ...peers.map((a) => a.name)];
    peers.forEach((a, i) => {
      a.slot = i + 1;
      a.send({ type: "start", map, k, guests, names, slot: a.slot });
    });
    begin(map, k, guests, 0, names);
  }
  if (host) click("launch", start);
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
      p.hp = 0;
      p.cook = 0;
      remote[a.slot] = {};
      feed.unshift({ t: now + 5, line: p.name + " disconnected" });
    }
    if (!room.members.length) fail("All guests disconnected.");
  }
  const receive = (msg, a) => {
    if (host) {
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
        for (let f of ["run", "hold", "fire", "aim", "low"]) input[f] = !!u[f];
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
      showList(
        msg.names.slice(0, 12).map((n) => cleanName(n, "GUEST")),
        msg.limit,
        msg.map,
      );
    } else if (
      msg.type === "start" &&
      mode !== "play" &&
      [0, 1, 2].includes(msg.map) &&
      Array.isArray(msg.guests) &&
      msg.guests.length <= 11 &&
      Number.isInteger(msg.slot) &&
      msg.slot > 0 &&
      msg.slot <= msg.guests.length &&
      Array.isArray(msg.names)
    ) {
      begin(
        msg.map,
        cleanKit(msg.k),
        msg.guests.map(cleanKit),
        msg.slot,
        msg.names.map((n) => cleanName(n, "GUEST")),
      );
    } else if (
      sim &&
      mode === "play" &&
      msg.type === "state" &&
      Array.isArray(msg.players) &&
      msg.players.length === sim.players.length
    ) {
      if (
        !msg.players.every(
          (row) =>
            Array.isArray(row) && row.length === 1 + snapshotFields.length,
        )
      )
        return;
      msg.players.forEach((row, i) => {
        const p = sim.players[i];
        p.k.w = [0, 1, 2, 3].includes(row[0]) ? row[0] : 0;
        snapshotFields.forEach((f, j) => (p[f] = Number(row[j + 1]) || 0));
      });
      Object.assign(sim, {
        t: msg.t,
        bombs: msg.bombs,
        strikes: msg.strikes,
        over: msg.over,
      });
      for (let e of msg.events) feedback(e);
      if (sim.over) end();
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
      fail,
      () => {
        if (host) sync();
        else txt("wait", "Waiting for the host…");
      },
      limit,
      departure,
    );
  } catch {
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
      '</label><input id="entry" ' +
      (host
        ? 'type="number" min="2" max="12" step="1" value="4" inputmode="numeric"'
        : 'maxlength="4" placeholder="ABCD" autocapitalize="characters"') +
      ' autocomplete="off"><p id="hint">' +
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
    if (host ? !capacity(value) : !/^[A-Z]{4}$/.test(value)) {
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
window.addEventListener("pagehide", closeRoom);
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
function key(code, down) {
  pressed[code] = down;
  if (code === "fire" && down) edge.tap = true;
  if (down && actions[code]) edge[actions[code]] = true;
}
onkeydown = (e) => {
  if (e.repeat) return;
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
    s = 0.00245 * (1 - p.ads * (p.k.optic === 2 ? 0.74 : 0.34));
  angleX += x * s;
  angleY -= y * s;
}
let aimPointer = null;
$("screen").onpointerdown = (e) => {
  if (mode !== "play" || paused) return;
  if (e.pointerType === "touch") {
    aimPointer = [e.pointerId, e.clientX, e.clientY];
    $("screen").setPointerCapture(e.pointerId);
    return;
  }
  if (!document.pointerLockElement) {
    lock();
    mouse = true;
  }
  if (e.button === 0) pressed.fire = edge.tap = true;
  if (e.button === 2) pressed.aim = true;
};
document.addEventListener("pointermove", (e) => {
  if (aimPointer && e.pointerId === aimPointer[0]) {
    look(
      (e.clientX - aimPointer[1]) * 2.15,
      (e.clientY - aimPointer[2]) * 2.15,
    );
    aimPointer = [e.pointerId, e.clientX, e.clientY];
  } else if (
    (document.pointerLockElement || mouse) &&
    e.pointerType !== "touch"
  ) {
    // Some browsers synthesize a large cursor warp just before pointerlockchange.
    const warp =
      (firstMouse || performance.now() - lockAt < 220) &&
      Math.hypot(e.movementX, e.movementY) > 90;
    firstMouse = false;
    if (!warp) look(e.movementX, e.movementY);
  }
});
function up(e) {
  if (e.pointerType === "touch") {
    if (aimPointer?.[0] === e.pointerId) aimPointer = null;
    return;
  }
  mouse = false;
  if (!e.button) pressed.fire = false;
  if (e.button === 2) pressed.aim = false;
}
document.addEventListener("pointerup", up);
document.addEventListener("pointercancel", up);
for (let [label, keycode, x, y] of [
  ["Fire", "fire", 4, 25],
  ["ADS", "aim", 14, 13],
  ["Jump", "Space", 4, 7],
  ["Slide", "KeyC", 24, 5],
  ["Prone", "KeyZ", 34, 5],
  ["Frag", "KeyG", 4, 44],
  ["Melee", "KeyF", 15, 33],
  ["Gun", "KeyQ", 21, 52],
  ["Load", "KeyR", 12, 52],
  ["4", "Digit4", 64, 42],
  ["5", "Digit5", 72, 42],
]) {
  let b = document.createElement("button");
  b.textContent = label;
  b.id = "t" + keycode;
  b.style.right = x + "%";
  b.style.bottom = y + "%";
  if (label === "Fire") {
    b.style.background = "#e9942199";
    b.style.width = b.style.height = "65px";
  }
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    key(keycode, true);
  };
  b.onlostpointercapture = () => key(keycode, false);
  $("touch").append(b);
}
let stickEl = $("stick");
stickEl.onpointerdown = (e) => {
  stickEl.setPointerCapture(e.pointerId);
  stickEl.onpointermove(e);
};
stickEl.onpointermove = (e) => {
  if (!stickEl.hasPointerCapture(e.pointerId)) return;
  let r = stickEl.getBoundingClientRect(),
    x = e.clientX - r.left - 46,
    y = e.clientY - r.top - 46,
    l = Math.max(33, Math.hypot(x, y));
  stick = { x: x / l, y: -y / l };
  stickEl.firstChild.style.transform =
    "translate(" + (x / l) * 33 + "px," + (y / l) * 33 + "px)";
};
stickEl.onlostpointercapture = () => {
  stick = { x: 0, y: 0 };
  stickEl.firstChild.style.transform = "";
};
function input() {
  return {
    ...edge,
    r: stick.x + !!pressed.KeyD - !!pressed.KeyA,
    f: stick.y + !!pressed.KeyW - !!pressed.KeyS,
    run: pressed.ShiftLeft || pressed.ShiftRight || stick.y > 0.87,
    fire: !!pressed.fire || !!edge.tap,
    aim: !!pressed.aim,
    hold: !!pressed.KeyG,
    low: !!pressed.KeyC,
  };
}
function feedback(e) {
  let p = sim.players[e.id],
    self = e.id === id;
  view.event(e, sim, id);
  if (e.type === "hit") {
    if (e.victim === id) hurt = 0.82;
    if (self && e.victim !== id) {
      flash = 0.16;
      msgTime = 0.58;
      txt("message", e.why + "   +" + e.amount);
      sound("hit");
    }
  } else if (e.type === "death") {
    let q = sim.players[e.victim];
    feed.unshift({
      t: now + 4,
      line: p.name + "  /  " + e.why + "  /  " + q.name,
    });
    if (self && q !== p) {
      msgTime = 1.4;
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
  } else if (
    self ||
    ["shot", "boom", "ignite", "step", "land"].includes(e.type)
  )
    sound(
      e.type,
      self
        ? 1
        : Math.min(0.7, 4 / Math.max(1, dist(e.pos || p, sim.players[id]))),
    );
}
function hud(dt) {
  const p = sim.players[id],
    m = sim.m;
  flash = Math.max(0, flash - dt);
  hurt = Math.max(0, hurt - dt * 1.7);
  msgTime -= dt;
  $("mark").style.opacity = flash * 9;
  $("hurt").style.opacity = hurt;
  $("cross").classList.toggle("aim", p.ads > 0.6);
  if (msgTime <= 0) txt("message", "");
  if ((hudTime -= dt) > 0) return;
  hudTime = 0.065;
  const s = Math.max(0, Math.ceil(300 - sim.t));
  txt(
    "score",
    (sim.teams
      ? "Blue " + sim.score[0] + " — " + sim.score[1] + " Red  / 50   •   "
      : p.kills + " / 15     •     ") +
      Math.floor(s / 60) +
      ":" +
      String(s % 60).padStart(2, "0") +
      "     •     " +
      p.deaths +
      " D",
  );
  txt("dead", p.hp ? "" : "Redeploying in " + Math.ceil(p.respawn));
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
  $("status").innerHTML =
    "+ " +
    Math.ceil(p.hp) +
    " HP &nbsp; / &nbsp; " +
    (p.slide
      ? "Slide"
      : p.sprinting
        ? "Sprint"
        : ["Stand", "Crouch", "Prone"][p.pose]) +
    '<i style="width:' +
    p.hp +
    '%"></i><small>Stamina ' +
    Math.ceil(p.stamina) +
    '%</small><div class="stam"><i style="width:' +
    p.stamina +
    '%"></i></div>';
  $("ammo").innerHTML =
    "<small>" +
    weapons[p.k.w].name +
    "</small><br><strong>" +
    p.ammo +
    "</strong> / " +
    p.stock +
    "<br>G &nbsp; " +
    (p.k.gren ? "Thermite" : "Frag") +
    " × " +
    p.grenades;
  $("bars").innerHTML =
    (p.uav ? "UAV " + Math.ceil(p.uav) + "s<br>" : "") +
    (p.air ? "[4] Precision airstrike<br>" : "") +
    (p.drone ? "[5] Drone strike<br>" : "") +
    "Streak  " +
    p.streak;
  if (touch) {
    show("tDigit4", p.air);
    show("tDigit5", p.drone);
    txt("tKeyG", p.k.gren ? "Heat" : "Frag");
  }
  feed = feed.filter((f) => f.t > now).slice(0, 4);
  $("feed").innerText = feed.map((f) => f.line).join("\n");
  const c = $("radar").getContext("2d"),
    scale = 102 / Math.hypot(m.X, m.Z);
  c.fillStyle = "#0d171cdf";
  c.clearRect(0, 0, 220, 220);
  c.fillRect(0, 0, 220, 220);
  c.save();
  c.translate(110, 110);
  c.fillStyle = "#91a09b7a";
  if (m.id === 2) {
    c.fillStyle = "#1c6375";
    c.fillRect(-4 * scale, -110, 8 * scale, 220);
    c.fillStyle = "#91a09b7a";
  }
  for (let a of m.boxes)
    c.fillRect(
      (a.x - a.w / 2) * scale,
      (a.z - a.d / 2) * scale,
      a.w * scale,
      a.d * scale,
    );
  for (let q of sim.players)
    if (q !== p && q.hp && (p.uav || q.action || sim.allies(p, q))) {
      c.fillStyle = sim.allies(p, q) ? "#59ffec" : "#ff4c31";
      c.beginPath();
      c.arc(q.x * scale, q.z * scale, 5, 0, 7);
      c.fill();
    }
  c.translate(p.x * scale, p.z * scale);
  c.rotate(p.yaw);
  c.fillStyle = "#ffbe31";
  c.beginPath();
  c.moveTo(0, -10);
  c.lineTo(7, 7);
  c.lineTo(0, 4);
  c.lineTo(-7, 7);
  c.fill();
  c.restore();
}
function advance(dt) {
  let p = sim.players[id];
  net -= dt;
  if (id > 0) {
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
  for (let e of sim.events) feedback(e);
  if (room) {
    events.push(...sim.events);
    if (net <= 0 || sim.over) {
      room.send({
        type: "state",
        players: sim.players.map(packPlayer),
        bombs: sim.bombs,
        strikes: sim.strikes,
        t: sim.t,
        events,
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
let frames = 0,
  delta = 0,
  performanceLog = [],
  prevFly = -1;
function frame(ms) {
  requestAnimationFrame(frame);
  now = ms / 1000;
  let raw = now - last,
    dt = clamp(raw, 0, 0.12);
  last = now;
  if (mode === "lobby") {
    if (now - prevFly > (view.lite ? 0.1 : 0.04)) {
      view.fly(now);
      embers(now);
      prevFly = now;
    }
  } else if (mode === "smith") view.preview(k, now);
  else if (mode === "play" && (!paused || room)) {
    advance(dt);
    view.play(sim, id, now, dt);
    hud(dt);
    frames++;
    delta += raw;
    if (delta > 1.15) {
      let fps = frames / delta;
      performanceLog.push([fps, view.r.info.render.calls]);
      if (performanceLog.length > 60) performanceLog.shift();
      let scale = clamp(
        view.scale + (fps < 48 ? -0.1 : fps > 57 ? 0.025 : 0),
        view.lite ? 0.45 : 0.55,
        1,
      );
      if (scale !== view.scale) {
        view.scale = scale;
        view.resize();
      }
      frames = delta = 0;
    }
  }
}
window.onresize = () => view.resize();
if (DEBUG)
  window.testGame = {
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
  };
requestAnimationFrame(frame);
