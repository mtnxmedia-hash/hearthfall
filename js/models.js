// Every model in the game is built here from simple shapes and vertex colours.
import * as THREE from 'three';
import { ART, SOLID, geo, lookGeo, puppet, dyed, layerNames, HIDES } from './art.js';

export const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
export const GLOW = new THREE.MeshStandardMaterial({ color: 0x3a3026, emissive: 0xffa040, emissiveIntensity: 0, roughness: 0.6 });

const E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), C = new THREE.Color();
const h3 = (x, y, z, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 53.3) * 43758.5453; return v - Math.floor(v); };

export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.glow = []; this.k = 0; }
  /** Adds a shape. o: x y z rx ry rz sx sy sz, jit (roughen), shade (darken undersides), glow (lit window). */
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes.position;
    M.compose(P.set(o.x || 0, o.y || 0, o.z || 0), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(o.sx || 1, o.sy || 1, o.sz || 1));
    C.setHex(color); const tone = 0.93 + h3(this.k++, 1, 2, 3) * 0.14, vs = [];
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i);
      if (o.jit) { const x = Math.round(V.x * 50), y = Math.round(V.y * 50), z = Math.round(V.z * 50), s = o.seed || 0, l = V.length() * o.jit; V.x += (h3(x, y, z, s) - 0.5) * l; V.y += (h3(y, z, x, s + 1) - 0.5) * l; V.z += (h3(z, x, y, s + 2) - 0.5) * l; }
      vs.push(V.clone().applyMatrix4(M));
    }
    for (let i = 0; i < vs.length; i += 3) {
      const [p, q, r] = [vs[i], vs[i + 1], vs[i + 2]];
      V3.copy(V.subVectors(q, p)).cross(V2.subVectors(r, p)).normalize();
      if (o.glow) { for (const v of [p, q, r]) this.glow.push(v.x, v.y, v.z, V3.x, V3.y, V3.z); continue; }
      const k = tone * (o.shade ? 1 - o.shade + o.shade * (V3.y * 0.5 + 0.5) * 1.5 : 1);
      for (const v of [p, q, r]) { this.pos.push(v.x, v.y, v.z); this.nor.push(V3.x, V3.y, V3.z); this.col.push(C.r * k, C.g * k, C.b * k); }
    }
    return this;
  }
  box(w, h, d, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), c, o); }
  cyl(a, b, h, n, c, o) { return this.add(new THREE.CylinderGeometry(a, b, h, n), c, o); }
  ball(r, c, o) { return this.add(new THREE.IcosahedronGeometry(r, 1), c, o); }
  cone(r, h, n, c, o) { return this.add(new THREE.ConeGeometry(r, h, n), c, o); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); return g; }
  group() {
    const o = new THREE.Group(), m = new THREE.Mesh(this.geometry(), MAT); m.castShadow = m.receiveShadow = true; o.add(m);
    if (this.glow.length) {
      const p = [], n = []; for (let i = 0; i < this.glow.length; i += 6) { p.push(...this.glow.slice(i, i + 3)); n.push(...this.glow.slice(i + 3, i + 6)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.add(new THREE.Mesh(g, GLOW));
    }
    return o;
  }
}

const WOOD = 0x6b4a2e, DARK = 0x46301f, PLASTER = 0xd8c7a3, STONE = 0x8d8a83, THATCH = 0xb8934e, SLATE = 0x4d5b6b, RED = 0xa8332a, BLUE = 0x2c4f86, IRON = 0x9aa3ab;

function roof(b, w, d, y, h, c, z0 = 0, x0 = 0) { // ridge along x, laid in overlapping courses
  const run = d / 2 + 0.45, len = Math.hypot(run, h), a = Math.atan2(h, run), n = Math.max(4, Math.round(len / 0.45));
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, parts = Math.max(3, Math.round(w / 1.1));
    for (let k = 0; k < parts; k++) b.box((w + 0.9) / parts + 0.01, 0.13, len / n * 1.3, c, { x: x0 - (w + 0.9) / 2 + (k + 0.5) * (w + 0.9) / parts, y: y + h * t + 0.05 + h3(i, k, s, 1) * 0.03, z: z0 + s * run * (1 - t), rx: s * (a + 0.07) });
  }
  b.box(w + 1.05, 0.2, 0.28, DARK, { x: x0, y: y + h + 0.12, z: z0 });
}
function gable(b, x, y, z, d, h, c) { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }); b.add(g, c, { x: x - 0.08, y, z, ry: Math.PI / 2 }); b.box(0.24, h * 0.9, 0.14, DARK, { x, y: y + h * 0.45, z }); }
function walls(b, w, d, h, y = 0.35, c = PLASTER, base = STONE) {
  for (let i = 0; i < Math.round(w * 2 + d * 2) * 1.4; i++) { // rubble footing
    const per = (w + d) * 2, t = (i / (Math.round(w * 2 + d * 2) * 1.4)) * per; let x, z;
    if (t < w) { x = -w / 2 + t; z = d / 2; } else if (t < w + d) { x = w / 2; z = d / 2 - (t - w); } else if (t < 2 * w + d) { x = w / 2 - (t - w - d); z = -d / 2; } else { x = -w / 2; z = -d / 2 + (t - 2 * w - d); }
    b.box(0.72, 0.5, 0.72, base, { x, y: 0.12 + h3(i, 1, 1, 1) * 0.06, z, ry: h3(i, 2, 1, 1) * 0.4 });
  }
  b.box(w, h, d, c, { y: y + h / 2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.26, h + 0.1, 0.26, DARK, { x: sx * w / 2, y: y + h / 2, z: sz * d / 2 });
  for (const s of [-1, 1]) {
    for (const yy of [0.1, h - 0.1]) { b.box(w, 0.2, 0.12, DARK, { y: y + yy, z: s * (d / 2 + 0.02) }); b.box(0.12, 0.2, d, DARK, { x: s * (w / 2 + 0.02), y: y + yy }); }
    for (let i = 1; i < Math.round(w / 1.6); i++) b.box(0.16, h, 0.1, DARK, { x: -w / 2 + i * w / Math.round(w / 1.6), y: y + h / 2, z: s * (d / 2 + 0.02) });
    b.box(0.1, h * 1.1, 0.15, DARK, { x: s * (w / 2 + 0.02), y: y + h / 2, z: d / 4, rx: 0.6 }); b.box(0.1, h * 1.1, 0.15, DARK, { x: s * (w / 2 + 0.02), y: y + h / 2, z: -d / 4, rx: -0.6 });
  }
}
function door(b, x, z, w = 1, h = 1.9, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry); b.box(w + 0.3, h + 0.2, 0.16, DARK, { x, y: 0.35 + h / 2, z, ry }); for (let i = 0; i < 4; i++) { const o = (i - 1.5) * w / 4; b.box(w / 4 - 0.03, h, 0.22, 0x7c5634, { x: x + o * c, y: 0.35 + h / 2, z: z - o * s, ry }); } b.box(0.1, 0.1, 0.3, IRON, { x: x + 0.3 * w * c, y: 1.3, z: z - 0.3 * w * s, ry }); b.box(w + 0.6, 0.2, 0.8, STONE, { x: x + 0.3 * s, y: 0.2, z: z + 0.3 * c, ry }); }
function win(b, x, y, z, ry = 0, w = 0.7, h = 0.75) { b.box(w + 0.2, h + 0.2, 0.12, DARK, { x, y, z, ry }); b.box(w, h, 0.18, 0, { x, y, z, ry, glow: 1 }); b.box(0.06, h, 0.22, DARK, { x, y, z, ry }); b.box(w, 0.06, 0.22, DARK, { x, y, z, ry }); }
function banner(b, x, y, z, c, h = 5) { b.cyl(0.06, 0.08, h, 6, WOOD, { x, y: y + h / 2, z }); b.box(1.1, 0.07, 0.07, WOOD, { x: x + 0.45, y: y + h - 0.2, z }); b.box(0.9, 1.7, 0.04, c, { x: x + 0.5, y: y + h - 1.1, z }); b.add(new THREE.OctahedronGeometry(0.26), 0xe8dcc0, { x: x + 0.5, y: y + h - 1, z: z + 0.02, sz: 0.2 }); b.cone(0.45, 0.4, 3, c, { x: x + 0.5, y: y + h - 2.1, z, rx: Math.PI, sz: 0.06 }); }
function crenel(b, w, d, y, c) { for (const s of [-1, 1]) { for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 0.9)) b.box(0.5, 0.65, 0.35, c, { x, y, z: s * d / 2 }); for (let z = -d / 2; z <= d / 2 + 0.01; z += d / Math.round(d / 0.9)) b.box(0.35, 0.65, 0.5, c, { x: s * w / 2, y, z }); } }
function blocks(b, w, h, d, y, c) { b.box(w, h, d, c, { y: y + h / 2 }); const rows = Math.round(h / 0.6); for (let r = 0; r < rows; r++) for (const s of [-1, 1]) { for (let i = 0; i < Math.round(w / 1.1); i++) if (h3(r, i, s, 7) > 0.45) b.box(0.9, 0.48, 0.1, c, { x: -w / 2 + 0.6 + i * 1.05 + (r % 2) * 0.3, y: y + 0.3 + r * 0.6, z: s * (d / 2 + 0.02) }); for (let i = 0; i < Math.round(d / 1.1); i++) if (h3(r, i, s, 9) > 0.45) b.box(0.1, 0.48, 0.9, c, { x: s * (w / 2 + 0.02), y: y + 0.3 + r * 0.6, z: -d / 2 + 0.6 + i * 1.05 + (r % 2) * 0.3 }); } }
function campfire(b, x = 0, z = 0, r = 0.9) { for (let i = 0; i < 9; i++) { const a = i * 0.7; b.ball(0.22, STONE, { x: x + Math.cos(a) * r, y: 0.1, z: z + Math.sin(a) * r, jit: 0.3, seed: i }); } for (let i = 0; i < 5; i++) b.cyl(0.08, 0.1, 1.2, 5, DARK, { x: x + Math.cos(i * 1.25) * 0.2, y: 0.35, z: z + Math.sin(i * 1.25) * 0.2, rz: Math.cos(i * 1.25) * 0.8, rx: -Math.sin(i * 1.25) * 0.8 }); }
function barrel(b, x, z) { b.cyl(0.32, 0.32, 0.85, 9, 0x7c5634, { x, y: 0.45, z }); b.cyl(0.36, 0.36, 0.2, 9, 0x86603c, { x, y: 0.45, z }); for (const y of [0.2, 0.7]) b.cyl(0.35, 0.35, 0.06, 9, 0x555a5e, { x, y, z }); }
function logs(b, x, z, ry = 0) { for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.cyl(0.17, 0.17, 1.9, 7, i % 2 ? 0x8a623d : WOOD, { x: x + (ry ? 0 : (i - (3 - r) / 2) * 0.35), y: 0.2 + r * 0.3, z: z + (ry ? (i - (3 - r) / 2) * 0.35 : 0), rx: ry ? 0 : Math.PI / 2, rz: ry ? Math.PI / 2 : 0 }); }

