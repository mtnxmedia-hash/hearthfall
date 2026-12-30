// Loads the surfaces and models made in Blender, and holds the materials that draw them.
import * as THREE from 'three';
import { heights, reliefU, fineU, depU, solidHead, solidTurn, solidLights, groundHead, watch } from './fx.js';

export const ART = { ok: false, dense: 1, touch: matchMedia('(pointer:coarse)').matches };
const geos = {}, raw = {}, late = {}; let info = [], uAlb = { value: null }, uNor = { value: null }, uMet = { value: null };
export const windTime = { value: 0 }, eyeAt = { value: new THREE.Vector3() }, sunU = { dir: { value: new THREE.Vector3(0, 1, 0) }, col: { value: new THREE.Color() } };
const bytes = s => { const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a; };
const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`missing ${src}`)); i.src = src; });
const breathe = () => new Promise(r => setTimeout(r));

export async function loadArt(say) {
  try {
    info = await (await fetch('assets/textures.json')).json();
    const N = ART.touch ? 512 : 1024, L = info.length, alb = new Uint8Array(N * N * 4 * L), nor = new Uint8Array(N * N * 4 * L); let done = 0; const all = L * 2 + 9, step = () => say(++done / all);
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, -1, 0, N); // image up is +v
    const models = ['life', 'build', 'world', 'boats', 'powder', 'wild', 'caves', 'cattle', 'dungeon', 'family', 'mounts', 'winter', 'harbor', 'sea', 'wizard'].map(async k => { const j = await (await fetch(`assets/models-${k}.json`)).json(); if (k === 'boats') Object.assign(late, j); else Object.assign(raw, j); step(); });
    const pics = info.flatMap((_, i) => [['c', alb], ['n', nor]].map(([s, to]) => pic(`assets/${String(i).padStart(2, '0')}_${s}.jpg`).then(im => ({ im, i, to }))));
    for (const p of pics) { const { im, i, to } = await p; g.drawImage(im, 0, 0, N, N); to.set(g.getImageData(0, 0, N, N).data, N * N * 4 * i); if (to === nor) heights(nor, N, info, i); step(); await breathe(); }
    const arr = (d, srgb) => { const t = new THREE.DataArrayTexture(d, N, N, L); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = ART.touch ? 2 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    uAlb.value = arr(alb, true); uNor.value = arr(nor, false); uMet.value = info.map(t => t.metal);
    const lv = new THREE.Texture(await pic('assets/leaves.png')); lv.colorSpace = THREE.SRGBColorSpace; lv.anisotropy = 4; lv.needsUpdate = true; LEAF.map = lv; step();
    await Promise.all(models); Object.assign(raw, late); ART.ok = true;
  } catch (e) { console.warn('Detailed art did not load, using the simple models.', e); }
}

/** A Blender model as geometry. Vertex colour is stored as sqrt(colour / 2.5). */
export function geo(name) {
  if (geos[name]) return geos[name]; const r = raw[name]; if (!r) return null;
  const n = r.n, p16 = new Int16Array(bytes(r.p).buffer), u16 = new Int16Array(bytes(r.u).buffer), n8 = new Int8Array(bytes(r.nr).buffer), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), ib = bytes(r.i).buffer;
  for (let i = 0; i < n * 3; i++) pos[i] = p16[i] * r.ps; for (let i = 0; i < n * 2; i++) uv[i] = u16[i] * r.us;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n8, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(bytes(r.c), 3, true)); g.setAttribute('aLay', new THREE.BufferAttribute(bytes(r.l), 1));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(ib) : new Uint16Array(ib), 1)); if (r.s) { g.userData.slot = bytes(r.s); g.userData.bones = bytes(r.b); }
  g.computeBoundingSphere(); g.computeBoundingBox(); delete raw[name]; return geos[name] = g;
}

const SWAY = k => `#ifdef USE_INSTANCING
  vec3 ip=vec3(instanceMatrix[3]);float sw=sin(uTime*1.3+ip.x*.35+ip.z*.27)+.5*sin(uTime*3.1+ip.x*1.3);
  transformed.x+=sw*${k}*position.y*position.y;transformed.z+=sw*${k}*.6*position.y*position.y;`;
