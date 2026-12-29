// The valley: terrain, river, sky, grass, trees and resource nodes.
import * as THREE from 'three';
import { Builder, MAT } from './models.js';
import { air, skyUniforms, SKY_GLSL } from './fx.js';
import { ART, geo, groundMat, SOLID, SOLID_SWAY, SOLID_FAR, LEAF, LEAF_FAR, leafReady, nearU, windTime, eyeAt, sunU } from './art.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash(x, z) { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), u), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
}
export function fbm(x, z, o = 4) { let a = 0.5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, z); n += a; a *= 0.5; x = x * 2.03 + 17.1; z = z * 2.03 + 9.7; } return s / n; }

export const SIZE = 660, SEG = 330, CELL = SIZE / SEG, BOUND = 288;
/** The valley as it first was. Its trees are still laid out on the old ground, so older saves and their numbers hold. */
const OLD = 460, OLDSEG = 230;
/** Out past the old valley: places worth the walk. */
export const PLACES = [
  { id: 'mere', kind: 'ruin', n: 'The drowned chapel', x: -205, z: 62, r: 11 }, { id: 'watch', kind: 'ruin', n: 'The broken watch', x: 226, z: 112, r: 12 }, { id: 'stones', kind: 'ruin', n: 'The king’s stones', x: -222, z: -218, r: 12 },
  { id: 'cut', kind: 'camp', n: 'The cutthroats’ camp', x: -140, z: 226, r: 17 }, { id: 'pike', kind: 'camp', n: 'The deserters’ camp', x: 222, z: -196, r: 17 }, { id: 'wolf', kind: 'camp', n: 'The wolfshead camp', x: 118, z: 238, r: 17 },
];
export const LAKE = { x: -244, z: 74, r: 30 };
export const SITES = {
  home: { x: 0, z: 0, r: 34, h: 3.2 },
  shrine: { x: 122, z: -34, r: 15, h: 6.5 },
  outpost: { x: -108, z: -72, r: 20, h: 5.5 },
  citadel: { x: 0, z: -150, r: 34, h: 7 },
};
export const riverX = z => 64 + 14 * Math.sin(z * 0.025);
export const roadX = z => 9 * Math.sin(z * 0.045) * smooth(0, -30, z) * smooth(-118, -92, z);

function rawHeight(x, z, old) {
  let h = 1.4 + Math.pow(fbm(x * 0.013 + 40, z * 0.013 + 12, 5), 1.7) * 17;
  const road = smooth(9, 2, Math.abs(x - roadX(z))) * (z < 0 && z > -150 ? 1 : 0);
  h = lerp(h, 1.4 + Math.pow(fbm(roadX(z) * 0.013 + 40, z * 0.013 + 12, 2), 1.7) * 15, road * 0.7);
  for (const k in SITES) { const s = SITES[k]; const d = Math.hypot(x - s.x, z - s.z); h = lerp(s.h, h, smooth(s.r * 0.85, s.r * 1.9, d)); }
  const edge = Math.max(Math.abs(x), Math.abs(z)) + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 26;
  const in0 = old ? 184 : 284, wet = old ? 190 : 290;
  if (!old) { const out = smooth(186, 200, Math.max(Math.abs(x), Math.abs(z))); h += out * smooth(0.5, 0.78, fbm(x * 0.011 + 90, z * 0.011 + 33, 3)) * 20; for (const s of PLACES) h = lerp(5.5, h, smooth(s.r, s.r * 2, Math.hypot(x - s.x, z - s.z))); h = lerp(-2.6, h, smooth(LAKE.r * 0.62, LAKE.r * 1.25, Math.hypot(x - LAKE.x, z - LAKE.z) + (noise(x * 0.09, z * 0.09) - 0.5) * 7)); }
  h += smooth(in0, in0 + 48, edge) * (34 + fbm(x * 0.045 + 7, z * 0.045, 4) * 46);
  const rd = Math.abs(x - riverX(z));
  h = lerp(h, -0.95, smooth(15, 5.5, rd) * smooth(wet + 18, wet, Math.abs(z)));
  h += (noise(x * 0.35, z * 0.35) - 0.5) * 0.22;
  if (!old) { // a gentle shore on the town side of the river. The water's edge itself stays where it was, so older docks still fit
    const d = riverX(z) - x, on = smooth(-62, -46, z) * smooth(68, 52, z); if (on > 0 && d > 6 && d < 34) { const beach = 0.62 + Math.max(0, d - 9) * 0.045 + Math.max(0, d - 17) * 0.16, k = smooth(6, 9.5, d) * smooth(34, 22, d) * on; if (h > beach) h = lerp(h, beach, k); }
  }
  return h;
}

const H = new Float32Array((SEG + 1) * (SEG + 1));
for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) H[j * (SEG + 1) + i] = rawHeight(i * CELL - SIZE / 2, j * CELL - SIZE / 2);

const H0 = new Float32Array((OLDSEG + 1) * (OLDSEG + 1));
for (let j = 0; j <= OLDSEG; j++) for (let i = 0; i <= OLDSEG; i++) H0[j * (OLDSEG + 1) + i] = rawHeight(i * CELL - OLD / 2, j * CELL - OLD / 2, true);
/** The old ground, triangle for triangle. */
function oldHeight(x, z) {
  const gx = clamp((x + OLD / 2) / CELL, 0, OLDSEG - 0.001), gz = clamp((z + OLD / 2) / CELL, 0, OLDSEG - 0.001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, w = OLDSEG + 1;
  const a = H0[j * w + i], d = H0[j * w + i + 1], b = H0[(j + 1) * w + i], c = H0[(j + 1) * w + i + 1]; return fx + fz <= 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
}
const oldSlope = (x, z) => Math.hypot(oldHeight(x + 1, z) - oldHeight(x - 1, z), oldHeight(x, z + 1) - oldHeight(x, z - 1)) / 2;

let land = null;
/** The shape of a foreign shore, far to the east. Null when nobody is abroad. */
export const setLand = f => { land = f; };
let wildLand = null;
/** The open land past the mountains. Set before buildTerrain, so the old mesh's outer edge meets it. Ground up to 282 is never touched. */
export function setWild(f) { wildLand = f; for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) { const x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2; if (Math.max(Math.abs(x), Math.abs(z)) > 282) H[j * (SEG + 1) + i] = f(x, z); } }
/** Height of the drawn ground (matches the mesh triangles exactly). */
export function heightAt(x, z) {
  if (x > 1500) return land ? land(x, z) : -7;
  if (wildLand && (x <= -330 || x >= 330 || z <= -330 || z >= 330)) return wildLand(x, z);
  const gx = clamp((x + SIZE / 2) / CELL, 0, SEG - 0.001), gz = clamp((z + SIZE / 2) / CELL, 0, SEG - 0.001);
  const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, w = SEG + 1;
  const a = H[j * w + i], d = H[j * w + i + 1], b = H[(j + 1) * w + i], c = H[(j + 1) * w + i + 1];
  return fx + fz <= 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
}
export const slopeAt = (x, z) => Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;
export const ashAt = (x, z) => clamp(smooth(78, 40, Math.hypot(x, z + 152) + (noise(x * 0.08, z * 0.08) - 0.5) * 24) + 0.8 * smooth(34, 16, Math.hypot(x + 108, z + 72)), 0, 1);

