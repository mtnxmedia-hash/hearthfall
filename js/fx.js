// Extra effects: relief on stone and paths, brushed steel and hair, soft skin, a real sky, light shafts through the trees, and blur on moving things.
// Each one belongs to a step of the quality dial and turns itself off on slower machines. With everything off the game looks exactly as it did before.
import * as THREE from 'three';

const KEY = 'hearthfall.fx', get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { } };
export const LEVELS = [['Smooth', 'The quickest, with a real sky.'], ['Pretty', 'Adds walls that break apart, light shafts, raised stone, and softer light on steel, hair and skin.'], ['Best', 'Adds blur on fast things. For a strong computer.']];
const kept = parseInt(get(KEY), 10);
/** level: what the player chose. drop: steps taken back by itself this session. safe: false once the graphics card has refused one of these. */
export const FX = { level: kept >= 0 && kept < LEVELS.length ? kept : 0, drop: 0, q: 1.5, safe: true, only: null, breakIt: get('hearthfall.fxtest') === '1' }; FX.rich = FX.level > 0;
export const reliefU = { value: 0 }, fineU = { value: 0 }, depU = { value: [0] };
export function fxTier(q = FX.q) {
  FX.q = q; const lv = FX.level - FX.drop, has = (n, level, need) => FX.safe && (FX.only ? FX.only.includes(n) : lv >= level && q >= need); // FX.only is for tests: a list of names
  FX.sky = has('sky', 0, 0) && !FX.noFloat; FX.fine = has('fine', 1, 0.75); FX.pieces = has('break', 1, 0.75) ? (q >= 1.25 ? 22 : 12) : 0; /* off on Smooth: many buildings falling at once cost a slow frame */ FX.shafts = has('shafts', 1, 1) && !FX.noDepth; FX.relief = has('relief', 1, 1); FX.smear = has('blur', 2, 1.25) && !FX.noDepth;
  reliefU.value = FX.relief ? 1 : 0; fineU.value = FX.fine ? 1 : 0; AIR.mix.value = FX.sky ? 1 : 0; was.y = 9;
}
export const setFx = n => { FX.level = Math.max(0, Math.min(2, n | 0)); FX.drop = 0; pace = 0; put(KEY, FX.level); rebuild(); fxTier(); };
/** On Smooth the surfaces use the very same shaders as before, so they cost nothing extra. The longer ones are built only when asked for. */
const rich = () => FX.safe && FX.rich;
function rebuild() { const w = FX.level > 0; if (w === FX.rich) return; FX.rich = w; for (const m of patched) m.needsUpdate = true; }
let pace = 0, wait = 0;
/** Called every frame of play. When frames get slow these effects go first, before the picture loses any sharpness. True when a step was just taken. */
export function fxSlow(raw, now) {
  pace = pace ? pace + (raw - pace) * 0.02 : 1 / 60; if (now < wait || pace < 0.0198 || FX.level - FX.drop < 0) return false; FX.drop++; pace = 1 / 60; wait = now + 4000; fxTier(); return true;
}
/** Fills the choice under Pause. */
export function fxPanel(box, note) {
  const show = () => { [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', i === FX.level)); note.textContent = LEVELS[FX.level][1] + (FX.drop && FX.safe ? ' Turned down for now to keep things smooth. Pick it again to retry.' : ''); };
  LEVELS.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { setFx(i); show(); }; box.append(b); }); show(); return show;
}
const seen = new Set(); let beat = 0;
/** Looks over newly built shaders now and then. If the card refused one, every surface goes back to the plain kind instead of staying black. */
export function health(renderer) {
  if (!FX.safe || ++beat % 40 !== 3) return; const gl = renderer.getContext(), par = gl.getExtension('KHR_parallel_shader_compile');
  for (const p of renderer.info.programs) { if (seen.has(p.program)) continue; if (par && !gl.getProgramParameter(p.program, par.COMPLETION_STATUS_KHR)) continue; seen.add(p.program); if (gl.getProgramParameter(p.program, gl.LINK_STATUS)) continue; console.info('Extra effects are off: this graphics card did not take them.'); return plainAll(); }
}
const patched = new Set();
/** Surfaces that carry these effects, so they can be rebuilt or put back even when out of sight. Call once their cache key is set. */
export const watch = m => { if (patched.has(m)) return m; patched.add(m); const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k.call(m) + (rich() ? '|rich' : ''); return m; };
function plainAll() { FX.safe = false; fxTier(); for (const m of patched) m.needsUpdate = true; }

