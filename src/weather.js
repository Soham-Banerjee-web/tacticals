import * as T from "three";

// Perturb the reflected HDR environment in view space. The wave phase is
// attached to world coordinates and does not follow the player's camera.
export function lakeWaves(material) {
  const time = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lakeTime = time;
    shader.vertexShader =
      "varying vec2 lakePoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n lakePoint=(modelMatrix*vec4(position,1.)).xz;",
      );
    shader.fragmentShader =
      "uniform float lakeTime; varying vec2 lakePoint;\n" +
      shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
    #include <normal_fragment_maps>
    vec2 wave=vec2(sin(dot(lakePoint,vec2(2.7,1.1))+lakeTime*1.3), cos(lakePoint.y*4.9-lakeTime*2.2));
    wave+=.43*vec2(cos(lakePoint.y*12.6+lakeTime*2.),sin(lakePoint.x*10.2-lakeTime*3.));
    normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y)*.074);
   `,
      );
  };
  return (t) => (time.value = t);
}

// Draw all of the smouldering wrecks with one buffer and one shader.
export function wreckPlumes(scene, boxes) {
  const emitters = boxes.filter((b) => b.kind === "wreck"),
    verts = [],
    seeds = [];
  for (const b of emitters) {
    for (let i = 0; i < 32; i++) {
      verts.push(b.x + b.w * 0.23, b.base + b.h * 0.62, b.z);
      seeds.push(i / 32, i * 2.39996, i % 4 === 0 ? 1 : 0);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("phase", new T.Float32BufferAttribute(seeds, 3));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 6;
  const clock = { value: 0 },
    pixels = { value: 0 };
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, pixels },
    vertexShader: `
   attribute vec3 phase;
   uniform float clock,pixels;
   varying vec2 state;
   void main(){
     float ember=phase.z;
     float age=fract(phase.x+clock*mix(.22,.96,ember));
     state=vec2(age,ember);
     vec3 p=position;
     p.xz+=vec2(.34*sin(phase.y+age*4.),.25*cos(phase.y));
     p.x+=age*age*1.6;
     p.y+=age*mix(4.7,1.5,ember);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     gl_PointSize=clamp(pixels*mix(.55+age*1.82,.045,ember)/max(.2,gl_Position.w),1.,190.);
   }`,
    fragmentShader: `
   varying vec2 state;
   void main(){
     vec2 p=gl_PointCoord*2.-1.;
     float a=state.x,hot=1.-smoothstep(.03,.34,a);
     vec3 color=mix(vec3(.056,.052,.048),vec3(3.2,.48,.015),max(state.y,hot));
     float alpha=(1.-smoothstep(.08,1.,dot(p,p)))*(1.-a)*max(state.y,.17+.65*hot);
     gl_FragColor=vec4(color,alpha);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`,
  });
  const fire = new T.Points(g, m);
  fire.onBeforeRender = (renderer, s, c) => {
    pixels.value =
      renderer.domElement.height * c.projectionMatrix.elements[5] * 0.5;
  };
  scene.add(fire);
  return (t) => (clock.value = t);
}