export const time = windTime, eye = eyeAt;

function detailTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = rng(4);
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const v = 165 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; const s = 1 + r() * 4; g.fillRect(r() * 256, r() * 256, s, s * (0.5 + r())); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(110, 110); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildTerrain(scene) {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3);
  const C = h => new THREE.Color(h);
  const meadow = C(0x6f8f3a), lush = C(0x4d7a34), dry = C(0xa79a52), rock = C(0x7d7a74), dirt = C(0x8d6b45), sand = C(0xb7a274), ash = C(0x35302f), snow = C(0xeef2f5), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = H[i]; p.setY(i, y);
    const s = slopeAt(x, z), n = fbm(x * 0.04, z * 0.04, 3);
    t.copy(meadow).lerp(lush, smooth(0.45, 0.62, n)).lerp(dry, smooth(0.42, 0.28, n) * 0.8);
    t.lerp(sand, smooth(1.5, 0.3, y));
    t.lerp(rock, smooth(0.6, 1.0, s));
    const home = Math.hypot(x, z) + (noise(x * 0.2, z * 0.2) - 0.5) * 9;
    t.lerp(dirt, smooth(17, 8, home) * 0.85);
    if (z < 0 && z > -150) t.lerp(dirt, smooth(4.2, 1.6, Math.abs(x - roadX(z)) + (noise(x * 0.5, z * 0.5) - 0.5) * 2) * 0.85);
    t.lerp(ash, ashAt(x, z) * 0.92);
    t.lerp(snow, smooth(38, 50, y + n * 10) * smooth(1.7, 0.7, s));
    t.multiplyScalar(0.88 + hash(i, 3) * 0.2);
    col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
  }
  if (ART.ok) { // weights for path, leaf litter, ash and rock; vertex colour becomes a gentle tint
    const W4 = new Float32Array(p.count * 4), sn = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = H[i], s = slopeAt(x, z), n = fbm(x * 0.04, z * 0.04, 3), home = Math.hypot(x, z) + (noise(x * 0.2, z * 0.2) - 0.5) * 9, wood = fbm(x * 0.022 + 5, z * 0.022 + 80, 3);
      const sand = smooth(1.5, 0.5, y); let path = Math.max(smooth(19, 8, home) * 0.95, sand); if (z < 0 && z > -150) path = Math.max(path, smooth(4.4, 1.4, Math.abs(x - roadX(z)) + (noise(x * 0.5, z * 0.5) - 0.5) * 2));
      const k = 0.94 + hash(i, 3) * 0.12, dry = smooth(0.42, 0.28, n), lush = smooth(0.45, 0.62, n), b = 1 + sand * 0.5; W4.set([path, smooth(0.44, 0.6, wood) * 0.92 * (1 - path), ashAt(x, z), smooth(0.55, 0.95, s)], i * 4); sn[i] = smooth(38, 50, y + n * 10) * smooth(1.7, 0.7, s);
      col[i * 3] = k * b * (1 + dry * 0.35 - lush * 0.16); col[i * 3 + 1] = k * b * (1 + dry * 0.12); col[i * 3 + 2] = k * b * (1 - lush * 0.12);
    }
    geo.setAttribute('aW', new THREE.BufferAttribute(W4, 4)); geo.setAttribute('aSnow', new THREE.BufferAttribute(sn, 1));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, ART.ok ? groundMat() : new THREE.MeshStandardMaterial({ vertexColors: true, map: detailTexture(), roughness: 1 }));
  m.receiveShadow = true; scene.add(m); return m;
}