const COLOR = `vColor=color*color*2.5;
  #ifdef USE_INSTANCING_COLOR
  vColor*=instanceColor.rgb;
  #endif`;
const FAR = 'float fd=distance(ip.xz,uEye.xz);if(fd<uNear)transformed*=0.;';
export const nearU = { value: 46 };

/** Every solid surface in one material: the layer number on each vertex picks wood, stone, cloth, steel... */
function solidMat({ sway, far, plain } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uAlb, uNor, uMet, uTime: windTime, uEye: eyeAt, uNear: nearU, uDep: depU, uRelief: plain ? { value: 0 } : reliefU, uFine: plain ? { value: 0 } : fineU });
    s.vertexShader = 'attribute float aLay;flat varying float vLay;varying vec2 vT;uniform float uTime,uNear;uniform vec3 uEye;\n' + s.vertexShader.replace('#include <color_vertex>', COLOR + '\nvLay=aLay;vT=uv;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (sway || far ? SWAY(typeof sway === 'string' ? sway : '.0011') + (far ? FAR : '') + '\n#endif' : ''));
    s.fragmentShader = `flat varying float vLay;varying vec2 vT;uniform sampler2DArray uAlb,uNor;uniform float uMet[${info.length || 1}];vec3 aN;\n` + solidLights(s.fragmentShader).replace('void main() {', solidHead(info) + 'void main() {')
      .replace('#include <map_fragment>', 'vec3 tc=vec3(relief(vT,vLay),vLay);diffuseColor.rgb*=texture(uAlb,tc).rgb*gRel;aN=texture(uNor,tc).rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*aN.b;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*uMet[int(vLay+.5)]*.92;')
      .replace('#include <normal_fragment_maps>', `{vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vT),s1=dFdy(vT);vec3 N=normal,a1=cross(q1,N),a0=cross(N,q0);vec3 T=a1*s0.x+a0*s1.x,B=a1*s0.y+a0*s1.y;float dt=max(dot(T,T),dot(B,B));float sc=dt==0.?0.:inversesqrt(dt);vec2 k=aN.xy*2.-1.;normal=normalize(T*sc*k.x+B*sc*k.y+N*sqrt(max(.05,1.-dot(k,k))));${solidTurn()}}`);
  };
  m.customProgramCacheKey = () => `solid${sway || 0}${far ? 1 : 0}`; return m;
}
/** The same surface, dyed: sails and banners in a country's colour. */
export const dyed = c => { const m = solidMat(); m.color.setHex(c); return m; };
export const SOLID = solidMat(), SOLID_SWAY = solidMat({ sway: 1 }), SOLID_FAR = solidMat({ sway: 1, far: 1 }), SOLID_PLAIN = solidMat({ plain: 1 }); [SOLID, SOLID_SWAY, SOLID_FAR, SOLID_PLAIN].forEach(watch);
/** Skin that bends as the animal swims. u: how far through the stroke, how wide, half its length. Whales beat up and down, fish side to side. */
export function swimmer(u, side) { const m = solidMat(), base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); s.uniforms.uSwim = u; s.vertexShader = 'uniform vec4 uSwim;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat sz=clamp((uSwim.z-position.z)/(2.*uSwim.z),0.,1.1);transformed.${side ? 'x' : 'y'}+=sin(uSwim.x-sz*3.)*uSwim.y*sz*sz;`); }; m.customProgramCacheKey = () => 'swim' + (side ? 1 : 0); return watch(m); }
let KELP = null; export const kelpMat = () => KELP ||= watch(solidMat({ sway: '.03' }));
/** Foes keep exactly the look players have learned to read. */
export const plainly = root => { root.traverse(o => { if (o.material === SOLID) o.material = SOLID_PLAIN; }); return root; };
export const layerNames = () => info.map(t => t.name);

