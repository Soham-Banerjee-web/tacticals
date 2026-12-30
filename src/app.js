import { buttonIcon, actionsList, glyph } from "./controls.js";
import { loadAndNormalizeModel, mapAnimations } from "./assets.js";
import { RoomVoice } from "./voice.js";
import { layoutController } from "./layout.js";
import { View } from "./render.js";
import {
  reloadTimes,
  maps,
  types,
  kit,
  weapons,
  Match,
  clamp,
  cap,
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
  map = 3;
try {
  let saved = JSON.parse(localStorage.tacticals);
  if (saved) {
    k = { ...kit(), ...saved.k };
    if (Number.isInteger(saved.map) && maps[saved.map]) map = saved.map;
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
try {
  const boot = $("boot");
  const done = () => {
    if (!boot.hidden) {
      boot.hidden = true;
      document.body.removeAttribute("aria-busy");
    }
  };
  $("skipLoad").onclick = done;
  view = new View();
  view.assets.progress = (n, total, key) => {
    $("bootBar").style.width = (100 * n) / total + "%";
    $("bootCount").textContent = n + " / " + total;
    $("bootLabel").textContent = "Loaded " + key;
  };
  view.assets.ready.finally(() => {
    $("bootLabel").textContent = "Ready";
    done();
  });
  setTimeout(done, 8000);
} catch (e) {
  $("boot").hidden = true;
  dialog(
    "WebGL 2 required",
    "<p>Open in Chrome or Edge with hardware acceleration enabled.</p>",
  );
  throw e;
}
const images = [
  "MAPIMG0",
  "MAPIMG1",
  "MAPIMG2",
  "MAPIMG3",
  "MAPIMG4",
  "MAPIMG5",
  "MAPIMG6",
  "MAPIMG7",
  "MAPIMG8",
];
function save() {
  try {
    localStorage.tacticals = JSON.stringify({ k, map, settings });
  } catch {}
}
const weaponLabel = (k) => (k.w === 0 && k.sak ? "SAK-21" : weapons[k.w].name);
function choose(n) {
  map = n;
  view.load(n);
  save();
  const strip = $("maps"),
    child = strip.children[n];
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
  txt("active", weaponLabel(k) + "   +");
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
const requested = new URLSearchParams(location.search).get("map");
if (requested && maps[+requested]) map = +requested;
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
  ["sak", "Rifle model", ["AK-47", "SAK-21"]],
  ["operator", "Operator", ["Ranger", "Nikto", "Velikan"]],
  ["optic", "Optic", ["Iron sights", "Mini Red Dot", "PSO-1", "Bullseye"]],
  [
    "mods",
    "Attachments",
    ["Muzzle brake", "NORKO foregrip", "Extended mag", "Quickdraw"],
  ],
  [
    "skin",
    "Camo",
    ["Matte", "Urban digital", "Tiger", "Metallic gold", "Dark matter"],
  ],
  ["brake", "Muzzle brake style", ["Ported", "Compact"]],
  ["gren", "Lethal", ["Frag", "Thermite"]],
];
function groups() {
  $("groups").replaceChildren();
  for (let [key, name, items] of opts) {
    if ((key === "sak" && k.w !== 0) || (key === "brake" && !k.mods[0]))
      continue;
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
        view.inspectOperator = key === "operator";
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
    (view.inspectOperator
      ? ["Ranger", "Nikto", "Velikan"][k.operator] + " / "
      : "") +
    weaponLabel(k) +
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
  view.inspectOperator = false;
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
      "<p>Aim at the strike location before pressing 4 or 5. Earn these at 5 and 7 consecutive eliminations. Hold the three rounds at the upper left to fire from the hip. Tap ADS once to aim and again to release. The right Fire button still aims automatically. A completed slide returns you to standing. Drag either to look around. Push the stick fully forward to sprint.</p><p><a style='color:var(--y)' href='https://github.com/Soham-Banerjee-web/tacticals/blob/main/CREDITS.md' target='_blank' rel='noopener'>Model credits</a></p>",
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
function closeRoom() {
  if (room) {
    const gone = room;
    room = null;
    gone.send({ type: "leave" });
    gone.close();
  }
}
function leave() {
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
function begin(n, hostKit, guestKit, who = 0, names = []) {
  $("skipLoad").click();
  setAim(false);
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
  show("voiceFlag", !!room);
  show("comms", !!room);
  show("listen", !!room);
  show("inspectGun", touch);
  if (room)
    room.voice = new RoomVoice(
      id,
      sim.players.length,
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
  last = performance.now() / 1000;
  lock();
}
click("solo", () => begin(map, k));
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
  if (layout.editing) layout.close();
  room?.voice?.close();
  clearTouches();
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
  brake: +!!a?.brake,
  optic: [0, 1, 2, 3].includes(a?.optic) ? a.optic : 0,
  skin: [0, 1, 2, 3, 4].includes(a?.skin) ? a.skin : 0,
  mods: [0, 1, 2, 3].map((i) => !!a?.mods?.[i]),
  operator: [0, 1, 2].includes(a?.operator) ? a.operator : 0,
  sak: +!!a?.sak,
  gren: +!!a?.gren,
});
// Room loadouts, names and IDs arrive once at launch. Only the equipped
// weapon index, pose, HUD and animation data change between snapshots.
const snapshotFields =
  "x y z h yaw pitch pose legYaw hp kills deaths ammo stock grenades streak stamina ads air drone sprint sprinting motion seq action roll dip cook reload slash slide respawn uav blocked offline grounded".split(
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
      showList(
        msg.names.slice(0, 12).map((n) => cleanName(n, "GUEST")),
        msg.limit,
        msg.map,
      );
    } else if (
      msg.type === "start" &&
      mode !== "play" &&
      Number.isInteger(msg.map) &&
      !!maps[msg.map] &&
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
        if (p.offline && room.voice?.slots.has(i)) room.voice.remove(i);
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
  angleX += x * s;
  angleY -= y * s;
}
// Pointer capture keeps Fire active outside its circle. Each finger owns one
// role. A Fire drag takes priority over background look without stealing Move.
const touches = new Map();
let stickId = null,
  fireId = null,
  aimId = null;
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
  touches.set(e.pointerId, { role, x: e.clientX, y: e.clientY, el });
  return true;
}
function release(e) {
  const n = e.pointerId,
    a = touches.get(n);
  if (!a) return false;
  touches.delete(n);
  if (stickId === n) {
    stickId = null;
    stick = { x: 0, y: 0 };
    $("stick").firstChild.style.transform = "";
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
  const d = Math.max(r.width * 0.35, Math.hypot(x, y));
  stick = { x: x / d, y: -y / d };
  el.firstChild.style.transform =
    "translate(" + stick.x * 30 + "px," + -stick.y * 30 + "px)";
}
$("screen").onpointerdown = (e) => {
  if (mode !== "play" || paused) return;
  if (e.pointerType !== "mouse") {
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
    else if (
      e.pointerId === fireId ||
      (e.pointerId === aimId && fireId === null) ||
      (a.role === "hip" && fireId === null && aimId === null)
    )
      look((e.clientX - a.x) * 2.15, (e.clientY - a.y) * 2.15);
    a.x = e.clientX;
    a.y = e.clientY;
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
    steer(e);
  }
};
const layout = layoutController();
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
    run: pressed.ShiftLeft || pressed.ShiftRight || stick.y > 0.87,
    fire: !!pressed.fire || !!edge.tap,
    hip: !!pressed.hip || !!edge.hipTap,
    aim: aimLocked && !paused,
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
    if (e.victim === id) setAim(false);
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
  ) {
    const ear = sim.players[id],
      at = e.o || e.pos || p,
      dx = at.x - ear.x,
      dz = at.z - ear.z;
    const pan = self
      ? 0
      : (dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) /
        Math.max(0.5, Math.hypot(dx, dz));
    sound(
      e.type === "step" && sim.m.id === 3 ? "litter" : e.type,
      self ? 1 : Math.min(0.7, 4 / Math.max(1, dist(at, ear))),
      pan * 0.92,
      p.k.w,
    );
  }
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
  txt("zone", maps[m.id] + (zone ? "  /  " + zone : ""));
}
function hud(dt) {
  const p = sim.players[id],
    m = sim.m;
  compass(p, m);
  flash = Math.max(0, flash - dt);
  hurt = Math.max(0, hurt - dt * 1.7);
  msgTime -= dt;
  $("mark").style.opacity = flash * 9;
  $("hurt").style.opacity = hurt;
  $("cross").classList.toggle("aim", p.ads > 0.6);
  if (msgTime <= 0) txt("message", "");
  if ((hudTime -= dt) > 0) return;
  hudTime = 0.065;
  acoustics(sim.m, p);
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
        row.style.setProperty("--hp", a.hp + "%");
      }
  } else if ($("squad").childElementCount) $("squad").replaceChildren();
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
  $("progress").classList.toggle("loading", !!p.reload);
  $("progress").style.setProperty(
    "--percent",
    100 * (1 - p.reload / reloadTimes[p.k.w]) + "%",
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
    weaponLabel(p.k) +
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
    buttonIcon(
      $("tKeyG"),
      p.k.gren ? "heat" : "tKeyG",
      p.k.gren ? "Thermite" : "Frag grenade",
    );
    $("taim").classList.toggle("active", aimLocked || p.ads > 0.65);
    $("tKeyR").classList.toggle("active", p.reload > 0);
    $("tKeyC").classList.toggle("active", p.pose === 1);
    $("tKeyZ").classList.toggle("active", p.pose === 2);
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
  if (mode === "play" && now - last < 1 / view.config.rate - 0.001) return;
  let raw = now - last,
    dt = clamp(raw, 0, 0.12);
  last = now;
  if (mode === "lobby") {
    if ($("boot").hidden && now - prevFly > (view.lite ? 0.1 : 0.04)) {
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
      if (!$("fps").hidden)
        txt(
          "fps",
          Math.round(fps) + " FPS  •  " + view.r.info.render.calls + " draws",
        );
      if (performanceLog.length > 60) performanceLog.shift();
      let scale = clamp(
        view.config.auto
          ? view.scale +
              (fps < view.config.rate * 0.8
                ? -0.1
                : fps > view.config.rate * 0.94
                  ? 0.025
                  : 0)
          : 1,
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