const NOISE_GLSL = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+11.3;a*=.5;}return s;}`;

export const skyU = {
  uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) },
  uGlow: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: time, ...skyUniforms,
};
export function buildSky(scene) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 uTop,uHor,uSun,uGlow;uniform float uNight,uTime;${NOISE_GLSL}${SKY_GLSL}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=airSky(vec3(v.x,y,v.z),mix(uHor,uTop,pow(y,.55)));
    float s=max(dot(v,uSun),0.);c+=uGlow*(pow(s,6.)*.35+pow(s,60.)*.5)*(1.-uAirMix*.6);c+=uGlow*smoothstep(.9993,.9997,s)*7.;
    vec3 mo=normalize(vec3(-uSun.x,max(-uSun.y,.25),-uSun.z));float md=dot(v,mo);c+=uNight*vec3(.75,.82,1.)*(smoothstep(.99965,.9998,md)*1.5+pow(max(md,0.),90.)*.12);
    vec2 g=v.xz/(abs(v.y)+.12)*60.;vec2 id=floor(g);float st=h21(id);vec2 o=fract(g)-.5;c+=uNight*step(.975,st)*smoothstep(.22,0.,length(o))*smoothstep(.02,.25,v.y)*(.6+.4*sin(uTime*2.+st*900.));
    if(v.y>.02){vec2 q=v.xz/(v.y+.18)*1.3+uTime*.006;float k=smoothstep(.5,.78,fb(q));float l=fb(q+uSun.xz*.18);vec3 cc=mix(uHor*1.12+uGlow*.18,uTop*.7+uHor*.25,smoothstep(.35,.8,l));c=mix(c,cc,k*smoothstep(.02,.2,v.y)*.85);}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false; scene.add(m); return m;
}

// Rolling swell. The same sum runs in the water shader, so ships sit on the waves you see
const ROLL = [[0.1, 0.2, -1, 0.36], [0.18, -0.5, -1, 0.19], [0.32, 0.8, -0.9, 0.09]].map(([k, x, z, a]) => { const l = Math.hypot(x, z); return [k * x / l, k * z / l, a, Math.sqrt(9.81 * k)]; });
export const sea = { amp: 1, ph: 0 };
/** The home coast. East of this line is ocean: a bay that reaches in toward the east trail, then the whole east side. */
export const shoreX = z => 452 + 560 * smooth(70, 640, Math.abs(z - 10)) + 14 * Math.sin(z * 0.021) + 8 * Math.sin(z * 0.047 + 2);
/** About how many metres out to sea a point is. Below nothing is dry land. */
export function offing(x, z) { if (x < 1900) return (x - shoreX(z)) * 0.72; const u = x - 3000; return Math.max(z - (10 * Math.sin(u * 0.021 + sea.ph) + 7 * Math.sin(u * 0.049 + sea.ph * 2.3) - 2), Math.abs(u) - 215, -z - 215); }
export function swell(x, z, t) { const u = x - 3000, off = offing(x, z); let h = 0; for (const [kx, kz, a, w] of ROLL) h += a * Math.sin(kx * u + kz * z - w * t); return h * sea.amp * smooth(2, 70, off); }
/** A sheet of water that is fine near the eye and coarse far away. It moves with the eye. */
export function buildSea(scene, water) {
  const n = 150, g = new THREE.PlaneGeometry(2, 2, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, f = v => Math.sign(v) * (Math.abs(v) * 60 + Math.pow(Math.abs(v), 3.2) * 860); for (let i = 0; i < p.count; i++) { p.setX(i, f(p.getX(i))); p.setZ(i, f(p.getZ(i))); }
  const mat = new THREE.ShaderMaterial({ transparent: true, vertexShader: water.material.vertexShader, fragmentShader: water.material.fragmentShader, uniforms: { ...water.material.uniforms, uSea: { value: 1 } } }); // the same water, with the swell turned on
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; scene.add(m); return m;
}
const glf = v => v.toFixed(6);
const SWELL_GLSL = `uniform float uAmp,uSea,uPh,uTime;float offing(vec2 p){if(p.x<-1100.)return(p.x+3000.-(452.+560.*smoothstep(70.,640.,abs(p.y-10.))+14.*sin(p.y*.021)+8.*sin(p.y*.047+2.)))*.72;return max(p.y-(10.*sin(p.x*.021+uPh)+7.*sin(p.x*.049+uPh*2.3)-2.),max(abs(p.x)-215.,-p.y-215.));}
vec3 roll(vec2 p){vec3 r=vec3(0.);float q;${ROLL.map(([x, z, a, w]) => `q=${glf(x)}*p.x+${glf(z)}*p.y-${glf(w)}*uTime;r+=${glf(a)}*vec3(sin(q),${glf(x)}*cos(q),${glf(z)}*cos(q));`).join('')}return r*uAmp*smoothstep(2.,70.,offing(p));}`;

export function buildWater(scene) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...skyU, uEye: eye, uFog: { value: 0.006 }, uSea: { value: 0 }, uPh: { value: 0 }, uAmp: { value: 1 }, uBoat: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, 0)) } },
    vertexShader: SWELL_GLSL + 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);if(uSea>.5)p.y+=roll(p.xz-vec2(3000.,0.)).x;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform vec3 uTop,uHor,uSun,uGlow,uEye;uniform float uNight,uFog;uniform vec4 uBoat[10];${SWELL_GLSL}${NOISE_GLSL}${SKY_GLSL}
    void main(){float seaw=offing(w.xz-vec2(3000.,0.));if(uSea<.5?seaw>-5.:seaw<=-5.)discard;vec2 p=w.xz-vec2(uSea*3000.,0.);vec2 f=vec2(0.,uTime*.9);
    float a=vn(p*1.1+f),b=vn(p*2.3+f*1.4+4.),a2=vn(p*1.1+f+vec2(.25,0.)),b2=vn(p*2.3+f*1.4+4.+vec2(0.,.25));
    if(uSea>.5){float s1=vn(p*.16+f*.35),s2=vn(p*.16+f*.35+vec2(.12,0.)),s3=vn(p*.16+f*.35+vec2(0.,.12));a+=(s1-s2)*3.;b+=(s1-s3)*3.;}
    vec3 rl=uSea>.5?roll(p):vec3(0.);vec3 n=normalize(vec3((a-a2)*.9-rl.y*1.4,1.,(b-b2)*.9-rl.z*1.4));vec3 v=normalize(uEye-w);float fr=.08+.92*pow(1.-max(dot(n,v),0.),4.);
    float rd=abs(w.x-(64.+14.*sin(w.z*.025)));if(uSea<.5&&max(abs(w.x),abs(w.z))>282.)rd=min(rd,6.);if(uSea>.5){float off=seaw;rd=off>200.?0.:11.-off*.45+sin(uTime*.7+p.x*.08)*.6;}
    float bank=smoothstep(4.5,10.5,rd+vn(p*.7)*1.4);
    vec3 deep=mix(vec3(.03,.13,.15),vec3(.11,.24,.2),bank)*(.35+.65*(1.-uNight));vec3 c=mix(deep,mix(uHor,uTop,.35),fr);
    vec3 r=reflect(-v,n);c+=uGlow*pow(max(dot(r,uSun),0.),140.)*2.5;
    float foam=smoothstep(.62,.85,vn(p*2.+f*1.1)*bank+bank*.25);c=mix(c,(uHor+.25)*(1.-uNight*.6),foam*.45);
    if(uSea>.5){c+=vec3(.02,.09,.08)*smoothstep(.1,.6,rl.x)*(1.-uNight*.8);float cap=smoothstep(.42,.72,rl.x+(vn(p*.9+f*.6)-.5)*.5)*smoothstep(.38,.66,fb(p*.8+f*.4))*smoothstep(.7,1.3,uAmp);float wk=0.;
    for(int i=0;i<10;i++){vec4 q=uBoat[i];if(q.w<.3)continue;vec2 e=p-q.xy;float cs=cos(q.z),sn=sin(q.z),lz=e.x*sn+e.y*cs,lx=e.x*cs-e.y*sn;if(lz>10.||lz<-70.||abs(lx)>26.)continue;float back=8.-lz,arm=2.+back*.2,life=smoothstep(72.,0.,back)*min(1.,q.w/6.);
    wk+=life*(smoothstep(1.6+back*.03,0.,abs(abs(lx)-arm))*step(0.,back)*.8+smoothstep(2.6,.4,abs(lx))*step(14.,back)*.75);wk+=smoothstep(3.6,2.4,abs(lx))*step(abs(lz),7.5)*min(1.,q.w/5.)*.35;}
    float br=smoothstep(.3,.62,fb(p*1.3+f*.5)),fo=clamp(cap*.7+wk*(.25+.75*br),0.,1.);c=mix(c,(uHor*.5+.62)*(1.-uNight*.7),fo*.8);}
    float d=length(uEye-w);c=mix(c,airFog(uHor,w-uEye),1.-exp(-d*d*uFog*uFog));gl_FragColor=vec4(c,mix(.9,.66,bank));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
  }));
  m.position.y = 0; scene.add(m); return m;
}

function sway(mat, amount, fade) {
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = time; s.uniforms.uEye = eye;
    s.vertexShader = 'uniform float uTime;uniform vec3 uEye;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip=vec3(instanceMatrix[3]);
      ${fade ? 'float fd=1.-smoothstep(34.,58.,distance(ip.xz,uEye.xz));transformed*=fd;' : ''}
      float sw=sin(uTime*1.6+ip.x*.35+ip.z*.27)+.5*sin(uTime*3.7+ip.x*1.3);
      transformed.x+=sw*${amount}*position.y*position.y;transformed.z+=sw*${amount}*.6*position.y*position.y;
      #endif`);
    if (fade) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  return mat;
}