/** Leaves: photographed twigs on cards, lit from behind when the sun is low. */
function leafMat(far) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, alphaTest: 0.42 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: windTime, uEye: eyeAt, uNear: nearU, uSunD: sunU.dir, uSunC: sunU.col });
    s.vertexShader = 'uniform float uTime,uNear;uniform vec3 uEye;\n' + s.vertexShader.replace('#include <color_vertex>', COLOR).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY('.0011') + 'float fl=sin(uTime*4.+position.x*5.+position.z*4.+ip.x)*.018;transformed+=vec3(fl,fl*.6,-fl);' + (far ? FAR : '') + '\n#endif');
    s.fragmentShader = 'uniform vec3 uSunD,uSunC;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat mp=max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*1024.));diffuseColor.a*=1.+mp*.22;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', 'vec3 sd=normalize((viewMatrix*vec4(uSunD,0.)).xyz);float bk=pow(max(dot(normalize(vViewPosition),-sd),0.),3.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.15,.55)*uSunC*(bk*.65+.14);');
  };
  m.customProgramCacheKey = () => `leaf${far ? 1 : 0}`; return m;
}
export const LEAF = leafMat(false), LEAF_FAR = leafMat(true);
export const leafReady = () => { LEAF_FAR.map = LEAF.map; };

