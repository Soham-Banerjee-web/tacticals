import { buttonIcon } from "./controls.js";
const $ = (id) => document.getElementById(id);
const key = "tacticals.hud.3";
const clamp = (x, l, h) => Math.max(l, Math.min(x, h));
// Positions in percent of the viewport. Each orientation has a separate profile.
const spec = [
  ["comms", "Mic", 70, 7, 10, 17, 38],
  ["listen", "Speaker", 78, 17, 23, 17, 38],
  ["inspectGun", "Inspect", 70, 21, 40, 17, 38],
  ["stick", "Move", 14, 64, 16, 68, 96],
  ["thip", "Hip fire", 24, 20, 14, 27, 60],
  ["tfire", "Fire", 92, 56, 86, 61, 70],
  ["taim", "ADS", 82, 72, 68, 70, 52],
  ["tSpace", "Jump", 92, 78, 87, 74, 50],
  ["tKeyC", "Slide", 81, 86, 70, 81, 50],
  ["tKeyZ", "Prone", 72, 76, 52, 81, 50],
  ["tKeyG", "Lethal", 94, 35, 87, 49, 48],
  ["tKeyF", "Melee", 80, 49, 68, 57, 48],
  ["tKeyQ", "Switch gun", 71, 36, 65, 44, 46],
  ["tKeyR", "Reload", 86, 34, 85, 38, 46],
  ["tDigit4", "Strike", 19, 41, 33, 40, 46],
  ["tDigit5", "Drone", 9, 41, 14, 40, 46],
  ["radar", "Radar", 92, 13, 91, 9, 94],
  ["status", "HP", 50, 97, 50, 96, 302, 16],
  ["ammo", "Ammo", 56, 91, 61, 91, 185, 34],
  ["score", "Score", 10, 8, 17, 6, 128, 42],
  ["bars", "Streak", 35, 91, 21, 91, 100, 34],
];
const orientation = () => (innerWidth < innerHeight ? "portrait" : "landscape");
const factor = () =>
  clamp(Math.min(innerWidth / 810, innerHeight / 405), 0.78, 1.25);
