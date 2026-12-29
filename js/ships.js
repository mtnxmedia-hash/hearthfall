// How ships look and how they take the wind and the swell.
import * as THREE from 'three';
import { model, tinted } from './models.js';
import { dyed, geo } from './art.js';
import { clamp, lerp, swell } from './world.js';

export const DYES = [['Vael blue', 0x2c4f86], ['Madder red', 0xa8332a], ['Forest green', 0x2f6b3c], ['Black', 0x24262b], ['Cream', 0xe6dcc4], ['Gold', 0xd9a53a], ['Purple', 0x5b3a86], ['Burnt orange', 0xc9642a], ['Sea grey', 0x7f97a3], ['Ice blue', 0x8fc4d8], ['Rose', 0xb8567a], ['Moss', 0x7a8442]];
export const MARKS = ['Plain', 'Stripes', 'Halves', 'Quarters', 'Cross', 'Sun', 'Crown', 'Raven', 'Wolf', 'Swords'], HEADS = [['', 'Plain stem'], ['dragon', 'Dragon'], ['lion', 'Lion'], ['swan', 'Swan']];
export const NAMES = ['Ember', 'Grey Widow', 'Long Night', 'Wolf of Vael', 'Salt Wife', 'Ninth Gate', 'Storm’s Daughter', 'Old Promise', 'Rowan’s Oath', 'Iron Swan', 'Last Coal', 'Sea Hound'];
export const newLook = () => ({ sail: 0, mark: 0, paint: 5, head: 1, shields: 1, name: 0 });
const pick = (v, n, o) => Number.isInteger(v) && v >= 0 && v < n ? v : o;
export const mendLook = d => { const o = newLook(); d = d && typeof d === 'object' ? d : {}; return { sail: pick(d.sail, DYES.length, o.sail), mark: pick(d.mark, MARKS.length, o.mark), paint: pick(d.paint, DYES.length, o.paint), head: pick(d.head, HEADS.length, o.head), shields: pick(d.shields, 2, 1), name: pick(d.name, NAMES.length, 0) }; };
export const REFIT = {
  sail: { t: 'Sails', gain: '8% faster', cost: n => ({ wood: 40 * n, gold: 30 * n }) }, hull: { t: 'Hull planking', gain: '20% tougher', cost: n => ({ wood: 90 * n, iron: 10 * (n - 1) }) },
  ram: { t: 'Iron ram', gain: 'Ramming hurts far more', cost: n => ({ wood: 30 * n, iron: 25 * n }) }, sling: { t: 'Deck engine', gain: 'Stones hit harder and load faster', cost: n => ({ wood: 60 * n, stone: 30 * n, gold: 25 * n }) },
};
export const mendRefit = d => Object.fromEntries(Object.keys(REFIT).map(k => [k, pick(d?.[k], 4, 0)]));

/** How well a ship moves for its heading. wind.a is where the wind blows toward. Oars mean it never stops you. */
export function pull(yaw, wind) {
  if (!wind) return 1; const c = Math.cos(yaw - wind.a), s = 0.82 + 0.22 * wind.s;
  return Math.max(0.62, (c < 0 ? lerp(1.08, 0.5, Math.min(1, -c * 1.25)) : lerp(1.08, c > 0.6 ? 1 : 1.18, c > 0.6 ? (c - 0.6) / 0.4 : c / 0.6)) * s);
}
export const windNow = (w, t) => ({ a: w.a0 + Math.sin(t * 0.013 + w.p) * 0.5 + Math.sin(t * 0.031 + w.p * 2) * 0.2, s: clamp(w.s0 + Math.sin(t * 0.09 + w.p) * 0.15 + Math.sin(t * 0.041) * 0.12, 0.45, 1.5) });
export const windWords = (yaw, w) => { const c = Math.cos(yaw - w.a), side = Math.sin(yaw - w.a) > 0 ? 'left' : 'right', k = w.s < 0.7 ? 'Light wind' : w.s < 1.1 ? 'Fresh wind' : 'Strong wind'; return c > 0.8 ? `${k} behind you` : c > -0.1 ? `${k} from your ${side}. Best speed` : c > -0.75 ? `${k} ahead, from your ${side}` : `${k} in your face. The crew rows`; };