export const open = (x, z, pad = 0, old = false) => {
  const lim = old ? 184 : 280; if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
  if (!old) { if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r * 1.3 + pad) return false; for (const s of PLACES) if (Math.hypot(x - s.x, z - s.z) < s.r + pad) return false; }
  if (Math.abs(x - riverX(z)) < 13 + pad) return false;
  if (z < 0 && z > -150 && Math.abs(x - roadX(z)) < 5 + pad) return false;
  for (const k in SITES) if (Math.hypot(x - SITES[k].x, z - SITES[k].z) < SITES[k].r * (k === 'home' ? 0.86 : 0.95) + pad) return false;
  return (old ? oldSlope : slopeAt)(x, z) < 0.75;
};

export function buildGrass(scene) {
  const r = rng(77), pos = [], nor = [], col = [];
  if (ART.ok) for (let b = 0; b < 13; b++) { // curved, tapering blades
    const a = r() * 6.28, ox = (r() - 0.5) * 0.7, oz = (r() - 0.5) * 0.7, h = 0.13 + r() * r() * 0.34, w = 0.0045 + r() * 0.004, dx = Math.cos(a) * w, dz = Math.sin(a) * w, l = 0.06 + r() * 0.2, lx = -Math.sin(a) * l, lz = Math.cos(a) * l, at = t => [ox + lx * t * t, h * (t - 0.18 * t * t), oz + lz * t * t], sh = [[0.3, 0.34, 0.26], [0.72, 0.76, 0.62], [1.25, 1.25, 1]];
    const row = [0, 0.55, 1].map((t, i) => { const c = at(t), k = [1, 0.8, 0][i]; return [[c[0] - dx * k, c[1], c[2] - dz * k], [c[0] + dx * k, c[1], c[2] + dz * k]]; });
    for (const [i, j] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0], [1, 0], [1, 1], [2, 0]]) { pos.push(...row[i][j]); nor.push(lx * 0.8, 1, lz * 0.8); col.push(...sh[i]); }
  }
  else for (let b = 0; b < 5; b++) {
    const a = r() * 6.28, ox = (r() - 0.5) * 0.5, oz = (r() - 0.5) * 0.5, h = 0.3 + r() * 0.35, w = 0.035, dx = Math.cos(a) * w, dz = Math.sin(a) * w, lx = (r() - 0.5) * 0.25, lz = (r() - 0.5) * 0.25;
    pos.push(ox - dx, 0, oz - dz, ox + dx, 0, oz + dz, ox + lx, h, oz + lz); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    col.push(0.42, 0.45, 0.35, 0.42, 0.45, 0.35, 1.25, 1.25, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), '.12', true);
  const fb = new Builder(); fb.box(0.012, 0.36, 0.012, 0x4a5a3a, { y: 0.18 }); for (let i = 0; i < 5; i++) fb.box(0.05, 0.012, 0.03, 0xffffff, { x: Math.cos(i * 1.257) * 0.035, z: -Math.sin(i * 1.257) * 0.035, y: 0.37, ry: i * 1.257, rz: 0.35 }); fb.ball(0.02, 0xd8c060, { y: 0.375 }); const fg = fb.geometry(); // wildflowers
  const chunks = [], CH = 24, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let cx = -288; cx < 288; cx += CH) for (let cz = -288; cz < 288; cz += CH) {
    const list = [], outer = cx < -192 || cx >= 192 || cz < -192 || cz >= 192;
    for (let i = 0; i < (ART.ok && !ART.touch ? 1900 : 620) * (outer ? 0.6 : 1); i++) {
      const x = cx + r() * CH, z = cz + r() * CH, y = heightAt(x, z);
      if (y < 0.7 || slopeAt(x, z) > 0.8 || Math.hypot(x, z) < 13 + r() * 5 || ashAt(x, z) > 0.35 || (z < 0 && z > -150 && Math.abs(x - roadX(z)) < 2.8)) continue;
      const n = fbm(x * 0.04, z * 0.04, 3); if (r() > 0.35 + n) continue; list.push([x, y, z, n]);
    }
    if (!list.length) continue;
    const blooms = [], m = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach(([x, y, z, n], i) => {
      const s = 0.7 + r() * 0.8; M.compose(new THREE.Vector3(x, y - 0.03, z), q.setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(s, s, s)); m.setMatrixAt(i, M);
      const k = r(); if (k < 0.05) blooms.push([x, y, z]); c.setHex(ART.ok ? (n < 0.42 ? 0x8d8850 : n > 0.55 ? 0x536b30 : 0x66783a) : n < 0.42 ? 0xa39a4c : n > 0.55 ? 0x4c7f33 : 0x6f9438); m.setColorAt(i, c);
    });
    m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); chunks.push(m); m.userData = { x: cx + CH / 2, z: cz + CH / 2 };
    if (!blooms.length) continue;
    const f = new THREE.InstancedMesh(fg, mat, blooms.length), hue = [0xe0524a, 0xf4eef8, 0x8576dd, 0xf2c94a][(r() * 4) | 0];
    blooms.forEach(([x, y, z], i) => { const s = 0.7 + r() * 0.6; M.compose(new THREE.Vector3(x + 0.2, y - 0.02, z), q.setFromAxisAngle(up, r() * 6), new THREE.Vector3(s, s, s)); f.setMatrixAt(i, M); f.setColorAt(i, c.setHex(hue)); });
    f.computeBoundingSphere(); scene.add(f); chunks.push(f); f.userData = m.userData;
  }
  for (const m of chunks) m.full = m.count;
  return Object.assign(p => { for (const m of chunks) { const d = Math.hypot(m.userData.x - p.x, m.userData.z - p.z), far = 46 + 30 * Math.min(1, ART.dense); m.visible = d < far; if (m.visible) m.count = Math.ceil(m.full * ART.dense * clamp(1.32 - d / 52, 0.16, 1)); } }, { geo: g, mat, bloom: fg }); // thinner with distance, where single blades cannot be seen
}