function defaults(profile = orientation()) {
  const portrait = profile === "portrait";
  return Object.fromEntries(
    spec.map(([id, label, x, y, u, v]) => [
      id,
      {
        x: portrait ? u : x,
        y: portrait ? v : y,
        opacity: id.startsWith("t") || id === "stick" ? 76 : 100,
        size: 100,
      },
    ]),
  );
}
function read() {
  const d = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(key))?.[orientation()];
    for (const id in d) {
      const s = saved?.[id];
      if (s && [s.x, s.y, s.size].every(Number.isFinite))
        d[id] = {
          x: clamp(s.x, 0, 100),
          y: clamp(s.y, 0, 100),
          opacity: clamp(s.opacity ?? 100, 15, 100),
          size: clamp(s.size, 65, 170),
        };
    }
  } catch {}
  return d;
}
function place(el, item, data, editor) {
  const [id, , , , , , w, h = w] = item,
    scale =
      (data.size / 100) * (id.startsWith("t") || id === "stick" ? factor() : 1);
  const widget = !editor && ["status", "ammo", "bars", "score"].includes(id);
  const width = widget ? el.offsetWidth || w : w,
    height = widget ? el.offsetHeight || h : h;
  const halfX = Math.min(innerWidth / 2, (width * scale) / 2 + 3),
    halfY = Math.min(innerHeight / 2, (height * scale) / 2 + 3);
  Object.assign(el.style, {
    opacity: data.opacity / 100,
    position: "absolute",
    left: clamp((innerWidth * data.x) / 100, halfX, innerWidth - halfX) + "px",
    top: clamp((innerHeight * data.y) / 100, halfY, innerHeight - halfY) + "px",
    bottom: "auto",
    right: "auto",
    transform: "translate(-50%,-50%) scale(" + scale + ")",
    transformOrigin: "center",
  });
  if (!widget) {
    el.style.width = w + "px";
    el.style.height = h + "px";
  }
}
export function layoutController() {
  const editor = $("layoutEditor"),
    field = $("targets"),
    size = $("hudSize"),
    choice = $("hudTarget");
  const axes = ["look", "ads", "iron", "dot", "pso", "bull", "gyro"];
  let speeds = Object.fromEntries(axes.map((k) => [k, 100]));
  try {
    const saved = JSON.parse(localStorage.getItem(key))?.sensitivity;
    for (const axis of axes)
      if (Number.isFinite(saved?.[axis]))
        speeds[axis] = clamp(saved[axis], 20, 250);
  } catch {}
  function sliders(values) {
    for (const axis of axes) {
      const input = $(axis + "Speed");
      input.value = values[axis];
      input.oninput = () => {
        const label = input.value + "%";
        $(axis + "Value").textContent = label;
        input.setAttribute("aria-valuetext", label);
      };
      input.oninput();
    }
  }
  let profiles,
    draft,
    selected = "tfire",
    drag = null,
    finish;
  for (const item of spec) {
    const [id, label] = item;
    choice.add(new Option(label, id));
    const b = document.createElement("button");
    b.dataset.target = id;
    buttonIcon(b, id, label);
    b.className = item.length === 8 ? "rect" : "";
    b.onpointerdown = (e) => {
      if (drag) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      select(id);
      const r = b.getBoundingClientRect();
      drag = {
        id,
        p: e.pointerId,
        x: e.clientX - r.left - r.width / 2,
        y: e.clientY - r.top - r.height / 2,
      };
    };
    b.onpointermove = (e) => {
      if (!drag || drag.p !== e.pointerId || drag.id !== id) return;
      editor.classList.add("placing");
      const data = draft[id];
      data.x = clamp(((e.clientX - drag.x) / innerWidth) * 100, 0, 100);
      data.y = clamp(((e.clientY - drag.y) / innerHeight) * 100, 0, 100);
      place(b, item, data, true);
    };
    b.onlostpointercapture =
      b.onpointerup =
      b.onpointercancel =
        (e) => {
          if (drag?.p === e.pointerId) {
            drag = null;
            editor.classList.remove("placing");
          }
        };
    field.append(b);
  }
  function select(id) {
    selected = id;
    choice.value = id;
    $("alpha").value = draft[id].opacity;
    size.value = draft[id].size;
    $("hudPercent").textContent = size.value + "%";
    for (const b of field.children)
      b.classList.toggle("selected", b.dataset.target === id);
  }
  function draw() {
    spec.forEach((item, i) =>
      place(field.children[i], item, draft[item[0]], true),
    );
    select(selected);
  }
  function apply() {
    const data = read(),
      original = defaults();
    for (const item of spec) {
      const id = item[0];
      // Keep untouched widgets on their responsive CSS tracks. Earlier
      // editors serialized every widget even for a sensitivity-only edit.
      if (
        ["status", "ammo", "score", "bars", "radar"].includes(id) &&
        Object.keys(original[id]).every((k) => original[id][k] === data[id][k])
      ) {
        $(id).removeAttribute("style");
        continue;
      }
      place($(id), item, data[id], false);
    }
  }
  function edit(done) {
    profiles = {};
    finish = done;
    sliders(speeds);
    draft = read();
    editor.hidden = false;
    $("hudNotice").textContent = "Drag a control • select to resize";
    draw();
  }
  function close() {
    drag = null;
    editor.classList.remove("placing");
    editor.hidden = true;
    apply();
    finish?.();
  }
  $("alpha").oninput = () => {
    draft[selected].opacity = +$("alpha").value;
    draw();
  };
  choice.onchange = () => select(choice.value);
  size.oninput = () => {
    draft[selected].size = +size.value;
    draw();
  };
  $("hudScheme").onchange = (e) => {
    const count = Number(e.target.value);
    if (!count) return;
    const vertical = orientation() === "portrait";
    draft = defaults();
    const spot = (id, x, y) => Object.assign(draft[id], { x, y });
    if (count >= 3) {
      spot("thip", vertical ? 15 : 9, vertical ? 24 : 26);
      spot("tfire", vertical ? 88 : 93, vertical ? 65 : 60);
      spot("taim", vertical ? 71 : 83, vertical ? 65 : 63);
    }
    if (count === 4) {
      spot("taim", vertical ? 87 : 92, vertical ? 24 : 34);
      spot("tKeyG", vertical ? 72 : 84, vertical ? 27 : 34);
      spot("tKeyR", vertical ? 83 : 81, vertical ? 44 : 76);
      spot("tKeyC", vertical ? 64 : 74, vertical ? 78 : 87);
      spot("tKeyZ", vertical ? 43 : 70, vertical ? 81 : 76);
    }
    e.target.value = "";
    draw();
  };
  $("mirrorControls").onclick = () => {
    for (const widget of Object.values(draft)) widget.x = 100 - widget.x;
    draw();
  };
  $("hudReset").onclick = () => {
    draft = defaults();
    sliders(Object.fromEntries(axes.map((k) => [k, 100])));
    draw();
  };
  $("hudCancel").onclick = close;
  $("hudSave").onclick = () => {
    try {
      let obj = {};
      try {
        const v = JSON.parse(localStorage.getItem(key));
        if (v?.landscape || v?.portrait) obj = v;
      } catch {}
      profiles[orientation()] = draft;
      Object.assign(obj, profiles);
      obj.sensitivity = {
        ...Object.fromEntries(axes.map((k) => [k, +$(k + "Speed").value])),
        ads: +$("adsSpeed").value,
      };
      localStorage.setItem(key, JSON.stringify(obj));
      speeds = obj.sensitivity;
    } catch {
      $("hudNotice").textContent = "Storage blocked • allow local site data";
      return;
    }
    close();
  };
  $("hudDock").onclick = () => editor.classList.toggle("dockLow");
  let lastOrientation = orientation();
  addEventListener("resize", () => {
    if (!editor.hidden) {
      if (lastOrientation !== orientation()) {
        drag = null;
        editor.classList.remove("placing");
        profiles[lastOrientation] = draft;
        draft = profiles[orientation()] ?? read();
      }
      draw();
    }
    lastOrientation = orientation();
    apply();
  });
  apply();
  return {
    apply,
    edit,
    close,
    values: () => ({ ...speeds }),
    setValues(values) {
      const data = JSON.parse(localStorage.getItem(key) || "{}") || {};
      data.sensitivity = { ...values };
      localStorage.setItem(key, JSON.stringify(data));
      speeds = data.sensitivity;
    },
    gyro() {
      return speeds.gyro / 100;
    },
    sensitivity(ads, optic = 0) {
      return (
        ((1 - ads) * speeds.look +
          (ads * speeds.ads * speeds[["iron", "dot", "pso", "bull"][optic]]) /
            100) /
        100
      );
    },
    get editing() {
      return !editor.hidden;
    },
  };
}
