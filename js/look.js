// Light from the sky, and the camera: glow, grading, vignette and light shafts from the sun.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ART } from './art.js';
import { FX, AIR, bakeSky, shafts, smear, fxTier, health } from './fx.js';

export async function makeLook(renderer, scene, cam, W) {
  // A tiny copy of the sky, turned into soft light for every surface
  const box = new THREE.Scene(), dome = W.buildSky(box), own = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uAirMix: { value: 0 } }, pm = new THREE.PMREMGenerator(renderer), gm = new THREE.MeshBasicMaterial({ color: 0x3a3a28 }), g = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2), gm); g.position.y = -30; box.add(g);
  Object.assign(dome.material.uniforms = { ...W.skyU }, own); const soft = (o, c, k) => { const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; o.setRGB(c.r + (l - c.r) * k, c.g + (l - c.g) * k, c.b + (l - c.b) * k); }; // keep the bounce light from turning everything blue
  let was = -9, env = null; const sky = day => { const d = Math.abs(day - was); if (d < 0.006) return; was = day; soft(own.uTop.value, W.skyU.uTop.value, 0.62); soft(own.uHor.value, W.skyU.uHor.value, 0.4); own.uGlow.value.copy(W.skyU.uGlow.value); gm.color.copy(W.skyU.uHor.value).multiplyScalar(0.28).lerp(new THREE.Color(0x2a2d1c), 0.4); const e = pm.fromScene(box, 0.02, 1, 1000); scene.environment = e.texture; scene.environmentIntensity = 1.2; env?.dispose(); env = e; };
  const size = renderer.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: ART.touch ? 0 : 4 }), comp = new EffectComposer(renderer, rt);
  rt.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType); comp.renderTarget1.depthTexture = rt.depthTexture; comp.renderTarget2.depthTexture = rt.depthTexture.clone();
  const sun = scene.children.find(o => o.isDirectionalLight), ray = shafts(sun), blur = smear(), far = { on: 0, blurOn: 0, roots: () => [], dt: 0.016 };
  const air = { enabled: true, needsSwap: false, renderToScreen: false, setSize(w, h) { ray.size(w, h); blur.size(w, h); }, render(r, a, b) { far.on = FX.shafts && far.low > 0.02 && ray.draw(r, cam, b.depthTexture); far.blurOn = FX.smear && blur.draw(r, cam, b.depthTexture, far.roots(), far.dt); if (!far.tried && far.on) { far.tried = 1; if (r.getContext().getError()) { FX.noDepth = true; fxTier(); far.on = far.blurOn = 0; } } const g = grade.uniforms; g.uRay.value = far.on ? far.low * 0.9 : 0; g.uVel.value = far.blurOn ? 1 : 0; } };
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.2, 0.7, 1.15), grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color() }, uPx: { value: new THREE.Vector2() }, tRay: { value: null }, tVel: { value: null }, uRay: { value: 0 }, uVel: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 uSun,uTint;uniform vec2 uPx;uniform sampler2D tRay,tVel;uniform float uRay,uVel;
    void main(){vec3 c=texture2D(tDiffuse,u).rgb;vec3 b=(texture2D(tDiffuse,u+vec2(uPx.x,0.)).rgb+texture2D(tDiffuse,u-vec2(uPx.x,0.)).rgb+texture2D(tDiffuse,u+vec2(0.,uPx.y)).rgb+texture2D(tDiffuse,u-vec2(0.,uPx.y)).rgb)*.25;c=max(c+clamp(c-b,-.06,.06)*.55,0.);
    if(uVel>.5){vec2 m=texture2D(tVel,u).xy;if(dot(m,m)>2e-6){vec3 k=c;for(int i=1;i<8;i++)k+=texture2D(tDiffuse,u+m*(float(i)/7.-.5)).rgb;c=k/8.;}}
    if(uRay>.01){vec2 o=uPx*4.;float r=(texture2D(tRay,u+o*vec2(.5,1.5)).r+texture2D(tRay,u+o*vec2(-1.5,.5)).r+texture2D(tRay,u+o*vec2(-.5,-1.5)).r+texture2D(tRay,u+o*vec2(1.5,-.5)).r)*.25;vec3 k=uTint*r*uRay;k*=min(1.,.34/max(.001,max(k.r,max(k.g,k.b))));c+=k*(1.-c*.75);}
    else if(uSun.z>.01){vec2 d=(uSun.xy-u)/14.*.75;vec2 p=u+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5);float s=0.,w=1.;for(int i=0;i<14;i++){vec3 q=texture2D(tDiffuse,p).rgb;s+=smoothstep(.72,1.,dot(q,vec3(.3,.5,.2)))*w;w*=.93;p+=d;}c+=uTint*s*uSun.z*.028;}
    float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,1.06);c=mix(c,c*c*(3.-2.*c),.18);vec2 v=u-.5;c*=1.-dot(v,v)*.42;gl_FragColor=vec4(c,1.);}`,
  });
  grade.uniforms.tRay.value = ray.rt.texture; grade.uniforms.tVel.value = blur.rt.texture; comp.addPass(new RenderPass(scene, cam)); comp.addPass(air); comp.addPass(bloom); comp.addPass(new OutputPass()); comp.addPass(grade); const v = new THREE.Vector3(), f = new THREE.Vector3();
  return {
    comp, bloom, far, samples(n) { if (ART.touch) n = 0; for (const t of [comp.renderTarget1, comp.renderTarget2]) if (t.samples !== n) { t.samples = n; t.dispose(); } }, fit() { const s = renderer.getSize(new THREE.Vector2()), p = renderer.getPixelRatio(); comp.setPixelRatio(p); comp.setSize(s.x, s.y); grade.uniforms.uPx.value.set(1 / (s.x * p), 1 / (s.y * p)); },
    draw(day, q, dt = 0.016) {
      health(renderer); if (!sun.intensity) { const g = AIR.glow.value; g.x = g.y = g.z = 0; } bakeSky(renderer); sky(day); far.dt = dt; for (const t of [comp.renderTarget1, comp.renderTarget2]) t.resolveDepthBuffer = FX.shafts || FX.smear; if (q < 0.7 || FX.noFloat) return renderer.render(scene, cam);
      v.copy(W.skyU.uSun.value); cam.getWorldDirection(f); const k = Math.max(0, f.dot(v)) * Math.max(0, 1 - Math.max(0, v.y - 0.1) * 1.3) * (v.y > -0.05 ? 1 : 0); far.low = sun.intensity && v.y > -0.05 ? Math.max(0, 1 - Math.max(0, v.y - 0.1) * 1.15) * Math.min(1, (v.y + 0.05) * 8) : 0; v.multiplyScalar(500).add(cam.position).project(cam); grade.uniforms.uSun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, k * k); grade.uniforms.uTint.value.copy(W.skyU.uGlow.value); comp.render();
    },
  };
}
