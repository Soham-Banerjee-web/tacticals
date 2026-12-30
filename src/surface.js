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
