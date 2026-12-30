import * as T from "three";

// Distant ridges use altitude, slope, and aerial perspective independently.
// Standard exponential scene fog was washing all three ranges to one colour.
export function horizon(dome, hills, sun, m, clock) {
  const { id } = m,
    arctic = id === 5,
    night = id === 7,
    ash = id === 8;
  const haze = night
    ? "vec3(.07,.062,.172)"
    : arctic
      ? "vec3(.61,.735,.855)"
      : ash
        ? "vec3(.844,.53,.321)"
        : "vec3(.503,.582,.641)";
  dome.material.customProgramCacheKey = () => "sky-air-" + id;
  dome.material.onBeforeCompile = (shader) => {
    shader.uniforms.keySun = { value: sun.position.clone().normalize() };
    shader.uniforms.clock = clock;
    shader.vertexShader =
      "varying vec3 skyDirection;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      skyDirection=mat3(modelMatrix)*position;
    `,
      );
    shader.fragmentShader =
      "varying vec3 skyDirection;uniform vec3 keySun;uniform float clock;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 air=normalize(skyDirection);
      float span=smoothstep(-.12,.42,air.y);
      float intensity=max(0.,dot(keySun,air));
      vec3 sunLight=${night ? "vec3(.162,.191,.36)" : ash ? "vec3(1.55,.713,.18)" : "vec3(1.19,.926,.64)"};
      float scatter=pow(intensity,7.)*.33+pow(intensity,104.)*.9+pow(intensity,690.)*1.66+pow(intensity,5600.)*6.;
      vec3 sky=mix(${haze},outgoingLight*${arctic ? "vec3(.74,.96,1.16)" : ash ? "vec3(1.05,.61,.33)" : "vec3(.78,.87,1.)"},.33+.67*span);
      vec3 cloud=texture2D(map,vMapUv*vec2(1.97,1.13)+vec2(clock*.00086,-.03)).rgb;
      sky*=.893+.173*cloud.r;
      outgoingLight=sky+sunLight*scatter;
      #include <opaque_fragment>
    `,
      );
  };
  const mat = hills.mat;
  mat.fog = false;
  mat.customProgramCacheKey = () => "rock-range-" + id;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 ridgePosition;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n ridgePosition=position;",
      );
    shader.fragmentShader =
      "varying vec3 ridgePosition;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 faceN=inverseTransformDirection(normal,viewMatrix);
      float cliff=texture2D(map,vMapUv*vec2(.33,.84)).g;
      float variety=texture2D(map,vMapUv*vec2(.123,.248)).r;
      float snowline=${arctic ? "5." : "26."}+6.*variety;
      float rockLight=.53+.47*dot(faceN,normalize(vec3(.71,.33,-.55)));
      float snow=smoothstep(snowline-3.,snowline+4.,ridgePosition.y+4.*faceN.y+cliff*5.);
      vec3 albedo=mix(vec3(.064,.087,.074)+diffuseColor.rgb*1.32,vec3(.58,.655,.706),snow);
      vec3 layers=albedo*rockLight*(.64+.94*cliff);
      float aerial=clamp(.0048*distance(cameraPosition,ridgePosition)-.064,.12,.66);
      outgoingLight=mix(layers*${night ? ".16" : "1."},${haze},aerial);
      #include <opaque_fragment>
    `,
      );
  };
}

export function ridgeShape(theta, level, u, id) {
  const stretch = id === 5 ? 1.48 : id === 8 ? 0.63 : 1;
  const main =
    Math.sin(theta * 6 + level * 3) * 5 +
    Math.cos(theta * 9 + level) * 5.2 +
    3 * Math.sin(theta * 13 - level);
  const cut =
    Math.abs(Math.sin(theta * 27 + Math.cos(theta * 5) * 1.6 - level)) * 0.85 +
    Math.abs(Math.sin(theta * 21 + u * 2.1)) * 0.67;
  return (
    stretch *
    ((level === 0 ? 6 : level === 1 ? 20 : 35) +
      main -
      cut * (level === 0 ? 2.3 : 5.4))
  );
}

// One compact clump of ten curved lanceolate leaves per instance.
// Keep undergrowth low enough to leave the original sight lines intact.
function fernLeaves() {
  const coords = [],
    colour = [],
    indices = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.3999,
      dx = Math.cos(a),
      dz = Math.sin(a),
      size = 0.56 + (0.37 * (i % 4)) / 3;
    const col = new T.Color(
      i % 3 === 0 ? 0x97a753 : i % 3 === 1 ? 0x6a8943 : 0x96ad6b,
    );
    for (let q = 0; q <= 3; q++) {
      const t = q / 3,
        len = t * size,
        half = q === 0 ? 0.018 : q === 3 ? 0.002 : 0.116;
      const h = -0.013 + size * (t * (2.5 - i * 0.071) - 1.68 * t * t);
      for (const j of [-1, 1]) {
        coords.push(
          dx * len + j * dz * half,
          h + j * 0.024,
          dz * len - j * dx * half,
        );
        colour.push(col.r * (0.26 + t), col.g * (0.28 + t), col.b * (0.25 + t));
      }
      if (q < 3) {
        const k = i * 8 + q * 2;
        indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colour, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function understory(scene, m, ground, noise, lite, clock) {
  if (![3, 6, 4].includes(m.id)) return;
  const plants = [],
    o = new T.Object3D();
  function stem(x, z, k) {
    if (Math.abs(x) > m.X || Math.abs(z) > m.Z) return;
    if (
      m.boxes.some(
        (b) =>
          (b.kind === "roof" || b.kind === "prop" || b.kind === "boat") &&
          Math.abs(x - b.x) < b.w / 2 + 0.1 &&
          Math.abs(z - b.z) < b.d / 2 + 0.1,
      )
    )
      return;
    o.position.set(x, ground(m, x, z) - 0.025, z);
    o.rotation.y = noise() * 6.28;
    o.scale.set(k, k * (0.71 + noise() * 0.41), k);
    o.updateMatrix();
    plants.push(o.matrix.clone());
  }
  for (const b of m.boxes) {
    if (!["pine", "stone", "logpile", "shed"].includes(b.kind)) continue;
    const count = lite ? 3 : 8;
    for (let j = 0; j < count; j++) {
      const a = noise() * Math.PI * 2,
        t = 0.23 + noise() * 1.28;
      stem(
        b.x + (b.w * 0.5 + t) * Math.sin(a),
        b.z + (b.d * 0.5 + t) * Math.cos(a),
        0.24 + noise() * 0.53,
      );
    }
  }
  if (m.id === 6)
    for (let side of [-1, 1])
      for (let j = 0; j < (lite ? 11 : 33); j++) {
        const a = j * 2.39;
        if (Math.abs(Math.sin(a)) < 0.6) continue;
        stem(
          (5 + Math.sin(a) * (5.77 + noise())) * side,
          (17 + Math.cos(a) * (4.65 + noise())) * side,
          0.37 + 0.53 * noise(),
        );
      }
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    emissive: 0x131708,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = clock;
    shader.vertexShader =
      "uniform float leafTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      transformed.x+=sin(leafTime*1.19+instanceMatrix[3].z+position.x)*max(position.y,0.)*.084;
    `,
      );
  };
  const group = new T.InstancedMesh(fernLeaves(), mat, plants.length);
  group.name = "Understory";
  group.receiveShadow = true;
  plants.forEach((p, i) => group.setMatrixAt(i, p));
  scene.add(group);
}
