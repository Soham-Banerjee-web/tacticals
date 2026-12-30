import { Vector3 } from "three";
// Eye-to-optic distance in view-camera metres. Each row follows optic order.
const relief = {
  ar: [0.49, 0.46, 0.39, 0.41],
  sak: [0.48, 0.45, 0.38, 0.4],
  smg: [0.425, 0.41, 0.37, 0.39],
  sniper: [0.52, 0.505, 0.43, 0.455],
  lmg: [0.54, 0.515, 0.42, 0.44],
  minimi: [0.53, 0.5, 0.425, 0.445],
};
export function align(g, key, optic, ads, kick = 0) {
  const s = g.grips?.nodes.SightAlignment.position || g.userData.sight;
  if (!s || ads <= 0) return;
  const a = ads * ads * (3 - 2 * ads);
  const z = -(relief[key] || relief.ar)[optic] - s.z + 0.019 * kick;
  g.rotation.x *= 1 - a;
  g.rotation.y *= 1 - a;
  g.rotation.z *= 1 - a;
  g.position.x += (-s.x - g.position.x) * a;
  g.position.y += (-s.y - g.position.y) * a;
  g.position.z += (z - g.position.z) * a;
}
export function alignmentError(g, camera) {
  const s = g.grips?.nodes.SightAlignment.position || g.userData.sight;
  if (!s) return Infinity;
  g.updateMatrixWorld(true);
  camera.updateMatrixWorld();
  return Math.max(
    ...[0, -0.2].map((offset) => {
      const p = new Vector3(s.x, s.y, s.z + offset)
        .applyMatrix4(g.matrixWorld)
        .project(camera);
      return Math.hypot(p.x, p.y);
    }),
  );
}
