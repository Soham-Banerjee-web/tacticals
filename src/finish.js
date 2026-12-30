// A continuous receiver-space field avoids UV seams on the packed metal atlases.
// The two moving gas bands and the stars use a single cached coating texture.
export function celestial(mat, baseTexture) {
  const clock = { value: 0 };
  mat.onBeforeRender = () => {
    clock.value = (performance.now() * 0.001) % 4096;
  };
  mat.customProgramCacheKey = () =>
    baseTexture ? "field-nebula-atlas" : "field-nebula-1";
  mat.onBeforeCompile = (s) => {
    s.uniforms.fieldTime = clock;
    if (baseTexture) {
      s.uniforms.fieldBase = { value: baseTexture };
      s.fragmentShader = "uniform sampler2D fieldBase;\n" + s.fragmentShader;
    }

    s.vertexShader =
      "varying vec3 fieldPoint;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n fieldPoint=position;",
      );
    s.fragmentShader =
      "uniform float fieldTime; varying vec3 fieldPoint;\n" +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        vec2 sky = vec2(-fieldPoint.z+.52*fieldPoint.x,fieldPoint.y-.7*fieldPoint.x)*3.85;
        float time = fieldTime * .77;
        vec2 drift = vec2(.069*time, .023*time);
        vec3 cloud = texture2D(map,sky+drift).rgb;
        vec3 stars = texture2D(map,sky*.54+.018*vec2(sin(time),cos(time))).rgb;
        float stream = sky.y*6.+sky.x*4.+time + 1.7*sin(sky.x*4.1-time*.7)+cloud.b;
        float arc = pow(.5+.5*sin(stream), 11.);
        vec3 gas = mix(vec3(.22,.008,.64),vec3(.009,.33,.96),.5+.5*cos(2.*sky.x-time));
        vec3 flux = gas*(.12+cloud.b) + stars*.54 + vec3(.36,.04,.42)*arc*(.34+cloud.r);
        ${
          baseTexture
            ? `
          vec3 stamp=texture2D(fieldBase,vMapUv).rgb;
          float detail=smoothstep(.001,.107,max(max(stamp.r,stamp.g),stamp.b));
          flux*=.37+.57*detail;
          diffuseColor.rgb *= flux+.16*stamp;
        `
            : `diffuseColor.rgb*=flux;`
        }

      `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
        totalEmissiveRadiance = flux*(.38+emissive.r*.53)
                              + vec3(.24,.70,.82)*pow(stars.g,2.)*2.2;
      `,
        );
  };
  return mat;
}

// Preserve baked receiver markings. Add small surface variations and polish the
// creases, derived from the neighbouring pixels' geometry normals.
export function hardware(mat) {
  if (!mat?.isMeshStandardMaterial || !mat.map || mat.userData.fieldSteel)
    return;
  mat.userData.fieldSteel = true;
  mat.map.anisotropy = 8;
  mat.customProgramCacheKey = () => "field-steel-1";
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `
      #include <roughnessmap_fragment>
      float wear = min(.82, length(fwidth(normalize(vNormal)))*.54);
      float dark = 1.-smoothstep(.01,.14,dot(diffuseColor.rgb,vec3(.24,.67,.09)));
      float hair = fract(sin(dot(floor(vMapUv*vec2(770.,2300.)), vec2(82.,53.)))*3237.);
      float tooth = (hair-.5)*(1.-smoothstep(.0002,.002,length(fwidth(vMapUv))));
      roughnessFactor=clamp(.41+dark*.17+tooth*.12-wear*.23,.25,.78);
      diffuseColor.rgb += vec3(.055,.060,.064)*wear;
    `,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `
      #include <metalnessmap_fragment>
      metalnessFactor=clamp(.52-dark*.29+wear*.43,0.,.85);
    `,
      );
  };
}