function treeGeo(kind, seed) {
  const b = new Builder(), r = rng(seed);
  if (kind === 'pine') {
    b.cyl(0.13, 0.26, 2.6, 7, 0x5a3f2a, { y: 1.3 });
    for (let i = 0; i < 6; i++) { const t = i / 5; const g = new THREE.ConeGeometry(1.9 * (1 - t * 0.78), 1.7, 9, 1); b.add(g, [0x2c5135, 0x33603a, 0x3b6b3e][i % 3], { y: 2 + i * 0.92, ry: r() * 6, rx: (r() - 0.5) * 0.08, jit: 0.2, seed: seed + i, shade: 0.25 }); }
  } else if (kind === 'oak') {
    b.cyl(0.2, 0.36, 2.8, 8, 0x604832, { y: 1.4, jit: 0.05 });
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); b.cyl(0.06, 0.13, 1.8, 5, 0x604832, { x: Math.cos(a) * 0.55, y: 3, z: Math.sin(a) * 0.55, rz: -Math.cos(a) * 0.7, rx: Math.sin(a) * 0.7 }); }
    const g = [0x4e7a30, 0x5b8a37, 0x6a9940, 0x456f2e];
    for (let i = 0; i < 11; i++) { const a = i * 2.4, rad = i < 8 ? 1.35 : 0.5; const s = 0.85 + r() * 0.55; b.add(new THREE.IcosahedronGeometry(s, 1), g[i % 4], { x: Math.cos(a) * rad * (0.7 + r() * 0.5), y: 3.5 + r() * 1.5 + (i > 7 ? 0.9 : 0), z: Math.sin(a) * rad * (0.7 + r() * 0.5), jit: 0.22, seed: seed + i, shade: 0.3 }); }
  } else if (kind === 'birch') {
    b.cyl(0.09, 0.15, 4.4, 7, 0xd9d6cb, { y: 2.2 });
    for (let i = 0; i < 7; i++) b.box(0.17, 0.05, 0.12, 0x3a3733, { y: 0.5 + i * 0.5, x: (i % 2 - 0.5) * 0.1, ry: i });
    for (let i = 0; i < 8; i++) { const a = i * 2.4; b.add(new THREE.IcosahedronGeometry(0.62 + r() * 0.3, 1), [0x9ab04a, 0xb0b24c, 0x86a445][i % 3], { x: Math.cos(a) * 0.65, y: 3.2 + i * 0.3, z: Math.sin(a) * 0.65, sy: 1.2, jit: 0.2, seed: seed + i, shade: 0.25 }); }
  } else { // dead
    b.cyl(0.05, 0.24, 4, 6, 0x2b2522, { y: 2, jit: 0.08 });
    for (let i = 0; i < 6; i++) { const a = i * 2.2, y = 1.6 + i * 0.38; b.cyl(0.02, 0.07, 1.4, 4, 0x2b2522, { x: Math.cos(a) * 0.5, y: y + 0.4, z: Math.sin(a) * 0.5, rz: -Math.cos(a) * 0.9, rx: Math.sin(a) * 0.9 }); }
  }
  return b.geometry();
}
function rockGeo(kind) {
  const b = new Builder(), r = rng(kind === 'gold' ? 9 : 5);
  for (let i = 0; i < 5; i++) { const s = i ? 0.45 + r() * 0.5 : 1.15, a = i * 1.5; b.add(new THREE.IcosahedronGeometry(s, 1), [0x8b8a86, 0x7b7974, 0x98968f][i % 3], { x: i ? Math.cos(a) * 1.05 : 0, y: s * 0.45, z: i ? Math.sin(a) * 1.05 : 0, sy: 0.85, jit: 0.28, seed: i + 3, shade: 0.2 }); }
  if (kind === 'gold') for (let i = 0; i < 16; i++) { const a = r() * 6.28, e = 0.2 + r() * 1; b.add(new THREE.OctahedronGeometry(0.11 + r() * 0.12), 0xf0b52e, { x: Math.cos(a) * Math.cos(e) * 1.1, y: 0.42 + Math.sin(e) * 0.95, z: Math.sin(a) * Math.cos(e) * 1.1, ry: r() * 6, rx: r() * 6 }); }
  return b.geometry();
}
function bushGeo() {
  const b = new Builder(), r = rng(31);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; b.add(new THREE.IcosahedronGeometry(0.42 + r() * 0.15, 1), [0x3f6b34, 0x4b7a3a][i % 2], { x: Math.cos(a) * 0.42, y: 0.38 + r() * 0.2, z: Math.sin(a) * 0.42, jit: 0.2, seed: i, shade: 0.3 }); }
  for (let i = 0; i < 34; i++) { const a = r() * 6.28, e = r() * 1.4; b.add(new THREE.OctahedronGeometry(0.055), 0xc0243c, { x: Math.cos(a) * Math.cos(e) * 0.82, y: 0.4 + Math.sin(e) * 0.5, z: Math.sin(a) * Math.cos(e) * 0.82 }); }
  return b.geometry();
}