export const MODELS = {
  hall(b, age = 0) {
    const w = 10, d = 6.5; walls(b, w, d, 3, 0.35, age > 1 ? 0xc9c3b4 : PLASTER); roof(b, w, d, 3.35, 3.2, age > 1 ? SLATE : THATCH); gable(b, w / 2, 3.35, 0, d, 3.1, PLASTER); gable(b, -w / 2, 3.35, 0, d, 3.1, PLASTER);
    door(b, 0, d / 2 + 0.05, 1.7, 2.3); for (const x of [-3.6, -2, 2, 3.6]) win(b, x, 2.1, d / 2 + 0.06); for (const x of [-3, 0, 3]) win(b, x, 2.1, -d / 2 - 0.06);
    for (const s of [-1, 1]) { b.cyl(0.14, 0.18, 3, 7, DARK, { x: s * 1.5, y: 1.7, z: d / 2 + 1.9 }); b.box(0.2, 0.2, 2, DARK, { x: s * 1.5, y: 3.1, z: d / 2 + 0.9 }); } b.box(3.8, 0.16, 2.4, age > 1 ? SLATE : THATCH, { y: 3.42, z: d / 2 + 1.1, rx: 0.16 });
    for (const s of [-1, 1]) { b.box(0.16, 1.5, 0.16, WOOD, { x: s * (w / 2 + 0.5), y: 7, z: 0.45, rx: 0.5 }); b.box(0.16, 1.5, 0.16, WOOD, { x: s * (w / 2 + 0.5), y: 7, z: -0.45, rx: -0.5 }); }
    b.box(1.1, 3.6, 1.1, STONE, { x: 3, y: 5.6, z: -1.3 }); barrel(b, -4.2, d / 2 + 0.7); barrel(b, -3.5, d / 2 + 0.8); logs(b, w / 2 + 1, -1.5);
    banner(b, -2.6, 0, d / 2 + 2, BLUE); if (age > 0) banner(b, 1.7, 0, d / 2 + 2, BLUE);
    if (age > 2) { b.add(new THREE.CylinderGeometry(1.6, 1.8, 9, 10), 0xa9a59b, { x: -w / 2 - 0.8, y: 4.5, z: -1.5 }); b.cone(2.1, 3, 10, SLATE, { x: -w / 2 - 0.8, y: 10.5, z: -1.5 }); win(b, -w / 2 - 0.8, 6.5, 0.15); }
  },
  house(b) { const w = 5, d = 4.2; walls(b, w, d, 2.4); roof(b, w, d, 2.75, 2.3, THATCH); gable(b, w / 2, 2.75, 0, d, 2.2, PLASTER); gable(b, -w / 2, 2.75, 0, d, 2.2, PLASTER); door(b, -0.9, d / 2 + 0.05); win(b, 1.2, 1.7, d / 2 + 0.06); win(b, 0, 1.7, -d / 2 - 0.06); win(b, w / 2 + 0.06, 1.7, 0, Math.PI / 2); b.box(0.8, 2.4, 0.8, STONE, { x: 1.5, y: 4.6, z: -0.8 }); barrel(b, 2.1, d / 2 + 0.5); b.box(1.6, 0.35, 0.5, WOOD, { x: 1.2, y: 1.12, z: d / 2 + 0.3 }); for (let i = 0; i < 7; i++) b.ball(0.13, [0xc94a4a, 0xe5d36b, 0x9a78c9][i % 3], { x: 0.6 + i * 0.2, y: 1.38, z: d / 2 + 0.32 }); },
  store(b) { const w = 5.5, d = 4.5; for (const x of [-1, 0, 1]) for (const z of [-1, 1]) b.cyl(0.13, 0.17, 2.8, 7, DARK, { x: x * w / 2, y: 1.4, z: z * d / 2 }); b.box(w + 0.4, 0.2, d + 0.4, WOOD, { y: 0.15 }); roof(b, w, d, 2.8, 1.7, 0x8a6a44); gable(b, w / 2, 2.8, 0, d, 1.6, WOOD); gable(b, -w / 2, 2.8, 0, d, 1.6, WOOD); b.box(w, 1.1, 0.12, WOOD, { y: 0.8, z: -d / 2 }); logs(b, -1.5, -0.6); logs(b, 1.7, -0.8); for (let i = 0; i < 6; i++) b.ball(0.35, 0xb39a6a, { x: -0.4 + (i % 3) * 0.55, y: 0.5 + (i > 2 ? 0.45 : 0), z: 1, sy: 1.1, jit: 0.1 }); barrel(b, -2, 1.2); barrel(b, 2.1, 1.3); },
  farm(b) { b.box(8, 0.12, 8, 0x5d4129, { y: 0.04 }); for (let i = 0; i < 8; i++) { b.box(7.6, 0.16, 0.45, 0x6e4d30, { y: 0.12, z: -3.5 + i }); for (let k = 0; k < 22; k++) { const x = -3.6 + k * 0.34, h = 0.75 + h3(i, k, 1, 1) * 0.35; b.box(0.04, h, 0.04, 0xc2a13f, { x, y: h / 2 + 0.15, z: -3.5 + i + (h3(i, k, 2, 1) - 0.5) * 0.25, rx: (h3(i, k, 3, 1) - 0.5) * 0.3 }); b.box(0.09, 0.26, 0.09, 0xe0bc52, { x, y: h + 0.2, z: -3.5 + i + (h3(i, k, 2, 1) - 0.5) * 0.25 }); } } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { b.box(0.13, 1.1, 0.13, WOOD, { x: -4 + i * 2, y: 0.5, z: s * 4.1 }); if (i < 4) b.box(2, 0.1, 0.07, WOOD, { x: -3 + i * 2, y: 0.8, z: s * 4.1 }); } b.box(0.12, 2.2, 0.12, WOOD, { y: 1.1, x: 1 }); b.box(1.6, 0.1, 0.1, WOOD, { y: 1.6, x: 1 }); b.box(0.6, 0.8, 0.25, 0x7a4a3a, { y: 1.4, x: 1 }); b.ball(0.24, 0xd9b45a, { y: 2.1, x: 1 }); b.cone(0.45, 0.35, 8, 0x8a6a34, { y: 2.38, x: 1 }); },
  barracks(b) { const w = 8, d = 5; walls(b, w, d, 2.9, 0.35, 0xb5a585); roof(b, w, d, 3.25, 2.4, 0x8c3f30); gable(b, w / 2, 3.25, 0, d, 2.3, 0xb5a585); gable(b, -w / 2, 3.25, 0, d, 2.3, 0xb5a585); door(b, 0, d / 2 + 0.05, 1.6, 2.2); win(b, -2.7, 2, d / 2 + 0.06); win(b, 2.7, 2, d / 2 + 0.06); banner(b, -3.6, 0, d / 2 + 1, BLUE, 5.5); for (let i = 0; i < 5; i++) { b.cyl(0.03, 0.03, 2.4, 5, WOOD, { x: 1.9 + i * 0.28, y: 1.2, z: d / 2 + 0.6, rx: -0.14 }); b.cone(0.07, 0.3, 4, IRON, { x: 1.9 + i * 0.28, y: 2.5, z: d / 2 + 0.42, rx: -0.14 }); } b.cyl(0.4, 0.4, 1.3, 9, 0xb8934e, { x: 4.7, y: 1.2, z: 1.3 }); b.cyl(0.08, 0.1, 1, 6, WOOD, { x: 4.7, y: 0.4, z: 1.3 }); b.box(0.1, 0.1, 1.6, WOOD, { x: 4.7, y: 1.6, z: 1.3 }); b.cyl(0.55, 0.55, 0.12, 14, 0xe6dcc4, { x: 4.7, y: 1.2, z: -1.2, rz: Math.PI / 2 }); b.cyl(0.32, 0.32, 0.14, 12, RED, { x: 4.72, y: 1.2, z: -1.2, rz: Math.PI / 2 }); },
  smithy(b) { const w = 5.5, d = 4.6; for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.3, 2.7, 0.3, DARK, { x: x * w / 2, y: 1.35, z: z * d / 2 }); blocks(b, w, 2.7, 0.4, 0, STONE); roof(b, w, d, 2.7, 1.9, SLATE); gable(b, w / 2, 2.7, 0, d, 1.8, WOOD); gable(b, -w / 2, 2.7, 0, d, 1.8, WOOD); b.box(1.8, 1.1, 1.3, STONE, { x: -1.4, y: 0.55, z: 0.9 }); b.box(1.2, 0.15, 0.8, 0, { x: -1.4, y: 1.15, z: 0.9, glow: 1 }); b.box(1, 4.5, 0.9, STONE, { x: -1.4, y: 3.2, z: -0.5 }); b.cyl(0.35, 0.4, 0.6, 8, WOOD, { x: 1, y: 0.3, z: 1.2 }); b.box(0.9, 0.18, 0.35, 0x4b5055, { x: 1, y: 0.85, z: 1.2 }); b.box(0.35, 0.25, 0.25, 0x4b5055, { x: 1, y: 0.68, z: 1.2 }); barrel(b, 2.2, 1.9); for (let i = 0; i < 4; i++) b.box(0.08, 1.2, 0.03, IRON, { x: 1.2 + i * 0.35, y: 1.6, z: 0.26 }); },
  tower(b) { blocks(b, 2.9, 6, 2.9, 0, STONE); b.box(3.7, 0.3, 3.7, DARK, { y: 6.1 }); crenel(b, 3.5, 3.5, 6.55, STONE); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.18, 2.1, 0.18, WOOD, { x: x * 1.4, y: 7.2, z: z * 1.4 }); b.cone(2.8, 1.7, 4, THATCH, { y: 9, ry: Math.PI / 4 }); door(b, 0, 1.5, 0.9, 1.8); win(b, 0, 4.2, 1.52, 0, 0.3, 0.9); win(b, 1.52, 4.2, 0, Math.PI / 2, 0.3, 0.9); win(b, -1.52, 4.2, 0, Math.PI / 2, 0.3, 0.9); banner(b, 1.8, 0, 1.7, BLUE, 4.2); },
  wall(b) { for (let i = 0; i < 11; i++) { const h = 2.7 + h3(i, 1, 1, 1) * 0.35; b.cyl(0.19, 0.2, h, 7, i % 2 ? WOOD : 0x7a5535, { x: -1.9 + i * 0.38, y: h / 2 }); b.cone(0.19, 0.4, 7, 0xa87d50, { x: -1.9 + i * 0.38, y: h + 0.18 }); } for (const y of [0.9, 2]) b.box(4.1, 0.15, 0.12, DARK, { y, z: -0.24 }); },
  gate(b) { for (const s of [-1, 1]) { b.box(0.6, 4, 0.6, DARK, { x: s * 1.9, y: 2 }); b.cone(0.5, 0.6, 4, THATCH, { x: s * 1.9, y: 4.3, ry: Math.PI / 4 }); for (let i = 0; i < 4; i++) b.box(0.12, 2.6, 0.4, 0x7c5634, { x: s * 1.55, y: 1.4, z: 0.3 + i * 0.42 }); b.box(0.16, 0.16, 1.6, 0x555a5e, { x: s * 1.55, y: 2.1, z: 1 }); } b.box(4.4, 0.5, 0.5, DARK, { y: 3.6 }); b.box(1.2, 1.3, 0.05, BLUE, { y: 2.9, z: 0.28 }); },
  keep(b) { const c = 0xa9a59b; blocks(b, 8, 9, 8, 0, c); crenel(b, 8.2, 8.2, 9.3, c); for (const x of [-1, 1]) for (const z of [-1, 1]) { b.cyl(1.5, 1.7, 11.5, 10, 0x9b978d, { x: x * 4, y: 5.75, z: z * 4 }); b.cone(2, 3.2, 10, SLATE, { x: x * 4, y: 13.1, z: z * 4 }); } door(b, 0, 4.05, 2.2, 3); for (const x of [-2, 0, 2]) for (const y of [5, 7.3]) { win(b, x, y, 4.05, 0, 0.5, 1.1); win(b, x, y, -4.05, 0, 0.5, 1.1); win(b, 4.05, y, x, Math.PI / 2, 0.5, 1.1); win(b, -4.05, y, x, Math.PI / 2, 0.5, 1.1); } b.box(1.6, 3, 0.06, BLUE, { x: -2.2, y: 3.2, z: 4.15 }); b.box(1.6, 3, 0.06, BLUE, { x: 2.2, y: 3.2, z: 4.15 }); banner(b, 0, 9, 0, BLUE, 6); },
  // Enemy and story structures
  tent(b) { b.cone(2.4, 3, 7, 0x5a4a42, { y: 1.5, jit: 0.04 }); b.cone(2.45, 0.8, 7, 0x7a2a22, { y: 0.4, jit: 0.04 }); for (let i = 0; i < 4; i++) b.cyl(0.05, 0.05, 1.3, 4, DARK, { x: Math.cos(i * 1.6) * 0.2, y: 3.3, z: Math.sin(i * 1.6) * 0.2, rz: -Math.cos(i * 1.6) * 0.4, rx: Math.sin(i * 1.6) * 0.4 }); b.box(0.9, 1.5, 0.1, 0x1d1614, { y: 0.8, z: 1.9, rx: -0.65 }); },
  warbanner(b) { b.cyl(1.7, 2.1, 0.8, 8, 0x4a4441, { y: 0.4, jit: 0.08 }); b.cyl(0.16, 0.22, 7, 7, DARK, { y: 4 }); b.box(2.6, 0.16, 0.16, DARK, { y: 7 }); b.box(2.2, 3.4, 0.07, RED, { y: 5.2 }); b.cone(1.1, 0.9, 3, RED, { y: 3.1, rx: Math.PI, sz: 0.06 }); b.add(new THREE.TorusGeometry(0.6, 0.12, 5, 12), 0x1d1614, { y: 5.4, z: 0.03 }); for (let i = 0; i < 8; i++) b.cone(0.12, 0.5, 4, 0x1d1614, { x: Math.cos(i * 0.785) * 0.85, y: 5.4 + Math.sin(i * 0.785) * 0.85, z: 0.03, rz: i * 0.785 - Math.PI / 2 }); for (const s of [-1, 1]) { b.ball(0.26, 0xd9d0bd, { x: s * 1.2, y: 7.25 }); b.cone(0.09, 0.5, 4, 0xd9d0bd, { x: s * 1.45, y: 7.4, rz: -s * 0.9 }); } },
  ashwall(b) { for (let i = 0; i < 9; i++) { const h = 4.2 + h3(i, 5, 1, 1) * 0.8; b.cyl(0.26, 0.3, h, 6, i % 2 ? 0x2e2623 : 0x3b312d, { x: -2.2 + i * 0.55, y: h / 2, rz: (h3(i, 1, 2, 2) - 0.5) * 0.06 }); b.cone(0.26, 0.7, 6, 0x5a463b, { x: -2.2 + i * 0.55, y: h + 0.3 }); } b.box(5, 0.2, 0.2, 0x1d1614, { y: 1.4, z: 0.3 }); b.box(5, 0.2, 0.2, 0x1d1614, { y: 3.1, z: 0.3 }); for (let i = 0; i < 3; i++) b.cone(0.12, 1.7, 5, 0x5a463b, { x: -1.6 + i * 1.6, y: 0.9, z: 1, rx: 0.95 }); },
  ashgate(b) { for (const s of [-1, 1]) { b.box(1.5, 7, 1.5, 0x3a3230, { x: s * 3.5, y: 3.5 }); b.cone(1.3, 1.8, 4, 0x5a1f1a, { x: s * 3.5, y: 7.9, ry: Math.PI / 4 }); b.box(0.9, 3.4, 0.08, RED, { x: s * 3.5, y: 4.3, z: 0.8 }); } b.box(6, 1, 1, 0x2a2422, { y: 6 }); for (let i = 0; i < 9; i++) b.box(0.6, 5.4, 0.35, i % 2 ? 0x4a3830 : 0x3d2e28, { x: -2.5 + i * 0.62, y: 2.8 }); for (const y of [1.2, 3, 4.7]) b.box(5.6, 0.3, 0.45, 0x4d5256, { y }); for (let i = 0; i < 6; i++) for (const y of [1.2, 3, 4.7]) b.cone(0.12, 0.4, 4, 0x7b8288, { x: -2.4 + i * 0.95, y, z: 0.4, rx: Math.PI / 2 }); },
  ashgateOpen(b) { for (const s of [-1, 1]) { b.box(1.5, 7, 1.5, 0x3a3230, { x: s * 3.5, y: 3.5 }); b.cone(1.3, 1.8, 4, 0x5a1f1a, { x: s * 3.5, y: 7.9, ry: Math.PI / 4 }); b.box(0.9, 3.4, 0.08, RED, { x: s * 3.5, y: 4.3, z: 0.8 }); } b.box(6, 1, 1, 0x2a2422, { y: 6 }); for (let i = 0; i < 7; i++) b.box(0.5, 2.6 - h3(i, 1, 1, 1), 0.3, 0x3d2e28, { x: -2.4 + i * 0.8, y: 0.15, z: h3(i, 2, 1, 1) * 2 - 1, rz: 1.4, ry: i }); },
  pyre(b) { const c = 0x37302e; b.cyl(6, 7, 1, 12, 0x453d3a, { y: 0.5 }); b.cyl(4.6, 5.2, 0.8, 12, 0x3d3532, { y: 1.3 }); b.cyl(2, 3, 14, 9, c, { y: 8, z: -9, jit: 0.05 }); for (let i = 0; i < 9; i++) b.cone(0.4, 3.4, 5, 0x2a2422, { x: Math.cos(i * 0.7) * 2.1, y: 15.6, z: -9 + Math.sin(i * 0.7) * 2.1 }); for (const y of [5, 8, 11]) for (const x of [-0.8, 0.8]) win(b, x, y, -6.55 - y * 0.04, 0, 0.4, 1.1); b.box(2, 2.6, 1.1, 0x4a403c, { y: 3, z: -3.2 }); b.box(2, 2.4, 0.4, 0x5a1f1a, { y: 4.4, z: -3.6 }); for (const s of [-1, 1]) { b.cone(0.2, 1.3, 5, 0xd9d0bd, { x: s * 1.1, y: 6, z: -3.6, rz: -s * 0.4 }); b.cyl(0.6, 0.35, 0.8, 8, 0x4d5256, { x: s * 3.8, y: 2.1, z: 0.5 }); } },
  shrine(b) { const c = 0xbdb7a6; b.cyl(6.5, 7, 0.5, 16, c, { y: 0.2 }); b.cyl(5.5, 6, 0.4, 16, 0xaca693, { y: 0.6 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39, h = [5, 5, 2.4, 5, 1.3, 5, 5, 3.4][i], x = Math.cos(a) * 4.7, z = Math.sin(a) * 4.7; b.box(1, 0.35, 1, c, { x, y: 0.95, z, ry: -a }); b.cyl(0.36, 0.42, h, 10, c, { x, y: 1 + h / 2, z }); if (h === 5) b.box(1.05, 0.4, 1.05, c, { x, y: 6.2, z, ry: -a }); for (let k = 0; k < 4; k++) if (h3(i, k, 1, 1) > 0.4) b.ball(0.2, 0x4f7a3a, { x: x + 0.3, y: 1.2 + k * 0.5, z, jit: 0.3, seed: k }); } for (const i of [0, 5]) { const a = i * Math.PI / 4 + 0.785; b.box(3.9, 0.5, 0.8, c, { x: Math.cos(a) * 4.35, y: 6.6, z: Math.sin(a) * 4.35, ry: -a + Math.PI / 2 }); } b.box(2.2, 1.1, 1.1, 0x9c9684, { y: 1.35 }); b.box(2.5, 0.2, 1.4, c, { y: 2 }); b.box(0.6, 0.12, 0.45, 0x7a2f2a, { y: 2.17, ry: 0.3 }); b.box(0.54, 0.06, 0.4, 0xeadfc2, { y: 2.25, ry: 0.3 }); b.box(0.3, 2.2, 0.3, c, { y: 3.4, z: -1.8 }); b.ball(0.35, c, { y: 4.7, z: -1.8 }); b.box(1.1, 1.6, 0.6, c, { y: 3.4, z: -1.8 }); for (let i = 0; i < 9; i++) b.box(0.5 + h3(i, 1, 4, 4) * 0.6, 0.4, 0.6, 0xaca693, { x: Math.cos(i * 2.3) * (6 + i * 0.4), y: 0.15, z: Math.sin(i * 2.3) * (6 + i * 0.4), ry: i, rx: 0.3 }); },
  ashtower(b) { for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.34, 7.4, 0.34, 0x2e2623, { x: x * 1.3, y: 3.7, z: z * 1.3 }); for (const y of [1.6, 3.4, 5.2]) for (const s of [-1, 1]) { b.box(2.9, 0.16, 0.14, 0x3b312d, { y, z: s * 1.4, rz: s * 0.5 }); b.box(0.14, 0.16, 2.9, 0x3b312d, { y, x: s * 1.4, rx: s * 0.5 }); } b.box(3.6, 0.24, 3.6, 0x3b312d, { y: 6.2 }); for (const s of [-1, 1]) { b.box(3.6, 0.9, 0.14, 0x4a3830, { y: 6.8, z: s * 1.75 }); b.box(0.14, 0.9, 3.6, 0x4a3830, { y: 6.8, x: s * 1.75 }); } b.cone(2.9, 1.5, 4, 0x5a1f1a, { y: 8.9, ry: Math.PI / 4 }); b.box(0.9, 2.2, 0.06, RED, { y: 5.2, z: 1.88 }); },
  hearth(b) { campfire(b, 0, 0, 1.3); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; b.cyl(0.25, 0.25, 2.1, 7, WOOD, { x: Math.cos(a) * 3, y: 0.25, z: Math.sin(a) * 3, rz: Math.PI / 2, ry: -a + Math.PI / 2 }); } },
  fire(b) { campfire(b); },
  scaffold(b) { for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.05, 2.2, 0.05, 0x9a7448, { x: x * 0.5, y: 1.1, z: z * 0.5 }); for (const y of [0.7, 1.5]) for (const s of [-1, 1]) { b.box(1.1, 0.04, 0.04, 0x9a7448, { y, z: s * 0.5 }); b.box(0.04, 0.04, 1.1, 0x9a7448, { y, x: s * 0.5 }); } },
};
/** Plain stand-ins for the newer pieces, used only if the detailed art fails to load. */
function SIMPLE(n) {
  if (n.endsWith('sail')) return b => { const w = n === 'shipsail' ? 6.6 : 7.4; b.box(w, 6, 0.06, 0xe6dcc4, { y: 7.4, z: 1.7 }); };
  if (n.endsWith('ship')) return b => { const L = n === 'ship' ? 15 : 18, w = n === 'ship' ? 4.4 : 5; b.box(w, 0.1, L * 0.8, 0x7c5634, { y: 1.25 }); for (const s of [-1, 1]) b.box(0.2, 2.6, L * 0.8, WOOD, { x: s * w / 2, y: 0.8 }); for (const s of [-1, 1]) b.box(w, 2.6, 0.2, WOOD, { y: 0.8, z: s * L * 0.4 }); b.cyl(0.18, 0.26, 11, 8, DARK, { y: 6.4, z: 0.6 }); };
  if (n.startsWith('hallx')) return b => { for (const s of [-1, 1]) { b.cyl(0.06, 0.08, 5, 6, DARK, { x: s * 5.4, y: 2.5, z: 3.6 }); b.box(1.5, 0.95, 0.04, BLUE, { x: s * 5.4 + 0.8, y: 4.4, z: 3.6 }); } };
  if (MODELS[n.replace(/\d$/, '')] && !/^(wall|gate|keep|tower)/.test(n)) return MODELS[n.replace(/\d$/, '')];
  const c = [WOOD, WOOD, STONE, 0x6b6f74, 0x8f5a45][+(/\d/.exec(n) || [1])[0]] ?? WOOD;
  if (n.startsWith('wall')) { const L = +n.split('_')[1] * 1.05; return b => b.box(L, 4.4, 0.6, c, { y: 0.9 }); } if (n.startsWith('post')) return b => b.box(0.9, 5, 0.9, c, { y: 1.2 });
  if (n.startsWith('gate')) return b => { for (const s of [-1, 1]) b.box(0.6, 6, 0.8, c, { x: s * 1.9, y: 1.8 }); b.box(4.4, 0.6, 0.8, c, { y: 4 }); }; if (n.startsWith('leaf')) return b => b.box(1.58, 3.7, 0.14, WOOD, { x: 0.79, y: 1.6 });
  if (n.startsWith('tower')) return MODELS.tower; if (n.startsWith('keep')) return MODELS.keep; return b => { b.box(3.8, 2.6, 2.8, WOOD, { y: 1.5, z: -1.4 }); b.box(2, 0.15, 6, WOOD, { y: 0.75, z: 3.3 }); };
}
const cache = {}, dyes = {};
/** A model with its colour laid over it. */
export function tinted(name, col) { const g = model(name), m = ART.ok ? dyes[col] ||= dyed(col) : null; if (m) g.traverse(o => { if (o.isMesh) o.material = m; }); return g; }
function solid(name, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo(name), SOLID); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); return m; }
export function model(name, arg) { const k = name + (arg ?? ''); if (ART.ok && !cache[k] && geo('b_' + k)) { const g = cache[k] = new THREE.Group(); g.add(solid('b_' + k)); if (geo('g_' + k)) g.add(new THREE.Mesh(geo('g_' + k), GLOW)); } if (!cache[k]) { const b = new Builder(); (MODELS[name] || SIMPLE(name))(b, arg); cache[k] = b.group(); } return cache[k].clone(); }

