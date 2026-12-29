// Cattle: wild herds, pens, your own brand, the tannery and leather gear. The host's game runs it; a friend sees it.
import * as THREE from 'three';
import { ART, SOLID, geo } from './art.js';
import { clamp, lerp, heightAt, slopeAt, riverX, open } from './world.js';

// ---------- Rules. Same shapes as RES, B, LV and JOBS in main.js; add them at the end of those tables ----------
export const CATTLE_RES = ['hide', 'leather'];
export const CATTLE_JOB = { herd: 'Tend the cattle' };
export const CATTLE_B = {
  pen: { name: 'Cattle pen', text: 'Keeps 6 cattle for milk, meat and hides', cost: { wood: 60 }, hp: 200, w: 12.4, d: 10.4, h: 2, time: 18, age: 0, flat: 1, home: 1 },
  tannery: { name: 'Tannery', text: 'Turns hides into leather, and leather into gear', cost: { wood: 60, stone: 15 }, hp: 320, w: 8.8, d: 6.4, h: 6, time: 22, age: 0 },
};
// cap: cattle it holds. hands: herders with work there. more: milk. every: seconds for each batch of hides. gear: best grade it can make. early: which stone age may build that grade
export const CATTLE_LV = {
  pen: [null, { name: 'Cattle pen', hp: 200, cap: 6, hands: 1, more: 1 }, { name: 'Cattle yard', hp: 420, cap: 10, hands: 2, more: 1.25, gain: 'Holds 10, a quarter more milk, calves come sooner', cost: { wood: 90, stone: 20 }, age: 1, early: 3, time: 18 }, { name: 'Stone byre', hp: 900, cap: 16, hands: 3, more: 1.5, gain: 'Holds 16, half as much milk again', cost: { wood: 90, stone: 120 }, age: 2, time: 26 }],
  tannery: [null, { name: 'Tannery', hp: 320, every: 12, gear: 1 }, { name: 'Tanner’s house', hp: 620, every: 8, gear: 2, gain: 'Tans half as fast again, and makes tanned leather gear', cost: { wood: 80, stone: 40 }, age: 1, early: 3, time: 20 }, { name: 'Great tannery', hp: 1200, every: 5, gear: 3, gain: 'Twice the speed, and boiled leather gear', cost: { wood: 80, stone: 140, gold: 40 }, age: 2, time: 28 }],
};
const GRADE = ['None', 'Rawhide', 'Tanned', 'Boiled'];
/** by: how much each grade gives. Boots: speed. Jerkin: less harm. Shield: less harm from arrows, and an easier block. */
export const GEAR = {
  boots: { n: 'boots', by: [0, 0.04, 0.07, 0.1], say: v => `Walk and run ${v}% faster`, cost: [null, { leather: 3 }, { leather: 6, gold: 8 }, { leather: 10, iron: 6 }] },
  jerkin: { n: 'jerkin', by: [0, 0.06, 0.11, 0.16], say: v => `Take ${v}% less harm`, cost: [null, { leather: 5 }, { leather: 9, gold: 12 }, { leather: 15, iron: 10 }] },
  shield: { n: 'shield facing', by: [0, 0.08, 0.14, 0.2], say: v => `${v}% less harm from arrows, and blocks tire you less`, cost: [null, { leather: 4, wood: 10 }, { leather: 8, gold: 10 }, { leather: 12, iron: 12 }] },
};
const BATCH = 5, MADE = 2, TROOP = 2, FEED = 15, FILL = 20, MILK = 12, GROW = 300, BREED = 260, BITE = { wolf: 8, lion: 14, bear: 20 }, HERDS = 3, WILD = 5, COATS = 6;
export const KIND = [
  { n: 'cow', hp: 70, food: 80, hide: 25, r: 0.72, run: 6.1, head: [1.08, 0.62], fore: [0.165, 0.8, 0.46], hind: [0.18, 0.86, -0.62], tail: [1.27, -0.85], len: 1.3 },
  { n: 'bull', hp: 130, food: 120, hide: 35, r: 0.85, run: 6, head: [1.12, 0.72], fore: [0.24, 0.8, 0.54], hind: [0.22, 0.86, -0.7], tail: [1.31, -0.92], len: 1.45 },
  { n: 'calf', hp: 30, food: 35, hide: 8, r: 0.45, run: 5.7, head: [0.83, 0.37], fore: [0.095, 0.58, 0.28], hind: [0.1, 0.62, -0.37], tail: [0.89, -0.51], len: 0.8 },
];

// ---------- The mark: a frame, a middle and a touch more, drawn as an iron would burn it ----------
const FRAMES = [['No frame', ''], ['Ring', 'M50 9A41 41 0 1 1 49.9 9Z'], ['Square', 'M13 13H87V87H13Z'], ['Diamond', 'M50 6L94 50L50 94L6 50Z'], ['Shield', 'M15 13H85V52Q83 79 50 93Q17 79 15 52Z'], ['Horseshoe', 'M27 91Q5 42 26 21Q50 2 74 21Q95 42 73 91'], ['Roof', 'M8 40L50 8L92 40'], ['Rocker', 'M10 72Q50 106 90 72']];
const MIDDLES = [['Flame', 'M50 25Q71 48 64 63Q58 76 50 76Q37 75 36 62Q36 53 44 46Q46 56 51 55Q56 44 50 25Z'], ['Star', 'M50 26L64 72L27 43H73L36 72Z'], ['Cross', 'M50 27V75M31 43H69'], ['Arrow', 'M50 75V28M34 44L50 27L66 44'], ['Moon', 'M60 28A25 25 0 1 0 60 73A19 23 0 1 1 60 28Z'], ['Horns', 'M27 31Q28 57 50 57Q72 57 73 31M50 57V75'], ['Tree', 'M50 76V28M50 44L33 34M50 44L67 34M50 60L31 48M50 60L69 48'], ['Hammer', 'M34 30H66V44H34ZM50 44V76'], ['Key', 'M50 27A10 10 0 1 1 49.9 27ZM50 47V76M50 64H62M50 74H62'], ['River', 'M27 40Q38 28 50 40T73 40M27 60Q38 48 50 60T73 60'], ['Crown', 'M29 68V36L40 50L50 31L60 50L71 36V68Z'], ['Two bars', 'M40 29V73M60 29V73']];
const TOUCHES = [['Nothing more', ''], ['Side bars', 'M1 42V58M99 42V58'], ['Horn ticks', 'M4 4L17 17M96 4L83 17'], ['Foot bar', 'M32 99H68'], ['Crossed feet', 'M4 96L17 83M96 96L83 83']];
const TURNS = ['Upright', 'Leaning', 'On its side', 'Tumbled', 'Upside down', 'Tumbled left', 'Lazy', 'Leaning left'];
/** A mark is four small numbers. Anything else becomes null. */
export const mendMark = m => Array.isArray(m) && m.length === 4 && [FRAMES, MIDDLES, TOUCHES, TURNS].every((t, i) => Number.isInteger(m[i]) && m[i] >= 0 && m[i] < t.length) ? m.slice() : null;
export const markSvg = (m, px = 120, ink = '#f3ecdd') => `<svg viewBox="-6 -6 112 112" width="${px}" height="${px}" role="img" aria-label="Your mark: ${FRAMES[m[0]][0]}, ${MIDDLES[m[1]][0]}" style="display:block;margin:8px auto" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="${FRAMES[m[0]][1]}"/><path d="${TOUCHES[m[2]][1]}"/><path transform="rotate(${m[3] * 45} 50 51)" d="${MIDDLES[m[1]][1]}"/></svg>`;
function markArt(m, coats) { // coats: [[width, colour], ...] laid one over the other
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; const k = 256 / 116;
  for (const [w, ink] of coats) { g.strokeStyle = ink; g.lineWidth = w; g.setTransform(k, 0, 0, k, 8 * k, 8 * k); g.stroke(new Path2D(FRAMES[m[0]][1])); g.stroke(new Path2D(TOUCHES[m[2]][1])); g.translate(50, 51); g.rotate(m[3] * Math.PI / 4); g.translate(-50, -51); g.stroke(new Path2D(MIDDLES[m[1]][1])); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- What is kept ----------
const okId = s => typeof s === 'string' && /^[a-z0-9]{6}$/.test(s), newId = () => { let s = ''; while (s.length < 6) s += 'abcdefghjkmnpqrstuvwxyz23456789'[(Math.random() * 31) | 0]; return s; };
const num = (v, d = 0) => Number.isFinite(v) ? v : d, int = (v, a, b, d = a) => Number.isInteger(v) ? clamp(v, a, b) : d;
const blank = () => ({ v: 1, id: newId(), mark: null, marks: {}, gear: { boots: [0, 0], jerkin: [0, 0], shield: [0, 0] }, cull: false, tan: true, ids: 0, homes: [], herd: [], pens: [] });
const mendMarks = o => { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 12)) if (okId(k) && mendMark(o[k])) r[k] = mendMark(o[k]); return r; };
const mendGear = g => Object.fromEntries(Object.keys(GEAR).map(k => [k, [0, 1].map(i => int(g?.[k]?.[i], 0, 3, 0))]));
/** One animal from a saved row, or null. */
function mendBeast(r) {
  if (!Array.isArray(r)) return null; const [k, c, x, z, yaw, hp, o, b, pen, age, milk, home] = r; if (!(Number.isInteger(k) && KIND[k]) || ![x, z].every(Number.isFinite) || Math.max(Math.abs(x), Math.abs(z)) > 1300) return null;
  return { k, c: int(c, 0, COATS - 1), x, z, yaw: num(yaw), hp: clamp(num(hp, KIND[k].hp), 1, KIND[k].hp), o: okId(o) ? o : '', b: okId(b) ? b : '', pen: typeof pen === 'string' && /^-?\d+,-?\d+$/.test(pen) ? pen : '', age: clamp(num(age), 0, GROW), milk: clamp(num(milk), 0, 1), home: int(home, 0, HERDS - 1) };
}
const beastRow = a => [a.k, a.c, +a.x.toFixed(2), +a.z.toFixed(2), +a.yaw.toFixed(2), Math.round(a.hp), a.o, a.b, a.pen, Math.round(a.age), +a.milk.toFixed(2), a.home];