export const GAIN = { tree: 'wood', bush: 'food', stone: 'stone', gold: 'gold', iron: 'iron' };
const AMOUNT = { tree: 36, bush: 70, stone: 160, gold: 140, iron: 180 }, RAD = { tree: 0.45, bush: 0.7, stone: 1.3, gold: 1.3, iron: 1.3 };

const POSE = new THREE.Matrix4(), PV = new THREE.Vector3(), PQ = new THREE.Quaternion(), PU = new THREE.Vector3(0, 1, 0), PS = new THREE.Vector3(), PC = new THREE.Color();
export class Nodes {
  constructor(scene) {
    this.scene = scene; this.list = []; this.grid = new Map(); this.falling = [];
    const r = rng(2024), groups = {}, up = new THREE.Vector3(0, 1, 0);
    const put = (type, geo, x, z, s) => {
      const n = { id: this.list.length, type, geo, x, z, y: heightAt(x, z), s, rot: r() * 6.28, amount: AMOUNT[type], r: RAD[type] * (type === 'tree' ? s : 1), tint: 0.82 + r() * 0.34 };
      this.list.push(n); (groups[geo + '|' + Math.floor(x / 110) + '|' + Math.floor(z / 110)] ||= []).push(n);
      const k = this.key(x, z); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(n);
    };
    const far = (x, z, d) => { for (const n of this.near(x, z)) if (Math.hypot(n.x - x, n.z - z) < d) return false; return true; };
    // Hand-placed camp resources, so the opening always works
    [[14, -21], [16.5, -19.5], [19, -22], [-17, 18], [-19.5, 20.5], [-15, 21.5], [22, 14], [24, 16.5]].forEach(p => put('bush', 'bush', ...p, 1));
    [[27, -14], [30, -10.5], [31, -15.5], [-24, -26], [-27, -23.5]].forEach(p => put('stone', 'stone', ...p, 1));
    [[-36, -20], [-39, -16.5], [-40, -21.5], [40, -36]].forEach(p => put('gold', 'gold', ...p, 1));
    for (let i = 0; i < 9000 && this.list.length < 1150; i++) {
      const x = (r() - 0.5) * 368, z = (r() - 0.5) * 368; if (!open(x, z, 0, true)) continue;
      const n = fbm(x * 0.022 + 5, z * 0.022 + 80, 3), ash = ashAt(x, z);
      if (r() > smooth(0.4, 0.62, n) * 1.1 + 0.05) continue; if (!far(x, z, 2.7)) continue;
      const kind = ash > 0.3 ? 'dead' : fbm(x * 0.012, z * 0.012 + 50, 2) > 0.52 || oldHeight(x, z) > 9 ? 'pine' : r() < 0.25 ? 'birch' : 'oak';
      put('tree', kind + (r() < 0.5 ? 0 : 1), x, z, 0.85 + r() * 0.65);
    }
    let c = 0; for (let i = 0; i < 4000 && c < 74; i++) { const x = (r() - 0.5) * 340, z = (r() - 0.5) * 340; if (!open(x, z, 2, true) || Math.hypot(x, z) < 48 || !far(x, z, 4)) continue; const k = r(); const t = k < 0.45 ? 'bush' : k < 0.78 ? 'stone' : 'gold'; put(t, t, x, z, 1); c++; }
    // Iron came later, so it goes last: older saves count nodes by number
    { const q = rng(555); c = 0; for (const [x, z] of [[-31, -30], [36, -27], [-44, 12], [33, 30], [-30, 38]]) if (far(x, z, 3.2)) { put('iron', 'iron', x, z, 1); c++; } for (let i = 0; i < 4000 && c < 22; i++) { const x = (q() - 0.5) * 330, z = (q() - 0.5) * 330; if (!open(x, z, 2, true) || Math.hypot(x, z) < 46 || !far(x, z, 4.5)) continue; put('iron', 'iron', x, z, 1); c++; } }

    // Empty places kept for finds: ore and berries that turn up somewhere new. Last in the list, so saves still count right
    this.goal = {}; this.camp = 17; for (const n of this.list) this.goal[n.type] = (this.goal[n.type] || 0) + 1; this.base = this.list.length; const near5 = this.list.filter(n => n.type === 'iron').slice(0, 5); for (const n of this.list) n.start = n.id < this.camp || near5.includes(n);
    for (const t of ['bush', 'stone', 'gold', 'iron']) for (let i = 0; i < this.goal[t]; i++) { const n = { id: this.list.length, type: t, geo: t, x: 0, z: -900, y: -50, s: 1, rot: r() * 6.28, amount: 0, r: RAD[t], tint: 0.82 + r() * 0.34, spare: true, hidden: false }; this.list.push(n); (groups[t + '|spare'] ||= []).push(n); }

    // The outer land. Its trees and spare ore come after everything older, so nothing older changes its number
    { const q = rng(9091); let t = 0; for (let i = 0; i < 12000 && t < 1050; i++) { const x = (q() - 0.5) * 560, z = (q() - 0.5) * 560; if (Math.max(Math.abs(x), Math.abs(z)) < 186 || !open(x, z)) continue; const n = fbm(x * 0.022 + 5, z * 0.022 + 80, 3); if (q() > smooth(0.38, 0.6, n) * 1.1 + 0.06 || !far(x, z, 2.7)) continue; const kind = fbm(x * 0.012, z * 0.012 + 50, 2) > 0.5 || heightAt(x, z) > 9 ? 'pine' : q() < 0.25 ? 'birch' : 'oak'; put('tree', kind + (q() < 0.5 ? 0 : 1), x, z, 0.85 + q() * 0.75); t++; } this.goal.tree += t; }
    this.rich = {}; for (const [t, k] of [['bush', 14], ['stone', 14], ['gold', 9], ['iron', 9]]) { this.rich[t] = k; for (let i = 0; i < k; i++) { const n = { id: this.list.length, type: t, geo: t, x: 0, z: -900, y: -50, s: 1.35, rot: r() * 6.28, amount: 0, r: RAD[t] * 1.3, tint: 0.9 + r() * 0.3, spare: true, rich: true, hidden: false }; this.list.push(n); (groups[t + '|spare'] ||= []).push(n); } }

    if (ART.ok) return this.detailed(groups);
    this.geos = { bush: bushGeo(), stone: rockGeo('stone'), gold: rockGeo('gold') }; this.geos.iron = this.geos.stone;
    for (const k of ['pine', 'oak', 'birch', 'dead']) { this.geos[k + 0] = treeGeo(k, 11); this.geos[k + 1] = treeGeo(k, 58); }
    const mat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), '.0011', false);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    for (const k in groups) {
      const g = groups[k], geo = k.split('|')[0], still = !/pine|oak|birch|dead/.test(geo);
      const m = new THREE.InstancedMesh(this.geos[geo], still ? MAT : mat, g.length); m.castShadow = m.receiveShadow = true;
      g.forEach((n, i) => { n.mesh = m; n.i = i; M.compose(new THREE.Vector3(n.x, n.y - 0.08, n.z), q.setFromAxisAngle(up, n.rot), new THREE.Vector3(n.s, n.s, n.s).multiplyScalar(n.amount > 0 ? 1 : 0)); m.setMatrixAt(i, M); m.setColorAt(i, col.copy(this.shade(n))); });
      m.computeBoundingSphere(); if (k.endsWith('spare')) m.frustumCulled = false; scene.add(m);
    }
  }
  /** Two versions of every plant and rock: full detail close by, a light one far away. */
  detailed(groups) {
    leafReady(); this.art = {}; const n = (a, b) => ({ wood: geo(a), leaf: b && geo(b) });
    for (const k of ['pine', 'oak', 'birch', 'dead']) for (const i of [0, 1]) this.art[k + i] = [n(`t_${k}${i}`, k !== 'dead' && `tl_${k}${i}`), n(`f_${k}${i}`, k !== 'dead' && `fl_${k}${i}`)];
    this.art.stone = [n('n_stone'), n('nf_stone')]; this.art.gold = [n('n_gold'), n('nf_gold')]; this.art.iron = this.art.stone; this.art.bush = [n('n_bush', 'nl_bush'), n('nf_bush', 'nfl_bush')];
    const count = {}, tree = g => /pine|oak|birch|dead/.test(g); for (const q of this.list) count[q.geo] = (count[q.geo] || 0) + 1; this.close = {}; this.dirty = true; this.spot = new THREE.Vector2(1e9, 0);
    const make = (g, m, k, far) => { const o = new THREE.InstancedMesh(g, m, k); o.setColorAt(0, new THREE.Color(1, 1, 1)); o.castShadow = !far; o.receiveShadow = true; this.scene.add(o); return o; };
    for (const k in groups) { const g = groups[k], a = this.art[k.split('|')[0]][1], ms = [make(a.wood, SOLID_FAR, g.length, true)]; if (a.leaf) ms.push(make(a.leaf, LEAF_FAR, g.length, true)); g.forEach((q, i) => { q.far = ms; q.i = i; for (const m of ms) { m.setMatrixAt(i, this.pose(q)); m.setColorAt(i, this.shade(q)); } }); for (const m of ms) { m.computeBoundingSphere(); if (k.endsWith('spare')) m.frustumCulled = false; } }
    for (const k in count) { const a = this.art[k][0], c = Math.min(count[k], 400); this.close[k] = [make(a.wood, tree(k) ? SOLID_SWAY : SOLID, c), a.leaf && make(a.leaf, LEAF, c)].filter(Boolean); for (const m of this.close[k]) { m.count = 0; m.frustumCulled = false; } }
  }
  pose(n) { return POSE.compose(PV.set(n.x, n.y - 0.08, n.z), PQ.setFromAxisAngle(PU, n.rot), PS.setScalar(n.amount > 0 ? n.s : 0)); }
  shade(n) { return n.type === 'iron' ? PC.setRGB(n.tint * 0.78, n.tint * 0.42, n.tint * 0.3) : PC.setRGB(n.tint, n.tint, n.tint * 0.95); }
  follow() { // refill the close-up set when the eye has moved
    const e = eye.value; if (!this.dirty && Math.hypot(e.x - this.spot.x, e.z - this.spot.y) < 1.5) return; this.dirty = false; this.spot.set(e.x, e.z); const used = {}, R = nearU.value;
    for (const n of this.list) { if (n.amount <= 0 || Math.hypot(n.x - e.x, n.z - e.z) > R + 1.6) continue; const ms = this.close[n.geo], i = used[n.geo] || 0; if (i >= ms[0].instanceMatrix.count) continue; used[n.geo] = i + 1; this.pose(n); this.shade(n); for (const m of ms) { m.setMatrixAt(i, POSE); m.setColorAt(i, PC); } }
    for (const k in this.close) for (const m of this.close[k]) { m.count = used[k] || 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  }
  key(x, z) { return Math.floor(x / 8) * 1000 + Math.floor(z / 8); }
  *near(x, z) { const cx = Math.floor(x / 8), cz = Math.floor(z / 8); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const g = this.grid.get((cx + i) * 1000 + cz + j); if (g) for (const n of g) if (n.amount > 0) yield n; } if (this.wild) yield* this.wild.near(x, z); }
  /** Puts a find somewhere new. */
  place(n, x, z, amount = AMOUNT[n.type], hidden = false) {
    if (n.amount > 0) this.remove(n, false); const o = this.grid.get(this.key(n.x, n.z)), i = o ? o.indexOf(n) : -1; if (i >= 0) o.splice(i, 1);
    x = Math.round(x * 100) / 100; z = Math.round(z * 100) / 100; n.x = x; n.z = z; n.y = heightAt(x, z); n.hidden = hidden; const k = this.key(x, z); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(n); this.restore(n, amount);
  }
  /** Everything back to how the valley began, with no finds yet. */
  reset() { for (const n of this.list) if (n.spare) { n.hidden = false; if (n.amount > 0) this.remove(n, false); } else this.restore(n); }
  count(type) { let c = 0; for (const n of this.list) if (n.type === type && n.amount > 0) c++; return c; }
  nearest(type, x, z, max = 160) { let b = null, bd = max; for (const n of this.list) { if (n.type !== type || n.amount <= 0 || n.hidden) continue; const d = Math.hypot(n.x - x, n.z - z) + (n.claims || 0) * 5; if (d < bd) { bd = d; b = n; } } return b; }
  take(n, k, dirx = 1, dirz = 0) { const g = Math.min(k, n.amount); n.amount -= g; if (n.amount <= 0) this.remove(n, true, dirx, dirz); return g; }
  remove(n, fx, dx = 1, dz = 0) {
    if (n.wild) return n.wild(fx, dx, dz);
    n.amount = 0;
    if (this.art) { for (const m of n.far) { m.setMatrixAt(n.i, this.pose(n)); m.instanceMatrix.needsUpdate = true; } this.dirty = true; if (!fx || n.type !== 'tree') return; const g = new THREE.Group(), a = this.art[n.geo][0]; for (const [q, t] of [[a.wood, SOLID], [a.leaf, LEAF]]) if (q) { const m = new THREE.Mesh(q, t); m.castShadow = true; g.add(m); } g.scale.setScalar(n.s); g.rotation.y = n.rot; const piv = new THREE.Group(); piv.position.set(n.x, n.y, n.z); piv.add(g); this.scene.add(piv); this.falling.push({ piv, t: 0, ax: new THREE.Vector3(dz, 0, -dx).normalize() }); return; }
    n.mesh.setMatrixAt(n.i, new THREE.Matrix4().makeScale(0, 0, 0)); n.mesh.instanceMatrix.needsUpdate = true;
    if (fx && n.type === 'tree') {
      const m = new THREE.Mesh(this.geos[n.geo], MAT); m.scale.setScalar(n.s); m.castShadow = true;
      const piv = new THREE.Group(); piv.position.set(n.x, n.y, n.z); m.rotation.y = n.rot; piv.add(m); this.scene.add(piv);
      this.falling.push({ piv, t: 0, ax: new THREE.Vector3(dz, 0, -dx).normalize() });
    }
  }
  /** Puts a saved amount back (or the full amount when none is given). */
  restore(n, amount = AMOUNT[n.type]) {
    if (amount <= 0) return n.amount > 0 && this.remove(n, false);
    if (this.art) { const was = n.amount; n.amount = amount; n.claims = 0; if (was <= 0) { for (const m of n.far) { m.setMatrixAt(n.i, this.pose(n)); m.instanceMatrix.needsUpdate = true; } this.dirty = true; } return; }
    if (n.amount <= 0) { n.mesh.setMatrixAt(n.i, new THREE.Matrix4().compose(new THREE.Vector3(n.x, n.y - 0.08, n.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), n.rot), new THREE.Vector3(n.s, n.s, n.s))); n.mesh.instanceMatrix.needsUpdate = true; }
    n.amount = amount; n.claims = 0;
  }
  full(n) { return AMOUNT[n.type] * (n.rich ? 3 : 1); }
  update(dt) { if (this.art) this.follow(); for (const f of this.falling) { f.t += dt; const a = Math.min(1.5, f.t * f.t * 1.1); f.piv.quaternion.setFromAxisAngle(f.ax, a); if (f.t > 2.6) f.piv.position.y -= dt * 1.2; if (f.t > 4.2) { this.scene.remove(f.piv); f.done = 1; } } this.falling = this.falling.filter(f => !f.done); }
}