// ---- People ----
const SKIN = [0xe0b18c, 0xc68d63, 0x8f5d3d, 0xf0c8a4, 0x6d452e];
const painted = new Map();
/** Changes our blue cloth to another colour, and warms the stone when asked. Keeps one copy per colour. */
export function recolour(g, col, warm) {
  if (!ART.ok) return g; const c = new THREE.Color(col); g.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.color || !o.geometry.attributes.aLay) return; const k = o.geometry.uuid + col + warm; let q = painted.get(k);
    if (!q) { q = o.geometry.clone(); q.uuid = k; const a = q.attributes.color, s = a.array, n = a.itemSize, m = a.normalized ? 255 : 1; for (let i = 0; i < s.length; i += n) { const r = s[i], b = s[i + 2]; if (b > r * 2 && b > 0.12 * m) { const v = b * b; s[i] = Math.min(m, Math.sqrt(v * c.r * 2.2)); s[i + 1] = Math.min(m, Math.sqrt(v * c.g * 2.2)); s[i + 2] = Math.min(m, Math.sqrt(v * c.b * 2.2)); } else if (warm) { s[i] = Math.min(m, r * 1.12); s[i + 1] = Math.min(m, s[i + 1] * 1.03); s[i + 2] = b * 0.84; } } a.needsUpdate = true; painted.set(k, q); }
    o.geometry = q;
  }); return g;
}
// Soldiers of other countries. v counts countries in twos: which country, then which of two faces
export const NATION = { list: [] };
/** The stone ages dress everyone in hide and fur. */
export const ERA = { dawn: false };
const FUR = [0x6a4c32, 0x80603f, 0x57402c, 0x8f7450, 0x4a3a2e, 0x74553c], pelt = (v, o = {}) => ({ tunic: FUR[v % 6], legs: 0x5a412b, hair: [0x2a1c12, 0x4a2f1c, 0x1d1613, 0x7a4a24][(v >> 1) % 4], skin: SKIN[(v * 3 + (v >> 3)) % 5], style: v % 2 ? 'long' : ['beard', 'long', 'beard', 'short'][(v >> 1) % 4], fur: 1, ...o });
const EARLY = { mage: v => pelt(v, { style: v % 2 ? 'long' : 'beard', cloak: 0x4a5a78, weapon: 'staff1' }), sage: () => pelt(1, { hair: 0xc4beb2, skin: SKIN[2], style: 'long', cloak: 0x8f3a22, weapon: 'staff1' }), villager: v => pelt(v), soul: v => pelt(v, { style: LOOKS.soul(v).style === 'cap' ? 'short' : LOOKS.soul(v).style }), kid: v => pelt(v, { style: LOOKS.kid(v).style }), friend: () => pelt(2, { skin: SKIN[1], cloak: 0x9a7a4c }), rowan: () => pelt(0, { skin: SKIN[0], cloak: 0x7a4030 }) };
const FACES = { mali: [4, 2], egypt: [1, 2], persia: [1, 0], india: [2, 1], turks: [1, 0], mexica: [1, 2], inca: [1, 2], spain: [0, 1], portugal: [0, 1], rome: [0, 1], byzantium: [0, 1], mongols: [0, 1], china: [0, 3], japan: [0, 3] };
const nat = v => { const l = NATION.list[(v >> 1) % Math.max(1, NATION.list.length)] || { id: '', col: RED, look: 0 }; return { col: l.col, look: l.look, skin: SKIN[(FACES[l.id] || [3, 0])[v % 2]], hair: l.look === 1 ? [0xb58a4a, 0x7a3a1c][v % 2] : FACES[l.id] ? 0x1d1613 : [0x8a5a2c, 0x3a2618][v % 2] }; };
export const LOOKS = {
  mage: v => ({ tunic: 0x34406a, legs: 0x2a2f42, hair: [0xb9b4aa, 0x4a2f1c, 0x7a2c1c, 0x1d1613][v % 4], skin: SKIN[v % 5], style: v % 2 ? 'long' : 'beard', cloak: 0x2a3354, weapon: 'staff2' }), sage: () => ({ tunic: 0x3a4870, legs: 0x2a2f42, hair: 0xd8d4ca, skin: SKIN[2], style: 'long', cloak: 0x2a3354, scarf: 0xb08a3c, weapon: 'staff2' }),
  ashmage: v => ({ tunic: 0x6a2a1c, legs: 0x2a2422, hair: 0x1d1613, skin: SKIN[v % 5], style: v % 2 ? 'long' : 'beard', cloak: 0x3a2422, weapon: 'staff1' }), icewitch: v => ({ tunic: 0x7f9fb4, legs: 0x3a4654, hair: 0xe0e4e6, skin: SKIN[v % 5], style: 'long', cloak: 0x5a7688, weapon: 'staff1' }), stormcaller: v => ({ tunic: 0x4a3f6a, legs: 0x2a2636, hair: 0x3a3642, skin: SKIN[v % 5], style: v % 2 ? 'long' : 'beard', cloak: 0x2f2846, weapon: 'staff1' }),
  golem: () => ({ tunic: 0x77736c, legs: 0x6f6b62, hair: 0x55703a, skin: 0x8a857b, style: 'short', fat: 1.3 }), warlock: v => ({ tunic: [0x7a2a16, 0x8fb0c4, 0x54468a, 0x5a5648, 0x3a1f4a][v % 5], legs: 0x211d1c, hair: [0x1d1613, 0xe8ecee, 0x8f8a9a, 0x6a665a, 0xd8d4ca][v % 5], skin: SKIN[(v * 2) % 5], style: v % 2 ? 'long' : 'beard', cloak: [0x2a1412, 0x4a6a80, 0x2a2348, 0x3a3a30, 0x16101e][v % 5], scarf: 0xb08a3c, weapon: 'staff3' }),
  zombie: v => ({ tunic: [0x4a4c40, 0x3f4538, 0x5a5244][v % 3], legs: 0x2e2c26, hair: [0x2a2a24, 0x55534a][v % 2], skin: [0x7f8c6c, 0x6f7f68, 0x8c9078][v % 3], style: ['long', 'short', 'beard'][v % 3], fur: 1 }),
  hunter: v => pelt(v, { weapon: 'flintspear', cloak: FUR[(v + 2) % 6] }), kin: v => pelt(v, { weapon: v % 4 === 1 ? 'club' : 'flintspear', scarf: [0x9c3f22, 0x3f6f78, 0x4a4038][(v - 2) % 3] ?? 0x4a4038 }),
  una: () => pelt(1, { hair: 0xc4beb2, skin: SKIN[1], style: 'long', cloak: 0x8a7a62 }), kinyou: () => pelt(0, { skin: SKIN[0], style: 'short' }), oska: () => pelt(2, { skin: SKIN[2], style: 'beard', cloak: 0x9c3f22, weapon: 'flintspear' }), neve: () => pelt(3, { skin: SKIN[1], hair: 0x4a2f1c, style: 'bun', cloak: 0x3f6f78 }),
  natfoot: v => { const n = nat(v); return { tunic: n.col, legs: 0x3a332c, hair: n.hair, skin: n.skin, ...(n.look === 1 ? { style: v % 2 ? 'beard' : 'long' } : { helm: n.look === 2 ? 'hood' : 'kettle' }), plate: 0x7a6248, weapon: n.look === 1 ? 'axe' : 'spear', shield: n.col }; },
  natbow: v => { const n = nat(v); return { tunic: n.look === 1 ? 0x5a4a3a : n.col, legs: 0x4a3b2c, hair: n.hair, skin: n.skin, ...(n.look === 1 ? { style: 'beard' } : { helm: 'hood' }), scarf: n.col, weapon: 'bow' }; },
  natgun: v => { const n = nat(v); return { tunic: n.col, legs: 0x5a5248, hair: n.hair, skin: n.skin, helm: n.look === 1 ? undefined : 'kettle', style: n.look === 1 ? 'beard' : undefined, scarf: 0xd8cdb4, weapon: 'musket' }; },
  nataxe: v => { const n = nat(v); return { tunic: n.col, legs: 0x4a4642, hair: n.hair, skin: n.skin, helm: n.look === 1 ? undefined : 'kettle', style: n.look === 1 ? 'beard' : undefined, plate: 0x8b949c, cloak: n.col, weapon: n.look === 1 ? 'axe' : 'sword', shield: n.col, mail: 1 }; },
  ruler: v => { const n = nat(v); return { tunic: n.col, legs: 0x35302e, hair: n.hair, skin: n.skin, helm: 'crown', style: 'beard', plate: 0xb08a3c, cloak: n.col, weapon: 'greatsword' }; },
  envoy: v => { const n = nat(v); return { tunic: n.col, legs: 0x3a332c, hair: n.hair, skin: n.skin, style: v % 2 ? 'long' : 'short', cloak: 0x3a332c, scarf: n.col }; },
  soul: v => ({ tunic: [0x6b4a5e, 0x4f6a5a, 0x8a6a3c, 0x5a5f7c, 0x7c4a38, 0x4a4f4a, 0x8c7a5a][(v >> 1) % 7], legs: [0x4a3b2c, 0x3a332c][(v >> 2) % 2], hair: [0x3a2618, 0x8a5a2c, 0x1d1613, 0xb58a4a, 0x7a2c1c, 0x9a948a][(v >> 1) % 6], skin: SKIN[(v * 3 + (v >> 3)) % 5], style: v % 2 ? ['short', 'beard', 'cap', 'beard'][(v >> 2) % 4] : ['long', 'bun', 'long'][(v >> 2) % 3], ...(v % 3 ? { cloak: [0x3a4a3c, 0x5a3a2c, 0x3c3f55, 0x6a5a40][(v >> 1) % 4] } : {}), ...(v % 5 === 1 ? { scarf: 0x9a6a2c } : {}) }),
  kid: v => ({ ...LOOKS.soul(v), hair: [0x3a2618, 0x8a5a2c, 0x1d1613, 0xb58a4a, 0x7a2c1c][(v >> 1) % 5], style: v % 2 ? 'short' : ['long', 'bun'][(v >> 2) % 2] }),
  warlord: v => { const s = LOOKS.soul(v); return { ...s, tunic: 0x3a2a28, legs: 0x2a2422, plate: 0x5a5450, cloak: [0x7a1f1a, 0x2a3a2c, 0x3a2a4a, 0x5a4a1c][(v >> 1) % 4], weapon: 'greatsword' }; },
  villager: v => ({ tunic: [0x7d8c4a, 0xa5633c, 0x5c7a8c, 0x9a7a3c, 0x8a4a52, 0x6a5a7c][v % 6], legs: 0x5a4632, hair: [0x3a2618, 0x8a5a2c, 0x1d1613, 0xb58a4a][v % 4], skin: SKIN[v % 5], style: ['short', 'long', 'cap', 'beard'][(v * 7 + (v >> 2)) % 4] }),
  maren: () => ({ tunic: 0x3f6552, legs: 0x3a332c, hair: 0xb9b4aa, skin: SKIN[0], style: 'bun', cloak: 0x2c4a3c }),
  osric: () => ({ tunic: 0x2c4f86, legs: 0x3a332c, hair: 0x7a746a, skin: SKIN[1], style: 'beard', plate: 0x8b949c, patch: 1, cloak: 0x243a5e }),
  tamsin: () => ({ tunic: 0x5a4a42, legs: 0x2a2422, hair: 0x7a2c1c, skin: SKIN[3], style: 'long', scarf: RED }),
  friend: () => ({ tunic: 0x2f6b4a, legs: 0x3a332c, hair: 0x8a5a2c, skin: SKIN[1], style: 'short', cloak: 0xb0802c }),
  rowan: () => ({ tunic: 0x2c4f86, legs: 0x3a332c, hair: 0x3a2618, skin: SKIN[0], style: 'short', cloak: 0x7a2028 }),
  refugee: () => ({ tunic: 0x7a6a52, legs: 0x4a3b2c, hair: 0x1d1613, skin: SKIN[2], style: 'long', cloak: 0x5c5040 }),
  rider: v => ({ tunic: BLUE, legs: 0x4a3626, hair: 0x3a2618, skin: SKIN[v % 5], helm: 'kettle', plate: 0x8b949c, weapon: 'spear', cloak: BLUE }),
  spear: v => ({ tunic: BLUE, legs: 0x3a332c, hair: 0x3a2618, skin: SKIN[v % 5], helm: 'kettle', plate: 0x7a6248, weapon: 'spear', shield: BLUE }),
  musket: v => ({ tunic: BLUE, legs: 0xb8ab90, hair: 0x3a2618, skin: SKIN[v % 5], helm: 'kettle', style: v % 3 ? undefined : 'beard', scarf: 0xe0d6c0, weapon: 'musket' }),
  ashgun: v => ({ tunic: 0x3d3532, legs: 0x2a2422, hair: 0x1d1613, skin: SKIN[v % 5], helm: v % 2 ? 'mask' : 'hood', scarf: RED, weapon: 'musket' }),
  archer: v => ({ tunic: 0x46663c, legs: 0x4a3b2c, hair: 0x3a2618, skin: SKIN[v % 5], helm: 'hood', weapon: 'bow' }),
  knight: v => ({ tunic: BLUE, legs: 0x8b949c, hair: 0, skin: SKIN[v % 5], helm: 'great', plate: 0xaab3ba, weapon: 'sword', shield: BLUE, cloak: BLUE }),
  raider: v => ({ tunic: [0x4a3b35, 0x3d3532, 0x57423a][v % 3], legs: 0x2a2422, hair: 0x1d1613, skin: SKIN[v % 5], helm: v % 2 ? 'mask' : 'horn', scarf: RED, weapon: v % 3 ? 'axe' : 'sword' }),
  ashbow: v => ({ tunic: 0x3d3532, legs: 0x2a2422, hair: 0, skin: SKIN[v % 5], helm: 'hood', scarf: RED, weapon: 'bow' }),
  brute: v => ({ tunic: 0x4a2f28, legs: 0x2a2422, hair: 0x1d1613, skin: SKIN[v % 5], helm: 'horn', plate: 0x4d4642, weapon: 'maul', fat: 1.3 }),
  shield: v => ({ tunic: 0x3d3532, legs: 0x2a2422, hair: 0x1d1613, skin: SKIN[v % 5], helm: 'horn', plate: 0x4d4642, weapon: 'sword', scarf: RED, towerShield: 1 }),
  berserker: v => ({ tunic: SKIN[v % 5], legs: 0x5a1f1a, hair: 0x8a3a1c, skin: SKIN[v % 5], style: 'long', weapon: 'axe', scarf: 0x8a1f16 }),
  firebrand: v => ({ tunic: 0x6a3a22, legs: 0x2a2422, hair: 0, skin: SKIN[v % 5], helm: 'hood', scarf: 0xd8782a, weapon: 'pot' }),
  captain: v => ({ tunic: 0x7a1f1a, legs: 0x2a2422, hair: 0x1d1613, skin: SKIN[v % 5], helm: 'horn', plate: 0x6b6660, cloak: 0x7a1f1a, weapon: 'greatsword', flag: 1 }),
  aldric: () => ({ tunic: 0x2a2422, legs: 0x35302e, hair: 0x3a2618, skin: SKIN[0], helm: 'crown', plate: 0x4a4644, cloak: 0x7a1f1a, weapon: 'greatsword', style: 'beard' }),
};
export function weapon(b, k, o = {}) { // grip at the origin, blade along -z
  const x = o.x || 0;
  if (k === 'sword' || k === 'greatsword') { const L = k === 'sword' ? 0.85 : 1.35, w = k === 'sword' ? 0.065 : 0.1; b.box(w, 0.02, L, 0xc9d1d6, { x, z: -0.12 - L / 2 }); b.box(w * 0.35, 0.03, L * 0.8, 0x9aa3ab, { x, z: -0.12 - L * 0.42 }); b.add(new THREE.ConeGeometry(w * 0.5, 0.16, 4), 0xc9d1d6, { x, z: -0.2 - L, rx: -Math.PI / 2, sz: 0.32 }); b.box(0.28, 0.05, 0.05, 0xb08a3c, { x, z: -0.1 }); b.cyl(0.022, 0.022, 0.2, 6, 0x5a2f22, { x, rx: Math.PI / 2 }); b.ball(0.04, 0xb08a3c, { x, z: 0.12 }); }
  if (k === 'axe' || k === 'maul') { b.cyl(0.024, 0.028, 0.85, 6, 0x7c5634, { x, z: -0.25, rx: Math.PI / 2 }); if (k === 'axe') { b.box(0.045, 0.09, 0.13, 0x8a9299, { x, z: -0.6 }); const s = new THREE.Shape(); s.moveTo(0, 0.06); s.lineTo(0.18, 0.15); s.quadraticCurveTo(0.24, 0, 0.18, -0.15); s.lineTo(0, -0.06); b.add(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }), 0xb9c2c8, { x: x + 0.0125, y: -0.03, z: -0.6, ry: -Math.PI / 2, rx: 0, rz: -Math.PI / 2 }); } else { b.box(0.3, 0.3, 0.42, 0x5b6066, { x, z: -0.75 }); for (const s of [-1, 1]) b.cone(0.07, 0.18, 4, 0x8a9299, { x: x + s * 0.23, z: -0.75, rz: -s * Math.PI / 2 }); } }
  if (k.startsWith('staff')) { b.cyl(0.02, 0.024, 1.5, 6, 0x7c5634, { x, z: -0.2, rx: Math.PI / 2 }); }
  if (k === 'pick') { b.cyl(0.024, 0.028, 0.85, 6, 0x7c5634, { x, z: -0.25, rx: Math.PI / 2 }); for (const s of [-1, 1]) b.cone(0.045, 0.38, 5, 0x9aa3ab, { x, y: s * 0.19 - 0.02, z: -0.6 + 0.04, rx: s > 0 ? 0.2 : Math.PI - 0.2 }); b.box(0.08, 0.1, 0.1, 0x7b8288, { x, z: -0.61 }); }
  if (k === 'hammer') { b.cyl(0.022, 0.026, 0.6, 6, 0x7c5634, { x, z: -0.15, rx: Math.PI / 2 }); b.box(0.11, 0.26, 0.12, 0x7b8288, { x, z: -0.42 }); }
  if (k === 'spear') { b.cyl(0.022, 0.022, 2.3, 6, 0x7c5634, { x, z: -0.35, rx: Math.PI / 2 }); b.cone(0.06, 0.32, 4, 0xc9d1d6, { x, z: -1.64, rx: -Math.PI / 2 }); }
  if (k === 'musket') { b.cyl(0.015, 0.018, 1.15, 7, 0x5b6066, { x, y: 0.03, z: -0.7, rx: Math.PI / 2 }); b.box(0.045, 0.055, 1.1, 0x7c5634, { x, z: -0.5 }); b.box(0.045, 0.12, 0.32, 0x7c5634, { x, y: -0.05, z: 0.24, rx: -0.16 }); }
  if (k === 'pot') { b.ball(0.13, 0x8a5a3a, { x, z: -0.1 }); b.cyl(0.05, 0.06, 0.08, 7, 0x5a3a26, { x, y: 0.13, z: -0.1 }); b.ball(0.05, 0xffa030, { x, y: 0.2, z: -0.1 }); }
  if (k === 'bow') { for (const s of [-1, 1]) { b.cyl(0.018, 0.024, 0.42, 6, 0x7c4a28, { x, y: s * 0.2, z: -0.035, rx: s * 0.17 }); b.cyl(0.01, 0.018, 0.4, 6, 0x7c4a28, { x, y: s * 0.56, z: 0.06, rx: s * 0.36 }); } b.box(0.04, 0.16, 0.05, 0x3a2618, { x }); }
}
const pcache = {};
function personParts(kind, v) {
  const key = kind + (kind === 'villager' ? v % 24 : v % 60); if (pcache[key]) return pcache[key];
  const L = LOOKS[kind](v), f = L.fat || 1, b = new Builder();
  // torso: skirted tunic, belt, collar
  b.cyl(0.2 * f, 0.25 * f, 0.34, 9, L.tunic, { y: 1.27, sz: 0.68 }); b.cyl(0.24 * f, 0.2 * f, 0.22, 9, L.tunic, { y: 1.06, sz: 0.72 }); b.cyl(0.21 * f, 0.31 * f, 0.36, 9, L.tunic, { y: 0.84, sz: 0.78 });
  b.cyl(0.225 * f, 0.235 * f, 0.07, 9, 0x3a2618, { y: 1.0, sz: 0.76 }); b.box(0.07, 0.07, 0.03, 0xb08a3c, { y: 1, z: 0.18 * f }); b.box(0.11, 0.13, 0.08, 0x5a3f2a, { x: 0.19 * f, y: 0.92, z: 0.08 }); b.cyl(0.09, 0.13, 0.1, 8, L.tunic, { y: 1.47 });
  for (const s of [-1, 1]) b.ball(0.095 * f, L.plate || L.tunic, { x: s * 0.23 * f, y: 1.39 });
  if (L.plate) { b.cyl(0.215 * f, 0.225 * f, 0.36, 9, L.plate, { y: 1.27, sz: 0.76 }); b.box(0.02, 0.32, 0.03, 0x3a3532, { y: 1.27, z: 0.165 * f }); }
  if (L.cloak) { b.box(0.46 * f, 0.95, 0.04, L.cloak, { y: 0.96, z: -0.2 * f, rx: 0.09 }); b.cyl(0.17, 0.25 * f, 0.12, 9, L.cloak, { y: 1.44, sz: 0.85 }); }
  // head
  b.cyl(0.055, 0.065, 0.12, 7, L.skin, { y: 1.53 }); b.ball(0.125, L.skin, { y: 1.67, sy: 1.14, sz: 1.03 }); b.box(0.035, 0.05, 0.05, L.skin, { y: 1.655, z: 0.135 }); for (const s of [-1, 1]) { b.box(0.03, 0.02, 0.012, 0xf4efe6, { x: s * 0.047, y: 1.69, z: 0.119 }); b.box(0.014, 0.02, 0.014, 0x2a1d14, { x: s * 0.047, y: 1.69, z: 0.12 }); b.box(0.045, 0.012, 0.02, L.hair || 0x2a1d14, { x: s * 0.048, y: 1.72, z: 0.118 }); b.ball(0.025, L.skin, { x: s * 0.125, y: 1.67 }); } b.box(0.05, 0.01, 0.01, 0x8a4a3c, { y: 1.605, z: 0.115 });
  if (L.patch) { b.box(0.055, 0.045, 0.02, 0x1d1613, { x: 0.047, y: 1.69, z: 0.122 }); b.cyl(0.133, 0.133, 0.015, 10, 0x1d1613, { y: 1.7, rz: 0.25 }); }
  const st = L.style, H = L.hair;
  if (st) { b.ball(0.137, H, { y: 1.72, z: -0.022, sy: 0.86, jit: 0.08 }); if (st === 'long') { b.box(0.25, 0.3, 0.09, H, { y: 1.56, z: -0.095 }); for (const s of [-1, 1]) b.box(0.05, 0.26, 0.12, H, { x: s * 0.125, y: 1.6, z: -0.02 }); } if (st === 'bun') b.ball(0.075, H, { y: 1.8, z: -0.11 }); if (st === 'beard') { b.ball(0.095, H, { y: 1.575, z: 0.055, sy: 0.95, jit: 0.1 }); } if (st === 'cap') { b.cyl(0.13, 0.145, 0.08, 9, 0x6a4a32, { y: 1.77 }); b.ball(0.13, 0x6a4a32, { y: 1.8, sy: 0.6 }); } }
  if (L.helm === 'kettle') { b.ball(0.15, IRON, { y: 1.745, sy: 0.85 }); b.cyl(0.15, 0.23, 0.04, 12, IRON, { y: 1.735 }); }
  if (L.helm === 'hood') { b.ball(0.16, L.tunic, { y: 1.7, z: -0.035, sy: 1.1 }); b.cone(0.09, 0.2, 6, L.tunic, { y: 1.78, z: -0.17, rx: -2 }); }
  if (L.helm === 'great') { b.cyl(0.14, 0.15, 0.31, 9, 0xaab3ba, { y: 1.69 }); b.cone(0.14, 0.08, 9, 0xaab3ba, { y: 1.88 }); b.box(0.2, 0.022, 0.05, 0x14100e, { y: 1.71, z: 0.125 }); b.box(0.02, 0.24, 0.03, 0xb08a3c, { y: 1.68, z: 0.145 }); for (let i = 0; i < 4; i++) b.cone(0.05, 0.22, 5, RED, { y: 1.98 - i * 0.03, z: -i * 0.07, rx: -i * 0.5 }); }
  if (L.helm === 'horn') { b.ball(0.148, 0x4d4642, { y: 1.74, sy: 0.9 }); for (const s of [-1, 1]) { b.cone(0.045, 0.2, 6, 0xd9d0bd, { x: s * 0.2, y: 1.8, rz: -s * 1.1 }); b.cone(0.026, 0.15, 5, 0xd9d0bd, { x: s * 0.285, y: 1.9, rz: -s * 0.2 }); } }
  if (L.helm === 'mask') { b.ball(0.15, 0x3a3230, { y: 1.72, z: -0.02, sy: 1.02 }); b.box(0.19, 0.2, 0.03, 0xd9d0bd, { y: 1.65, z: 0.135 }); for (const s of [-1, 1]) b.box(0.045, 0.03, 0.03, 0x14100e, { x: s * 0.047, y: 1.69, z: 0.14 }); b.box(0.02, 0.18, 0.035, RED, { x: -0.05, y: 1.65, z: 0.138 }); }
  if (L.helm === 'crown') { b.ball(0.137, H, { y: 1.72, z: -0.022, sy: 0.86 }); b.cyl(0.15, 0.143, 0.07, 10, 0x4d4642, { y: 1.77 }); for (let i = 0; i < 8; i++) b.cone(0.03, i % 2 ? 0.14 : 0.24, 4, 0x4d4642, { x: Math.sin(i * 0.785) * 0.145, y: i % 2 ? 1.86 : 1.91, z: Math.cos(i * 0.785) * 0.145 }); b.box(0.1, 0.012, 0.012, 0x9a4a3c, { x: 0.06, y: 1.64, z: 0.122, rz: 0.7 }); }
  if (L.scarf) { b.cyl(0.13, 0.17, 0.11, 8, L.scarf, { y: 1.5 }); b.box(0.09, 0.34, 0.03, L.scarf, { x: 0.09, y: 1.32, z: 0.17 * f }); }
  if (L.flag) { b.cyl(0.02, 0.02, 2, 5, DARK, { x: 0.1, y: 2, z: -0.26 }); b.box(0.62, 0.8, 0.03, RED, { x: 0.42, y: 2.55, z: -0.26 }); b.cone(0.31, 0.25, 3, RED, { x: 0.42, y: 2.06, z: -0.26, rx: Math.PI, sz: 0.06 }); }
  const body = b.geometry();
  const arm = side => { const a = new Builder(); a.cyl(0.062 * f, 0.052 * f, 0.3, 7, L.tunic, { y: -0.14 }); a.cyl(0.05 * f, 0.042 * f, 0.28, 7, L.plate || L.tunic, { y: -0.4 }); a.cyl(0.05 * f, 0.05 * f, 0.06, 7, 0x3a2618, { y: -0.52 }); a.ball(0.052 * f, L.skin, { y: -0.59 }); if (side === 0 && L.shield) { a.cyl(0.31, 0.31, 0.05, 12, L.shield, { y: -0.42, x: -0.1, rz: Math.PI / 2 }); a.cyl(0.33, 0.33, 0.03, 12, 0x7a6248, { y: -0.42, x: -0.085, rz: Math.PI / 2 }); a.ball(0.075, IRON, { y: -0.42, x: -0.13 }); a.box(0.02, 0.5, 0.07, 0xe8dcc0, { y: -0.42, x: -0.128 }); } if (side === 0 && L.towerShield) { a.box(0.66, 0.06, 1.2, 0x4a3830, { x: -0.16, y: -0.68, z: -0.06 }); for (const z of [-0.6, 0, 0.5]) a.box(0.7, 0.08, 0.07, 0x5b6066, { x: -0.16, y: -0.69, z }); a.box(0.2, 0.09, 0.5, RED, { x: -0.16, y: -0.69, z: -0.05 }); a.cone(0.1, 0.2, 5, 0x7b8288, { x: -0.16, y: -0.8, z: -0.05, rx: Math.PI }); } return a.geometry(); };
  const l = new Builder(); l.cyl(0.085 * f, 0.07 * f, 0.4, 7, L.legs, { y: -0.18 }); l.cyl(0.07 * f, 0.055 * f, 0.36, 7, L.legs, { y: -0.52 }); l.cyl(0.075, 0.07, 0.22, 7, 0x3a2a1e, { y: -0.63 }); l.box(0.12, 0.09, 0.26, 0x3a2a1e, { y: -0.755, z: 0.05 });
  let wep = null; if (L.weapon) { const w = new Builder(); weapon(w, L.weapon); wep = w.geometry(); }
  return pcache[key] = { body, armL: arm(0), armR: arm(1), leg: l.geometry(), wep, f, bow: L.weapon === 'bow' };
}
const looks = {};
/** Warm clothes as one number: hood, coat, mitts and boots, a grade of 0 to 3 each. */
export const wearOf = w => w ? { hood: w & 3, coat: w >> 2 & 3, gloves: w >> 4 & 3, boots: w >> 6 & 3 } : null;
function lookOf(kind, v, wear) {
  const early = ERA.dawn && EARLY[kind], L = { ...(early || LOOKS[kind])(v), v, wear: wearOf(wear) }; if (kind === 'berserker') L.bare = 1; if (kind === 'knight') L.full = L.mail = 1; if (kind === 'captain' || kind === 'aldric' || kind === 'ruler' || kind === 'warlord') L.full = 1;
  return [L, looks[(early ? 'e_' : '') + kind + v % 60 + (wear ? 'w' + wear : '')] ||= [lookGeo(L), lookGeo(L, true)]];
}
/** Changes what somebody already standing there is wearing. */
export function rewear(m, kind, v, wear) { if (!m.hi) return; const [, g] = lookOf(kind, v, wear); m.hi.geometry = g[0]; m.lo.geometry = g[1]; }
function detailed(kind, v, wear) {
  const [L, g] = lookOf(kind, v, wear), o = puppet(g[0], g[1], L.fat || 1), bow = L.weapon === 'bow', hold = k => { const m = new THREE.Mesh(toolGeo(k), SOLID); m.castShadow = true; m.rotation.set(k === 'bow' ? -Math.PI / 2 : 0.12, k === 'bow' ? 0 : Math.PI, 0); return m; };
  if (L.weapon) { o.wep = hold(L.weapon); (bow ? o.handL : o.handR).add(o.wep); o.wepR = !bow; } o.shield = L.shield ? 1 : L.towerShield ? 2 : 0; o.tool = hold('axe'); o.tool.visible = false; o.handR.add(o.tool); return o;
}
export function person(kind, v = 0, wear = 0) {
  if (ART.ok) return detailed(kind, v, wear);
  const p = personParts(kind, v), root = new THREE.Group(), mk = (g, x, y) => { const m = new THREE.Mesh(g, MAT); m.castShadow = true; m.position.set(x, y, 0); root.add(m); return m; };
  const o = { root, body: mk(p.body, 0, 0), armL: mk(p.armL, 0.265 * p.f, 1.38), armR: mk(p.armR, -0.265 * p.f, 1.38), legL: mk(p.leg, 0.1 * p.f, 0.8), legR: mk(p.leg, -0.1 * p.f, 0.8) };
  if (p.wep) { const w = new THREE.Mesh(p.wep, MAT); w.castShadow = true; w.position.set(0, -0.6, 0.02); w.rotation.set(p.bow ? 0 : 0.35, Math.PI, 0); (p.bow ? o.armL : o.armR).add(w); o.wep = w; }
  o.tool = new THREE.Mesh(toolGeo('axe'), MAT); o.tool.position.set(0, -0.6, 0.02); o.tool.rotation.set(0.35, Math.PI, 0); o.tool.visible = false; o.armR.add(o.tool);
  return o;
}
const tcache = {};
export function toolGeo(k) { if (ART.ok && geo('w_' + k)) return geo('w_' + k); if (!tcache[k]) { const b = new Builder(); weapon(b, k); tcache[k] = b.geometry(); } return tcache[k]; }

