import * as T from "three";

// The three operators share these uniforms on each map. Sunlight is taken
// from the actual directional light, including the source of the CSM rig.
// Skylight and ground bounce are linear irradiance tints, not decal colours.
const palettes = {
  //                         sky        reflected ground     lamp     fill    rim
  3: [0xc5dbff, 0xa0a477, 0xffdca5, 0.39, 0.085], // shaded pines
  4: [0xc0d4ed, 0x9c8980, 0xffddac, 0.32, 0.078], // wet main street
  5: [0xd0e6ff, 0xc8def0, 0xdceeff, 0.19, 0.052], // ice and snow
  6: [0xc1d7f0, 0x96b7ae, 0xffe2b3, 0.33, 0.074], // lakeside
  7: [0x9dc7ff, 0x8671a0, 0x97e3ff, 0.5, 0.11], // blue hour
  8: [0xffd1a5, 0xb58263, 0xffbe86, 0.35, 0.082], // smoke and fire
};
export function fieldLights(world) {
  const id = world?.m?.id ?? 4;
  const [sky, ground, indoor, fill, rim] = palettes[id] || palettes[4];
  const source = world?.sun;
  const key = source?.position.clone() ?? new T.Vector3(44, 52, -38);
  if (source?.target) key.sub(source.target.position);
  key.normalize();
  const sun = source?.color.clone() ?? new T.Color(0xffeacf);
  const roofs = world?.m?.boxes?.filter((b) => b.kind === "roof") ?? [];
  const room = (index) => {
    const b = roofs[index];
    return b
      ? new T.Vector4(b.x, b.z, b.w * 0.5, b.d * 0.5)
      : new T.Vector4(0, 0, -2, -2);
  };
  return {
    actorSun: { value: key },
    actorDay: { value: sun },
    actorSky: { value: new T.Color(sky) },
    actorGround: { value: new T.Color(ground) },
    actorLamp: { value: new T.Color(indoor) },
    actorA: { value: room(0) },
    actorB: { value: room(1) },
    actorCeilings: {
      value: new T.Vector2(roofs[0]?.base ?? 0, roofs[1]?.base ?? 0),
    },
    actorResponse: {
      value: new T.Vector4(fill, rim, id === 5 ? 1 : 0, id === 7 ? 1 : 0),
    },
  };
}

// Evaluate the two actual ceiling footprints in deformed world space.
// The fixture pair in premises.js is centred at ±1.81 m along the room.
// Interpolate between them near the middle to avoid a flipped highlight.
const vertex = `
uniform vec3 actorSun;
uniform vec4 actorA,actorB;
uniform vec2 actorCeilings;
varying vec4 incidentKey;
float roofWeight(vec3 point,vec4 room,float ceiling){
  vec2 d=room.zw-abs(point.xz-room.xy);
  float extent=smoothstep(-.29,.91,min(d.x,d.y));
  return extent*(1.-smoothstep(ceiling-.24,ceiling+.04,point.y));
}
vec4 localKey(vec3 point){
  float a=roofWeight(point,actorA,actorCeilings.x);
  float b=roofWeight(point,actorB,actorCeilings.y);
  float amount=max(a,b);
  vec3 source=b>a?vec3(actorB.x,actorCeilings.y,actorB.y):vec3(actorA.x,actorCeilings.x,actorA.y);
  source.z+=1.81*(smoothstep(-1.21,1.21,point.z-source.z)*2.-1.);
  vec3 toLight=source-point;
  toLight.y=max(toLight.y-.18,.4);
  return vec4(mix(actorSun,normalize(toLight),amount),amount);
}
`;
const fragment = `
varying vec4 incidentKey;
uniform vec3 actorDay,actorSky,actorGround,actorLamp;
uniform vec4 actorResponse;
vec3 fieldResponse(vec3 lit,vec3 dye,vec3 eyeNormal,vec3 toEye,float roughness,float metal,float tape,vec3 tapeDye){
  const vec3 luma=vec3(.2126,.7152,.0722);
  vec3 n=eyeNormal*mat3(viewMatrix);
  vec3 key=incidentKey.xyz*inversesqrt(max(.012,dot(incidentKey.xyz,incidentKey.xyz)));
  float indoors=clamp(incidentKey.w,0.,1.);
  float snow=actorResponse.z*(1.-indoors);
  float night=actorResponse.w*(1.-indoors);
  float keyCos=dot(key,n);
  float up=clamp(.46+.49*n.y,0.,1.);
  float brightness=dot(lit,luma);
  float albedo=dot(dye,luma);
  // Measure the light that actually reached this fragment. The existing
  // directional shadow, local flashes, and HDR lighting are included.
  float shade=1.-smoothstep(.032,.26,brightness);
  float exposure=brightness/(albedo+.032);
  float sheltered=1.-smoothstep(.21,.96,exposure);
  float distanceFade=smoothstep(3.1,22.,toEye.z);
  float edge=1.-clamp(dot(eyeNormal,normalize(toEye)),0.,1.);
  float facing=max(0.,keyCos);
  vec3 keyColour=mix(actorDay,actorLamp,indoors);
  vec3 bounce=mix(actorGround,actorSky,up);
  bounce=mix(bounce,actorLamp,indoors*.54);
  float keyMask=.13+.87*facing;
  float coat=.89+.16*roughness-.28*metal;
  float lift=actorResponse.x*(.63+.45*sheltered+.27*distanceFade);
  float snowBounce=.18*snow*(1.-up);
  // Key is directional and modulated by the original shading. A broad
  // skylight lobe carries detail in dark cloth without washing out plates.
  vec3 incident=bounce*(lift*(.57+.66*up)+snowBounce);
  incident+=keyColour*keyMask*(.16+.24*indoors)*(1.-.68*sheltered);
  vec3 surface=sqrt(max(vec3(0.),dye))*coat;
  vec3 diffuse=surface*incident*shade*.53;
  // Roll off the bright side against snow. Keep true specular peaks and the
  // field markings while allowing a little more contrast at long distances.
  lit*=1.-(.14*snow+.046*distanceFade)*(1.-metal*.58);
  lit+=diffuse*(1.-.78*tape);
  // No silhouette pass or expanded geometry. Only grazing facets facing an
  // actual light receive this extra lobe, with additional falloff in shadows.
  float glancing=edge*edge*(.44+.56*edge);
  float specular=.52+.71*metal+.29*(1.-roughness);
  vec3 sheen=mix(bounce,keyColour,smoothstep(-.36,.65,keyCos));
  float strength=actorResponse.y*(.31+.69*shade)*glancing*specular;
  strength*=.17+.83*smoothstep(-.22,.7,keyCos);
  strength*=1.-.53*sheltered;
  lit+=sheen*strength*(.57+.68*surface);
  // Reflective woven tape follows the same illumination as the uniform.
  float reflectance=.16+.15*keyMask+.072*distanceFade+.048*night;
  lit+=tapeDye*tape*reflectance*(.75+.25*up);
  return lit;
}
`;
export function adaptFieldLight(shader, uniforms, packed) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader =
    vertex +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
     ${packed ? "gear.z=0.;" : ""}
     incidentKey=localKey(cameraPosition+mvPosition.xyz*mat3(viewMatrix));`,
    );
  shader.fragmentShader =
    fragment +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `outgoingLight=fieldResponse(outgoingLight,diffuseColor.rgb,normal,vViewPosition,
      roughnessFactor,metalnessFactor,${packed ? "groupTape,band" : "0.,vec3(0.)"});
     #include <opaque_fragment>`,
    );
}
