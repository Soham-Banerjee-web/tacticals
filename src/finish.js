import { adaptFieldLight, fieldLights } from "./actorlight.js";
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
  mat.customProgramCacheKey = () => "field-steel-2";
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
      // Differentiate the warm sealed wood and polymer from cold blued
      // steel using the original albedo. Preserve the authored stampings.
      vec3 albedo=diffuseColor.rgb;
      float timber=smoothstep(.018,.075,albedo.r-albedo.b)*smoothstep(.004,.05,albedo.g-albedo.b);
      float polymer=dark*smoothstep(.003,.028,.043-max(albedo.r,max(albedo.g,albedo.b)));
      float steel=(1.-timber)*(1.-.81*polymer);
      roughnessFactor=clamp(.38+.23*polymer+.21*timber+tooth*.14-wear*.21*steel,.25,.85);
      diffuseColor.rgb += mix(vec3(.027,.020,.012),vec3(.066,.069,.072),steel)*wear;
    `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec2 slope=vec2(dFdx(tooth),dFdy(tooth));
        normal=normalize(normal+vec3(slope*(.026+.039*steel),0.));`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `
      #include <metalnessmap_fragment>
      metalnessFactor=clamp((.66-dark*.16+wear*.35)*steel,0.,.85);
    `,
      );
  };
}

// Reuse the two finishes across every instance of a given uniform. The
// source remains unmodified so previews, killcam POV swaps and spectators
// cannot leak an allegiance to another player sharing that same texture.
export class FieldLivery {
  constructor(dynamicShadows, world) {
    this.lights = fieldLights(world);
    this.palette = new Map();
    this.dynamicShadows = !!dynamicShadows;
  }
  outfit(actor, ally) {
    if (!actor || actor.fieldSide === ally) return;
    actor.fieldSide = ally;
    if (!actor.uniforms) {
      actor.uniforms = [];
      actor.body.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        o.castShadow = this.dynamicShadows;
        // Imported rigs may have separate skin, visor and armour materials.
        // Preserve their original array and all non-PBR shader slots.
        const list = Array.isArray(o.material) ? o.material : null;
        if (list) o.material = list.slice();
        const parts = list || [o.material];
        parts.forEach((original, i) => {
          if (!original?.isMeshStandardMaterial) return;
          const packed = !!(
            o.geometry.attributes.surface &&
            o.geometry.attributes.thread &&
            original.map &&
            original.customProgramCacheKey().startsWith("tacticals-gear-")
          );
          actor.uniforms.push({
            mesh: o,
            slot: list ? i : -1,
            original,
            packed,
          });
        });
      });
    }
    for (const { mesh, slot, original, packed } of actor.uniforms) {
      if (!this.palette.has(original)) this.palette.set(original, []);
      const pair = this.palette.get(original);
      const mat = (pair[packed ? +ally : 2] ??= this.create(
        original,
        ally,
        packed,
      ));
      if (slot < 0) mesh.material = mat;
      else mesh.material[slot] = mat;
    }
  }
  create(original, ally, packed) {
    const mat = original.clone();
    mat.name = packed
      ? ally
        ? "Blue detail"
        : "Red detail"
      : "Field lighting";
    mat.customProgramCacheKey = () =>
      original.customProgramCacheKey() +
      (packed ? "/field-livery-3" : "/field-light-1");
    mat.onBeforeCompile = (shader, r) => {
      original.onBeforeCompile(shader, r);
      if (!packed) {
        adaptFieldLight(shader, this.lights, false);
        return;
      }
      shader.uniforms.squad = {
        value: ally ? [0.025, 0.68, 0.91] : [0.93, 0.137, 0.063],
      };
      shader.vertexShader =
        "varying vec3 suit;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nsuit=position;",
        );
      shader.fragmentShader =
        "uniform vec3 squad; varying vec3 suit;\n" +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          #include <map_fragment>
          // Bind-space fibres follow deformations and fade before aliasing.
          vec2 twill=vec2(suit.x+suit.z+suit.y*.28,suit.y-suit.z*.28)*490.;
          float focus=1.-smoothstep(.62,2.7,length(fwidth(twill)));
          vec2 weave=sin(twill+sin(twill.yx*.5))*focus;
          vec3 dye=diffuseColor.rgb;
          float shade=dot(dye,vec3(.21,.72,.07));
          diffuseColor.rgb*=1.055+.055*weave.x*weave.y;
          diffuseColor.rgb+=dye*(.41*exp(-12.*shade));
          // Sewn cuff with a double edge and a smaller back identifier.
          float dArm=abs(suit.y-1.286),aWidth=clamp(fwidth(suit.y)*.5,.0008,.018);
          float cuff=smoothstep(.165,.205,abs(suit.x))*(1.-smoothstep(.037-aWidth,.037+aWidth,dArm));
          float back=step(.125,suit.z)*(1.-smoothstep(.069,.078,abs(suit.x)))*(1.-smoothstep(.017,.023,abs(suit.y-1.36)));
          float trim=1.-smoothstep(.003,.004+aWidth,abs(dArm-.026));
          float groupTape=max(cuff,back);
          vec3 band=squad*(.64+.36*smoothstep(.01,.19,shade))*(1.-.60*trim);
          diffuseColor.rgb=mix(diffuseColor.rgb,band,groupTape*.9);
        `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
          #include <normal_fragment_maps>
          // A fine, derivative-filtered cloth perturbation over the baked atlas.
          vec2 slopes=vec2(dFdx(shade),dFdy(shade));
          normal=normalize(normal+vec3((weave*.055+clamp(slopes,-.12,.12)*.35),0.));
        `,
          );
      adaptFieldLight(shader, this.lights, true);
    };
    return mat;
  }
  dispose() {
    for (const pair of this.palette.values())
      for (const mat of pair) mat?.dispose();
    this.palette.clear();
  }
}