/** Siege machines: side is 'ash' for the enemy. Faces +z like people do. */
export function machine(kind) {
  if (ART.ok && kind.endsWith('cannon')) { const root = new THREE.Group(), add = m => { root.add(m); return m; }; add(solid('m_cannon_frame')); const arm = add(solid('m_cannon_arm', 0, 1.06, 0.1)); return { root, arm, wheels: [-1, 1].map(s => add(solid('m_cannon_wheel', s * 0.62, 0.62, 0.1))), gun: 1 }; }
  if (ART.ok) {
    const ram = kind.endsWith('ram'), root = new THREE.Group(), n = `m_${kind}_`, add = m => { root.add(m); return m; }; add(solid(n + 'frame')); const arm = add(solid(n + 'arm', 0, ram ? 1.25 : 0.85, ram ? 0.1 : -0.2)); if (!ram) arm.rotation.x = -1.25;
    const wheels = []; for (const x of [-1, 1]) for (const z of [-1.15, 1.15]) wheels.push(add(solid(n + 'wheel', x, 0.52, z))); return { root, arm, wheels, ram };
  }
  const ash = kind.startsWith('ash'), ram = kind.endsWith('ram'), b = new Builder(), w = ash ? 0x3b312d : 0x7c5634, d = ash ? 0x2a2422 : DARK, cloth = ash ? RED : BLUE, root = new THREE.Group();
  const mesh = (q, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(q.geometry(), MAT); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); root.add(m); return m; };
  for (const s of [-1, 1]) { b.box(0.22, 0.24, 3.4, w, { x: s * 0.75, y: 0.62 }); b.box(0.2, 1.9, 0.2, d, { x: s * 0.75, y: 1.5, z: ram ? 1.2 : 0.35 }); if (ram) b.box(0.2, 1.9, 0.2, d, { x: s * 0.75, y: 1.5, z: -1.2 }); else b.box(0.16, 2, 0.16, d, { x: s * 0.75, y: 1.45, z: -0.35, rx: 0.6 }); }
  for (const z of [-1.4, 0, 1.4]) b.box(1.7, 0.18, 0.2, d, { y: 0.62, z });
  const arm = new Builder(); let a;
  if (ram) { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) b.box(0.52, 0.12, 0.6, ash ? 0x4a3830 : 0x8a6a44, { x: s * (0.2 + k * 0.36), y: 3 - k * 0.24, z: -1.5 + i * 0.6, rz: -s * 0.6 }); b.box(1.1, 0.7, 0.05, cloth, { y: 2.2, z: 1.75 }); arm.cyl(0.2, 0.22, 3.6, 9, w, { rx: Math.PI / 2 }); arm.cone(0.27, 0.6, 7, 0x7b8288, { z: 2.05, rx: Math.PI / 2 }); arm.cyl(0.25, 0.25, 0.2, 9, 0x5b6066, { z: 1.5, rx: Math.PI / 2 }); a = mesh(arm, 0, 1.25, 0.1); }
  else { b.box(1.9, 0.22, 0.22, d, { y: 2.4, z: 0.45 }); b.cyl(0.18, 0.18, 1.6, 8, 0xb39a6a, { y: 0.85, z: -0.2, rz: Math.PI / 2 }); arm.box(0.17, 2.7, 0.17, w, { y: 1.3 }); arm.cyl(0.36, 0.2, 0.22, 9, d, { y: 2.65, z: 0.05 }); a = mesh(arm, 0, 0.85, -0.2); a.rotation.x = -1.25; b.box(0.7, 0.8, 0.05, cloth, { y: 2, z: 0.6 }); }
  mesh(b); const wg = new Builder(); wg.cyl(0.52, 0.52, 0.16, 12, w, { rz: Math.PI / 2 }); wg.cyl(0.14, 0.14, 0.26, 8, 0x5b6066, { rz: Math.PI / 2 }); for (let i = 0; i < 3; i++) wg.box(0.2, 0.96, 0.09, d, { rx: i * 1.05 });
  const wheels = []; for (const x of [-1, 1]) for (const z of [-1.15, 1.15]) wheels.push(mesh(wg, x, 0.52, z)); return { root, arm: a, wheels, ram };
}
/** Four-legged beasts: a body and four swinging legs, facing +z. */
const BEAST = { wolf: ['wolf', 0.1, 0.36, -0.4, 0.68], bear: ['bear', 0.27, 0.55, -0.72, 0.98], lion: ['lion', 0.105, 0.42, -0.48, 0.76], mammoth: ['mam', 0.52, 0.95, -1.15, 1.75] };
export function beast(kind) {
  const [n, x, f, r, h] = BEAST[kind === 'packwolf' ? 'wolf' : kind], root = new THREE.Group(), body = new THREE.Group(); root.add(body); let legs;
  if (ART.ok) { body.add(solid(n + '_body')); legs = [[-x, f], [x, f], [-x, r], [x, r]].map(([a, b]) => { const l = solid(n + '_leg', a, h, b); root.add(l); return l; }); if (kind === 'packwolf') { const c = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 6, 18), new THREE.MeshStandardMaterial({ color: 0x9c3f22, roughness: 0.9 })); c.position.set(0, 0.93, 0.56); c.rotation.x = 0.95; body.add(c); } }
  else { const b = new Builder(), c = kind === 'mammoth' ? 0x5e3a22 : kind === 'bear' ? 0x4e3828 : 0x77706a; b.ball(h * 0.5, c, { y: h * 1.25, sz: 1.7 }); b.ball(h * 0.3, c, { y: h * 1.5, z: h * 0.95 }); const m = new THREE.Mesh(b.geometry(), MAT); m.castShadow = true; body.add(m); const q = new Builder(); q.cyl(h * 0.13, h * 0.1, h, 6, c, { y: -h / 2 }); const g = q.geometry(); legs = [[-x, f], [x, f], [-x, r], [x, r]].map(([a, z]) => { const l = new THREE.Mesh(g, MAT); l.position.set(a, h, z); root.add(l); return l; }); }
  return { root, body, legs, quad: 1 };
}
export function deer() {
  if (ART.ok) { const root = new THREE.Group(); root.add(solid('d_body')); return { root, legs: [[-0.12, 0.42], [0.12, 0.42], [-0.13, -0.42], [0.13, -0.42]].map(([x, z]) => { const l = solid('d_leg', x, 0.88, z); root.add(l); return l; }) }; }
  const b = new Builder(), c = 0x9a6a3e; b.ball(0.4, c, { y: 1.05, sz: 1.6, sx: 0.75, sy: 0.85 }); b.cyl(0.11, 0.18, 0.7, 7, c, { y: 1.45, z: 0.7, rx: 0.55 }); b.ball(0.16, c, { y: 1.8, z: 0.95, sz: 1.5 }); b.ball(0.06, 0x2a1d14, { y: 1.76, z: 1.17 }); b.ball(0.13, 0xe8dcc0, { y: 1.15, z: -0.62 });
  for (const s of [-1, 1]) { b.cone(0.06, 0.2, 5, c, { x: s * 0.15, y: 1.95, z: 0.82, rz: -s * 0.9 }); b.cyl(0.015, 0.025, 0.5, 5, 0xcdb58c, { x: s * 0.13, y: 2.15, z: 0.85, rz: -s * 0.4 }); b.cyl(0.012, 0.018, 0.28, 5, 0xcdb58c, { x: s * 0.24, y: 2.3, z: 0.93, rz: s * 0.4, rx: 0.4 }); }
  const root = new THREE.Group(), m = new THREE.Mesh(b.geometry(), MAT); m.castShadow = true; root.add(m);
  const l = new Builder(); l.cyl(0.06, 0.035, 0.85, 6, 0x85592f, { y: -0.4 }); l.box(0.07, 0.07, 0.09, 0x2a1d14, { y: -0.83 }); const g = l.geometry(), legs = [];
  for (const [x, z] of [[-0.17, 0.42], [0.17, 0.42], [-0.17, -0.42], [0.17, -0.42]]) { const q = new THREE.Mesh(g, MAT); q.castShadow = true; q.position.set(x, 0.86, z); root.add(q); legs.push(q); }
  return { root, legs };
}