// ---------- Height, worked out from the slopes already stored in the surface pictures ----------
const RAISED = { planks: 1, timber: 1, thatch: 1, masonry: 1.25, rock: 1, slate: 1, bark: 1, path: 1.3, litter: 1.2, ash: 1 };
function fft(re, im, n, inv) { // rows and columns of an n by n grid
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = (inv ? 1 : -1) * Math.sin(2 * Math.PI * i / n); }
  const a = new Float64Array(n), b = new Float64Array(n), bits = Math.log2(n), rev = new Uint16Array(n); for (let i = 0; i < n; i++) { let r = 0; for (let k = 0; k < bits; k++) if (i >> k & 1) r |= 1 << (bits - 1 - k); rev[i] = r; }
  for (const [s, st] of [[1, n], [n, 1]]) for (let l = 0; l < n; l++) {
    for (let i = 0; i < n; i++) { const o = l * st + rev[i] * s; a[i] = re[o]; b[i] = im[o]; }
    for (let h = 1; h < n; h *= 2) { const d = n / (2 * h); for (let i = 0; i < n; i += 2 * h) for (let j = 0; j < h; j++) { const c = cos[j * d], w = sin[j * d], p = i + j, q = p + h, x = a[q] * c - b[q] * w, y = a[q] * w + b[q] * c; a[q] = a[p] - x; b[q] = b[p] - y; a[p] += x; b[p] += y; } }
    for (let i = 0; i < n; i++) { const o = l * st + i * s; re[o] = inv ? a[i] / n : a[i]; im[o] = inv ? b[i] / n : b[i]; }
  }
}
/** Fills the unused fourth channel of the slope pictures with height, and notes how deep each surface is. */
export function heights(nor, N, info, i) {
  const k = RAISED[info[i].name]; if (depU.value.length !== info.length) depU.value = info.map(() => 0); if (!k || N < 256) return;
  const n = 256, s = N / n, at = N * N * 4 * i, re = new Float64Array(n * n), im = new Float64Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let p = 0, q = 0; for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) { const o = at + ((y * s + v) * N + x * s + u) * 4, a = nor[o] / 127.5 - 1, b = nor[o + 1] / 127.5 - 1, c = Math.sqrt(Math.max(0.12, 1 - a * a - b * b)); p -= a / c; q -= b / c; } re[y * n + x] = p / (s * s); im[y * n + x] = q / (s * s); }
  fft(re, im, n, false); // slopes across and up went in together as one complex picture, so both come out of one pass
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x, m = (n - y) % n * n + (n - x) % n; if (m < o) continue; const wx = (x < n / 2 ? x : x - n) * 2 * Math.PI, wy = (y < n / 2 ? y : y - n) * 2 * Math.PI, d = wx * wx + wy * wy;
    const Pr = (re[o] + re[m]) / 2, Pi = (im[o] - im[m]) / 2, Qr = (im[o] + im[m]) / 2, Qi = (re[m] - re[o]) / 2; const hr = d && x !== n / 2 && y !== n / 2 ? (wx * Pi + wy * Qi) / d : 0, hi = d && x !== n / 2 && y !== n / 2 ? -(wx * Pr + wy * Qr) / d : 0; re[o] = hr; im[o] = hi; re[m] = hr; im[m] = -hi;
  }
  fft(re, im, n, true); const srt = Float64Array.from(re).sort(), lo = srt[n * n * 0.02 | 0], hi = srt[n * n * 0.98 | 0], f = 255 / Math.max(1e-6, hi - lo); depU.value[i] = Math.min(0.055, (hi - lo) * k);
  for (let y = 0; y < N; y++) { const fy = (y + 0.5) / s - 0.5, y0 = Math.floor(fy), ty = fy - y0, r0 = (y0 + n) % n * n, r1 = (y0 + 1) % n * n; for (let x = 0; x < N; x++) { const fx = (x + 0.5) / s - 0.5, x0 = Math.floor(fx), tx = fx - x0, a = (x0 + n) % n, b = (x0 + 1) % n, h = (re[r0 + a] * (1 - tx) + re[r0 + b] * tx) * (1 - ty) + (re[r1 + a] * (1 - tx) + re[r1 + b] * tx) * ty; nor[at + (y * N + x) * 4 + 3] = Math.max(0, Math.min(255, (h - lo) * f)); } }
}