// Sky colours through the day. t: 0 midnight, .25 dawn, .5 noon, .75 dusk
const KEY = [
  [0.00, 0x0c1530, 0x24324f, 0x223355], [0.20, 0x101b3a, 0x3a4560, 0x443a55], [0.255, 0x3f5f92, 0xe8a27c, 0xff9a5a], [0.33, 0x3f7fc4, 0xbfd6e2, 0xffe2b0],
  [0.50, 0x2f74c4, 0xb4d2e6, 0xfff0d2], [0.67, 0x3a76bb, 0xd6d2bd, 0xffdb9c], [0.745, 0x3a4a86, 0xe88a5c, 0xff7a3c], [0.80, 0x18234a, 0x5c4a66, 0x7a3a44], [0.86, 0x0c1530, 0x24324f, 0x223355], [1.0, 0x0c1530, 0x24324f, 0x223355]];
const ca = new THREE.Color(), cb = new THREE.Color();
export function setSky(t, sun, hemi, fog) {
  let i = 0; while (KEY[i + 1][0] < t) i++; const A = KEY[i], B = KEY[i + 1], k = (t - A[0]) / (B[0] - A[0]);
  const mix = (o, n) => o.copy(ca.setHex(A[n])).lerp(cb.setHex(B[n]), k);
  mix(skyU.uTop.value, 1); mix(skyU.uHor.value, 2); mix(skyU.uGlow.value, 3);
  const a = (t - 0.25) * Math.PI * 2, s = skyU.uSun.value.set(Math.cos(a) * 0.85, Math.sin(a), 0.45).normalize();
  const day = smooth(-0.08, 0.22, s.y), night = 1 - smooth(-0.34, 0.03, s.y); skyU.uNight.value = night;
  const d = night > 0.5 ? new THREE.Vector3(-s.x, Math.max(-s.y, 0.35), -s.z).normalize() : s.clone().setY(Math.max(s.y, 0.12)).normalize();
  sun.color.copy(skyU.uGlow.value).lerp(cb.setHex(0xfff3e0), day * 0.6); if (night > 0.5) sun.color.setHex(0x8fa9e0);
  sun.intensity = night > 0.5 ? 1.35 * smooth(0.5, 1, night) : 3.1 * smooth(-0.1, 0.25, s.y);
  hemi.color.copy(skyU.uTop.value).lerp(skyU.uHor.value, 0.55); hemi.groundColor.setHex(0x55503c); hemi.intensity = 1.35 + night * 2.1 + smooth(0.35, 0, Math.abs(s.y)) * 0.7;
  air(skyU, night); fog.color.copy(skyU.uHor.value); sunU.dir.value.copy(d); sunU.col.value.copy(sun.color).multiplyScalar(sun.intensity * 0.5);
  if (ART.ok) hemi.intensity *= 0.3 + 0.75 * (1 - smooth(-0.05, 0.4, s.y)); // the sky itself lights the scene now
  return { dir: d, night };
}