/** First-person arms and held item, attached to the camera. */
export function viewHand(tool) {
  if (ART.ok) {
    const g = new THREE.Group(), left = tool === 'bow', gun = tool === 'musket', a = new THREE.Mesh(viewSkin(left ? 'v_off' : 'v_hand'), SOLID); g.add(a); if (left) a.rotation.x = 0.82; if (gun) a.rotation.x = -0.5;
    if (tool) { const t = new THREE.Mesh(toolGeo(tool), SOLID); t.name = 'tool'; t.rotation.x = left || gun ? 0 : 0.82; g.add(t); } return g;
  }
  const g = new THREE.Group(), b = new Builder(); b.cyl(0.042, 0.06, 0.42, 9, BLUE, { z: 0.27, rx: Math.PI / 2 }); b.cyl(0.047, 0.05, 0.1, 9, 0x5a3f2a, { z: 0.09, rx: Math.PI / 2 }); b.box(0.075, 0.085, 0.1, SKIN[0], { z: 0.005 }); for (let i = 0; i < 4; i++) b.box(0.05, 0.021, 0.045, SKIN[0], { x: -0.02, y: 0.033 - i * 0.022, z: -0.045 }); b.box(0.025, 0.06, 0.03, SKIN[0], { x: 0.035, y: 0.04, z: -0.03, rz: 0.5 });
  const a = new THREE.Mesh(b.geometry(), MAT); g.add(a);
  if (tool) { const t = new THREE.Mesh(toolGeo(tool), MAT); t.name = 'tool'; t.position.z = -0.02; t.rotation.x = tool === 'bow' ? 0 : 0.75; g.add(t); }
  return g;
}

