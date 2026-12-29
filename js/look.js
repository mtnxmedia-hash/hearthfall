// Light from the sky, and the camera: glow, grading, vignette and light shafts from the sun.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ART } from './art.js';

export async function makeLook(renderer, scene, cam, W) {
  // A tiny copy of the sky, turned into soft light for every surface
  const box = new THREE.Scene(), dome = W.buildSky(box), own = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() } }, pm = new THREE.PMREMGenerator(renderer), gm = new THREE.MeshBasicMaterial({ color: 0x3a3a28 }), g = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2), gm); g.position.y = -30; box.add(g);
  Object.assign(dome.material.uniforms = { ...W.skyU }, own); const soft = (o, c, k) => { const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; o.setRGB(c.r + (l - c.r) * k, c.g + (l - c.g) * k, c.b + (l - c.b) * k); }; // keep the bounce light from turning everything blue
  let was = -9, env = null; const sky = day => { const d = Math.abs(day - was); if (d < 0.006) return; was = day; soft(own.uTop.value, W.skyU.uTop.value, 0.62); soft(own.uHor.value, W.skyU.uHor.value, 0.4); own.uGlow.value.copy(W.skyU.uGlow.value); gm.color.copy(W.skyU.uHor.value).multiplyScalar(0.28).lerp(new THREE.Color(0x2a2d1c), 0.4); const e = pm.fromScene(box, 0.02, 1, 1000); scene.environment = e.texture; scene.environmentIntensity = 1.2; env?.dispose(); env = e; };
  const size = renderer.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: ART.touch ? 0 : 4 }), comp = new EffectComposer(renderer, rt);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.2, 0.7, 1.15), grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color() }, uPx: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 uSun,uTint;uniform vec2 uPx;
    void main(){vec3 c=texture2D(tDiffuse,u).rgb;vec3 b=(texture2D(tDiffuse,u+vec2(uPx.x,0.)).rgb+texture2D(tDiffuse,u-vec2(uPx.x,0.)).rgb+texture2D(tDiffuse,u+vec2(0.,uPx.y)).rgb+texture2D(tDiffuse,u-vec2(0.,uPx.y)).rgb)*.25;c=max(c+clamp(c-b,-.06,.06)*.55,0.);
    if(uSun.z>.01){vec2 d=(uSun.xy-u)/14.*.75;vec2 p=u+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5);float s=0.,w=1.;for(int i=0;i<14;i++){vec3 q=texture2D(tDiffuse,p).rgb;s+=smoothstep(.72,1.,dot(q,vec3(.3,.5,.2)))*w;w*=.93;p+=d;}c+=uTint*s*uSun.z*.028;}
    float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,1.06);c=mix(c,c*c*(3.-2.*c),.18);vec2 v=u-.5;c*=1.-dot(v,v)*.42;gl_FragColor=vec4(c,1.);}`,
  });
  comp.addPass(new RenderPass(scene, cam)); comp.addPass(bloom); comp.addPass(new OutputPass()); comp.addPass(grade); const v = new THREE.Vector3(), f = new THREE.Vector3();
  return {
    comp, bloom, samples(n) { if (ART.touch) n = 0; for (const t of [comp.renderTarget1, comp.renderTarget2]) if (t.samples !== n) { t.samples = n; t.dispose(); } }, fit() { const s = renderer.getSize(new THREE.Vector2()), p = renderer.getPixelRatio(); comp.setPixelRatio(p); comp.setSize(s.x, s.y); grade.uniforms.uPx.value.set(1 / (s.x * p), 1 / (s.y * p)); },
    draw(day, q) {
      sky(day); if (q < 0.7) return renderer.render(scene, cam);
      v.copy(W.skyU.uSun.value); cam.getWorldDirection(f); const k = Math.max(0, f.dot(v)) * Math.max(0, 1 - Math.max(0, v.y - 0.1) * 1.3) * (v.y > -0.05 ? 1 : 0); v.multiplyScalar(500).add(cam.position).project(cam); grade.uniforms.uSun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, k * k); grade.uniforms.uTint.value.copy(W.skyU.uGlow.value); comp.render();
    },
  };
}