// ---------- The mark on the sail ----------
const inks = {};
function markTex(m, dark) {
  const k = m + (dark ? 'd' : 'l'); if (inks[k]) return inks[k]; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = dark ? '#33241c' : '#efe6d0'; g.lineJoin = g.lineCap = 'round';
  const poly = p => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); }, name = MARKS[m];
  if (name === 'Stripes') for (let i = 0; i < 4; i++) g.fillRect(36 + i * 128, 0, 60, 512); if (name === 'Halves') g.fillRect(0, 0, 256, 512); if (name === 'Quarters') { g.fillRect(0, 0, 256, 256); g.fillRect(256, 256, 256, 256); } if (name === 'Cross') { g.fillRect(170, 0, 74, 512); g.fillRect(0, 200, 512, 74); }
  if (name === 'Sun') { g.beginPath(); g.arc(256, 256, 84, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 160 : 196; poly([[256 + Math.cos(a - 0.15) * 100, 256 + Math.sin(a - 0.15) * 100], [256 + Math.cos(a) * r, 256 + Math.sin(a) * r], [256 + Math.cos(a + 0.15) * 100, 256 + Math.sin(a + 0.15) * 100]]); } }
  if (name === 'Crown') { poly([[96, 372], [74, 168], [168, 262], [256, 116], [344, 262], [438, 168], [416, 372]]); g.fillRect(96, 388, 320, 34); for (const [x, y] of [[74, 152], [256, 98], [438, 152]]) { g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); } }
  if (name === 'Raven') { poly([[256, 196], [222, 138], [96, 86], [40, 150], [86, 160], [62, 206], [116, 204], [104, 252], [158, 238], [160, 284], [214, 262], [236, 330], [196, 424], [244, 398], [256, 440], [268, 398], [316, 424], [276, 330], [298, 262], [352, 284], [354, 238], [408, 252], [396, 204], [450, 206], [426, 160], [472, 150], [416, 86], [290, 138]]); g.beginPath(); g.arc(256, 160, 40, 0, 7); g.fill(); poly([[230, 136], [168, 164], [232, 184]]); }
  if (name === 'Wolf') { poly([[128, 70], [206, 158], [306, 158], [384, 70], [404, 236], [352, 316], [304, 404], [256, 446], [208, 404], [160, 316], [108, 236]]); g.globalCompositeOperation = 'destination-out'; poly([[166, 228], [232, 262], [186, 274]]); poly([[346, 228], [280, 262], [326, 274]]); poly([[222, 372], [290, 372], [256, 410]]); g.globalCompositeOperation = 'source-over'; }
  if (name === 'Swords') for (const s of [-1, 1]) { g.save(); g.translate(256, 256); g.rotate(s * 0.72); g.fillRect(-15, -190, 30, 290); poly([[-15, -188], [0, -226], [15, -188]]); g.fillRect(-58, 96, 116, 24); g.fillRect(-11, 118, 22, 66); g.beginPath(); g.arc(0, 194, 21, 0, 7); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return inks[k] = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.35, roughness: 1, side: THREE.DoubleSide });
}
const cloths = {};
/** The same curve as the sail itself, a finger's width in front and behind. */
function cloth(B, off) {
  const key = B + ':' + off; if (cloths[key]) return cloths[key]; const n = 16, p = [], u = [], ix = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = i / n - 0.5, b = j / n, w = B * 1.42 * (1 - 0.08 * b); p.push(a * w, 10.5 - 6.1 * b - (b > 0.99 ? 0.25 * Math.cos(a * Math.PI) : 0), 0.95 + 1.35 * Math.sin(Math.PI * Math.min(b * 0.92 + 0.05, 1)) * Math.pow(Math.max(0, Math.cos(a * Math.PI)), 0.8) + off); u.push(i / n, 1 - b); if (i < n && j < n) { const q = i * (n + 1) + j; ix.push(q, q + 1, q + n + 1, q + n + 1, q + 1, q + n + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return cloths[key] = g;
}
const DIM = { ship: { L: 15, B: 5, top: 2.05 }, warship: { L: 18, B: 5.6, top: 2.2 } }, bright = c => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
let flagGeo = null;
/** o: {col, paint, mark, head, shields, refit}. Colours are numbers. */
export function shipModel(kind, o) {
  const g = new THREE.Group(), { L, B, top } = DIM[kind], r = o.refit || {}; g.rotation.order = 'YXZ'; g.add(model(kind));
  if (!geo('b_' + kind + 'yard')) { g.add(tinted(kind + 'sail', o.col)); return g; }
  const rig = new THREE.Group(), roll = new THREE.Group(), sail = tinted(kind + 'sail', o.col); rig.position.z = 0.6; rig.add(model(kind + 'yard')); roll.position.set(0, 10.5, 0.35); sail.position.set(0, -10.5, -0.95); roll.add(sail);
  if (o.mark) { const m = markTex(o.mark, bright(o.col) > 120); for (const k of [0.035, -0.05]) { const q = new THREE.Mesh(cloth(B, k), m); q.position.copy(sail.position); q.castShadow = false; q.receiveShadow = true; roll.add(q); } } rig.add(roll); g.add(rig);
  g.add(tinted(kind + 'paint', o.paint)); if (o.shields) g.add(tinted(kind + 'shields', o.col));
  if (o.head) { const h = model('head' + o.head); h.position.set(0, top + 0.95, L / 2 + 0.12); h.scale.setScalar(kind === 'warship' ? 1.12 : 1); g.add(h); }
  if (r.ram) { const h = model('shipbeak'); h.position.set(0, 0.1, L / 2 - 0.25); h.scale.setScalar(0.75 + r.ram * 0.15); g.add(h); } if (r.sling) { const h = model('shipsling'); h.position.set(0, 1.3, L * 0.33); h.scale.setScalar(0.8 + r.sling * 0.08); g.add(h); }
  const lamp = model('shiplamp'); lamp.position.set(-B * 0.24, top + 0.25, -L / 2 + 0.25); g.add(lamp);
  if (!flagGeo) { flagGeo = new THREE.BufferGeometry(); flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.32, 0, 0, -0.32, 0, 0, 0.02, 2.1, 0, 0.32, 0, 0, 0.02, 2.1, 0, -0.32, 0], 3)); flagGeo.computeVertexNormals(); }
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: o.paint, roughness: 1, side: THREE.DoubleSide })); flag.position.set(0, 11.75, 0.6); g.add(flag);
  const banks = [1, -1].map(s => { const w = new THREE.Group(), q = model(kind + 'oars'); w.position.set(s * B * 0.47, 1.78, 0); q.scale.x = s; w.add(q); w.visible = false; g.add(w); return w; });
  g.userData = { rig, roll, flag, banks, k: 0 }; return g;
}
/** Sets the sail, flag and oars. b: {yaw, v, th}. */
export function trim(m, b, wind, t, dt) {
  const u = m.userData; if (!u.rig) return; const w = wind || { a: b.yaw, s: 0.6 }, d = Math.atan2(Math.sin(w.a - b.yaw), Math.cos(w.a - b.yaw)), k = Math.min(1, dt * 1.6), head = Math.cos(d), up = b.th > 0.06 && head > -0.72 && !b.sink ? 1 : 0;
  u.k = lerp(u.k, up, Math.min(1, dt * 0.9)); u.rig.rotation.y = lerp(u.rig.rotation.y, up ? clamp(d * 0.5, -0.62, 0.62) : 0, k); u.roll.scale.set(1, lerp(0.09, 1, u.k), lerp(0.3, (0.45 + 0.4 * w.s) * (0.7 + 0.3 * Math.max(0, head + 0.4)) + Math.sin(t * 2.3) * 0.03, u.k));
  u.flag.rotation.y = d + Math.sin(t * 5) * 0.12; u.flag.scale.z = 0.6 + 0.4 * w.s;
  const row = !b.sink && Math.abs(b.v) > 0.4 && u.k < 0.5 || (b.th > 0.06 && Math.abs(b.v) < 2.2) || b.th < -0.05; u.row = lerp(u.row || 0, row ? 1 : 0, Math.min(1, dt * 2)); const c = t * 2.6 * (b.th < 0 ? -1 : 1); u.banks.forEach((q, i) => { q.visible = u.row > 0.05; q.rotation.z = (i ? -1 : 1) * (-0.1 + Math.max(-0.12, Math.sin(c)) * 0.24 + (1 - u.row) * 0.7); q.position.z = Math.cos(c) * 0.65 * u.row; });
}
/** Rides the swell: bow, stern and sides each sit on the water under them, and a heavy hull follows slowly. */
export function ride(b, wind, t, dt) {
  const { L, B } = DIM[b.kind], c = Math.cos(b.yaw), s = Math.sin(b.yaw), at = (x, z) => swell(b.x + x * c + z * s, b.z - x * s + z * c, t), f = at(0, L * 0.38), a = at(0, -L * 0.38), p = at(B * 0.5, 0), o = at(-B * 0.5, 0), k = b.sat ? Math.min(1, dt * 2.6) : 1, turn = b.wasYaw === undefined ? 0 : Math.atan2(Math.sin(b.yaw - b.wasYaw), Math.cos(b.yaw - b.wasYaw)) / Math.max(dt, 0.01); b.wasYaw = b.yaw; b.sat = 1;
  const lean = wind && b.th > 0.06 ? Math.sin(wind.a - b.yaw) * -0.055 * wind.s * Math.min(1, Math.abs(b.v) / 5) : 0;
  b.y0 = lerp(b.y0 ?? 0, (f + a + p + o) / 4, k); b.rx = lerp(b.rx || 0, -Math.atan((f - a) / (L * 0.76)) * 0.85 - Math.min(0.02, Math.abs(b.v) * 0.002), k); b.rz = lerp(b.rz || 0, Math.atan((p - o) / B) * 0.55 + lean + clamp(turn, -0.7, 0.7) * 0.09 * Math.min(1, Math.abs(b.v) / 4), k); b.slam = f - (b.y0 - Math.sin(b.rx) * L * 0.38);
}