const bareArms = {};
/** The same hands without sleeves, for people who have not met wool yet. */
export function armSkin(n, early, wear = 0) { const w = wearOf(wear); if (w && (w.coat || w.gloves)) return warmArms(n, early, w); if (!early) return viewSkin(n); if (bareArms[n]) return bareArms[n]; const g = viewSkin(n).clone(), Y = g.attributes.aLay = g.attributes.aLay.clone(), C = g.attributes.color = g.attributes.color.clone(), S = g.userData.slot, i0 = S.indexOf(4); for (let i = 0; i < Y.array.length; i++) if (Y.array[i] === 8) { Y.array[i] = 10; for (let q = 0; q < 3; q++) C.array[i * 3 + q] = C.array[i0 * 3 + q]; } return bareArms[n] = g; }
/** Your own hands in mitts, and your arms in the sleeves of a coat. */
function warmArms(n, early, w) {
  const key = `${n}${early ? 'e' : ''}${w.coat}${w.gloves}`; if (bareArms[key]) return bareArms[key]; const g = armSkin(n, early).clone(), was = viewSkin(n), Y0 = was.attributes.aLay.array, S = was.userData.slot, Y = g.attributes.aLay = g.attributes.aLay.clone(), C = g.attributes.color = g.attributes.color.clone(), O = was.attributes.color.array, lay = layerNames(), info = [0.1347, 0.0642, 0.0278];
  const paint = (pick, hex, l) => { let top = 1; for (let i = 0; i < Y.array.length; i++) if (pick(i)) top = Math.max(top, O[i * 3]); const h = new THREE.Color(hex).toArray(); for (let i = 0; i < Y.array.length; i++) if (pick(i)) { const s = Math.min(1, (O[i * 3] / top) ** 2 * 1.1); Y.array[i] = lay.indexOf(l); for (let q = 0; q < 3; q++) C.array[i * 3 + q] = Math.min(255, Math.sqrt(Math.min(1, h[q] / info[q] * s / 2.5)) * 255); } };
  if (w.coat) paint(i => S[i] !== 4, HIDES[w.coat][0], 'leather'); if (w.gloves) paint(i => S[i] === 4, HIDES[w.gloves][0], 'leather'); return bareArms[key] = g;
}
function viewSkin(n) { // gives the bare hand its skin colour
  const g = geo(n), S = g.userData.slot, C = g.attributes.color; if (g.userData.done) return g; g.userData.done = 1; const h = new THREE.Color(SKIN[0]).toArray().map(v => v * 0.74), m = [0.604, 0.343, 0.225];
  for (let i = 0; i < S.length; i++) if (S[i] === 4) for (let q = 0; q < 3; q++) C.array[i * 3 + q] = Math.min(255, C.array[i * 3 + q] * Math.sqrt(h[q] / m[q])); for (let i = 0, U = g.attributes.uv.array, Y = g.attributes.aLay.array; i < Y.length; i++) if (Y[i] === 8) { U[i * 2] *= 2.3; U[i * 2 + 1] *= 2.3; }
  return g;
}
