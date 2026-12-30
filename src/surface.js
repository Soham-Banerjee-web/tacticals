// Shared collision materials for footfalls, impact sounds and instanced debris.
export function materialAt(m, p, b) {
  if (b) {
    if (
      b.key === "crate" ||
      [
        "crate",
        "pine",
        "logpile",
        "boat",
        "shelf",
        "counter",
        "hut",
        "shed",
      ].includes(b.kind) ||
      (m.id === 3 && b.kind === "alcove")
    )
      return "wood";
    if (
      b.kind === "lab" &&
      b.d > b.w &&
      p.y - b.base > 1.24 &&
      p.y - b.base < 2.42 &&
      Math.abs(p.z - b.z) < 3.42 &&
      Math.abs(p.z - b.z - Math.round((p.z - b.z) / 2.45) * 2.45) < 0.97
    )
      return "glass";
    if (
      b.key !== "barrier" &&
      [
        "prop",
        "truck",
        "wreck",
        "power",
        "cargo",
        "vent",
        "pump",
        "duct",
        "awning",
        "desk",
      ].includes(b.kind)
    )
      return "metal";
    return "concrete";
  }
  if (m.id === 6) {
    if (
      Math.abs(Math.abs(p.z) - 18.92) < 0.94 &&
      Math.abs(p.x * Math.sign(p.z) - 5) < 3.74
    )
      return "wood";
    if (inlet(p.x, p.z) < 1) return "water";
  }
  if (m.id === 2 && Math.abs(p.x) < 4 && p.y < -0.01) return "water";
  if (indoors(m, p)) return m.id === 3 || m.id === 6 ? "wood" : "concrete";
  if (m.id === 5) return "snow";
  if (m.id === 3 || m.id === 6) return "grass";
  return "concrete";
}
export function indoors(m, p) {
  return m.boxes.some(
    (b) =>
      b.kind === "roof" &&
      Math.abs(b.x - p.x) < b.w * 0.5 &&
      Math.abs(b.z - p.z) < b.d * 0.5 &&
      p.y < b.base,
  );
}
export function footMaterial(m, p) {
  const b = m.boxes.find(
    (o) =>
      Math.abs(o.base + o.h - p.y) < 0.055 &&
      Math.abs(o.x - p.x) < o.w * 0.5 + 0.28 &&
      Math.abs(o.z - p.z) < o.d * 0.5 + 0.28,
  );
  return materialAt(m, p, b);
}

// Opposed shallow slipways are wadeable at the same foot height as the
// shore. The terrain shader evaluates this same contour in world metres.
export function inlet(x, z) {
  const side = z > 0 ? 1 : -1,
    dx = side * x - 5,
    dz = Math.abs(z) - 17;
  return (
    Math.hypot(dx / 5.25, dz / 4.3) +
    0.04 * Math.sin(dx * 2.1 + dz) +
    0.055 * Math.cos(2 * dz)
  );
}
export const inletGLSL = `
float slipway(vec2 worldPos){
  float dx=sign(worldPos.y)*worldPos.x-5.;
  float dz=abs(worldPos.y)-17.;
  return length(vec2(dx/5.25,dz/4.3))+.04*sin(dx*2.1+dz)+.055*cos(2.*dz);
}
`;
