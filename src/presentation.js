import * as T from "three";
import { cast, dir, clamp } from "./sim.js";

// The 1st person camera has no world depth. Sweep a narrow bore-sized ray
// plus the right-hand offset to approach cover before the muzzle reaches it.
export function nearCover(m, player, eye, gun, state, dt) {
  const forward = dir(player);
  const length = Math.max(
    0.62,
    Math.min(1.14, 0.36 - (gun.userData.muzzle?.z ?? -0.5)),
  );
  const reach = length + 0.13;
  const side = 0.135 * (1 - player.ads);
  const shoulder = {
    x: eye.x + Math.cos(player.yaw) * side,
    y: eye.y - 0.099,
    z: eye.z + Math.sin(player.yaw) * side,
  };
  const clearance = Math.min(
    cast(m, eye, forward, reach, 0.032).t,
    cast(m, shoulder, forward, reach, 0.048).t,
  );
  const close = T.MathUtils.smoothstep((reach - clearance) / length, 0, 0.71);
  const pose =
    close * (1 - player.ads) * (1 - player.sprint) * (1 - (player.vault || 0));
  const approach = 1 - Math.exp(-dt * (pose > (state.near || 0) ? 23 : 11));
  state.near = T.MathUtils.lerp(state.near || 0, pose, approach);
  const brace = state.near * (1 - player.ads) * (player.reload ? 0.23 : 1);
  gun.position.z += 0.115 * brace;
  gun.position.x -= 0.049 * brace;
  gun.position.y += 0.015 * brace;
  gun.rotation.z -= 0.157 * brace;
  gun.rotation.y -= 0.39 * brace;
  gun.rotation.x += 0.69 * brace;
  return clearance;
}

const circle = (r, attrs = "") =>
  '<circle cx="0" cy="0" r="' + r + '" ' + attrs + "/>";
function reticle(which) {
  const lines = [];
  for (let i = -6; i <= 6; i++)
    if (i) {
      const a = i * 14,
        h = i % 3 === 0 ? 6 : 3;
      lines.push("M" + a + " " + -h + "v" + 2 * h);
      if (i > 0 || which === 3) lines.push("M" + -h + " " + a + "h" + 2 * h);
    }
  const glow =
    which === 2
      ? '<path d="M-8 7L0 0L8 7 M-5 21l5-5 5 5 M-4 35l4-4 4 4" stroke-width="1.9"/>'
      : circle(11, 'stroke-dasharray="12 5.28" stroke-width="1.8"') +
        circle(1.55, 'fill="#fd431f"');
  return (
    '<svg viewBox="-160 -160 320 320" fill="none" aria-hidden="true"><g stroke="#0b1014" stroke-width=".8">' +
    '<path d="M-160 0H-10 M10 0H160 M0 10V160 ' +
    (which === 3 ? "M0 -160V-10 " : "") +
    lines.join(" ") +
    '"/>' +
    '<path d="M-160 0H-88 M88 0H160 M0 89V160" stroke-width="3"/>' +
    '</g><g stroke="#ff4d26" stroke-linejoin="round" stroke-linecap="round">' +
    glow +
    "</g></svg>"
  );
}
export function scopeGlass(p, visible, kick, m) {
  const el = document.getElementById("scope");
  el.hidden = !visible;
  if (!visible) return;
  if (el.dataset.optic !== String(p.k.optic)) {
    el.dataset.optic = p.k.optic;
    el.innerHTML = reticle(p.k.optic);
  }
  // Move the eye box, never the reticle or the actual aim point.
  const x = clamp((m?.x || 0) * 95, -5, 5);
  const y = clamp((m?.y || 0) * 65, -4, 4) + 2.7 * kick;
  el.style.setProperty("--glintX", x.toFixed(2) + "vmin");
  el.style.setProperty("--glintY", y.toFixed(2) + "vmin");
  el.style.setProperty(
    "--collar",
    (8 + (1 - p.ads) * 150 + kick * 6).toFixed(1) + "vmin",
  );
}

// Layer the sensor-facing flash with a warm light on the receiver and gloves.
export function stageLamps(view, key, rim) {
  const lamp = new T.PointLight(0xff9d44, 0, 1.3, 1.7);
  view.stage.add(lamp);
  view.previewLight = (menu, uniform) => {
    lamp.intensity = 0;
    const night = view.current === 7,
      snow = view.current === 5;
    key.color.setHex(night ? 0x98caff : snow ? 0xe7f3ff : 0xfff1d8);
    rim.color.setHex(night ? 0xfa6195 : snow ? 0x9bcfff : 0xffcc8c);
    const portrait = menu && uniform !== undefined;
    key.position.set(1, 3, 1);
    rim.position.set(-2, 3, -1);
    if (portrait) {
      // Keep the face key above the brow line and let the back light
      // separate the shoulder gear from the selected map's backdrop.
      key.position.set(-1.65, 1.92, 2.55);
      rim.position.set(2.55, 1.83, -1.92);
      key.intensity = [2.8, 3.48, 3.86][uniform] ?? 2.8;
      rim.intensity = [4.4, 4.95, 5.65][uniform] ?? 4.4;
      lamp.position.set(0.24, 0.25, 0.42);
      lamp.color.setHex(night ? 0xabe1ff : 0xc5e0ff);
      lamp.intensity = uniform ? 0.1 : 0.051;
      return;
    }
    lamp.color.setHex(0xff9d44);
    key.intensity = menu ? 2.55 : 1.88;
    rim.intensity = menu ? 3.92 : 2.44;
  };
  view.shotLight = (p, gun, flash) => {
    view.previewLight(false);
    lamp.position.copy(flash.position);
    lamp.intensity = flash.visible ? (0.55 + p.k.w * 0.16) * view.kick : 0;
    flash.material.rotation = (view.shots[p.id] || 0) * 311;
    flash.material.opacity = Math.min(1, view.kick * 1.35);
  };
}
