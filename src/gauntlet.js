// Coordinates in metres around the weapon grip, muzzle along -Z. Both
// views use the same neutral hand and the same articulation constraints.
import * as T from "three";
const V = (...args) => new T.Vector3(...args),
  PI = Math.PI;
const palettes = [
  [0x272622, 0x534b42, 0x272625, 0xb19470],
  [0x1d2222, 0x414734, 0x272b29, 0x9c9e70],
  [0x171a20, 0x353942, 0x191c21, 0xbbc6d8],
];
export const wristOffset = (side) =>
  side > 0 ? V(0.033, 0.014, 0.075) : V(-0.03, 0.017, 0.072);
export function handBasis(side, rake = 0.15, grab = 0) {
  return new T.Quaternion().setFromEuler(
    side > 0
      ? new T.Euler(1.34, -0.21, -rake)
      : new T.Euler(1.37 - 0.3 * grab, 0.24, 0.44 - 0.53 * grab),
  );
}

// Sweep an elliptical cross section down a curved path, parallel transporting
// the seam. Ring normals are smooth across the seam. The two neighbouring
// phalanges share the crease ring at each bend.
function loft(rows, sides, hint) {
  const points = [],
    uv = [],
    idx = [],
    spans = [];
  const u = hint.clone();
  for (let j = 0; j < rows.length; j++) {
    const [center, width, thickness = width, a, b, w] = rows[j];
    const tangent = rows[Math.min(rows.length - 1, j + 1)][0]
      .clone()
      .sub(rows[Math.max(0, j - 1)][0])
      .normalize();
    u.addScaledVector(tangent, -u.dot(tangent)).normalize();
    const v = tangent.clone().cross(u);
    for (let i = 0; i < sides; i++) {
      const angle = (2 * PI * i) / sides;
      const point = center
        .clone()
        .addScaledVector(u, width * Math.cos(angle))
        .addScaledVector(v, thickness * Math.sin(angle));
      points.push(...point.toArray());
      uv.push(i / sides, j / (rows.length - 1));
      spans.push(a, b, w);
      if (j) {
        const m = j * sides + i,
          n = j * sides + ((i + 1) % sides);
        idx.push(m - sides, n - sides, m, m, n - sides, n);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (rows[0][3] != null)
    geo.userData.folds = idx.map((i) => spans.slice(3 * i, 3 * i + 3));
  return geo;
}

export function articulatedGlove(b, origin, side, operator = 0, close = true) {
  const [leather, hide, resin, stitch] = palettes[operator] || palettes[0];
  const bones = [],
    locations = [],
    owners = [];
  const name = side < 0 ? "Left" : "Right";
  const joint = (key, p, parent) => {
    const n = new T.Bone();
    n.name = close ? key : name + key;
    n.position.copy(p);
    if (parent !== undefined) {
      n.position.sub(locations[parent]);
      bones[parent].add(n);
    }
    locations.push(p);
    bones.push(n);
    return bones.length - 1;
  };
  function own(index) {
    while (owners.length < b.a.length) owners.push(index);
  }
  function add(geo, c, motor = 0) {
    b.put(geo, c, origin.x, origin.y, origin.z);
    own(geo.userData.folds || motor);
  }
  const mark = (x, y, z) => V(x * side, y, z);
  const palm = joint("Palm", origin.clone());
  const wrist = wristOffset(side);
  const points = [],
    links = [];
  // Slight taper through the little finger. Finger pads contact the
  // far side of the front strap and the thumb opposes at the back.
  for (let j = 0; j < 4; j++) {
    const h = 0.026 - j * 0.021;
    const r = [0.0101, 0.0107, 0.0102, 0.0093][j];
    const taper = [0, 0, 0.002, 0.006][j];
    const path = [
      mark(0.039, h, -0.014 + taper),
      mark(0.03, h, -0.035 + taper),
      mark(0.005, h, -0.041 + taper),
      mark(-0.014 + taper, h + 0.001, -0.03 + taper),
      mark(-0.021 + taper, h + 0.002, -0.014 + taper),
    ];
    points.push({ path, r });
    const a = joint(
      close ? "Finger" + (j + 1) : "Digit" + (j + 1),
      path[0].clone().add(origin),
      palm,
    );
    const c = joint("PIP" + j, path[1].clone().add(origin), a);
    const d = joint("DIP" + j, path[2].clone().add(origin), c);
    links.push([a, c, d]);
  }
  const thumb = [
    mark(0.035, 0.012, 0.033),
    mark(0.008, 0.021, 0.042),
    mark(-0.018, 0.022, 0.036),
    mark(-0.025, 0.019, 0.012),
    mark(-0.021, 0.016, -0.002),
  ];
  const root = joint("Thumb", thumb[0].clone().add(origin), palm);
  const tip = joint("Opposition", thumb[2].clone().add(origin), root);
  const sleeve = joint("Wrist", wrist.clone().add(origin));
  function pad(c, p, sizes, motor = 0) {
    const geo = new T.SphereGeometry(1, close ? 12 : 7, close ? 7 : 4)
      .scale(...sizes)
      .translate(p.x, p.y, p.z);
    add(geo, c, motor);
  }
  // A continuous, asymmetrical palm replaces the earlier flat shell.
  add(
    loft(
      [
        [mark(0.034, -0.004, -0.033), 0.002, 0.012],
        [mark(0.036, -0.005, -0.026), 0.012, 0.037],
        [mark(0.036, -0.005, -0.014), 0.018, 0.048],
        [mark(0.037, -0.004, 0.005), 0.019, 0.049],
        [mark(0.037, -0.002, 0.023), 0.021, 0.045],
        [mark(0.034, 0.003, 0.042), 0.024, 0.037],
        [mark(0.032, 0.008, 0.057), 0.017, 0.025],
        [mark(0.033, 0.012, 0.065), 0.003, 0.005],
      ],
      close ? 14 : 9,
      V(1, 0, 0),
    ),
    hide,
  );
  // The carpal pad overlaps the palm through pronation, including the
  // moment the support hand changes from a horizontal to an upright grip.
  pad(leather, mark(0.036, 0.006, 0.047), [0.028, 0.034, 0.04], sleeve);
  if (!close) {
    pad(leather, wrist, [0.044, 0.046, 0.044], sleeve);
    const band = new T.CylinderGeometry(0.046, 0.042, 0.037, 10).rotateX(1.33);
    add(
      band.translate(wrist.x, wrist.y + 0.002, wrist.z + 0.008),
      resin,
      sleeve,
    );
  }
  for (let j = 0; j < 4; j++) {
    const { path, r } = points[j];
    const [a, c, d] = links[j];
    function ring(seg, t, radius, l, m = l, w = 0) {
      return [
        path[seg].clone().lerp(path[seg + 1], t),
        r * radius,
        r * radius * 1.04,
        l,
        m,
        w,
      ];
    }
    const rows = [
      ring(0, -0.35, 0.32, palm),
      ring(0, 0, 1.07, palm, a, 0.63),
      ring(0, 0.64, 1, a),
      ring(1, 0, 1.02, a, c, 0.53),
      ring(1, 0.49, 0.96, c),
      ring(2, 0, 0.96, c, d, 0.45),
      ring(2, 0.78, 0.92, d),
      ring(3, 0.6, 0.88, d),
      ring(3, 0.96, 0.56, d),
      ring(3, 1.15, 0.02, d),
    ];
    add(loft(rows, close ? 10 : 6, V(0, 1, 0)), hide);
    const dye = b.a.at(-1).attributes.color;
    const uv = b.a.at(-1).attributes.uv;
    for (let i = 0; i < dye.count; i++) {
      const v = uv.getY(i);
      const level =
        v > 0.68
          ? 0.44
          : v > 0.54
            ? 0.54
            : v > 0.4
              ? 0.95
              : v > 0.27
                ? 0.51
                : 0.88;
      dye.setXYZ(
        i,
        dye.getX(i) * level,
        dye.getY(i) * level,
        dye.getZ(i) * level,
      );
    }
    pad(
      resin,
      mark(0.049, path[0].y, -0.012 + j * 0.0015),
      [0.009, r, 0.015],
      a,
    );
    if (!close) {
      // Joint cap and a stitched metacarpal panel in the same skin draw.
      pad(
        leather,
        mark(0.03, path[1].y, path[1].z - 0.002),
        [0.012, r * 1.02, 0.013],
        c,
      );
      pad(
        j === 0 ? leather : resin,
        mark(0.053, path[0].y, 0.012),
        [0.006, 0.009, 0.019],
        palm,
      );
    } else {
      pad(
        leather,
        mark(0.03, path[1].y, path[1].z - 0.002),
        [0.011, r * 1.02, 0.012],
        c,
      );
      pad(
        leather,
        mark(0.002, path[2].y, path[2].z - 0.003),
        [0.012, r * 0.97, 0.008],
        d,
      );
      // Separate reinforced dorsal panels leave the flexion creases free.
      const plate = new T.SphereGeometry(1, 9, 5)
        .scale(0.005, 0.008, 0.018)
        .translate(side * 0.054, path[0].y, 0.013);
      add(plate, j === 0 ? hide : resin);
    }
  }
  add(
    loft(
      [
        [thumb[0], 0.015, 0.016, palm, root, 0.35],
        [thumb[1], 0.015, 0.016, root, root, 0],
        [thumb[2], 0.013, 0.014, root, tip, 0.5],
        [thumb[3], 0.012, 0.012, tip, tip, 0],
        [thumb[4], 0.008, 0.008, tip, tip, 0],
        [thumb[3].clone().lerp(thumb[4], 1.25), 0.001, 0.001, tip, tip, 0],
      ],
      close ? 11 : 7,
      V(0, 1, 0),
    ),
    hide,
  );
  pad(resin, thumb[2], [0.014, 0.014, 0.015], tip);
  if (close) {
    for (let j = 0; j < 11; j++) {
      const h = 0.031 - j * 0.007;
      const f = Math.sqrt(Math.max(0, 1 - ((h + 0.003) / 0.048) ** 2));
      b.box(
        stitch,
        origin.x + side * (0.038 + 0.021 * f),
        origin.y + h,
        origin.z + 0.023,
        0.001,
        0.004,
        0.0013,
      );
    }
    own(palm);
  }
  return { bones, owners, sleeve, links, root, tip };
}

export function assignHandWeights(
  owners,
  part,
  i,
  indices,
  weights,
  k,
  remap = null,
) {
  const owner = owners[part];
  if (typeof owner === "number") {
    indices[k] = remap ? remap[owner] : owner;
    weights[k] = 1;
  } else {
    const [a, b, w] = owner[i];
    indices[k] = remap ? remap[a] : a;
    indices[k + 1] = remap ? remap[b] : b;
    weights[k] = 1 - w;
    weights[k + 1] = w;
  }
}

export function articulate(palm, side, grip, phase, kick = 0, adjust = 0) {
  const support = side < 0,
    grab = phase?.grab || 0,
    open = support
      ? (phase?.open || 0) * (1 + (grip?.performance?.release || 0)) +
        adjust * 0.22
      : phase?.release || 0;
  const reach = phase?.reach || 0,
    lid = phase?.lid || 0;
  // The same metacarpal orientation works for the magazine and foregrip.
  // The horizontal guard requires a quarter turn around the weapon axis.
  if (support) {
    const pronation = grip?.afg ? -0.24 : -1.46;
    const tilt =
      pronation * (1 - grab) * (1 - reach) * (1 - lid) +
      grab * (phase?.magAngle || 0) -
      0.43 * reach -
      0.77 * lid;
    palm.rotation.set(
      tilt,
      0.08 * open,
      -0.1 * open + (phase?.magRoll || 0) * grab,
    );
  } else {
    const charge = phase?.charge || 0;
    palm.rotation.set(
      -(grip?.rake || 0.16) * 0.72 + 0.33 * charge,
      -0.19 * charge,
      0.25 * open,
    );
  }
  for (let j = 0; j < 4; j++) {
    const a = palm.children[j],
      c = a.children[0],
      d = c.children[0];
    const pull =
      !support && j === 0
        ? Math.min(1, kick * 1.3 + (grip?.performance?.curl || 0))
        : 0;
    const fit = !support && j === 0 ? grip?.indexFit : null;
    const release = open * (1 - 0.07 * j);
    c.rotation.z = d.rotation.z = 0;
    a.rotation.set(
      0,
      side * (0.12 * pull - 0.52 * release),
      side * 0.045 * (j - 1.5) * release,
    );
    if (fit) {
      const amount = 1 - (phase?.charge || 0);
      a.scale.setScalar(1 + amount * (fit.scale - 1));
      if (amount === 1) a.quaternion.premultiply(fit.rotation);
      else
        a.quaternion.premultiply(
          new T.Quaternion().slerp(fit.rotation, amount),
        );
    }
    c.rotation.y = side * (0.19 * pull - 0.63 * release);
    d.rotation.y = side * (0.14 * pull - 0.45 * release);
  }
  const thumb = palm.children[4];
  thumb.rotation.x = 0.24 * open;
  thumb.rotation.z = -side * (0.26 * open + 0.08 * reach);
  thumb.children[0].rotation.y = side * 0.43 * open;
}