/** Shader words shared by every solid surface: relief, and the light on steel, hair and skin. */
export const solidHead = info => { if (!rich()) return 'const float gRel=1.;vec2 relief(vec2 t,float l){return t;}\n'; const L = n => info.findIndex(t => t.name === n); return `uniform float uRelief,uFine,uDep[${info.length || 1}];float gRel=1.;
vec2 relief(vec2 t,float l){float dist=length(vViewPosition),D=uDep[int(l+.5)]*uRelief*(1.-smoothstep(8.,14.,dist));vec2 s0=dFdx(t),s1=dFdy(t);vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);if(D<.0005)return t;
vec3 N=normalize(vNormal),a1=cross(q1,N),a0=cross(N,q0),T=a1*s0.x+a0*s1.x,B=a1*s0.y+a0*s1.y,V=vViewPosition/dist;float g=max(length(T),length(B)),de=dot(q0,a1),nv=dot(V,N);D*=smoothstep(.05,.25,nv);if(g<=0.||D<.0004||de==0.)return t;
vec3 dp=(N*nv-V)/max(nv,.3);vec2 o=vec2(dot(dp,T),dot(dp,B))/g*sign(de)*D;float lod=max(0.,.5*log2(max(dot(s0,s0),dot(s1,s1)))+10.),r=1.,h=textureLod(uNor,vec3(t,l),lod).a,ph=h;vec2 p=t;
for(int i=0;i<8;i++){if(h>=r)break;r-=.125;p+=o*.125;ph=h;h=textureLod(uNor,vec3(p,l),lod).a;}
float a=h-r,b=r+.125-ph;p-=o*.125*clamp(a/max(a+b,.001),0.,1.)*step(r,.999);gRel=mix(1.,.72+.28*h,smoothstep(.0005,.01,D));return p;}
const float L_STEEL=${L('steel')}.,L_HAIR=${L('hair')}.,L_SKIN=${L('skin')}.;\n`; };
/** Goes right after the bumps are applied: which way the brushing or the strands run. */
export const solidTurn = () => !rich() ? '' : `if(uFine>.5){float s7=1.-step(.5,abs(vLay-L_STEEL)),s17=1.-step(.5,abs(vLay-L_HAIR));gSkin=1.-step(.5,abs(vLay-L_SKIN));gAni=s7*.8+s17*.72;vec3 cr=cross(normal,T);float cl=dot(cr,cr);if(cl>1e-20){gB=cr*inversesqrt(cl);gT=cross(gB,normal);}else gAni=0.;}`;
/** The library's own light sums, with the stretched highlight and the soft skin put in. */
export function solidLights(f) {
  if (!rich()) return f; if (FX.breakIt) f = 'broken on purpose;\n' + f; // the test asks for this
  const pars = THREE.ShaderChunk.lights_physical_pars_fragment, maps = THREE.ShaderChunk.lights_fragment_maps, one = (s, a, b) => { if (!s.includes(a)) console.warn('fx: light code changed', a.slice(0, 40)); return s.replace(a, b); };
  const spec = `vec3 aniSpec(vec3 L,vec3 V,vec3 N,PhysicalMaterial m){vec3 H=normalize(L+V);float al=pow2(m.roughness),nl=saturate(dot(N,L)),nv=saturate(dot(N,V)),nh=saturate(dot(N,H)),vh=saturate(dot(V,H)),at=min(1.,al*(1.+gAni*1.6)),ab=max(.012,al*(1.-gAni*.75));
  vec3 F=F_Schlick(m.specularColor,m.specularF90,vh);float G=V_GGX_SmithCorrelated(al,nl,nv),a2=at*ab;vec3 v=vec3(ab*dot(gT,H),at*dot(gB,H),a2*nh);float w=a2/max(dot(v,v),1e-7);return F*(G*min(RECIPROCAL_PI*a2*w*w,40.));}
  vec3 skinWrap(float c){vec3 w=vec3(.42,.15,.07);vec3 k=max((c+w)/(1.+w),0.);return mix(k,k*k,.35);}\nvoid RE_Direct_Physical(`;
  let p = one(pars, 'void RE_Direct_Physical(', spec);
  p = one(p, 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', 'reflectedLight.directSpecular += irradiance * (gAni>0.?aniSpec(directLight.direction,geometryViewDir,geometryNormal,material):BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material ));');
  p = one(p, 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'reflectedLight.directDiffuse += (gSkin>.5?skinWrap(dot(geometryNormal,directLight.direction))*directLight.color:irradiance) * BRDF_Lambert( material.diffuseColor );');
  const m = one(maps, 'radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'vec3 eN=geometryNormal;if(gAni>0.){vec3 bn=cross(cross(gT,geometryViewDir),gT);eN=normalize(mix(geometryNormal,normalize(bn),gAni*.55));}radiance += getIBLRadiance( geometryViewDir, eN, material.roughness );');
  return 'float gAni=0.,gSkin=0.;vec3 gT=vec3(1.,0.,0.),gB=vec3(0.,1.,0.);\n' + f.replace('#include <lights_physical_pars_fragment>', p).replace('#include <lights_fragment_maps>', m);
}
/** Relief for the ground. Finds the spot on the raised surface the eye really sees. */
export const groundHead = info => !rich() ? 'const float gRel=1.;vec2 sink(vec2 p){return p;}\n' : `uniform float uRelief,uDep[${info.length || 1}];float gRel=1.;
float gH(vec2 p,float l,float t,float k,float m){float a=k<.98?textureLod(uNor,vec3(p/t,l),m).a:0.,b=k>.02?textureLod(uNor,vec3((mat2(.8,.6,-.6,.8)*p)/(t*1.6)+.37,l),m-.68).a:0.;return mix(a,b,k);}
vec2 sink(vec2 p){float dist=length(vViewPosition),f=uRelief*(1.-smoothstep(7.,12.,dist));vec2 s0=dFdx(p),s1=dFdy(p);if(f<.01||vW.w>.5)return p;
float l=12.,t=1.35;if(vW.z>.5){l=15.;t=2.6;}else if(vW.y>.5){l=14.;t=2.;}else if(vW.x>.5){l=13.;t=2.4;}vec4 e=abs(vW-.5);float D=uDep[int(l)]*t*f*smoothstep(0.,.14,min(min(e.x,e.y),min(e.z,e.w)));vec3 V=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);D*=smoothstep(.06,.3,V.y)*(1.-smoothstep(.1,.45,max(vS,uWinter)));if(D<.0008)return p;
float k=smoothstep(.35,.65,gn(p*.23+l)),m=max(0.,.5*log2(max(dot(s0,s0),dot(s1,s1))/(t*t))+10.);vec2 o=-V.xz/max(V.y,.28)*D/6.;float r=1.,h=gH(p,l,t,k,m),ph=h;
for(int i=0;i<6;i++){if(h>=r)break;r-=1./6.;p+=o;ph=h;h=gH(p,l,t,k,m);}float a=h-r,b=r+1./6.-ph;p-=o*clamp(a/max(a+b,.001),0.,1.)*step(r,.999);gRel=mix(1.,.7+.3*h,min(1.,D*45.));return p;}\n`;

// ---------- The air: sunlight scattered once by air (blue) and once by haze (white) ----------
const Re = 6360e3, Ra = 6420e3, HR = 8000, HM = 1200, BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 7e-6, OZ = [0.65e-6, 1.881e-6, 0.085e-6], G = 0.76;
const plain = (x = 0, y = 0, z = 0) => ({ x, y, z }); // plain on purpose: the library shares these between materials instead of copying them
export const AIR = { mix: { value: 1 }, sky: { value: null }, gain: { value: 1 }, sun: { value: plain(0, 1, 0) }, glow: { value: plain() } };
const was = { y: 9, away: [1, 1, 1], warm: [0, 0, 0], top: [0, 0, 1] };
const hit = (y, mu, R) => { const b = y * mu, c = y * y - R * R, d = b * b - c; return d < 0 ? -1 : -b + Math.sqrt(d); };
function look(dx, dy, dz, sx, sy, sz) { // the same sum as the shader below, for the few colours the rest of the game needs
  const y0 = Re + 300, len = hit(y0, dy, Ra), N = 14, st = len / N, mu = dx * sx + dy * sy + dz * sz, pr = 0.0597 * (1 + mu * mu), pm = 0.1194 * (1 - G * G) * (1 + mu * mu) / ((2 + G * G) * Math.pow(1 + G * G - 2 * G * mu, 1.5)); let or = 0, om = 0; const R = [0, 0, 0], M = [0, 0, 0];
  for (let i = 0; i < N; i++) { const t = st * (i + 0.5), x = dx * t, y = y0 + dy * t, z = dz * t, r = Math.hypot(x, y, z), h = r - Re, hr = Math.exp(-h / HR) * st, hm = Math.exp(-h / HM) * st; or += hr; om += hm; const c = (x * sx + y * sy + z * sz) / r; if (c < 0 && r * Math.sqrt(1 - c * c) < Re) continue;
    const l = hit(r, c, Ra) / 6; let lr = 0, lm = 0; for (let j = 0; j < 6; j++) { const q = l * (j + 0.5), hh = Math.hypot(x + sx * q, y + sy * q, z + sz * q) - Re; lr += Math.exp(-hh / HR) * l; lm += Math.exp(-hh / HM) * l; } for (let k = 0; k < 3; k++) { const a = Math.exp(-(BR[k] + OZ[k]) * (or + lr) - BM * 1.1 * (om + lm)); R[k] += a * hr; M[k] += a * hm; } }
  return R.map((v, k) => 20 * (v * BR[k] * pr + M[k] * BM * pm));
}
const lum = c => c[0] * 0.25 + c[1] * 0.6 + c[2] * 0.15, arr = c => [c.r, c.g, c.b];
/** Takes the painted sky colours for this hour and turns them toward real ones. The brightness stays as painted, so nights and fights read as they always did. */
export function air(U, night) {
  const s = U.uSun.value; AIR.sun.value.x = s.x; AIR.sun.value.y = s.y; AIR.sun.value.z = s.z; const g = AIR.glow.value; if (!FX.sky) { g.x = g.y = g.z = 0; return; }
  if (Math.abs(s.y - was.y) > 0.002) { was.y = s.y; const y = Math.max(s.y, -0.12), k = Math.sqrt(1 - y * y), S = [k, y, 0], e = 0.07, c = Math.sqrt(1 - e * e), A = [0.5, 0.75, 1].map(a => look(Math.cos(a * Math.PI) * c, e, Math.sin(a * Math.PI) * c, ...S)), T = look(c * 0.97, e, c * 0.243, ...S); was.away = [0, 1, 2].map(i => (A[0][i] + A[1][i] + A[2][i]) / 3); was.warm = T; was.top = look(0.01, 0.9998, 0, ...S); }
  const hor = arr(U.uHor.value), top = arr(U.uTop.value), a = was.away, day = (1 - night) * Math.min(1, Math.max(0, (s.y + 0.1) / 0.16)), gain = Math.min(9, lum(hor) / Math.max(0.004, lum(a))), kt = lum(top) / Math.max(1e-4, lum(was.top)), low = Math.min(1, Math.max(0, (s.y - 0.05) / 0.35)), real = day * low * low, w = 0.72 * real; AIR.gain.value = gain; AIR.mix.value = real; // sunrise and sunset keep their painted pinks
  U.uHor.value.setRGB(...hor.map((v, i) => v + (a[i] * gain - v) * w)); U.uTop.value.setRGB(...top.map((v, i) => v + (was.top[i] * kt - v) * w * 0.7));
  const q = was.warm.map((v, i) => Math.max(0, Math.min(0.7, (v - a[i]) * gain * 0.55)) * day); g.x = q[0]; g.y = q[1]; g.z = q[2];
}
let bakeRT = null, bakeQ = null, bakedAt = 9;
const quad = m => { const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return { s, m, c: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) }; }, VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
/** Paints the whole sky into a 96 by 48 picture, only when the sun has moved enough to matter. */
export function bakeSky(renderer) {
  if (FX.noFloat === undefined) { FX.noFloat = !(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')); if (FX.noFloat) fxTier(); } const y = AIR.sun.value.y; if (!FX.sky || AIR.mix.value <= 0 || Math.abs(y - bakedAt) < 0.004) return; bakedAt = y; const f = v => v.toExponential(6);
  if (!bakeRT) { bakeRT = new THREE.WebGLRenderTarget(96, 48, { type: THREE.HalfFloatType, depthBuffer: false }); AIR.sky.value = bakeRT.texture; bakeQ = quad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uY: { value: 0 } }, vertexShader: VS, fragmentShader: `precision highp float;varying vec2 u;uniform float uY;const float R0=${f(Re)},R1=${f(Ra)};float far(float r,float c){float b=r*c;return -b+sqrt(max(0.,b*b-(r-R1)*(r+R1)));}
    void main(){float az=u.x*3.14159,el=u.y*u.y*1.5708;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)),s=vec3(sqrt(1.-uY*uY),uY,0.),o=vec3(0.,300.,0.);float st=far(R0+300.,d.y)/16.,mu=dot(d,s);vec3 br=vec3(${BR.map(f)}),ex=br+vec3(${OZ.map(f)}),R=vec3(0.),M=vec3(0.);float a=0.,b=0.;
    for(int i=0;i<16;i++){vec3 p=o+d*st*(float(i)+.5);float h=p.y+dot(p.xz,p.xz)/(2.*R0);vec2 q=exp(-h/vec2(${f(HR)},${f(HM)}))*st;a+=q.x;b+=q.y;float r=R0+h,c=clamp((dot(p,s)+R0*s.y)/r,-1.,1.);if(c<0.&&r*sqrt(1.-c*c)<R0)continue;float l=far(r,c)/6.;vec2 e=vec2(0.);for(int j=0;j<6;j++){vec3 w=p+s*l*(float(j)+.5);e+=exp(-(w.y+dot(w.xz,w.xz)/(2.*R0))/vec2(${f(HR)},${f(HM)}))*l;}vec3 k=exp(-ex*(a+e.x)-${f(BM * 1.1)}*(b+e.y));R+=k*q.x;M+=k*q.y;}
    float pr=.0597*(1.+mu*mu),pm=.1194*${f(1 - G * G)}*(1.+mu*mu)/(${f(2 + G * G)}*pow(${f(1 + G * G)}-${f(2 * G)}*mu,1.5));gl_FragColor=vec4(20.*(R*br*pr+M*${f(BM)}*pm),1.);}` })); }
  bakeQ.m.uniforms.uY.value = Math.max(-0.12, y); const t = renderer.getRenderTarget(); renderer.setRenderTarget(bakeRT); renderer.render(bakeQ.s, bakeQ.c); renderer.setRenderTarget(t);
}
export const skyUniforms = { uAirMix: AIR.mix, uAirSky: AIR.sky, uAirGain: AIR.gain, uAirS: AIR.sun, uAirG: AIR.glow };
/** For the sky and the water. */
export const SKY_GLSL = `uniform sampler2D uAirSky;uniform float uAirMix,uAirGain;uniform vec3 uAirS,uAirG;vec3 airSky(vec3 v,vec3 old){if(uAirMix<=0.)return old;vec2 a=normalize(v.xz+vec2(1e-5,0.)),b=normalize(uAirS.xz+vec2(1e-5,0.));vec3 c=texture2D(uAirSky,vec2(acos(clamp(dot(a,b),-1.,1.))/3.14159,sqrt(asin(clamp(v.y,0.,1.))/1.5708))).rgb*uAirGain;c=c/(1.+max(c-.8,0.)*.5);return mix(old,c,uAirMix*.8);}
vec3 airFog(vec3 base,vec3 dir){float c=max(dot(normalize(dir),uAirS),0.);c*=c;return base+uAirG*c*c;}\n`;
// Fog takes the colour of the sky behind it, warmer toward the sun. Put into the library's fog once, so everything that fades, fades the same way.
{ const C = THREE.ShaderChunk; if (!C.fog_vertex.includes('vAirD')) {
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;varying vec3 vAirD;'); C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;vAirD=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;');
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;varying vec3 vAirD;uniform vec3 uAirS,uAirG;'); C.fog_fragment = C.fog_fragment.replace('fogColor, fogFactor', 'fogColor+uAirG*pow2(pow2(max(dot(normalize(vAirD),uAirS),0.))), fogFactor').replaceAll('pow2(', 'airSq('); C.fog_pars_fragment = C.fog_pars_fragment.replace('uniform vec3 uAirS,uAirG;', 'uniform vec3 uAirS,uAirG;float airSq(float x){return x*x;}');
  for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u?.fogColor) { u.uAirS = AIR.sun; u.uAirG = AIR.glow; } } } }