// ---------- Looks ----------
const PARTS = ['body', 'head', 'fore', 'hind', 'tail'], C = new THREE.Color(), hex = h => C.setHex(h).toArray();
const RED = hex(0x7c3d1f), WHITE = hex(0xe2dacb), BLACK = hex(0x231c19), DUN = hex(0xb8894f), SMOKE = hex(0x6d5136), PARK = hex(0xd2c9b8), WILDC = hex(0x3d2719), PALE = hex(0x9c7446);
const wave = (x, y, z) => Math.sin(x * 5.1 + y * 3.7 + 1.3) + Math.sin(z * 4.3 - y * 2.9 + 0.4) + Math.sin(z * 2.1 + x * 3.3 + 2.2) + 0.45 * Math.sin(x * 11 + z * 9.1) + 0.4 * Math.sin(y * 12 - z * 7.3);
/** The colour of the coat at one spot. Measured on a grown cow, so a calf matches its mother. */
function coat(c, part, x, y, z) {
  const w = wave(x, y, z), ax = Math.abs(x), face = part === 1 && z > 1.17 && ax < 0.135, ear = part === 1 && ax > 0.135 && y > 1.2;
  if (c === 0) return face || (part < 2 && y < 0.7 + w * 0.02) || (part === 1 && y < 1.02 + w * 0.02) || (part > 1 && part < 4 && y < 0.36 + w * 0.02) ? WHITE : RED;
  if (c === 1) return BLACK; if (c === 2) return part === 4 ? WHITE : part > 1 ? (y < 0.5 + w * 0.05 ? WHITE : w > 0 ? BLACK : WHITE) : face && ax < 0.03 + w * 0.01 ? WHITE : w > (part ? -0.4 : 0.15) ? BLACK : WHITE;
  if (c === 3) return (part > 1 && y < 0.5) || (part === 1 && z > 1.38) ? SMOKE : DUN; if (c === 4) return ear || (part === 1 && z > 1.42) || (part > 1 && part < 4 && y < 0.2) ? BLACK : PARK;
  return part === 1 && z > 1.36 && z < 1.46 ? PALE : part === 0 && ax < 0.06 + w * 0.008 && y > 1.2 ? PALE : WILDC;
}
const dyed = {};
/** The shared model with this coat laid into the parts that are hair. */
function coatGeo(k, part, c) {
  const key = k * 100 + part * 10 + c; if (dyed[key]) return dyed[key]; const K = KIND[k], g = geo(`${K.n}_${PARTS[part]}`); if (!g) return null; const P = g.attributes.position, S = g.userData.slot, A = g.attributes.color.array, out = new Uint8Array(A), n = P.count, at = [[0, 0, 0], [0, ...K.head], K.fore, K.hind, [0, ...K.tail]][part];
  for (let i = 0; i < n; i++) if (S[i] === 3) { let x = P.getX(i) + at[0], y = P.getY(i) + at[1], z = P.getZ(i) + at[2]; if (k === 2) { x /= 0.56; z /= 0.6; y = part > 1 && part < 4 ? y / 0.72 : (y - 0.37) / 0.42; if (part === 1) z = 1.13 + (P.getZ(i) + at[2] - 0.74) / 0.62; } else if (k === 1 && part === 1) z -= 0.17; const q = coat(c, part, x, y, z); for (let j = 0; j < 3; j++) { const v = A[i * 3 + j] / 255; out[i * 3 + j] = Math.min(255, Math.sqrt(Math.min(1, v * v * q[j] / 0.25)) * 255); } }
  const U = g.attributes.uv, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const h = S[i] === 3; uv[i * 2] = h ? U.getY(i) * 2.4 : U.getX(i); uv[i * 2 + 1] = h ? U.getX(i) * 2.4 : U.getY(i); } // short hair, lying along the body and down the legs
  const r = new THREE.BufferGeometry(); r.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const a of ['position', 'normal', 'aLay']) r.setAttribute(a, g.attributes[a]); r.setAttribute('color', new THREE.BufferAttribute(out, 3, true)); r.setIndex(g.index); r.boundingSphere = g.boundingSphere; return dyed[key] = r;
}
const plainMat = {}; /** Simple shapes, used only when the detailed art did not load. */
function plainGeo(k, part) { const s = k === 2 ? 0.6 : 1, b = [[0.62, 0.7, 1.7], [0.26, 0.4, 0.7], [0.13, 0.8, 0.15], [0.14, 0.86, 0.17], [0.05, 0.8, 0.05]][part].map(v => v * s), g = new THREE.BoxGeometry(...b); g.translate(0, [1, 0.15, -0.4, -0.43, -0.4][part] * s, part === 1 ? 0.45 * s : 0); return g; }
function brandGeo(k) { // the skin over the flank, laid flat so the mark reads the right way on both sides
  if (dyed['b' + k]) return dyed['b' + k]; const g = geo(KIND[k].n + '_brand'); if (!g) return null; g.computeBoundingBox(); const { min, max } = g.boundingBox, P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const u = (P.getZ(i) - min.z) / (max.z - min.z); uv[i * 2] = P.getX(i) > 0 ? 1 - u : u; uv[i * 2 + 1] = (P.getY(i) - min.y) / (max.y - min.y); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', P); r.setAttribute('normal', g.attributes.normal); r.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); r.setIndex(g.index); return dyed['b' + k] = r;
}

/**
 * q: scene, solid (fixed things to walk round), collide(p, r), touch() when paths change, builds(), done(b), lvOf(b), edge(o, x, z), res, canPay(c), pay(c), costText(c), gift(o),
 * off() true during a versus match, when nothing here runs. more() how much further gathering goes in a race. units() everybody,
 * trees(x, z, r) how many trees stand that near, hero(), heroes(), guest(), tameOK(), say(t), tell(h, t), note(t), snd(name, at), puff(...), mark(h), hurt(h, dmg, from), lookScore(x, y, z, r), camera, go(u, x, z, dt, stop, mult), work(u, dt, tool, tune), setJob(u, j), openMenu(m), run(name, ...args), better(b), raze(b)
 */