/** The ground: grass, path, leaf litter, ash and rock blended by weight, with the taller grain winning at the seams. */
export const winterU = { value: 0 };
export function groundMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uAlb, uNor, uWinter: winterU, uDep: depU, uRelief: reliefU });
    s.vertexShader = 'attribute vec4 aW;attribute float aSnow;varying vec4 vW;varying float vS;varying vec3 vP,vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW;vS=aSnow;vP=position;vG=normal;');
    s.fragmentShader = `varying vec4 vW;varying float vS;varying vec3 vP,vG;uniform sampler2DArray uAlb,uNor;uniform float uWinter;vec3 aN;
    float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}
    void lay(vec2 p,float l,float t,out vec3 c,out vec3 n){vec2 a=p/t,b=(mat2(.8,.6,-.6,.8)*p)/(t*1.6)+.37;float k=smoothstep(.35,.65,gn(p*.23+l));c=mix(texture(uAlb,vec3(a,l)).rgb,texture(uAlb,vec3(b,l)).rgb,k);n=mix(texture(uNor,vec3(a,l)).rgb,texture(uNor,vec3(b,l)).rgb,k);}\n` + s.fragmentShader.replace('void main() {', groundHead(info) + 'void main() {')
      .replace('#include <map_fragment>', `vec2 gp=sink(vP.xz);vec3 c0,c1,n0,n1,C,Nn;lay(gp,12.,1.35,C,Nn);float br=(gn(gp*2.1)+gn(gp*6.3)*.6-.8)*.55;
      if(vW.x>.01){lay(gp,13.,2.4,c1,n1);float k=smoothstep(.36,.64,vW.x+br*.6*(1.-abs(vW.x*2.-1.)));C=mix(C,c1,k);Nn=mix(Nn,n1,k);}
      if(vW.y>.01){lay(gp,14.,2.,c1,n1);float k=smoothstep(.34,.66,vW.y+br*.8*(1.-abs(vW.y*2.-1.)));C=mix(C,c1,k);Nn=mix(Nn,n1,k);}
      if(vW.z>.01){lay(gp,15.,2.6,c1,n1);float k=smoothstep(.36,.64,vW.z+br*.6*(1.-abs(vW.z*2.-1.)));C=mix(C,c1,k);Nn=mix(Nn,n1,k);}
      if(vW.w>.01){vec3 w=pow(abs(normalize(vG)),vec3(4.));w/=w.x+w.y+w.z;vec3 q=vP/6.5;c1=texture(uAlb,vec3(q.yz,5.)).rgb*w.x+texture(uAlb,vec3(q.xz,5.)).rgb*w.y+texture(uAlb,vec3(q.yx,5.)).rgb*w.z;c1*=.65+.7*texture(uAlb,vec3((abs(vG.x)>abs(vG.z)?vP.yz:vP.yx)/31.,5.)).g*2.;n1=texture(uNor,vec3((abs(vG.x)>abs(vG.z)?q.yz:q.yx),5.)).rgb;c1=mix(c1,texture(uAlb,vec3(vec2(vP.x+vP.z*.7,vP.y*.8+vP.z*.5)/17.,5.)).rgb,.25+.5*gn(vP.xz*.07+vP.y*.09));float k=smoothstep(.36,.64,vW.w+br*.7*(1.-abs(vW.w*2.-1.)));C=mix(C,c1,k);Nn=mix(Nn,n1,k);}
      C=mix(C,vec3(.82,.86,.92),smoothstep(.3,.7,max(vS+br*.5*vS,uWinter*(.62+br*.5)*(1.-vW.w*.5)*smoothstep(.15,.7,vP.y))));aN=Nn;C*=(.86+.28*gn(gp*.6))*gRel;diffuseColor.rgb*=C;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=aN.b;')
      .replace('#include <normal_fragment_maps>', `{float fk=1.-smoothstep(30.,110.,length(vViewPosition));vec2 k=(aN.xy*2.-1.)*fk*1.15;vec3 X=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz),Z=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz);normal=normalize(normal+X*k.x+Z*k.y);}`);
  };
  m.customProgramCacheKey = () => 'ground'; return watch(m);
}

// ---- People: parts from Blender, coloured and merged per look, then moved by a small skeleton ----
const PARTS = L => {
  const w = L.wear || {}, coat = w.coat && !L.plate && !L.bare, metal = ['kettle', 'great', 'horn', 'mask', 'crown'].includes(L.helm); if (coat) L = { ...L, cloak: 0, scarf: 0 }; if (w.hood && !metal) L = { ...L, helm: 0, style: L.style === 'beard' ? 'beard' : 0 };
  const p = ['face', 'legs', 'hands', ...(coat ? ['fcoat'] : L.bare ? ['bare', 'barearms'] : ['tunic', L.fur ? 'barearms' : 'sleeves'])]; if (w.coat) p.push('fmantle'); if (w.hood && !metal) p.push('fhood'); if (w.gloves) p.push('fmitts'); if (w.boots) p.push('fboots');
  if (L.helm) p.push({ kettle: 'kettle', hood: 'hood', great: 'great', horn: 'horn', mask: 'mask', crown: 'crown' }[L.helm]);
  if (L.style && !['kettle', 'hood', 'great', 'horn', 'mask'].includes(L.helm)) { if (L.helm !== 'crown' || L.style === 'beard') p.push(L.style); if (L.style === 'beard' && !L.helm && !w.hood) p.push('short'); }
  if (L.helm === 'kettle' || L.helm === 'horn') { if (L.v % 3 === 0) p.push('beard'); }
  if (L.plate) p.push('plate', 'pauldrons'); if (L.full) p.push('limbplate'); if (L.cloak) p.push('cloak'); if (L.scarf) p.push('scarf'); if (L.patch) p.push('patch'); if (L.shield) p.push('shield'); if (L.towerShield) p.push('tower'); if (L.flag) p.push('flag'); return p;
};
const REST = [[0, 0.95, 0], [0.2, 1.42, 0], [0.248, 1.14, -0.01], [-0.2, 1.42, 0], [-0.248, 1.14, -0.01], [0.095, 0.92, 0], [0.105, 0.5, 0.005], [-0.095, 0.92, 0], [-0.105, 0.5, 0.005], [0, 1.51, 0], [0, 1.46, -0.1]], UP = [-1, 0, 1, 0, 3, -1, 5, -1, 7, 0, 0];
/** Warm clothes, by grade: the hide, then its fur. */
export const WARM = ['coat', 'hood', 'gloves', 'boots'], HIDES = [[0x444444, 0x444444], [0xb08a5e, 0xa5835a], [0x7a5236, 0x5c4230], [0x4d4450, 0xe6dfd2]];
const tint = new THREE.Color(), layerOf = n => info.findIndex(t => t.name === n);
export function lookGeo(L, low) {
  const f = L.fat || 1, list = PARTS(L).map(k => ({ k, g: geo((low ? 'q_' : 'p_') + k) })).filter(p => p.g); let nv = 0, ni = 0; for (const { g } of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Uint8Array(nv * 3), lay = new Uint8Array(nv), si = new Uint8Array(nv * 4), sw = new Float32Array(nv * 4), ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, io = 0;
  const mail = layerOf('mail'), hue = [null, L.tunic, L.legs, L.hair || 0x2a1d14, L.skin, L.plate, L.cloak, L.scarf, L.shield, ...WARM.flatMap(k => HIDES[L.wear?.[k] || 0][0]), ...WARM.flatMap(k => HIDES[L.wear?.[k] || 0][1])].map((c, i) => {
    if (c === null) return null; const q = tint.setHex(c || 0x444444).toArray(), l = q[0] * 0.3 + q[1] * 0.6 + q[2] * 0.1, dye = i === 1 || i === 2 || i > 5; return q.map(v => dye ? (v * 0.55 + l * 0.45) * 0.88 : i === 4 ? v * 0.74 : v); // plant dyes, not paint
  }), hide = L.plate === 0x7a6248;
  for (const { k, g } of list) {
    const P = g.attributes.position.array, U = g.attributes.uv.array, C = g.attributes.color.array, Y = g.attributes.aLay.array, S = g.userData.slot, B = g.userData.bones, N = g.attributes.normal, n = N.count, I = g.index.array;
    for (let i = 0; i < n; i++) {
      const j = o + i, y = P[i * 3 + 1], head = B[i * 3] === 9 || (B[i * 3 + 1] === 9 && B[i * 3 + 2] > 128), fat = head ? 1 : f; pos[j * 3] = P[i * 3] * fat; pos[j * 3 + 1] = y - 0.024 * (B[i * 3] === 9 ? 1 : B[i * 3 + 1] === 9 ? B[i * 3 + 2] / 255 : 0); pos[j * 3 + 2] = P[i * 3 + 2] * (head ? 1 : 1 + (f - 1) * 1.2);
      nor[j * 3] = N.getX(i); nor[j * 3 + 1] = N.getY(i); nor[j * 3 + 2] = N.getZ(i); let s = S[i], l = Y[i]; const steelLegs = s === 2 && L.mail; if (s === 5 && hide) l = layerOf('leather'); if (L.fur && (s === 1 || s === 6) && l === layerOf('wool')) l = layerOf(s === 6 ? 'hair' : 'leather'); if (L.fur && s === 2) l = layerOf('leather'); if (steelLegs || (s === 1 && k === 'sleeves' && L.mail)) l = mail;
      const m = info[l].mean, h = s ? hue[s] : null; for (let q = 0; q < 3; q++) { let v = C[i * 3 + q] / 255; v = v * v * 2.5; if (h) v *= (l === mail ? 0.55 * m[q] : h[q] * (s === 5 && info[l].metal ? 0.72 : 1)) / m[q]; col[j * 3 + q] = Math.min(255, Math.sqrt(Math.min(1, v / 2.5)) * 255 + 0.5); }
      const cloth = l === layerOf('wool') ? 2.3 : 1; uv[j * 2] = U[i * 2] * (l === mail && Y[i] !== mail ? 5.7 : cloth); uv[j * 2 + 1] = U[i * 2 + 1] * (l === mail && Y[i] !== mail ? 5.7 : cloth); lay[j] = l; if (L.fur && l === layerOf('hair') && s === 6) { const q = uv[j * 2]; uv[j * 2] = uv[j * 2 + 1]; uv[j * 2 + 1] = q; }
      const w = B[i * 3 + 2] / 255; si[j * 4] = B[i * 3]; si[j * 4 + 1] = B[i * 3 + 1]; sw[j * 4] = 1 - w; sw[j * 4 + 1] = w;
    }
    for (let i = 0; i < I.length; i++) ix[io + i] = I[i] + o; o += n; io += I.length;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('aLay', new THREE.BufferAttribute(lay, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
export function puppet(near, far, f = 1) {
  const root = new THREE.Group(), at = i => new THREE.Vector3(REST[i][0] * f, REST[i][1], REST[i][2]), b = REST.map(() => new THREE.Bone());
  b.forEach((q, i) => { q.position.copy(at(i)); if (UP[i] >= 0) { q.position.sub(at(UP[i])); b[UP[i]].add(q); } else root.add(q); }); root.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(b), mk = g => { const m = new THREE.SkinnedMesh(g, SOLID); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.4); m.castShadow = m.receiveShadow = true; root.add(m); m.bind(sk, new THREE.Matrix4()); return m; };
  const hi = mk(near), lo = mk(far); lo.visible = false; const hand = s => { const h = new THREE.Group(); h.position.set(s * 0.037 * f, -0.33, 0.03); b[s > 0 ? 2 : 4].add(h); return h; };
  return { root, rig: b, hi, lo, body: b[0], armL: b[1], elbL: b[2], armR: b[3], elbR: b[4], legL: b[5], kneL: b[6], legR: b[7], kneR: b[8], head: b[9], cape: b[10], handL: hand(1), handR: hand(-1) };
}