// ---------- Light shafts: walk each line of sight through the sun's own shadow map ----------
export function shafts(sun) {
  const rt = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false }), u = { tD: { value: null }, tS: { value: null }, uI: { value: new THREE.Matrix4() }, uM: { value: null }, uE: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector3() } }, pv = new THREE.Matrix4();
  const q = quad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: VS, fragmentShader: `precision highp float;varying vec2 u;uniform sampler2D tD,tS;uniform mat4 uI,uM;uniform vec3 uE,uL;
    float un(vec4 v){return dot(v,vec4(255./256.,vec3(255./256.)/vec3(256.,65536.,16777216.)));}
    void main(){float z=texture2D(tD,u).r;vec4 w=uI*vec4(vec3(u,z)*2.-1.,1.);vec3 r=w.xyz/w.w-uE;float L=min(length(r),44.);r=normalize(r);float st=L/14.,j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));vec3 a=(uM*vec4(uE+r*st*j,1.)).xyz,d=(uM*vec4(r*st,0.)).xyz;float s=0.;
    for(int i=0;i<14;i++){vec2 e=abs(a.xy-.5);if(max(e.x,e.y)<.5)s+=step(a.z-.0006,un(texture2D(tS,a.xy)));else s+=.6;a+=d;}
    float m=max(dot(r,uL),0.),p=.12+.88*pow(m,5.);gl_FragColor=vec4(vec3(s/14.*mix(.45,1.35,s/14.)*(1.-exp(-L*.05))*p),1.);}` }));
  return { rt, size(w, h) { rt.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); }, draw(renderer, cam, depth) { const m = sun.shadow.map; if (!m || !depth) return false; u.tD.value = depth; u.tS.value = m.texture; u.uM.value = sun.shadow.matrix; u.uE.value.setFromMatrixPosition(cam.matrixWorld); u.uL.value.copy(sun.position).sub(sun.target.position).normalize(); u.uI.value.copy(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).invert(); const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(q.s, q.c); renderer.setRenderTarget(t); return true; } };
}