export function cattle(q) {
  let S = blank(), herd = S.herd, T = 0, slowT = 0, iron = false, draft = null, mooT = 8, beat = 0, biteT = 1, sent = new Map(), sentSlow = '', refill = 60; const pens = new Map(), trails = new Map(), speeds = new WeakMap();
  const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), byId = id => herd.find(a => a.id === id && !a.dead), mine = a => a.o === S.id;
  const cap1 = s => s[0].toUpperCase() + s.slice(1), listed = o => Object.entries(o).map(([r, n]) => `${n} ${r}`).join(', ');
  const dry = (x, z) => heightAt(x, z) > 0.55 && slopeAt(x, z) < 0.7 && Math.max(Math.abs(x), Math.abs(z)) < 275, meadow = (x, z) => dry(x, z) && Math.hypot(x, z) > 44;
  const off = () => !!q.off?.(), more = () => q.more?.() || 1, gain = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * more())]));
  const snd = (n, at) => { try { q.snd(n, at); } catch { } };

  // ---- Pens: found by where they stand, so they survive a save
  const keyOf = b => `${Math.round(b.x)},${Math.round(b.z)}`, W2 = 5.8, D2 = 4.8;
  const into = (p, x, z) => { const dx = x - p.x, dz = z - p.z; return [dx * p.c - dz * p.s, dx * p.s + dz * p.c]; }, out = (p, lx, lz) => ({ x: p.x + lx * p.c + lz * p.s, z: p.z - lx * p.s + lz * p.c }), inside = (p, o, pad = 0.6) => { const [x, z] = into(p, o.x, o.z); return Math.abs(x) < W2 - pad && Math.abs(z) < D2 - pad; };
  const living = p => herd.filter(a => a.pen === p.key && !a.dead), room = p => q.lvOf(p.b).cap - living(p).length, penAt = o => { for (const p of pens.values()) if (inside(p, o)) return p; return null; };
  function survey() {
    const idle = off(); let moved = false; const live = new Set(); for (const b of q.builds()) { if (b.kind !== 'pen' || (b.team && !idle)) continue; if (b.grp && !b.grp.userData.bent) { bend(b); b.grp.userData.bent = 1; } if (idle || !q.done(b)) continue; const key = keyOf(b); live.add(key); let p = pens.get(key);
      if (!p) { const was = S.pens.find(r => r[0] === key); pens.set(key, p = { key, x: b.x, z: b.z, c: Math.cos(b.rot), s: Math.sin(b.rot), feed: was ? was[1] : 0.5, bt: was ? was[2] : 0, ct: 0, hand: 0, b }); moved = true; for (const [x, z, hx, hz] of [[0, -D2, W2, 0.13], [-W2, 0, 0.13, D2], [W2, 0, 0.13, D2], [-3.65, D2, 2.15, 0.13], [3.65, D2, 2.15, 0.13]]) q.solid.push({ ...out(p, x, z), rot: b.rot, hx, hz, pen: key }); } p.b = b; }
    for (const [key] of pens) if (!live.has(key)) { pens.delete(key); moved = true; for (let i = q.solid.length; i--;) if (q.solid[i].pen === key) q.solid.splice(i, 1); }
    if (moved) { q.touch(); if (!q.guest()) S.pens = []; } if (!q.guest() && T > 1) for (const a of herd) if (a.pen && !pens.has(a.pen)) a.pen = '';
  }
  /** Lays the fence along the ground, so no post floats and no rail is buried. */
  function bend(b) { const c = Math.cos(b.rot), s = Math.sin(b.rot); b.grp.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone(), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, P.getY(i) + heightAt(b.x + x * c + z * s, b.z - x * s + z * c) - b.y); } g.computeBoundingSphere(); o.geometry = g; }); }

  // ---- Animals
  function add(k, c, x, z, o = {}) { const a = { id: ++S.ids, k, c, x, z, y: heightAt(x, z), yaw: rand(6.28), hp: KIND[k].hp, o: '', b: '', pen: '', age: 0, milk: rand(0.6), home: 0, ...o, ph: rand(6), sp: 0, mv: 0, gz: 0, eat: 0, t: rand(4), flee: 0, ang: 0, cd: 0, dead: 0, f: null, ox: x, oz: z }; herd.push(a); return a; }
  /** A good meadow for a herd, on the town's side of the river when there is one. */
  function pasture(i) { const [lo, hi] = [[58, 90], [95, 150], [140, 210]][i]; for (let n = 0; n < 700; n++) { const t = rand(6.28), d = rand(lo, hi) + n * 0.05, x = Math.sin(t) * d, z = Math.cos(t) * d; if (n < 300 && x > riverX(z) - 18 || !open(x, z, 9) || slopeAt(x, z) > 0.32 || !meadow(x, z) || (z < -60 && Math.abs(x) < 105) /* the burnt land */ || q.trees(x, z, 13) > n / 50 || S.homes.some(h => Math.hypot(h[0] - x, h[1] - z) < 60)) continue; return [Math.round(x), Math.round(z)]; } return [-70 - i * 25, 40]; }
  const newWild = (i, k) => { const h = S.homes[i], p = { x: h[0] + rand(-8, 8), z: h[1] + rand(-8, 8) }; return add(k, i === 0 ? [5, 0, 3][(rand(3)) | 0] : i === 1 ? [0, 3, 1][(rand(3)) | 0] : [4, 2, 1][(rand(3)) | 0], p.x, p.z, { home: i }); };
  const sow = () => { S.homes = []; for (let i = 0; i < HERDS; i++) { S.homes.push(pasture(i)); for (const k of [1, 0, 0, 0, 2]) newWild(i, k); } };
  const turn = (a, yaw, dt, rate = 3) => { const d = yaw - a.yaw; a.yaw += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -rate * dt, rate * dt); };
  /** Walks toward a point. Returns true on arrival. free: may go anywhere, such as through the river behind you. */
  function walk(a, x, z, sp, dt, free) {
    const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < 0.35) { a.sp = 0; return true; } const want = Math.atan2(dx, dz) + (a.side > 0 ? a.way * 1.2 : 0); a.side = (a.side || 0) - dt; turn(a, want, dt, sp > 3 ? 5 : 2.6); const off = Math.abs(Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)));
    a.sp = Math.min(sp, d * 3 + 0.3) * (off > 1.2 ? 0.25 : 1); const px = a.x, pz = a.z, nx = a.x + Math.sin(a.yaw) * a.sp * dt, nz = a.z + Math.cos(a.yaw) * a.sp * dt; if (!free && !meadow(nx, nz) && meadow(px, pz)) { a.sp = 0; a.bad = (a.bad || 0) + dt; a.side = 0.8; a.way = a.way || 1; if (a.bad > 1.5) { a.way = -a.way; a.bad = 0; return true; } a.yaw += a.way * dt * 3; return false; }
    a.x = nx; a.z = nz; if (!a.pen) { q.collide(a, KIND[a.k].r * 0.7); if (Math.hypot(a.x - px, a.z - pz) < a.sp * dt * 0.4) { a.jam = (a.jam || 0) + dt; if (a.jam > 0.5) { a.jam = 0; a.way = Math.random() < 0.5 ? 1 : -1; a.side = 0.9; } } } return false;
  }
  const spook = (a, from, far = 26) => { for (const o of herd) if (!o.o && !o.f && !o.dead && (o === a || (o.home === a.home && near(o, a) < far))) { o.flee = rand(4, 6.5); o.yawTo = Math.atan2(o.x - from.x, o.z - from.z) + rand(-0.4, 0.4); o.eat = 0; } };
  function wild(a, dt, H) {
    if (a.ang > 0) { a.ang -= dt; const h = a.prey, d = h && near(a, h); if (!h || h.hp <= 0 || d > 32) a.ang = 0; else if (a.open > 0) { a.open -= dt; a.sp = 0; } else { a.cd -= dt; if (d > 1.7) walk(a, h.x, h.z, 6.2, dt, true); else { a.sp = 0; turn(a, Math.atan2(h.x - a.x, h.z - a.z), dt, 6); if (a.cd <= 0) { a.cd = 1.8; a.toss = 0.4; q.hurt(h, 14, a); } } return; } }
    if (a.flee > 0) { a.flee -= dt; a.t = rand(2, 5); if (walk(a, a.x + Math.sin(a.yawTo) * 8, a.z + Math.cos(a.yawTo) * 8, KIND[a.k].run, dt)) a.yawTo += 1.6; return; }
    for (const h of H) { const d = near(a, h); if (d > 17 || h.hp <= 0) continue; const v = speeds.get(h)?.v || 0; if (v > 5.4 && d < 16) return spook(a, h); if (d < 4 && v > 0.8) { a.eat = 0; a.t = 1.2; walk(a, a.x + (a.x - h.x), a.z + (a.z - h.z), 1.1, dt); return; } if (d < 8) { a.eat = 0; a.sp = 0; if (a.t < 0.5) a.t = 0.5; turn(a, Math.atan2(h.x - a.x, h.z - a.z), dt, 1); return; } }
    const m = S.homes[a.home] || [a.x, a.z]; graze(a, dt, () => ({ x: m[0] + rand(-11, 11), z: m[1] + rand(-11, 11) }), Math.hypot(a.x - m[0], a.z - m[1]) > 30 ? 1.8 : 0.8);
  }
  /** Eat for a while, look up, stroll on. */
  function graze(a, dt, next, sp) { a.t -= dt; if (a.to) { if (walk(a, a.to.x, a.to.z, sp, dt, !!a.o) || a.t < -14) { a.to = null; a.t = rand(9, 22); a.eat = Math.random() < 0.8 ? 1 : 0; } } else { a.sp = 0; if (a.t < 0) { a.to = next(); a.t = 0; a.eat = 0; } } }
  function kept(a, dt, p) {
    const L3 = p.b.lvl > 2, lo = L3 ? -1.4 : p.b.lvl > 1 ? -3.4 : -3.7; graze(a, dt, () => Math.random() < 0.25 ? out(p, -3.6 + rand(-0.8, 0.8), -0.95) : out(p, rand(-4.6, 4.6), rand(lo, 3.4)), 0.8); let [x, z] = into(p, a.x, a.z); const r = 0.75, X = x, Z = z; if (Math.abs(x + 3.6) < 1.7 && z < -1.1 && z > -3.3) z = z > -2.2 ? -1.1 : -3.3;
    if (L3 && z < -1.3) z = Math.min(-1.3, z + dt); for (const o of herd) if (o !== a && o.pen === p.key && !o.dead) { const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz), m = (KIND[a.k].r + KIND[o.k].r) * 0.95; if (d < m && d > 0.01) { const [ox, oz] = into(p, o.x, o.z), k = Math.min(1, dt * 3) * (m - d) / d; x += (x - ox) * k; z += (z - oz) * k; } }
    x = clamp(x, -W2 + r, W2 - r); z = clamp(z, -D2 + r, D2 - r); if (x !== X || z !== Z) Object.assign(a, out(p, x, z));
  }
  /** Follows in someone's own footsteps, so gates and corners are no trouble. */
  function follow(a, dt, i) {
    const w = a.f.u || q.heroes()[a.f.w], tr = w && trails.get(w); a.f.t -= dt; if (!tr || w.dead || w.hp <= 0 || a.f.t < 0 || near(a, w) > 48) return loose(a, w); const last = tr.n + tr.p.length - 1; if (a.f.at === undefined || a.f.at < tr.n) a.f.at = clamp(a.f.at ?? last, tr.n, last);
    const gap = near(a, w), stay = 2.6 + i * 1.5; a.eat = 0; if (gap < stay || a.f.at > last) { a.sp = 0; turn(a, Math.atan2(w.x - a.x, w.z - a.z), dt, 1.5); if (a.f.at > last) a.f.at = last; return; }
    const p = tr.p[a.f.at - tr.n], d = Math.hypot(p[0] - a.x, p[1] - a.z); if (d < 1) { a.f.at++; return; } a.stuck = d < (a.fd ?? 99) - 0.02 ? 0 : (a.stuck || 0) + dt; a.fd = Math.min(a.fd ?? 99, d); if (a.stuck > 1.6) { a.stuck = 0; a.fd = 99; a.f.at = Math.min(last, a.f.at + 1); } if (a.f.was !== a.f.at) { a.f.was = a.f.at; a.fd = 99; }
    walk(a, p[0], p[1], clamp(gap * 0.9, 1.4, 6.6), dt, true);
  }
  function loose(a, w) { const was = a.f; a.f = null; a.to = null; a.t = 2; if (was && !was.u && w && !mine(a)) q.tell(w, `The ${KIND[a.k].n} wanders off`); if (!a.o) { let b = 0, bd = 1e9; S.homes.forEach((h, i) => { const d = Math.hypot(h[0] - a.x, h[1] - a.z); if (d < bd) { bd = d; b = i; } }); a.home = b; } else { a.ox = a.x; a.oz = a.z; } }
  const goHome = (a, p, who) => { const first = !mine(a); a.o = S.id; a.pen = p.key; a.f = null; a.to = null; a.t = rand(1, 3); if (who && !who.u) q.tell(who, first ? `The ${KIND[a.k].n} is yours. Press E on it to brand it` : `The ${KIND[a.k].n} is back in the pen`); };

  function sim(dt) {
    const H = q.heroes(), folk = new Set(H); for (const a of herd) if (a.f?.u) folk.add(a.f.u);
    for (const h of H) { const s = speeds.get(h) || { x: h.x, z: h.z, v: 0 }, d = Math.hypot(h.x - s.x, h.z - s.z); s.v = lerp(s.v, d > 6 ? 0 : d / Math.max(dt, 0.001), Math.min(1, dt * 5)); s.x = h.x; s.z = h.z; speeds.set(h, s); }
    for (const w of folk) { let t = trails.get(w); if (!t) trails.set(w, t = { n: 0, p: [[w.x, w.z]] }); const e = t.p[t.p.length - 1]; if (Math.hypot(e[0] - w.x, e[1] - w.z) > 0.8) { t.p.push([w.x, w.z]); if (t.p.length > 90) { t.p.shift(); t.n++; } } } for (const w of trails.keys()) if (!folk.has(w)) trails.delete(w);
    biteT -= dt; if (biteT <= 0) { biteT = 0.6; for (const u of q.units()) if (u.team && !u.dead && !u.calm && BITE[u.kind] && Math.hypot(u.x, u.z) < 300) for (const a of herd) { if (a.dead || a.pen) continue; const d = near(a, u); if (!a.o && !a.f && d < 15 && a.flee <= 0) spook(a, u); if (d < 2.2) { a.hp -= BITE[u.kind]; a.hurtT = 0; snd('hit', a); if (a.hp <= 0) { a.dead = 0.01; a.f = null; a.eat = 0; if (mine(a)) q.say(`A ${KIND[a.k].n} was taken by a ${u.kind}. A pen keeps them safe`); } } } }
    const line = new Map();
    for (const a of herd) {
      if (a.dead) { a.dead += dt; continue; } if (a.k === 2) { a.age += dt * (a.pen && pens.get(a.pen)?.feed <= 0 ? 0.4 : 1); if (a.age >= GROW) { a.k = Math.random() < 0.3 ? 1 : 0; a.age = 0; a.hp = KIND[a.k].hp; a.milk = 0; } } a.hurtT = (a.hurtT || 0) + dt; if (a.hurtT > 20) a.hp = Math.min(KIND[a.k].hp, a.hp + dt * 3);
      const p = a.pen && pens.get(a.pen); if (a.f) { const w = a.f.u || H[a.f.w], i = line.get(w) || 0; line.set(w, i + 1); follow(a, dt, i); if (a.f) { const at = penAt(a); if (at && !(a.f.out === at.key)) { if (room(at) > 0) goHome(a, at, a.f.u ? { u: 1 } : w); else if (w && !a.f.u && !(T < (at.told || 0))) { at.told = T + 12; q.tell(w, 'This pen is full. Build another, or upgrade it'); } } else if (!at) a.f.out = ''; } }
      else if (p) { kept(a, dt, p); if (a.k === 0 && p.feed > 0) a.milk = Math.min(1, a.milk + dt / 60); } else if (a.o) graze(a, dt, () => { for (let i = 0; i < 6; i++) { const x = a.ox + rand(-6, 6), z = a.oz + rand(-6, 6); if (dry(x, z)) return { x, z }; } return { x: a.ox, z: a.oz }; }, 0.8); else wild(a, dt, H);
    }
    for (let i = herd.length; i--;) if (herd[i].dead > 9) herd.splice(i, 1);
    for (const p of pens.values()) {
      const L = living(p), cows = L.filter(a => a.k === 0), v = q.lvOf(p.b); p.hand -= dt; if (!L.length) continue; p.feed = Math.max(0, p.feed - L.length * dt * 0.04 / FILL);
      const strays = herd.filter(a => mine(a) && !a.pen && !a.dead && near(a, p) < 160).length; // their places are kept for them
      if (L.length + strays < v.cap) { p.ct = 0; if (p.feed > 0 && cows.length && L.some(a => a.k === 1)) { p.bt += dt * Math.sqrt(Math.min(4, cows.length)) * (v.more > 1 ? 1.25 : 1) / BREED; if (p.bt >= 1) { p.bt = 0; const m = cows[(rand(cows.length)) | 0], dad = L.find(a => a.k === 1); add(2, Math.random() < 0.6 ? m.c : dad.c, m.x + 0.6, m.z + 0.4, { o: S.id, pen: p.key, milk: 0 }); snd('moo', m); q.say('A calf was born in the pen'); } } }
      else if (L.length >= v.cap && S.cull && p.hand > 0) { p.ct += dt; if (p.ct > 90) { p.ct = 0; const spare = L.filter(a => a.k < 2 && L.filter(o => o.k === a.k).length > (a.k ? 1 : 2)).sort((a, b) => a.id - b.id)[0]; if (spare) take(spare, null); } }
    }
    for (const b of q.builds()) if (b.kind === 'tannery' && !b.team && q.done(b) && S.tan && q.res.hide >= BATCH) { b.tan = (b.tan || 0) + dt; if (b.tan >= q.lvOf(b).every) { b.tan = 0; q.res.hide -= BATCH; q.gift({ leather: MADE }); } }
    refill -= dt; if (refill < 0) { refill = 75; for (let i = 0; i < S.homes.length; i++) { const L = herd.filter(a => !a.o && a.home === i && !a.dead); if (L.length < WILD && !H.some(h => Math.hypot(h.x - S.homes[i][0], h.z - S.homes[i][1]) < 60)) newWild(i, !L.some(a => a.k === 1) ? 1 : L.filter(a => a.k === 0).length < 2 ? 0 : 2); } }
    mooT -= dt; if (mooT < 0) { mooT = rand(9, 24); const a = herd[(rand(herd.length)) | 0]; if (a && !a.dead) snd('moo', a); }
  }
  /** Meat and hide from one animal. */
  function take(a, h) { const K = KIND[a.k], got = gain({ food: K.food, hide: K.hide }); if (h) { a.dead = 0.01; a.eat = 0; a.f = null; } else herd.splice(herd.indexOf(a), 1); q.gift(got); if (h) q.tell(h, `+${listed(got)}`); else q.say(`From the pen: ${listed(got)}`); }
  function hit(a, dmg, me) { a.hp -= dmg; a.hurtT = 0; snd('hit', a); q.mark(me); q.puff(a.x, a.y + 1, a.z, 7, 0.42, 0.04, 0.04, 1.6, 0.07); spook(a, me); if (a.hp <= 0) return take(a, me); if (a.k === 1 && !a.ang && Math.random() < 0.6) { a.ang = 9; a.flee = 0; a.prey = me; a.cd = 0.5; q.tell(me, 'The bull turns on you'); snd('moo', a); } }
  const quarry = a => !a.o && !a.f && !a.dead;

  // ---- What players can order. The host checks everything
  const reach = (h, id, d = 4.8) => { const a = byId(id); return a && near(a, h) < d ? a : null; };
  const DO = {
    feed(h, id) { const a = reach(h, id); if (!a || a.o || a.f) return; if (!q.tameOK()) return q.tell(h, 'Nobody has learned to tame cattle yet'); if (a.flee > 0 || a.ang > 0) return q.tell(h, 'It is too frightened. Let it settle'); const w = q.heroes().indexOf(h), n = herd.filter(o => o.f && !o.f.u && o.f.w === w).length; if (n >= 3) return q.tell(h, 'Three is as many as will follow you'); if (!q.canPay({ food: FEED })) return q.tell(h, `Needs ${FEED} food`); q.pay({ food: FEED });
      a.fed = (a.fed || 0) + 1; snd('pick', a); if (a.fed < (a.k === 1 ? 2 : 1)) { a.eat = 1; a.t = 4; return q.tell(h, 'The bull eats, and watches you. Once more'); } a.fed = 0; join(a, w); const c = a.k === 0 && herd.find(o => o.k === 2 && quarry(o) && o.flee <= 0 && near(o, a) < 14); if (c) join(c, w); q.tell(h, pens.size ? `The ${KIND[a.k].n} follows you${c ? ', and its calf comes too' : ''}. Walk it into the pen` : `The ${KIND[a.k].n} follows you. Build a cattle pen to keep it`); },
    lead(h, id) { const a = reach(h, id); if (!a || !mine(a)) return; const at = a.pen; a.pen = ''; join(a, q.heroes().indexOf(h)); a.f.out = at; q.tell(h, `The ${KIND[a.k].n} follows you`); },
    stay(h, id) { const a = reach(h, id, 9); if (a?.f && !a.f.u && q.heroes()[a.f.w] === h) loose(a, mine(a) ? null : h); },
    brand(h, id) { const a = reach(h, id, 3.6); if (!a || !mine(a)) return; if (!S.mark) return q.tell(h, 'Design your mark first'); if (a.b === S.id) return q.tell(h, 'It already carries your mark'); a.b = S.id; a.eat = 0; a.t = 1.5; a.toss = 0.35; const f = Math.sign(Math.cos(a.yaw) * (h.x - a.x) - Math.sin(a.yaw) * (h.z - a.z)) || 1, x = a.x + Math.cos(a.yaw) * f * 0.42 - Math.sin(a.yaw) * 0.4, z = a.z - Math.sin(a.yaw) * f * 0.42 - Math.cos(a.yaw) * 0.4; snd('sizzle', a); q.puff(x, a.y + 1.1, z, 16, 0.78, 0.76, 0.72, 0.45, 0.24, -1.6); q.puff(x, a.y + 1.05, z, 5, 1, 0.6, 0.2, 1.1, 0.04); q.mark(h); q.tell(h, `The ${KIND[a.k].n} carries your mark`); },
    milk(h, id) { const a = reach(h, id); if (!a || !mine(a) || a.k !== 0 || a.milk < 0.99) return; a.milk = 0; a.eat = 1; a.t = 3; const n = Math.round(MILK * more() * (pens.get(a.pen) ? q.lvOf(pens.get(a.pen).b).more : 1)); q.gift({ food: n }); snd('splash', a); q.tell(h, `+${n} food from the milk`); },
    meat(h, id) { const a = reach(h, id); if (a && mine(a)) take(a, h); },
    fill(h, key) { const p = pens.get(key); if (!p || near(p, h) > 14 || p.feed > 0.9) return; if (!q.canPay({ food: FILL })) return q.tell(h, `Needs ${FILL} food`); q.pay({ food: FILL }); p.feed = 1; snd('pick', p.b); },
    cull() { S.cull = !S.cull; }, tan() { S.tan = !S.tan; },
    mark(h, ...m) { m = mendMark(m); if (!m) return; S.mark = m; S.marks[S.id] = m; q.say('Your mark is ready. Take up the iron and brand your cattle'); snd('clang'); },
    gear(h, k, who) { if (!Object.hasOwn(GEAR, k) || (who !== 0 && who !== 1)) return; const n = S.gear[k][who] + 1, c = gearCost(k, who, n), best = tanLvl(); if (n > 3 || !best || CATTLE_LV.tannery[best].gear < n || !q.canPay(c)) return; q.pay(c); S.gear[k][who] = n; snd('build', h); q.say(`${GRADE[n]} leather ${GEAR[k].n} for ${who ? 'your soldiers' : 'you'}`); },
  };
  const join = (a, w) => { a.f = { w, t: 420, at: undefined }; a.to = null; a.eat = 0; a.flee = 0; };
  const cmd = (h, what, ...a) => { if (!off() && typeof what === 'string' && Object.hasOwn(DO, what)) DO[what](h, ...a); }, ask = (...a) => q.run('cattle', ...a);
  const tanLvl = () => q.builds().reduce((m, b) => b.kind === 'tannery' && !b.team && q.done(b) ? Math.max(m, b.lvl) : m, 0), gearCost = (k, who, n) => GEAR[k].cost[n] ? Object.fromEntries(Object.entries(GEAR[k].cost[n]).map(([r, v]) => [r, v * (who ? TROOP : 1)])) : {};

  // ---- Menus
  const about = a => `${mine(a) ? 'Your' : 'Wild'} ${KIND[a.k].n}`, pct = v => `${Math.round(v * 100)}%`;
  function design() {
    draft = (S.mark || [1, 0, 0, 0]).slice(); const T4 = [['Frame', FRAMES], ['Middle', MIDDLES], ['Touch', TOUCHES]], roll = (i, n) => { draft[i] = (draft[i] + 1) % n; return true; };
    q.openMenu({ title: 'Your mark', sub: 'Each press changes a piece. Everything you own can carry it.', art: () => markSvg(draft), rows: () => [...T4.map(([t, L], i) => ({ t: `${t}: ${L[draft[i]][0].toLowerCase()}`, f: () => roll(i, L.length) })), { t: `Turn: ${TURNS[draft[3]].toLowerCase()}`, f: () => roll(3, 8) }, { t: 'Surprise me', f: () => { draft = [FRAMES, MIDDLES, TOUCHES, TURNS].map((L, i) => i === 3 && Math.random() < 0.6 ? 0 : (rand(L.length)) | 0); return true; } }, { t: 'Forge this iron', s: 'Cattle already branded change with it', f: () => { ask('mark', ...draft); iron = true; q.hero().slot = 1; } }] });
  }
  const takeIron = () => { if (!S.mark) { design(); return true; } iron = true; q.hero().slot = 1; q.note('Stand at the flank and click. Pick another tool to put the iron away'); };
  function openBeast(a) {
    const id = a.id; if (!a.o) return a.f ? ask('stay', id) : ask('feed', id); if (!mine(a)) return q.note('It carries another mark'); if (a.f) return ask('stay', id);
    const A = () => byId(id) || a; q.openMenu({ title: `Your ${KIND[a.k].n}`, sub: () => `${A().b === S.id ? 'Carries your mark' : A().b ? 'Carries another mark' : 'No mark yet'}. ${A().k === 2 ? 'Still growing' : A().pen ? 'Home in the pen' : 'Out of the pen. A herder will bring it back'}`, art: S.mark ? () => markSvg(S.mark, 74) : null, rows: () => [{ t: 'Take up the branding iron', s: A().b === S.id ? 'Already branded' : S.mark ? 'Then click at its flank' : 'Design your mark first', off: A().b === S.id, f: takeIron }, ...(A().k === 0 ? [{ t: 'Milk it', s: A().milk > 0.98 ? 'Ready' : `Ready soon: ${pct(A().milk)}`, off: A().milk < 0.99, f: () => ask('milk', id) }] : []), { t: 'Lead it', s: 'It follows you, to another pen or to grass', f: () => ask('lead', id) }, { t: 'Meat and hide', s: `${listed({ food: KIND[A().k].food, hide: KIND[A().k].hide })}. This cannot be undone`, f: () => ask('meat', id) }] });
  }
  function openPen(b) { // the pen itself
    const p = pens.get(keyOf(b)), L = () => p ? living(p) : [], count = k => L().filter(a => a.k === k).length; if (!p) return false;
    q.openMenu({ title: q.lvOf(b).name, sub: () => { const n = L().length, v = q.lvOf(b); return `${n} of ${v.cap} cattle: ${count(0)} cows, ${count(1)} bulls, ${count(2)} calves. ${!n ? 'Feed a wild one and it will follow you here' : p.feed <= 0 ? 'The trough is empty' : n >= v.cap ? 'The pen is full' : !count(1) || !count(0) ? 'Needs a cow and a bull for calves' : `Next calf ${pct(p.bt)}`}`; }, art: S.mark ? () => markSvg(S.mark, 74) : null, rows: () => [{ t: 'Fill the trough', s: `${pct(p.feed)} full. Fed cattle give milk and calves`, c: q.costText({ food: FILL }), off: p.feed > 0.9, no: !q.canPay({ food: FILL }), f: () => { ask('fill', p.key); return true; } }, { t: S.mark ? 'Change your mark' : 'Design your mark', s: 'The brand your cattle carry', f: () => { design(); return true; } }, { t: 'Take up the branding iron', s: S.mark ? 'Then click at the flank of your cattle' : 'Design your mark first', off: !S.mark, f: takeIron }, { t: `Herders thin a full pen: ${S.cull ? 'on' : 'off'}`, s: S.cull ? 'One goes for meat and hides now and then' : 'Nothing is taken without your word', f: () => { ask('cull'); return true; } }, ...q.better(b), q.raze(b)] }); return true;
  }
  function openTannery(b) {
    const row = (k, who) => { const n = S.gear[k][who] + 1, g = GEAR[k], c = gearCost(k, who, n), low = n <= 3 && CATTLE_LV.tannery[tanLvl()]?.gear < n; return { t: n > 3 ? `${GRADE[3]} ${g.n} for ${who ? 'soldiers' : 'you'}` : `${GRADE[n]} ${g.n} for ${who ? 'soldiers' : 'you'}`, s: n > 3 ? `${g.say(Math.round(g.by[3] * 100))}. The best there is` : low ? 'Needs a better tannery' : g.say(Math.round(g.by[n] * 100)), c: n > 3 ? '' : q.costText(c), off: n > 3 || low, no: n <= 3 && !q.canPay(c), f: () => { ask('gear', k, who); return true; } }; };
    q.openMenu({ title: q.lvOf(b).name, sub: () => `${Math.floor(q.res.hide || 0)} hides, ${Math.floor(q.res.leather || 0)} leather. ${S.tan ? `${BATCH} hides make ${MADE} leather every ${q.lvOf(b).every} seconds` : 'Tanning has stopped'}`, rows: () => [...Object.keys(GEAR).flatMap(k => [row(k, 0), row(k, 1)]), ...(q.warm ? [q.warm()] : []), { t: `Tan hides: ${S.tan ? 'on' : 'off'}`, s: 'Turn it off to keep raw hides', f: () => { ask('tan'); return true; } }, ...q.better(b), q.raze(b)] }); return true;
  }

  // ---- Herders. u.farm is the pen they look after
  function herder(u, dt) {
    if (off()) return;
    if (!pens.size) { q.setJob(u, null); q.say('Build a cattle pen before you send anyone to tend one'); return; } if (u.carry >= MILK * 2) { let b = null, bd = 1e9; for (const s of q.builds()) if ((s.kind === 'hall' || s.kind === 'store') && q.done(s) && !s.team && Math.abs(s.x) < 1500) { const d = q.edge(s.obst, u.x, u.z); if (d < bd) { bd = d; b = s; } } if (!b) return; if (bd < 1.3) { q.gift({ food: Math.round(u.carry * more() * (b.kind === 'store' ? q.lvOf(b).more : 1)) }); u.carry = 0; } else q.go(u, b.x, b.z, dt, 0.5); return; }
    let p = u.farm && pens.get(keyOf(u.farm)); if (!p || p.b !== u.farm) { const busy = o => q.units().filter(x => x !== u && x.farm === o.b && !x.dead).length; p = [...pens.values()].sort((a, b) => busy(a) / q.lvOf(a.b).hands - busy(b) / q.lvOf(b.b).hands || near(u, a) - near(u, b))[0]; u.farm = p.b; } p.hand = 3; const led = herd.find(a => a.f?.u === u);
    const inn = inside(p, u, 0.2), step = (lx, lz, stop) => { if (!inn) { const g = out(p, 0, D2 + 1.5), [x, z] = into(p, u.x, u.z); if (Math.abs(x) < 0.9 && z > 0 && z < D2 + 2.6) { const c = out(p, 0, D2 - 1.6); q.go(u, c.x, c.z, dt, 0.2, 0.8); } else q.go(u, g.x, g.z, dt, 0.5); return false; } const c = out(p, lx, lz); return q.go(u, c.x, c.z, dt, stop, 0.7); };
    if (led) { if (near(led, u) > 9) return void (u.face = Math.atan2(led.x - u.x, led.z - u.z)); step(0.5, -1.2, 0.6); return; } const lost = room(p) > 0 && herd.find(a => mine(a) && !a.pen && !a.f && !a.dead && near(a, p) < 160); if (lost) { if (q.go(u, lost.x, lost.z, dt, 2)) { join(lost, 0); lost.f.u = u; } return; }
    if (p.feed < 0.3 && living(p).length && q.canPay({ food: FILL })) { if (step(-3.6, -0.75, 0.6)) { u.face = Math.atan2(out(p, -3.6, -2.2).x - u.x, out(p, -3.6, -2.2).z - u.z); q.work(u, dt, null, 'pick'); u.chore = (u.chore || 0) + dt; if (u.chore > 2) { u.chore = 0; q.pay({ food: FILL }); p.feed = 1; } } return; }
    const cow = living(p).find(a => a.k === 0 && a.milk > 0.98 && (!a.by || a.by === u.id || T - a.byT > 3)); if (cow) { cow.by = u.id; cow.byT = T; const [cx, cz] = into(p, cow.x, cow.z), sd = Math.sign(-cx) || 1, side = { x: cow.x + Math.cos(cow.yaw) * sd * 0.95, z: cow.z - Math.sin(cow.yaw) * sd * 0.95 }, [lx, lz] = into(p, side.x, side.z); if (step(clamp(lx, -5, 5), clamp(lz, -4, 4), 0.5) || (inn && near(u, cow) < 1.3)) { cow.sp = 0; cow.to = null; cow.t = Math.max(cow.t, 1.5); u.face = Math.atan2(cow.x - u.x, cow.z - u.z); q.work(u, dt, null, 'pick'); u.chore = (u.chore || 0) + dt; if (u.chore > 3) { u.chore = 0; cow.milk = 0; cow.by = 0; u.carry += MILK * q.lvOf(p.b).more; } } return; }
    if (u.carry >= MILK) { u.idle = (u.idle || 0) + dt; if (u.idle > 12) { u.idle = 0; u.carry = Math.max(u.carry, MILK * 2); } } u.wt = (u.wt || 0) - dt; if (u.wt <= 0 || u.hx === undefined) { u.wt = rand(5, 11); u.hx = rand(-4, 4); u.hz2 = rand(0, 3.4); } step(u.hx, u.hz2, 0.5);
  }

  // ---- Drawing: one mesh for each part and coat, however many animals
  const sets = new Map(), M = new THREE.Matrix4(), R = new THREE.Matrix4(), B0 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ROOM = 48;
  function put(key, make, m) { let s = sets.get(key); if (!s) { const [g, mat, shadow] = make(); if (!g) return; const I = new THREE.InstancedMesh(g, mat, ROOM); I.frustumCulled = false; I.castShadow = shadow; I.receiveShadow = true; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.scene.add(I); sets.set(key, s = { I, n: 0 }); } if (s.n < ROOM * (key[0] === 'f' || key[0] === 'h' ? 2 : 1)) { if (s.n >= s.I.instanceMatrix.count) { const o = s.I, I = new THREE.InstancedMesh(o.geometry, o.material, ROOM * 2); I.instanceMatrix.array.set(o.instanceMatrix.array); I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); I.frustumCulled = false; I.castShadow = o.castShadow; I.receiveShadow = true; q.scene.remove(o); o.dispose(); q.scene.add(I); s.I = I; } s.I.setMatrixAt(s.n++, m); } }
  const markMat = {}; function matOf(o) { const m = S.marks[o]; if (!m) return null; const k = o + m.join(); if (!markMat[k]) { for (const x in markMat) if (x.startsWith(o)) { markMat[x].map.dispose(); markMat[x].dispose(); delete markMat[x]; for (const [id, s] of sets) if (id.startsWith('m') && id.endsWith(o)) { q.scene.remove(s.I); s.I.dispose(); sets.delete(id); } } markMat[k] = new THREE.MeshStandardMaterial({ map: markArt(m, [[14, '#2a130a'], [6.5, '#d9b08e']]), transparent: true, depthWrite: false, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); } return markMat[k]; }
  const part = (a, i, x, y, z, rx, rz) => { E.set(rx, 0, rz); R.makeRotationFromEuler(E).setPosition(x, y, z); M.multiplyMatrices(B0, R); put(`${'bhfgt'[i]}${a.k}${a.c}`, () => ART.ok ? [coatGeo(a.k, i, a.c), SOLID, i !== 4] : [plainGeo(a.k, i), plainMat[a.c] ||= new THREE.MeshStandardMaterial({ color: [0x7c3d1f, 0x231c19, 0xe2dacb, 0xb8894f, 0xd2c9b8, 0x3d2719][a.c] }), true], M); };
  function draw(dt) {
    for (const s of sets.values()) s.n = 0; const cam = q.camera, fx = -cam.matrixWorld.elements[8], fz = -cam.matrixWorld.elements[10];
    for (const a of herd) {
      a.y = lerp(a.y ?? heightAt(a.x, a.z), heightAt(a.x, a.z), Math.min(1, dt * 10)); a.ph += a.sp * dt * (a.k === 2 ? 4 : 2.9); a.amp = lerp(a.amp || 0, a.sp > 0.15 ? clamp(0.2 + a.sp * 0.075, 0.2, 0.62) : 0, Math.min(1, dt * 7)); a.gz = lerp(a.gz, a.eat && a.sp < 0.2 && !a.dead ? 1 : 0, Math.min(1, dt * 2.4)); a.toss = Math.max(0, (a.toss || 0) - dt);
      const dx = a.x - cam.position.x, dz = a.z - cam.position.z, d = Math.hypot(dx, dz); if (d > 170 || (d > 30 && dx * fx + dz * fz < 0)) continue; const K = KIND[a.k], fall = a.dead ? Math.min(1, a.dead * 2.6) : 0, sink = Math.max(0, a.dead - 6) * 0.35;
      a.tilt = d < 60 && !a.dead ? lerp(a.tilt || 0, Math.atan2(heightAt(a.x - Math.sin(a.yaw) * K.len / 2, a.z - Math.cos(a.yaw) * K.len / 2) - heightAt(a.x + Math.sin(a.yaw) * K.len / 2, a.z + Math.cos(a.yaw) * K.len / 2), K.len), Math.min(1, dt * 6)) : a.tilt || 0; E.set(a.tilt, a.yaw, fall * 1.45); B0.compose(V.set(a.x, a.y + fall * K.r * 0.42 + Math.abs(Math.sin(a.ph)) * a.amp * 0.05 - sink, a.z), Q.setFromEuler(E), ONE);
      const s = Math.sin(a.ph) * a.amp, c = Math.cos(a.ph) * a.amp, run = a.sp > 3.5, br = Math.sin(T * 1.5 + a.id) * 0.02; put(`b${a.k}${a.c}`, () => ART.ok ? [coatGeo(a.k, 0, a.c), SOLID, true] : [plainGeo(a.k, 0), plainMat[a.c] ||= new THREE.MeshStandardMaterial({ color: 0x7c5030 }), true], B0);
      part(a, 1, 0, K.head[0], K.head[1], a.gz * 1.12 + br + (a.gz > 0.8 ? Math.sin(T * 3 + a.id) * 0.03 : 0) - a.toss * 1.1 + Math.abs(s) * 0.12, Math.sin(T * 0.4 + a.id * 2) * 0.05); for (const m of [-1, 1]) { part(a, 2, m * K.fore[0], K.fore[1], K.fore[2], run ? s : m * s, 0); part(a, 3, m * K.hind[0], K.hind[1], K.hind[2], run ? -s : m * c, 0); } if (d < 90) part(a, 4, 0, K.tail[0], K.tail[1], run ? 0.7 : 0.04, Math.sin(T * 1.9 + a.id * 1.7) * (0.12 + 0.3 * Math.max(0, Math.sin(T * 0.5 + a.id))));
      if (a.b && d < 80 && S.marks[a.b]) put(`m${a.k}${a.b}`, () => [brandGeo(a.k), matOf(a.b), false], B0);
    }
    for (const s of sets.values()) { if (s.I.count !== s.n || s.n) { s.I.count = s.n; s.I.instanceMatrix.needsUpdate = true; } s.I.visible = s.n > 0; }
  }
  /** Gently keeps the local player from standing inside an animal. */
  function nudge(h) { for (const a of herd) if (!a.dead) { const dx = h.x - a.x, dz = h.z - a.z, r = KIND[a.k].r + 0.15, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { h.x += dx * (r - d) / d * 0.5; h.z += dz * (r - d) / d * 0.5; } } }
  let glow = null, glowKey = ''; /** Puts your mark, glowing, on the end of the iron the player holds. */
  function dressIron(g) { const t = g?.getObjectByName?.('tool'), k = S.mark ? S.mark.join() : ''; if (!t || (glow && k === glowKey && glow.parent === t)) return; if (!glow) { glow = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false })); glow.position.z = -0.666; } t.add(glow); glowKey = k; glow.visible = !!k; if (k) { glow.material.map?.dispose(); glow.material.map = markArt(S.mark, [[15, '#c2330c'], [8, '#ffb347']]); glow.material.needsUpdate = true; } }

  // ---- The friend's side
  const flags = a => (a.eat ? 1 : 0) | (a.dead ? 2 : 0) | (a.f ? 4 : 0) | (a.k === 0 && a.milk > 0.98 ? 8 : 0) | (mine(a) ? 16 : 0) | (a.toss > 0 ? 32 : 0), r2 = v => Math.round(v * 100) / 100;
  const slow = () => ({ id: S.id, mark: S.mark, marks: S.marks, gear: S.gear, cull: S.cull ? 1 : 0, tan: S.tan ? 1 : 0, pens: [...pens.values()].map(p => [p.key, Math.round(p.feed * 20) / 20, Math.round(p.bt * 20) / 20]) });
  /** What to send this time: animals that changed, those that are gone, and the slow facts. Null when there is nothing new. */
  function row(full) {
    if (off()) return null; if (full) { sent = new Map(); sentSlow = ''; } else if (beat++ % 2) return null; const o = {}, a = [], seen = new Set(); for (const q1 of herd) { seen.add(q1.id); const r = [q1.id, q1.k, q1.c, r2(q1.x), r2(q1.z), r2(q1.yaw), flags(q1), q1.b, q1.o && !mine(q1) ? q1.o : '', q1.pen], k = r.join(); if (sent.get(q1.id) !== k) { sent.set(q1.id, k); a.push(r); } } const x = []; for (const id of sent.keys()) if (!seen.has(id)) { x.push(id); sent.delete(id); }
    if (a.length) o.a = a; if (x.length) o.x = x; const s = slow(), k = JSON.stringify(s); if (k !== sentSlow) { sentSlow = k; o.s = s; } if (full) o.full = 1; return a.length || x.length || o.s || full ? o : null;
  }
  function see(m) {
    if (!m || typeof m !== 'object' || off()) return; const s = m.s;
    if (s && typeof s === 'object') { if (okId(s.id)) S.id = s.id; S.mark = mendMark(s.mark); S.marks = mendMarks(s.marks); S.gear = mendGear(s.gear); S.cull = !!s.cull; S.tan = !!s.tan; S.pens = mendPens(s.pens); for (const r of S.pens) { const p = pens.get(r[0]); if (p) { p.feed = r[1]; p.bt = r[2]; } } }
    if (m.full) herd.length = 0; if (Array.isArray(m.x)) for (const id of m.x) { const i = herd.findIndex(a => a.id === id); if (i >= 0) herd.splice(i, 1); }
    for (const r of Array.isArray(m.a) ? m.a.slice(0, 120) : []) { if (!Array.isArray(r) || !r.slice(0, 7).every(Number.isFinite) || !(Number.isInteger(r[1]) && KIND[r[1]])) continue; const [id, k, c, x0, z0, yaw, fl, b, o, pen] = r, x = clamp(x0, -1300, 1300), z = clamp(z0, -1300, 1300); let a = herd.find(q1 => q1.id === id); if (!a) { if (herd.length > 160) continue; a = add(int(k, 0, 2), int(c, 0, COATS - 1), x, z, { yaw }); a.id = id; } a.k = k; a.c = int(c, 0, COATS - 1); if (Math.hypot(x - a.x, z - a.z) > 10) { a.x = x; a.z = z; } a.tx = x; a.tz = z; a.tyaw = yaw; a.eat = fl & 1; if (fl & 2 && !a.dead) a.dead = 0.01; a.f = fl & 4 ? { t: 1, w: 0 } : null; a.milk = fl & 8 ? 1 : 0.5; if (fl & 32) a.toss = 0.35; a.b = okId(b) ? b : ''; a.o = fl & 16 ? S.id : okId(o) ? o : ''; a.pen = typeof pen === 'string' ? pen.slice(0, 12) : ''; }
  }
  function glide(dt) { for (const a of herd) { if (a.dead) { a.dead += dt; a.sp = 0; continue; } if (a.tx === undefined) continue; const k = Math.min(1, dt * 6), mx = (a.tx - a.x) * k, mz = (a.tz - a.z) * k; a.x += mx; a.z += mz; a.sp = lerp(a.sp, Math.min(7, Math.hypot(mx, mz) / Math.max(dt, 0.001)), Math.min(1, dt * 8)); turn(a, a.tyaw, dt, 5); } }

  // ---- Saving
  const mendPens = l => (Array.isArray(l) ? l : []).filter(r => Array.isArray(r) && typeof r[0] === 'string' && /^-?\d+,-?\d+$/.test(r[0])).slice(0, 40).map(r => [r[0], clamp(num(r[1], 0.5), 0, 1), clamp(num(r[2]), 0, 1)]);
  const data = () => ({ v: 1, id: S.id, mark: S.mark, marks: S.marks, gear: S.gear, cull: S.cull, tan: S.tan, homes: S.homes, pens: [...pens.values()].map(p => [p.key, +p.feed.toFixed(2), +p.bt.toFixed(3)]), herd: herd.filter(a => !a.dead).map(beastRow) });
  /** Anything missing or damaged is made good. A world from before cattle gets its herds now. */
  function load(d) {
    herd = []; pens.clear(); trails.clear(); for (let i = q.solid.length; i--;) if (q.solid[i].pen) q.solid.splice(i, 1); S = blank(); S.herd = herd; iron = false; T = 0; slowT = 0; refill = 60; sent = new Map(); sentSlow = ''; if (q.guest() || off()) return; const ok = d && typeof d === 'object';
    if (ok) { if (okId(d.id)) S.id = d.id; S.mark = mendMark(d.mark); S.marks = mendMarks(d.marks); if (S.mark) S.marks[S.id] = S.mark; S.gear = mendGear(d.gear); S.cull = !!d.cull; S.tan = d.tan !== false; S.pens = mendPens(d.pens); const h = Array.isArray(d.homes) ? d.homes.filter(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) < 280)) : []; if (h.length === HERDS) S.homes = h; }
    if (!S.homes.length) sow(); if (ok) { if (Array.isArray(d.herd)) { herd.length = 0; for (const r of d.herd.slice(0, 160)) { const a = mendBeast(r); if (a) add(a.k, a.c, a.x, a.z, a); } } }
  }
  /** Cattle that change hands, for raids between bases. leave() takes them out of this world; arrive() brings them into another, marks and all. */
  const leave = ids => { const L = herd.filter(a => ids.includes(a.id) && !a.dead), marks = {}; for (const a of L) { if (S.marks[a.b]) marks[a.b] = S.marks[a.b]; herd.splice(herd.indexOf(a), 1); } return { beasts: L.map(beastRow), marks }; };
  function arrive(d, x, z) { let n = 0; const m = mendMarks(d?.marks); for (const k in m) if (k !== S.id) S.marks[k] = m[k]; for (const r of Array.isArray(d?.beasts) ? d.beasts.slice(0, 40) : []) { const a = mendBeast(r); if (a) { add(a.k, a.c, x + rand(-2, 2), z + rand(-2, 2), { ...a, x: x + rand(-2, 2), z: z + rand(-2, 2), ox: x, oz: z, o: S.id, pen: '' }); n++; } } return n; }

  const wear = (k, t) => off() ? 0 : GEAR[k].by[S.gear[k][t && !t.isPlayer ? 1 : 0]];
  return {
    get S() { return S; }, list: () => herd, pens, data, load, row, see, cmd, herder, survey, leave, arrive, openTannery, openPen, design, dressIron, byId,
    /** Every frame, for both players. live: the world is moving. */
    tick(dt, live) { T += dt; slowT -= dt; if (slowT <= 0) { slowT = 0.4; survey(); } if (off()) { herd.length = 0; iron = false; return draw(dt); } if (q.guest()) glide(dt); else if (live) sim(dt); else for (const a of herd) a.sp = 0; if (live && !q.away()) nudge(q.hero()); draw(dt); },
    /** The animal the player looks at, close enough to touch. */
    focus() { let b = null, bs = 0.3; if (off()) return b; for (const a of herd) if (!a.dead && near(a, q.hero()) < 4.6) { const s = q.lookScore(a.x, a.y + (a.k === 2 ? 0.6 : 1), a.z, 0.8); if (s.d < 5.4 && s.a < bs) { bs = s.a; b = a; } } return b; }, open: openBeast,
    prompt(a) { const n = KIND[a.k].n; return iron && mine(a) ? (a.b === S.id ? 'It carries your mark' : 'Click to brand it') : a.f && !a.f.u ? `<kbd>E</kbd> Let the ${n} go${pens.size ? '<br><small>Walk it into a pen to keep it</small>' : ''}` : mine(a) ? `<kbd>E</kbd> ${about(a)}${a.b === S.id ? '' : '. No mark yet'}${a.k === 0 && a.milk > 0.98 ? '. Ready to milk' : ''}` : a.o ? `A ${n} with another mark` : q.tameOK() ? `<kbd>E</kbd> Feed the wild ${n}: ${FEED} food<br><small>Then it follows you. Running scares the herd</small>` : `Wild ${n}<br><small>Good meat, and a hide to keep you warm</small>`; },
    /** Host: a blow or an arrow. True when it struck one of the wild herd. */
    strike(me, far, dmg) { if (off()) return false; for (const a of herd) if (quarry(a) && near(a, me) < far + 0.5) { const w = Math.atan2(-(a.x - me.x), -(a.z - me.z)) - me.yaw; if (Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) < 0.75) { hit(a, dmg, me); return true; } } return false; },
    arrow(p, dmg, me) { if (off()) return false; for (const a of herd) if (quarry(a) && Math.hypot(p.x - a.x, p.z - a.z) < KIND[a.k].r + 0.1 && p.y > a.y && p.y < a.y + (a.k === 2 ? 1.1 : 1.7)) { hit(a, dmg, me); return true; } return false; },
    /** The iron is a hand tool: true while held. Choosing another slot puts it away. */
    wielding() { if (iron && q.hero().slot !== 1) iron = false; return iron; }, takeIron,
    swing() { if (!iron) return false; const a = this.focus(); if (!a || !mine(a)) q.note('Stand at the flank of one of your own cattle'); else ask('brand', a.id); return true; },
    /** Leather, as plain numbers. t: a hero or one of your soldiers. speed: multiply. harm: multiply damage by it. brace: share of a block's effort saved. */
    speed: t => 1 + wear('boots', t), harm: (t, o) => (1 - wear('jerkin', t)) * (o?.arrow ? 1 - wear('shield', t) : 1), brace: t => wear('shield', t) * 1.5,
    herders: () => off() ? 0 : [...pens.values()].reduce((n, p) => n + (living(p).length ? q.lvOf(p.b).hands : 0), 0),
  };
}