// ---------- Blur on things that move by themselves. Turning your head never blurs, and foes never blur ----------
export function smear() {
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, format: THREE.RGBAFormat }), scene = new THREE.Scene(), old = new WeakMap(), pool = [], prev = new THREE.Matrix4(), black = new THREE.Color(0), had = new THREE.Color(); let used = 0;
  const mat = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: { uPrev: { value: new THREE.Matrix4() }, tD: { value: null }, uK: { value: 1 }, uR: { value: new THREE.Vector2() } },
    vertexShader: `uniform mat4 uPrev;varying vec4 A,B;varying float z;\n#include <common>\n#include <skinning_pars_vertex>\nvoid main(){\n#include <skinbase_vertex>\n#include <beginnormal_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 p=vec4(transformed,1.),a=modelViewMatrix*p,b=uPrev*p;A=projectionMatrix*a;B=projectionMatrix*b;vec3 n=normalMatrix*objectNormal;gl_Position=dot(a.xyz-b.xyz,n)>0.?A:B;z=gl_Position.w;}`,
    fragmentShader: `varying vec4 A,B;varying float z;uniform sampler2D tD;uniform float uK;uniform vec2 uR;void main(){float d=texture2D(tD,gl_FragCoord.xy/uR).r,s=gl_FragCoord.z;if(s>d+.0004/max(z,.2))discard;vec2 v=(A.xy/A.w-B.xy/B.w)*.5*uK;float l=length(v);gl_FragColor=vec4(v*min(1.,.045/max(l,1e-5)),0.,1.);}` });
  return { rt, size(w, h) { rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); },
    /** roots: what may blur this frame. dt: seconds since the last frame. */
    draw(renderer, cam, depth, roots, dt) {
      used = 0; for (const r of roots) r.traverseVisible(o => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.normal || used > 90) return; let e = old.get(o); const mv = e?.now || new THREE.Matrix4(); if (!e) { old.set(o, e = { was: new THREE.Matrix4(), now: mv, own: 0, f: 0 }); e.was.copy(o.matrixWorld); e.f = 2; e.eye = cam.matrixWorld.clone(); return; }
          let held = false; o.traverseAncestors(p => { if (p === cam) held = true; }); const from = held ? prev.copy(cam.matrixWorld).multiply(e.eye.clone().invert()).multiply(e.was) : e.was, a = from.elements, b = o.matrixWorld.elements, go = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[8] - b[8], a[9] - b[9], a[10] - b[10]) * 0.6;
          if (go > 0.012 && go < 6) { let p = pool[used] ||= {}; const kind = o.isSkinnedMesh ? 'k' : 'm'; if (!p[kind]) { p[kind] = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, mat()) : new THREE.Mesh(o.geometry, mat()); p[kind].matrixAutoUpdate = p[kind].matrixWorldAutoUpdate = false; p[kind].frustumCulled = false; scene.add(p[kind]); } const q = p[kind]; for (const k in p) p[k].visible = false; q.visible = true; q.geometry = o.geometry; q.matrixWorld.copy(o.matrixWorld); if (o.isSkinnedMesh) { q.skeleton = o.skeleton; q.bindMode = 'detached'; q.bindMatrix.copy(o.bindMatrix); q.bindMatrixInverse.copy(o.bindMatrixInverse); } const u = q.material.uniforms; u.uPrev.value.multiplyMatrices(cam.matrixWorldInverse, from); u.tD.value = depth; u.uK.value = Math.min(1, 0.5 * (1 / 60) / Math.max(dt, 0.004)); u.uR.value.set(rt.width, rt.height); used++; }
          e.was.copy(o.matrixWorld); e.eye.copy(cam.matrixWorld); });
      for (let i = used; i < pool.length; i++) for (const k in pool[i]) pool[i][k].visible = false; if (!used) return false;
      const t = renderer.getRenderTarget(), al = renderer.getClearAlpha(), au = renderer.shadowMap.needsUpdate; renderer.getClearColor(had); renderer.setClearColor(black, 0); renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(t); renderer.setClearColor(had, al); renderer.shadowMap.needsUpdate = au; return true;
    } };
}
fxTier();
