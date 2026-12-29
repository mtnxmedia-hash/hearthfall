// Horses: wild herds, taming, stables, tack, riding and fighting from the saddle. The host's game runs it; a friend sees it.
// The dragon lives in dragon.js and is reached only through here, so the game has one thing to call: mounts({...}).
import * as THREE from 'three';
import { ART, SOLID, geo } from './art.js';
import { clamp, lerp, heightAt, slopeAt, riverX, open } from './world.js';
import { regionAt } from './wild.js';
import { dragons } from './dragon.js';

// ---------- Rules. Same shapes as U, B and LV in main.js; add them at the end of those tables ----------
export const MOUNT_B = {
  stable: { name: 'Stable', text: 'Horses rest, heal and are saddled here', cost: { wood: 70 }, hp: 260, w: 9, d: 7, h: 6, time: 20, age: 0 },
  hitch: { name: 'Hitching post', text: 'Tie a horse here and it waits for you', cost: { wood: 8 }, hp: 60, w: 0.5, d: 0.5, h: 1.4, time: 3, age: 0 },
};
// beds: horses it holds. heal: strength given back each second. foal: seconds for a foal, 0 for none
export const MOUNT_LV = { stable: [null, { name: 'Stable', hp: 260, beds: 2, heal: 1, foal: 0 }, { name: 'Long stable', hp: 560, beds: 4, heal: 2, foal: 420, gain: 'Holds 4, heals twice as fast, and two horses can have a foal', cost: { wood: 110, stone: 30 }, age: 1, time: 22 }, { name: 'Royal stable', hp: 1200, beds: 6, heal: 3.5, foal: 240, gain: 'Holds 6, heals faster still, and foals come sooner', cost: { wood: 120, stone: 140, gold: 40 }, age: 2, time: 30 }] };
export const MOUNT_U = { rider: { name: 'Rider', hp: 130, dmg: 20, range: 2.7, speed: 5.4, cd: 1.25, wind: 0.32, cost: { food: 60, gold: 25, leather: 4 }, time: 13, age: 1, troop: 1 } };
/** Who a rider beats, and who beats a rider. */
export const MOUNT_COUNTER = { rider: { ashbow: 1.6, natbow: 1.6, natgun: 1.4, ashgun: 1.4, firebrand: 1.4, archer: 1.6, musket: 1.4, natfoot: 0.6, spear: 0.6, hunter: 0.7, kin: 0.7 } };
/** Those who hold a spear. Facing you, they stop a charge. */
const PIKES = ['spear', 'natfoot', 'hunter', 'kin'];
const TACK = [['Saddle', { leather: 8, wood: 10 }, 4, 'You ride faster and hit harder'], ['Saddlebags', { leather: 6, food: 20 }, 5, 'Oats along the way. Breath comes back sooner'], ['Horse armour', { leather: 10, iron: 30 }, 6, 'The horse takes far less harm, and runs a little slower']];
const NAMES = ['Bramble', 'Juniper', 'Copper', 'Willow', 'Thistle', 'Ember', 'Rowan', 'Sorrel', 'Barley', 'Flint', 'Hazel', 'Storm', 'Clover', 'Ash', 'Maple', 'Pepper', 'Sable', 'Wren', 'Fern', 'Oats', 'Acorn', 'Misty', 'Russet', 'Lark'];
const AGE = { 2: 'Next Age', 4: 'Ember Age', 5: 'Timber Age', 6: 'Iron Age' };
const OAT = 10, BUY = { food: 60, gold: 40 }, GROW = 600, MOST = 60, HP = 120, WALK = 2.2, TROT = 6.4, LIFT = 0.64, HOLD = 8;
const HERD = [['', 3], ['north', 4], ['south', 4], ['west', 4], ['east', 4]], WAY = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };

const num = (v, d = 0) => Number.isFinite(v) ? v : d, int = (v, a, b, d = a) => Number.isInteger(v) ? clamp(v, a, b) : d, r2 = v => Math.round(v * 100) / 100;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- Looks ----------
const C = new THREE.Color(), hex = h => C.setHex(h).toArray(), WHITE = hex(0xe6dfd2);
const COATS = [[0x6a3d24, 0x1c1410], [0x2b2320, 0x15100e], [0xb4aea4, 0x6c6862], [0x85502f, 0x7c4628], [0xc79a5c, 0x2a1d15], [0xd2a765, 0xe8dcc2], [0x4a2a1a, 0x18110d]].map(p => p.map(hex));
const dyed = {}, MEAN = { hair: 0.25, leather: [0.135, 0.064, 0.028] };
/** A model with colours laid into its dyeable parts. pick(slot, x, y, z) gives the colour, or null to leave it. */
export function dye(name, key, mean, pick, fur) {
  const k = name + '|' + key; if (dyed[k]) return dyed[k]; const g = geo(name); if (!g) return null; const S = g.userData.slot, A = g.attributes.color.array, P = g.attributes.position, out = new Uint8Array(A), m = Array.isArray(mean) ? mean : [mean, mean, mean];
  if (S) for (let i = 0; i < P.count; i++) { const q = S[i] ? pick(S[i], P.getX(i), P.getY(i), P.getZ(i)) : null; if (q) for (let j = 0; j < 3; j++) { const v = A[i * 3 + j] / 255; out[i * 3 + j] = Math.sqrt(Math.min(1, v * v * q[j] / m[j])) * 255; } }
  const r = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'aLay', 'uv']) r.setAttribute(a, g.attributes[a]);
  if (fur && S) { const U = g.attributes.uv, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const h = S[i] === 3; uv[i * 2] = h ? U.getY(i) * 2.6 : U.getX(i); uv[i * 2 + 1] = h ? U.getX(i) * 2.6 : U.getY(i); } r.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); } // short hair, lying along the body and down the legs
  r.setAttribute('color', new THREE.BufferAttribute(out, 3, true)); r.setIndex(g.index); r.boundingSphere = g.boundingSphere; return dyed[k] = r;
}
const sock = (c, part, m) => c === 3 || c === 0 && part === 'hind_lo' || c === 5;
const horseGeo = (part, c) => dye('horse_' + part, c, MEAN.hair, (s, x, y, z) => s === 6 ? COATS[c][1] : s === 3 ? part.endsWith('_lo') ? (sock(c, part) && y < -0.24 ? WHITE : y < -0.1 && (c === 0 || c === 4) ? COATS[c][1] : COATS[c][0]) : part === 'neck' && (c === 3 || c === 0 || c === 6) && Math.abs(x) < 0.035 && z > 0.62 ? WHITE : COATS[c][0] : null, 1);
const PLAIN = { body: [0.6, 0.7, 1.7, 1.15, 0], neck: [0.25, 0.7, 0.8, 0.3, 0.35], tail: [0.1, 0.8, 0.1, -0.4, -0.05], fore_up: [0.16, 0.5, 0.2, -0.24, 0], fore_lo: [0.1, 0.5, 0.12, -0.26, 0], hind_up: [0.2, 0.55, 0.26, -0.26, 0], hind_lo: [0.1, 0.55, 0.12, -0.28, 0] }, plainMats = [];
const plainOf = c => plainMats[c] ||= new THREE.MeshStandardMaterial({ color: [0x7a4021, 0x2b2320, 0xb4aea4, 0x94502a, 0xc79a5c, 0xd2a765, 0x4a2a1a][c] ?? 0x5a3a22 });
const plainGeo = part => { const b = PLAIN[part] || [0.5, 0.1, 0.5, 1.5, 0], g = new THREE.BoxGeometry(b[0], b[1], b[2]); g.translate(0, b[3], b[4]); return g; };

/**
 * q: scene, camera, solid (fixed things to walk round), hero(), friend() (the other player's drawn body, or null), heroes(), guest(), away(h), under(h), sea(), trip(), off() true during a versus match,
 * matchEra() the lower age of the two sides, still() true while a match waits, race(), era() 1 to 3 in the stone ages then 4 up, keys, mouse, stick, playing(), units(), builds(), done(b), lvOf(b), U, res, canPay, pay, costText, gift,
 * ground(x, z), collide(p, r), barred(p, x, z), toolOf(h), hurt, mark, snd, sfx, puff, flame, dust, say, tell, note, lookScore, trees(x, z, r), openMenu, closeMenu, menu(), run, better(b), raze(b), room(), ready(), hard(), time(), hall()
 */
export function mounts(q) {
  const blank = () => ({ v: 1, ids: 0, herds: [], horses: [], fav: ['', ''], bt: {} }), calm = matchMedia('(prefers-reduced-motion:reduce)');
  let S = blank(), ride = [null, null], J = [0, 0], T = 0, L = null, wasOff = false, sent = new Map(), sentSlow = '', beat = 0, slowT = 0, MH = [null, null], cool = 0, struck = new WeakMap();
  const V = [0, 0].map(() => ({ x: 0, z: 0, v: 0, yaw: 0, hit: 0 })), F = { x: 0, y: 0, z: 0, yaw: 0, sp: 0, ph: 0, on: 0, rear: 0 };
  const P = () => q.hero(), meI = () => q.guest() ? 1 : 0, idx = h => h === P() ? meI() : 1 - meI(), off = () => !!q.off(), ask = (w, ...a) => q.run('mount', w, ...a);
  const byId = id => typeof id !== 'number' ? undefined : id < 0 ? MH[-id - 1] || undefined : S.horses.find(a => a.id === id), riderOf = a => ride[0]?.k === 'h' && ride[0].id === a.id ? 0 : ride[1]?.k === 'h' && ride[1].id === a.id ? 1 : -1;
  const era = () => off() ? q.matchEra() : q.era(), canRide = () => era() >= 2, mine = () => S.horses.filter(a => a.o), nameOf = a => a.id < 0 ? 'your horse' : NAMES[a.n], topOf = a => (a.id < 0 ? 12.5 : 11.4 + 2.4 * a.sw) * (a.tk & 1 || a.id < 0 ? 1 : 0.86) * (a.tk & 4 ? 0.94 : 1);
  const snd = (n, at) => { try { q.snd(n, at); } catch { } }, wild = () => S.horses.filter(a => !a.o);

  // ---- Stables, found by where they stand
  const keyOf = b => `${Math.round(b.x)},${Math.round(b.z)}`, stables = () => q.builds().filter(b => b.kind === 'stable' && !b.team && q.done(b)), byKey = k => stables().find(b => keyOf(b) === k), inside = k => S.horses.filter(a => a.o && a.k === k);
  const beds = b => q.lvOf(b).beds, roomAt = () => stables().find(b => inside(keyOf(b)).length < beds(b)), space = () => stables().reduce((n, b) => n + beds(b), 0) + 1;
  const SLOT = [[-2.9, -0.7], [0.97, -0.7], [-0.97, -0.7], [2.9, -0.7], [-1.9, 4.6], [1.9, 4.6]];
  const stall = (b, i) => { const [x, z] = SLOT[i % 6], c = Math.cos(b.rot), s = Math.sin(b.rot); return { x: b.x + x * c + z * s, z: b.z - x * s + z * c, yaw: b.rot }; };

  // ---- Where they live
  const dry = (x, z) => heightAt(x, z) > 0.55 && slopeAt(x, z) < 0.62;
  function pasture(i) {
    const reg = HERD[i][0]; for (let n = 0; n < 500; n++) {
      if (!reg) { const t = rand(6.28), d = rand(95, 190), x = Math.sin(t) * d, z = Math.cos(t) * d; if ((n < 250 && x > riverX(z) - 16) || !open(x, z, 9) || slopeAt(x, z) > 0.34 || !dry(x, z) || (z < -60 && Math.abs(x) < 105) || q.trees(x, z, 12) > n / 60) continue; return [Math.round(x), Math.round(z)]; }
      const [a, b] = WAY[reg], d = rand(520, 860), s = rand(-0.5, 0.5) * d, x = a * d + b * s, z = b * d + a * s; if (regionAt(x, z) !== reg || !dry(x, z) || slopeAt(x, z) > 0.36 || !dry(x + 14, z) || !dry(x - 14, z) || !dry(x, z + 14) || !dry(x, z - 14)) continue; return [Math.round(x), Math.round(z)];
    } return reg ? [WAY[reg][0] * 640, WAY[reg][1] * 640] : [-110, 60];
  }
  function add(o) { const a = { id: ++S.ids, c: 0, n: (rand(NAMES.length)) | 0, x: 0, z: 0, yaw: rand(6.28), hp: HP, o: 0, h: 0, k: '', m: 0, w: 0, sw: rand(0.7), br: rand(0.7), he: rand(0.7), age: 1, fed: 0, tk: 0, ...o, y: 0, ph: rand(6), sp: 0, amp: 0, gz: 0, eat: 0, t: rand(4), wary: 0, flee: 0, cd: 0, rear: 0 }; a.sw = r2(a.sw); a.br = r2(a.br); a.he = r2(a.he); a.y = heightAt(a.x, a.z); S.horses.push(a); return a; }
  const maxOf = a => a.id < 0 ? HP : Math.round((HP + 60 * a.he) * (0.4 + 0.6 * a.age));
  const newWild = i => { const [x, z] = S.herds[i], c = [[0, 3], [2, 1], [5, 4], [3, 6], [0, 2]][i]; const a = add({ x: x + rand(-8, 8), z: z + rand(-8, 8), h: i, c: c[(rand(2)) | 0] }); a.hp = maxOf(a); return a; };
  /** The far herds are only laid out where the land is open to walk to. */
  function sow() { S.herds = HERD.map((_, i) => pasture(i)); for (let i = 0; i < HERD.length; i++) for (let n = wild().filter(a => a.h === i).length; n < HERD[i][1]; n++) newWild(i); }

  // ---- Walking about, host only
  const turn = (a, yaw, dt, rate = 3) => { a.yaw += clamp(wrap(yaw - a.yaw), -rate * dt, rate * dt); };
  /** Walks toward a point, round whatever is in the way. True on arrival. */
  function walk(a, x, z, sp, dt, stop = 0.5) {
    const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < stop) { a.sp = 0; return true; } a.side = Math.max(0, (a.side || 0) - dt); const want = Math.atan2(dx, dz) + (a.side > 0 ? a.way * 1.25 : 0); turn(a, want, dt, sp > 4 ? 4.5 : 2.4);
    a.sp = lerp(a.sp, Math.min(sp, d * 2 + 0.4) * (Math.abs(wrap(want - a.yaw)) > 1.2 ? 0.3 : 1), Math.min(1, dt * 5)); const px = a.x, pz = a.z; a.x += Math.sin(a.yaw) * a.sp * dt; a.z += Math.cos(a.yaw) * a.sp * dt; q.collide(a, 0.55);
    if (!a.o && heightAt(a.x, a.z) < 0.3 && heightAt(px, pz) >= 0.3) { a.x = px; a.z = pz; a.side = 1; a.way ||= 1; return false; }
    if (Math.hypot(a.x - px, a.z - pz) < a.sp * dt * 0.45) { a.jam = (a.jam || 0) + dt; if (a.jam > 0.4) { a.jam = 0; a.way = rand() < 0.5 ? 1 : -1; a.side = 0.9; } } return false;
  }
  function graze(a, dt, x, z, r) { a.t -= dt; if (a.to) { if (walk(a, a.to[0], a.to[1], WALK * 0.6, dt) || a.t < -14) { a.to = null; a.t = rand(8, 20); a.eat = rand() < 0.8 ? 1 : 0; } } else { a.sp = 0; if (a.t < 0) { a.to = [x + rand(-r, r), z + rand(-r, r)]; a.t = 0; a.eat = 0; } } }
  const spook = (a, from) => { for (const o of S.horses) if (!o.o && o.h === a.h && riderOf(o) < 0 && !o.test) { o.flee = rand(3.5, 5.5); o.wary = 0.6; o.yawTo = Math.atan2(o.x - from.x, o.z - from.z) + rand(-0.4, 0.4); o.eat = 0; } snd('horse', a); };
  function roam(a, dt, H) {
    if (a.test) { a.test.t += dt; a.sp = 0; if (a.test.t > 20) a.test = null; return; } if (a.flee > 0) { a.flee -= dt; if (walk(a, a.x + Math.sin(a.yawTo) * 9, a.z + Math.cos(a.yawTo) * 9, 9.5, dt)) a.yawTo += 1.5; return; } const h0 = S.herds[a.h] || [a.x, a.z];
    let close = null, cd = 24; H.forEach(h => { const d = dist(a, h); if (d < cd && h.hp > 0) { cd = d; close = h; } }); a.wary = Math.max(0, a.wary - dt * 0.09);
    if (close) { const v = V[idx(close)].v; a.wary += dt * (v > 5.4 ? 0.9 : cd < 9 && v > 3 ? 0.35 : cd < 5 && v > 0.8 && !a.fed ? 0.1 : v < 0.4 ? -0.12 : 0); if (a.wary > 1) return spook(a, close); if (cd < 9) { a.eat = 0; a.sp = 0; a.to = null; turn(a, Math.atan2(close.x - a.x, close.z - a.z), dt, 1.1); return; } }
    graze(a, dt, h0[0], h0[1], 13);
  }
  /** One of your own, with nobody on its back. */
  function own(a, i, dt, H) {
    if (a.age < 1) { a.age = Math.min(1, a.age + dt / GROW); } const b = a.k && byKey(a.k); if (a.k && !b) { a.k = ''; a.m = 0; }
    if (a.m === 1 && b) { const n = inside(a.k).indexOf(a), s = stall(b, n); a.sp = 0; a.x = s.x; a.z = s.z; a.yaw = s.yaw; a.hp = Math.min(maxOf(a), a.hp + dt * q.lvOf(b).heal); return; } a.hp = Math.min(maxOf(a), a.hp + dt * 0.25);
    if (a.m === 2) { a.sp = 0; a.eat = 0; return; }
    if (a.m === 3) { const w = H[a.w]; a.t += dt; if (!w || a.t > 60) { a.m = 0; return stay(a); } const d = dist(a, w); const late = a.t > (off() ? 5 : 22); if (d > 70 || late) { const t = w.yaw + rand(-0.6, 0.6); for (const r of late ? [4, 6] : [46, 34, 24, 12]) { const x = w.x + Math.sin(t) * r, z = w.z + Math.cos(t) * r; if (dry(x, z)) { a.x = x; a.z = z; a.t = off() ? 0 : Math.min(a.t, 12); break; } } } if (walk(a, w.x, w.z, d > 9 ? 11 : 4, dt, 2.6)) { turn(a, w.yaw + Math.PI, dt, 2); if (!a.told) { a.told = 1; a.m = 0; stay(a); snd('horse', a); } } return; }
    if (a.m === 4) { const to = b || q.hall() || { x: 0, z: 0 }, seen = H.some(h => dist(h, a) < 60), [gx, gz] = b ? [b.x + Math.sin(b.rot) * 6, b.z + Math.cos(b.rot) * 6] : [to.x + 12, to.z + 10]; if (!seen || walk(a, gx, gz, 7, dt, 3)) { a.x = gx; a.z = gz; a.m = b ? 1 : 0; stay(a); } return; }
    for (const h of H) if (dist(h, a) < 5) { a.eat = 0; a.sp = 0; a.t = Math.max(a.t, 1); turn(a, Math.atan2(h.x - a.x, h.z - a.z), dt, 0.8); return; } graze(a, dt, a.ox ?? a.x, a.oz ?? a.z, 5);
  }
  const stay = a => { a.ox = a.x; a.oz = a.z; a.to = null; a.t = rand(3, 8); };

  // ---- Getting on and off, host only
  const legal = h => h.hp > 0 && !q.trip() && !q.away(h) && !q.under(h);
  function seat(i, r) { ride[i] = r; J[i] = 0; V[i].hit = 0; }
  function letGo(i, why) {
    const r = ride[i]; if (!r) return; ride[i] = null; const h = q.heroes()[i === 0 ? 0 : 1]; if (r.k === 'h') { const a = byId(r.id); if (a) { a.test = null; a.sp = 0; if (a.o) { a.m = 0; stay(a); if (a.hp <= 0) rest(a); } } } else D.letGo(i, r, why); if (why && h) q.tell(h, why);
  }
  /** Hurt, not lost: it goes home and gets its strength back. */
  function rest(a) { a.hp = 1; a.hurt = 1; if (a.id < 0) { a.gone = 1; return; } const b = a.k ? byKey(a.k) : roomAt(); a.k = b ? keyOf(b) : ''; a.m = 4; a.t = 0; a.rear = 0.8; }
  function check(H) {
    for (const i of [0, 1]) { const r = ride[i], h = H[i]; if (!r) continue; if (!h) { letGo(i); continue; } const a = r.k === 'h' ? byId(r.id) : D.of(r); if (!a || a.gone) { letGo(i); continue; } if (!legal(h)) { letGo(i); continue; } const far = Math.hypot(h.x - a.x, h.z - a.z); if (far > (r.k === 'h' ? 26 : 70) || (off() && q.still())) { letGo(i); continue; } a.x = h.x; a.z = h.z; if (r.k === 'h') { a.sp = V[i].v; a.yaw = V[i].yaw; } }
  }

  // ---- Fighting from the saddle, host only
  const lance = h => q.toolOf(h) === 'lance';
  function charge(i, h, dt) {
    const r = ride[i], v = V[i]; v.hit = Math.max(0, v.hit - dt); if (r?.k !== 'h' || !lance(h) || v.v < 7.5 || v.hit > 0) return; const a = byId(r.id), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), team = h.team || 0, ahead = u => { const dx = u.x - h.x, dz = u.z - h.z, f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); return f > -0.3 && f < 4 && s < 1.5; };
    const list = q.units().filter(u => u.team !== team && !u.dead && u.hp > 0 && !u.calm && !u.safe && u.kind !== 'kid' && ahead(u)); for (const u of list) if (PIKES.includes(u.kind) && !(u.jolt > 0.05) && Math.cos((u.face ?? u.yaw) - Math.atan2(h.x - u.x, h.z - u.z)) > 0.45) { J[i]++; v.v = 0; v.hit = 1.6; if (a) { a.hp -= 45; a.rear = 0.9; } u.swing = 1; snd('clang', h); snd('horse', h); q.hurt(h, 12, u, 'hit'); q.tell(h, 'Their spears stop the charge. Come at them from the side'); if (a && a.hp <= 0) fell(i, h); return; }
    let n = 0; const dmg = (era() < 4 ? 26 : 40) + v.v * (era() < 4 ? 4 : 5.5) * (a?.tk & 1 || a?.id < 0 ? 1 : 0.7); for (const u of list) { if (struck.get(u) > T) continue; struck.set(u, T + 1.5); q.hurt(u, u.mach ? 20 : dmg, h, 'hit', { heavy: 1 }); u.jolt = 0.35; u.cd = Math.max(u.cd || 0, 0.9); u.wind = 0; n++; if (n > 2) break; }
    if (off()) { const o = q.heroes().find(o => o !== h); if (o && o.hp > 0 && ahead(o) && Math.abs((o.y || 0) - (h.y || 0)) < 2.4 && !(struck.get(o) > T)) { struck.set(o, T + 2.5); q.hurt(o, 35, h, 'hit', { heavy: 1 }); n++; } } if (n) { v.hit = 0.25; q.mark(h); }
  }
  function fell(i, h) { const a = byId(ride[i]?.id); if (!a) return; a.hp = 0; snd('horse', h); letGo(i, a.id < 0 ? 'Your horse is done for this match' : `${NAMES[a.n]} is hurt and goes home to rest`); if (a.id < 0) a.gone = 1; }
  /** What is left of a blow for the rider: the horse takes a share. */
  function share(h, dmg) { const i = idx(h), r = ride[i]; if (!r || !(dmg > 0)) return dmg; if (r.k !== 'h') return D.share(r, h, dmg); const a = byId(r.id); if (!a || a.test) return dmg; a.hp -= dmg * 0.35 * (a.tk & 4 ? 0.45 : 1); if (a.hp <= 0) fell(i, h); return dmg * 0.65; }

  function sim(dt) {
    if (!off() && !S.herds.length) sow(); const H = q.heroes(); H.forEach((h, i) => { const v = V[i], d = Math.hypot(h.x - v.x, h.z - v.z), raw = d > 14 ? 0 : d / Math.max(dt, 0.001); v.v = lerp(v.v, raw, Math.min(1, dt * 6)); if (d > 0.01 && d < 14) { v.dx = lerp(v.dx || 0, (h.x - v.x) / dt, Math.min(1, dt * 8)); v.dz = lerp(v.dz || 0, (h.z - v.z) / dt, Math.min(1, dt * 8)); } if (i === meI() && L) v.yaw = L.yaw; else if (v.v > 0.8) v.yaw = Math.atan2(v.dx || 0, v.dz || 0); v.x = h.x; v.z = h.z; });
    check(H); H.forEach((h, i) => { if (ride[i]) charge(i, h, dt); });
    if (off()) { for (const a of MH) if (a && !a.gone && riderOf(a) < 0) own(a, 0, dt, H); return; }
    S.horses.forEach((a, i) => { a.rear = Math.max(0, a.rear - dt); a.cd = Math.max(0, a.cd - dt); if (riderOf(a) >= 0) { if (a.test) a.test.t += dt; return; } if (a.o) return own(a, i, dt, H); const [x, z] = S.herds[a.h] || [a.x, a.z]; if (H.some(h => Math.abs(h.x - x) < 260 && Math.abs(h.z - z) < 260)) roam(a, dt, H); else a.sp = 0; });
    slowT -= dt; if (slowT > 0) return; slowT = 1;
    for (const b of stables()) { const k = keyOf(b), t = S.bt[k], L1 = q.lvOf(b); if (!t || !t[0]) continue; if (!L1.foal) { delete S.bt[k]; continue; } const p = inside(k).filter(a => a.m === 1 && a.age >= 1 && a.hp > 60); if (p.length < 2) continue; t[1] += 1 / L1.foal; if (t[1] >= 1) { delete S.bt[k]; const [m, f] = p.sort((x, y) => y.sw + y.br + y.he - x.sw - x.br - x.he), g = s => clamp(Math.max(m[s], f[s]) * 0.75 + Math.min(m[s], f[s]) * 0.25 + rand(-0.05, 0.22), 0, 1); const full = inside(k).length >= beds(b), a = add({ x: b.x, z: b.z, o: 1, age: 0, c: rand() < 0.5 ? m.c : f.c, sw: g('sw'), br: g('br'), he: g('he'), k: full ? '' : k, m: full ? 0 : 1 }); if (full) { const s = stall(b, 4); a.x = s.x; a.z = s.z + 3; stay(a); } a.hp = maxOf(a); q.say(`A foal is born in the stable. Its name is ${NAMES[a.n]}`); snd('done', b); } }
    if (T > S.next) { S.next = T + 240; for (let i = 0; i < S.herds.length; i++) if (wild().filter(a => a.h === i).length < HERD[i][1] && S.horses.length < MOST && !H.some(h => Math.hypot(h.x - S.herds[i][0], h.z - S.herds[i][1]) < 90)) { newWild(i); break; } }
  }

  // ---- What players may ask for. Everything is checked here, on the host
  const nearTo = (h, a, d = 5) => a && dist(h, a) < d, tacked = (a, n) => !!(a.tk & 1 << n);
  const DO = {
    feed(h, id) { const a = byId(id); if (off() || !a || a.o || !nearTo(h, a) || a.flee > 0 || a.test) return; if (!canRide()) return q.tell(h, 'Nobody here knows how to befriend a horse yet. That comes in the next age'); if (a.fed >= 3) return; if (a.cd > 0) return q.tell(h, 'Let it finish eating. Stand still'); if (!q.canPay({ food: OAT })) return q.tell(h, `It would like ${OAT} food`); q.pay({ food: OAT }); a.fed++; a.cd = 5; a.wary = 0; a.eat = 1; a.t = 5; snd('pick', a); q.tell(h, a.fed < 3 ? `It eats from your hand. ${3 - a.fed} more, slowly` : 'It lets you touch its neck. You could try its back'); },
    try(h, id) { const a = byId(id), i = idx(h); if (off() || !a || a.o || a.fed < 3 || !canRide() || ride[i] || a.test || riderOf(a) >= 0 || !nearTo(h, a) || !legal(h)) return; if (mine().length >= space()) return q.tell(h, stables().length ? 'Every bed is taken. Make the stable bigger first' : 'Build a stable first. You can keep only one horse without it'); a.test = { t: 0 }; a.sp = 0; a.flee = 0; a.eat = 0; seat(i, { k: 'h', id: a.id }); snd('horse', a); },
    held(h) { const i = idx(h), a = byId(ride[i]?.id); if (!a?.test || ride[i].k !== 'h' || a.test.t < HOLD - 1.5) return; a.test = null; a.o = 1; a.fed = 0; a.hp = maxOf(a); S.fav[i] = a.id; snd('done', h); q.say(`${NAMES[a.n]} trusts you now`); },
    thrown(h) { const i = idx(h), a = byId(ride[i]?.id); if (!a?.test || ride[i].k !== 'h') return; a.fed = 2; a.cd = 4; letGo(i, 'It shakes you off, gently enough. Feed it once more and try again'); a.flee = 1.6; a.yawTo = a.yaw; },
    up(h, id) {
      const i = idx(h), a = byId(id); if (ride[i] || !a || (a.id < 0 ? a.id !== -1 - i || !off() : off() || !a.o) || riderOf(a) >= 0 || !nearTo(h, a, 6) || !legal(h) || a.gone) return; if (!canRide()) return q.tell(h, 'Not yet. Your people have to learn to ride first'); if (a.age < 1) return q.tell(h, 'It is too young to carry you'); if (a.id > 0 && a.hp < maxOf(a) * 0.35) return q.tell(h, 'It is still hurt. Let it rest');
      a.m = 0; a.to = null; a.eat = 0; if (a.id > 0) S.fav[i] = a.id; if (a.id > 0 && a.k) { const b = byKey(a.k); if (b && dist(a, b) < 9) { const s = stall(b, 4); a.x = b.x + Math.sin(b.rot) * 6; a.z = b.z + Math.cos(b.rot) * 6; h.x = a.x; h.z = a.z; } } seat(i, { k: 'h', id: a.id, at: [r2(a.x), r2(a.z)] }); snd('horse', h);
    },
    down(h) { const i = idx(h), r = ride[i]; if (!r) return; if (r.k === 'h' && byId(r.id)?.test) return DO.thrown(h); letGo(i); },
    call(h) {
      const i = idx(h); if (ride[i] || !legal(h)) return; snd('whistle', h);
      if (off()) { if (!canRide()) return q.tell(h, 'No horses in this match. One side has not learned to ride'); let a = MH[i]; if (a?.gone) return q.tell(h, 'Your horse is done for this match'); if (!a) { const t = h.yaw; let x = h.x + Math.sin(t) * 9, z = h.z + Math.cos(t) * 9; if (!(heightAt(x, z) > 0.3)) { x = h.x + 1.5; z = h.z; } a = MH[i] = { id: -1 - i, c: i ? 3 : 0, n: 0, x, z, y: heightAt(x, z), yaw: h.yaw + Math.PI, hp: HP, o: 1, k: '', age: 1, tk: 1, sw: 0.5, br: 0.5, he: 0, ph: 0, sp: 0, amp: 0, gz: 0, eat: 0, t: 0, rear: 0, cd: 0, fed: 0, wary: 0, flee: 0 }; } a.m = 3; a.w = i; a.t = 0; a.told = 0; return; }
      if (S.fav[i] === 'd' && D.call(h, i)) return; const L1 = mine().filter(a => a.age >= 1 && riderOf(a) < 0 && a.hp >= maxOf(a) * 0.35); if (!L1.length) return D.call(h, i) || q.tell(h, mine().length ? 'No horse can come just now' : canRide() ? 'No horse of yours hears you. Wild ones graze in the open grass' : 'Nobody comes');
      const a = L1.find(a => a.id === S.fav[i]) || L1.sort((x, y) => dist(x, h) - dist(y, h))[0]; a.m = 3; a.w = i; a.t = 0; a.told = 0; a.k = ''; q.tell(h, `${NAMES[a.n]} hears you`);
    },
    tie(h, id) { const a = byId(id); if (off() || !a?.o || riderOf(a) >= 0 || !nearTo(h, a, 7)) return; if (a.m === 2) { a.m = 0; stay(a); return; } const p = q.builds().find(b => b.kind === 'hitch' && !b.team && q.done(b) && dist(b, a) < 9); a.k = ''; if (p) { const t = Math.atan2(a.x - p.x, a.z - p.z); a.x = p.x + Math.sin(t) * 1.7; a.z = p.z + Math.cos(t) * 1.7; a.yaw = t + Math.PI; a.m = 2; q.tell(h, 'Tied to the post. It waits here'); } else { a.m = 2; q.tell(h, 'It stands and waits'); } },
    home(h, id) { const a = byId(id); if (off() || !a?.o || riderOf(a) >= 0) return; const b = a.k && byKey(a.k) || roomAt(); if (!b) return q.tell(h, stables().length ? 'The stable is full' : 'Build a stable first'); a.k = keyOf(b); a.m = 4; a.t = 0; },
    tack(h, id, n) { const a = byId(id), t = Number.isInteger(n) ? TACK[n] : null; if (off() || !a?.o || !t || tacked(a, n) || a.age < 1) return; if (era() < t[2]) return q.tell(h, `${t[0]} comes in the ${AGE[t[2]]}`); if (n && !tacked(a, 0)) return q.tell(h, 'It needs a saddle first'); if (!q.canPay(t[1])) return q.tell(h, `Needs ${q.costText(t[1]).replace(/<[^>]+>/g, ' ')}`); q.pay(t[1]); a.tk |= 1 << n; snd('build', h); q.tell(h, `${NAMES[a.n]} wears a new ${t[0].toLowerCase()}`.replace('new saddlebags', 'pair of saddlebags').replace('wears a new horse armour', 'wears armour')); },
    name(h, id, n) { const a = byId(id); if (off() || !a?.o || !Number.isInteger(n) || !NAMES[n]) return; a.n = n; },
    free(h, id) { const a = byId(id); if (off() || !a?.o || riderOf(a) >= 0) return; a.o = 0; a.k = ''; a.m = 0; a.tk = 0; a.fed = 0; let b = 0, bd = 1e9; S.herds.forEach((p, i) => { const d = Math.hypot(p[0] - a.x, p[1] - a.z); if (d < bd) { bd = d; b = i; } }); a.h = b; if (a.age < 1) a.age = 1; a.flee = 4; a.yawTo = rand(6); S.fav = S.fav.map(f => f === a.id ? '' : f); q.say(`${NAMES[a.n]} runs free`); },
    buy(h, key) { const b = byKey(String(key)); if (off() || !b || dist(h, b) > 12) return; if (!canRide()) return q.tell(h, 'Not yet'); if (S.horses.length >= MOST || inside(key).length >= beds(b)) return q.tell(h, 'Every bed is taken'); if (!q.canPay(BUY)) return q.tell(h, 'You cannot pay for a horse yet'); q.pay(BUY); const a = add({ x: b.x, z: b.z, o: 1, k: key, m: 1, c: (rand(COATS.length)) | 0 }); a.hp = maxOf(a); snd('coin', h); q.say(`A trader leaves you ${NAMES[a.n]}`); },
    breed(h, key) { const b = byKey(String(key)); if (off() || !b || !q.lvOf(b).foal || dist(h, b) > 12) return; if (S.bt[key]?.[0]) { S.bt[key][0] = 0; return; } if (S.bt[key]) { S.bt[key][0] = 1; return; } if (inside(key).filter(a => a.age >= 1).length < 2) return q.tell(h, 'It takes two grown horses resting here'); if (!q.canPay({ food: 40 })) return q.tell(h, 'It takes 40 food'); q.pay({ food: 40 }); S.bt[key] = [1, 0]; },
  };
  function cmd(h, what, ...a) { if (typeof what !== 'string' || !(h?.hp > 0)) return; if (Object.prototype.hasOwnProperty.call(DO, what)) DO[what](h, ...a); else if (!off()) D.cmd(h, what, ...a); }
  /** Host: somebody has fallen in a fight. Now and then a saddled horse is left standing. */
  function fallen(u) { if (off() || !u.team || u.mach || u.den || q.U[u.kind]?.beast || !canRide() || era() < 5 || q.away(u) || rand() > 0.03 || S.horses.length >= MOST) return; add({ x: u.x + 2, z: u.z + 1, h: 0, c: (rand(COATS.length)) | 0, fed: 2, tk: 1 }); q.say('A horse with an empty saddle is standing nearby'); }

  // ---- Riding, on the computer of whoever rides
  let bar = null; const el = () => { if (!bar) { bar = {}; const mk = (id, t, c, h) => { const d = document.createElement('div'); d.id = id; d.title = t; d.style.height = h; d.hidden = true; const i = document.createElement('i'); i.style.background = c; d.append(i); document.querySelector('#bars')?.append(d); bar[id] = [d, i, -1]; }; mk('mtHp', 'Your mount', '#b5763a', '9px'); mk('mtBr', 'Its breath', '#8fb8c9', '7px'); const t = document.createElement('div'); t.id = 'mtBal'; t.hidden = true; t.style.cssText = 'position:absolute;left:50%;top:66%;transform:translateX(-50%);width:min(320px,70vw);height:16px;background:#0009;border-radius:8px'; t.innerHTML = '<b style="position:absolute;left:30%;width:40%;top:0;bottom:0;background:#8fc97a55;border-radius:6px"></b><i style="position:absolute;top:-5px;width:8px;height:26px;margin-left:-4px;background:#f3ecdd;border-radius:3px"></i>'; document.querySelector('#hud')?.append(t); bar.bal = [t, t.querySelector('i')]; } return bar; };
  const showBar = (id, on, v) => { const [d, i, was] = el()[id], n = on ? Math.round(clamp(v, 0, 1) * 100) : -1; if (n === was) return; bar[id][2] = n; d.hidden = !on; if (on) i.style.width = n + '%'; };
  function start(r) {
    const p = P(), a = r.k === 'h' ? byId(r.id) : D.of(r); if (!a) return; L = { k: r.k, id: r.id, sp: 0, yaw: a.yaw ?? 0, lean: 0, breath: 100, ph: 0, vy: 0, air: false, rear: 0, j: J[meI()], t: 0, bump: 0, step: 0, amp: 0 }; p.vx = p.vz = 0; q.closeMenu(); if (r.k === 'h') { if (r.at) { p.x = r.at[0]; p.z = r.at[1]; } else { p.x = a.x; p.z = a.z; } p.y = q.ground(p.x, p.z); if (!a.o) L.test = { m: 0, v: 0, f: rand() < 0.5 ? 1 : -1, ft: 0.6, t: 0 }; else L.yaw = a.yaw; } else D.start(L, r, a);
  }
  function stop() {
    const p = P(), was = L; L = null; p.vx = p.vz = p.vy = 0; p.v = 0; showBar('mtHp', false); showBar('mtBr', false); el().bal[0].hidden = true; if (was.k !== 'h') D.stop(was, p); if (q.under(p) || q.away(p) || q.sea() || !(p.hp > 0)) return;
    const s = was.yaw + Math.PI / 2; for (const m of [1, -1]) { const t = { x: p.x + Math.sin(s) * m * 1.05, z: p.z + Math.cos(s) * m * 1.05, isPlayer: true, team: p.team }, x = t.x, z = t.z; q.collide(t, 0.38); if (Math.hypot(t.x - x, t.z - z) < 0.4 && heightAt(t.x, t.z) > -0.6) { p.x = t.x; p.z = t.z; break; } } if (was.k === 'h' || !(p.y > q.ground(p.x, p.z) + 3)) p.y = q.ground(p.x, p.z);
  }
  /** Every frame in place of walking. True when it moved the player. */
  function move(dt, mx, mz) {
    if (!L) return false; const p = P(), k = q.keys, shift = k.ShiftLeft || k.ShiftRight || q.stick.run; L.t += dt; p.st = clamp(p.st + 17 * dt, 0, 100); p.block = false; if (L.k !== 'h') { D.move(L, p, dt, mx, mz, shift); return true; }
    const a = byId(L.id); if (!a) return true; if (L.test && a.o) { L.test = null; L.sp = 0; L.lean = 0; el().bal[0].hidden = true; } if (L.test) { balance(dt, mx, a); return true; }
    if (L.j !== J[meI()]) { if (J[meI()] > L.j) { L.sp = -1.5; L.rear = 0.9; } L.j = J[meI()]; } L.rear = Math.max(0, L.rear - dt); const wet = p.y < -0.12, top = topOf(a), gal = shift && mz < -0.1 && L.breath > (L.blown ? 25 : 1) && !wet && !(p.draw > 0.2); if (L.breath <= 1) L.blown = 1; else if (L.breath > 25) L.blown = 0; L.gal = gal;
    L.breath = clamp(L.breath + dt * (gal && L.sp > 7 ? -100 / (15 + 11 * a.br) : (L.sp < 7 ? 1 : 0.3) * (a.tk & 2 ? 13 : 8)), 0, 100); const want = L.rear > 0 ? 0 : (mz < -0.1 ? (gal ? top : TROT * clamp(-mz * 1.15, 0.35, 1)) : mz > 0.1 ? (L.sp > 0.6 ? 0 : -1.3) : 0) * (wet ? 0.45 : 1);
    const up = want > L.sp ? (L.sp > TROT - 0.5 ? 4.2 : 5) : mz > 0.1 ? 11 : mz < -0.1 ? 5 : 3.4; L.sp += clamp(want - L.sp, -up * dt, up * dt); const fast = clamp(L.sp / 13, 0, 1), rate = lerp(2.5, 1.15, fast), aim = p.draw > 0.05 || (q.mouse.r && p.slot !== 2); let w = 0;
    if (Math.abs(mx) > 0.15) { w = -mx * rate; } else if (!aim && Math.abs(L.sp) > 0.4) { const d = wrap(p.yaw + Math.PI - L.yaw); if (Math.abs(d) < 2.3 || L.sp < 7) w = clamp(d * 3.2, -rate, rate); } L.turn = lerp(L.turn || 0, w, Math.min(1, dt * 7)); L.yaw = wrap(L.yaw + L.turn * dt); if (Math.abs(mx) > 0.15 && !aim) p.yaw += L.turn * dt; L.lean = lerp(L.lean, clamp(L.turn * fast * 0.16, -0.14, 0.14), Math.min(1, dt * 5));
    const px = p.x, pz = p.z, g0 = q.ground(px, pz), vx = Math.sin(L.yaw) * L.sp, vz = Math.cos(L.yaw) * L.sp; p.vx = vx; p.vz = vz; p.x += vx * dt; p.z += vz * dt; if (Math.hypot(p.x, p.z) > 1) q.collide(p, 0.55); q.barred(p, px, pz); let g = q.ground(p.x, p.z);
    if (g < -1.15 && g < g0) { p.x = px; p.z = pz; g = g0; L.sp *= 0.5; if (!(L.told > T)) { L.told = T + 6; q.note('Too deep for a horse'); } } const went = ((p.x - px) * Math.sin(L.yaw) + (p.z - pz) * Math.cos(L.yaw)) / Math.max(dt, 0.001); if (L.sp > 1 && went < L.sp * 0.5) L.sp = Math.max(0.5, lerp(L.sp, went, Math.min(1, dt * 14))); const rise = (g - g0) / Math.max(0.02, Math.abs(L.sp) * dt); if (rise > 0.35 && !L.air) L.sp -= L.sp * Math.min(0.9, (rise - 0.35) * 1.6) * dt * 2;
    p.vy -= 19 * dt; p.y += p.vy * dt; if (p.y <= g || (p.vy <= 0 && p.y < g + 0.4 && !L.air)) { if (L.air && p.vy < -4) { q.sfx('thud'); L.dip = 0.16; } p.y = lerp(p.y, g, p.y < g ? 1 : 0.6); p.vy = 0; L.air = false; if (k.Space && L.sp > 2.5) { p.vy = 7.1; L.air = true; L.breath = Math.max(0, L.breath - 6); q.sfx('swing'); } }
    if (Math.hypot(p.x - a.x, p.z - a.z) < 26) { a.x = p.x; a.z = p.z; a.y = p.y; } const sp = Math.abs(L.sp); if (!L.air) { const st = L.ph; L.ph += dt * strideOf(sp); if (Math.floor(L.ph / Math.PI) !== Math.floor(st / Math.PI) && sp > 0.8) { q.sfx(wet ? 'splash' : 'step'); if (sp > 9 && !wet && g > 0.3) q.dust(p.x - vx * 0.08, g + 0.1, p.z - vz * 0.08); } } p.v = sp; p.bob += dt * (sp > 0.4 ? 3 : 0); L.dip = Math.max(0, (L.dip || 0) - dt * 0.6); return true;
  }
  const strideOf = v => v < 3 ? v * 2.6 : v < 7.6 ? 5.5 + v * 0.95 : 9.5 + v * 0.38;
  function balance(dt, mx, a) {
    const t = L.test; t.t += dt; t.ft -= dt; if (t.ft <= 0) { t.ft = rand(0.7, 1.4); t.f = (rand() < 0.65 ? -Math.sign(t.f || 1) : Math.sign(t.f || 1)) * rand(0.9, 1.5 + t.t * 0.08); snd('step', a); } if (t.done) return; t.v += (t.f * 0.95 + mx * 3.4 + t.m * 0.5) * dt; t.v *= 1 - Math.min(1, dt * 1.5); t.m += t.v * dt; L.yaw = wrap(L.yaw + t.f * dt * 0.8); P().yaw += t.f * dt * 0.25; L.ph += dt * 7; L.lean = t.m * 0.12; const b = el().bal; b[0].hidden = false; b[1].style.left = `${50 + clamp(t.m, -1, 1) * 48}%`;
    if (Math.abs(t.m) > 1) { t.done = 1; b[0].hidden = true; ask('thrown'); } else if (t.t > HOLD) { t.done = 1; b[0].hidden = true; ask('held'); }
  }

  // ---- Drawing: one mesh for each part and coat, however many horses
  const sets = new Map(), M = new THREE.Matrix4(), R = new THREE.Matrix4(), B0 = new THREE.Matrix4(), N0 = new THREE.Matrix4(), U0 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), V3 = new THREE.Vector3(), SC = new THREE.Vector3(), CAP = 48;
  function put(part, c, m) { const key = part + c; let s = sets.get(key); if (!s) { const hair = PLAIN[part], g = ART.ok ? hair ? horseGeo(part, c) : geo('horse_' + part) : plainGeo(part); if (!g) return; const I = new THREE.InstancedMesh(g, ART.ok ? SOLID : plainOf(hair ? c : 9), CAP); I.frustumCulled = false; I.castShadow = part !== 'tail' && part !== 'bridle'; I.receiveShadow = true; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.scene.add(I); sets.set(key, s = { I, n: 0 }); } if (s.n < CAP) s.I.setMatrixAt(s.n++, m); }
  const at = (out, base, x, y, z, rx, ry = 0, rz = 0) => { E.set(rx, ry, rz); R.makeRotationFromEuler(E).setPosition(x, y, z); return out.multiplyMatrices(base, R); };
  /** One horse. ph: stride. v: speed. */
  function horse(x, y, z, yaw, pitch, roll, ph, v, c, tk, o = {}) {
    const k = o.size || 1, rear = o.rear ? Math.sin(Math.min(1, o.rear / 0.9) * Math.PI) * 0.62 : 0, gal = clamp((v - 7) / 2.5, 0, 1), amp = clamp(v < 3 ? v * 0.13 : 0.3 + v * 0.028, 0, 0.72), up = v > 0.3 ? Math.abs(Math.sin(ph)) * lerp(0.035, 0.09, gal) * Math.min(1, v / 3) : 0;
    E.set(pitch - rear + (gal ? Math.sin(ph) * 0.055 * gal : 0), yaw, roll); B0.compose(V3.set(x, y + up * k + rear * 0.55, z), Q.setFromEuler(E), SC.setScalar(k)); put('body', c, B0); if (tk & 1) { put('saddle', '', B0); if (tk & 2) put('bags', '', B0); } if (tk & 4) put('barding', '', B0);
    const br = Math.sin(T * 1.4 + (o.i || 0)) * 0.018, gz = o.gz || 0; at(N0, B0, 0, 1.3, 0.56, gz * 1.15 + br + (v > 0.3 ? Math.sin(ph + 0.6) * lerp(0.04, 0.12, gal) : 0) + gal * 0.16 + rear * 0.3, (o.look || 0), 0); put('neck', c, N0); if (tk & 1 || o.led) put('bridle', '', N0); if (tk & 4) put('chanfron', '', N0);
    at(M, B0, 0, 1.44, -0.84, 0.12 + gal * 0.75 + (o.air ? 0.4 : 0), 0, Math.sin(T * 1.7 + (o.i || 0) * 2) * 0.12); put('tail', c, M);
    for (const m of [-1, 1]) {
      const trot = v > 3 && v < 7.6, pf = ph + (gal > 0.5 ? (m > 0 ? 0 : 0.55) : m > 0 ? 0 : Math.PI), ph2 = ph + (gal > 0.5 ? Math.PI + (m > 0 ? 0.35 : 0.8) : trot ? (m > 0 ? Math.PI : 0) : (m > 0 ? 1.57 : 4.71)), a = o.air ? -0.75 : -Math.sin(pf) * amp - rear * 0.9, b = o.air ? 0.65 : -Math.sin(ph2) * amp + rear * 0.55, fa = o.air ? 1.5 : Math.max(0, Math.cos(pf)) * amp * 1.9 + rear * 1.6, fb = o.air ? 0.35 : Math.max(0, Math.cos(ph2)) * amp * 1.1;
      at(U0, B0, m * 0.15, 0.99, 0.48, a); put('fore_up', c, U0); at(M, U0, 0, -0.47, 0.012, fa); put('fore_lo', c, M); at(U0, B0, m * 0.155, 1.08, -0.6, b - fb * 0.5); put('hind_up', c, U0); at(M, U0, 0, -0.52, -0.14, fb); put('hind_lo', c, M);
    }
  }
  const tilt = (a, x, z, yaw) => { const s = Math.sin(yaw) * 0.8, c = Math.cos(yaw) * 0.8; return Math.atan2(q.ground(x - s, z - c) - q.ground(x + s, z + c), 1.6); }, opts = {};
  function draw(dt) {
    for (const s of sets.values()) s.n = 0; const cam = q.camera, e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], seen = (x, z) => { const dx = x - cam.position.x, dz = z - cam.position.z, d = Math.hypot(dx, dz); return !(d > 190 || (d > 30 && dx * fx + dz * fz < 0)); }, me = meI(), list = off() ? MH : S.horses;
    if (!q.trip()) for (const a of list) {
      if (!a || a.gone) continue; const w = riderOf(a); if (w >= 0) { if (w === me && L?.k === 'h') { L.tl = lerp(L.tl || 0, L.air ? clamp(-P().vy * 0.05, -0.3, 0.3) : tilt(a, P().x, P().z, L.yaw), Math.min(1, dt * 8)); const k = L.test ? 1 : 0; horse(P().x, P().y - (L.dip || 0), P().z, L.yaw, L.tl + (k ? Math.sin(L.ph) * 0.1 : 0), -L.lean, L.ph, k ? 2 : Math.abs(L.sp), a.c, a.tk, Object.assign(opts, { rear: L.rear, air: L.air, gz: 0, i: a.id, led: !a.o, size: 1, look: clamp((L.turn || 0) * 0.12, -0.25, 0.25) })); a.yaw = L.yaw; } else if (w !== me && F.on) { if (seen(F.x, F.z)) horse(F.x, F.y, F.z, F.yaw, tilt(a, F.x, F.z, F.yaw), 0, F.ph, F.sp, a.c, a.tk, Object.assign(opts, { rear: a.rear || F.rear, air: F.air, gz: 0, i: a.id, led: !a.o, size: 1, look: 0 })); a.x = F.x; a.z = F.z; a.yaw = F.yaw; } continue; }
      const g = heightAt(a.x, a.z); a.y = lerp(a.y ?? g, g, Math.min(1, dt * 10)); a.ph += dt * strideOf(a.sp); a.dv = lerp(a.dv || 0, a.sp, Math.min(1, dt * 6)); a.gz = lerp(a.gz, a.eat && a.sp < 0.2 ? 1 : 0, Math.min(1, dt * 2)); if (!seen(a.x, a.z)) continue; horse(a.x, a.y, a.z, a.yaw, Math.hypot(a.x - cam.position.x, a.z - cam.position.z) < 70 && a.m !== 1 ? tilt(a, a.x, a.z, a.yaw) : 0, 0, a.ph, a.dv, a.c, a.tk, Object.assign(opts, { rear: a.rear, air: false, gz: a.gz, i: a.id, led: a.m === 2, size: a.id < 0 ? 1 : 0.58 + 0.42 * a.age, look: 0 }));
    }
    for (const u of q.units()) if (u.kind === 'rider') { if (u.dead) { if (u.dead < 5) { const d = u.dead * 9, x = u.x + Math.sin(u.yaw) * d, z = u.z + Math.cos(u.yaw) * d; horse(x, heightAt(x, z), z, u.yaw, 0, 0, u.dead * 12, 9, u.v % 7, 1, Object.assign(opts, { rear: 0, air: false, gz: 0, i: u.id, size: 1, led: 0, look: 0 })); } continue; } const v = u.going || 0; u.hv = lerp(u.hv || 0, v, Math.min(1, dt * 6)); u.hp2 = (u.hp2 || 0) + dt * strideOf(u.hv); if (seen(u.x, u.z)) { horse(u.x, u.y, u.z, u.yaw, tilt(u, u.x, u.z, u.yaw), 0, u.hp2, u.hv, u.v % 7, 1, Object.assign(opts, { rear: 0, air: false, gz: 0, i: u.id, size: 1, led: 0, look: 0 })); } sit(u.m, u.hp2, u.hv); }
    for (const s of sets.values()) { if (s.I.count !== s.n || s.n) { s.I.count = s.n; s.I.instanceMatrix.needsUpdate = true; } s.I.visible = s.n > 0; }
  }
  /** Puts a drawn person in the saddle, after their usual movement has been worked out. */
  function sit(m, ph, v, up = LIFT, wide = 0.42) { m.root.position.y += up + (v > 0.5 ? Math.abs(Math.sin(ph)) * (v > 8 ? 0.09 : 0.05) : 0); m.root.rotation.x = v > 8 ? 0.1 : 0; m.legL.rotation.set(-0.95, 0, wide); m.legR.rotation.set(-0.95, 0, -wide); if (m.kneL) { m.kneL.rotation.x = 1.1; m.kneR.rotation.x = 1.1; } }
  /** The friend's drawn body, once a frame. */
  function mate(av, dt) {
    const i = 1 - meI(), r = ride[i], a = r && (r.k === 'h' ? byId(r.id) : D.of(r)); if (!a || av.dead) { if (F.on) { av.m.legL.rotation.z = av.m.legR.rotation.z = 0; av.m.root.rotation.x = 0; } F.on = 0; return; } const first = !F.on; F.on = 1; const nx = av.x, nz = av.z, d = Math.hypot(nx - F.x, nz - F.z); if (first) { F.yaw = a.yaw ?? 0; F.y = q.friendAt().y; }
    F.sp = lerp(F.sp, first || d > 9 ? 0 : d / Math.max(dt, 0.001), Math.min(1, dt * 7)); if (F.sp > 0.8 && d > 0.004 && !first) { const t = Math.atan2(nx - F.x, nz - F.z), back = Math.abs(wrap(t - F.yaw)) > 2.6 && F.sp < 2; if (!back) F.yaw += wrap(t - F.yaw) * Math.min(1, dt * 7); } F.x = nx; F.z = nz; const A = q.friendAt(), g = q.ground(nx, nz), y = r.k === 'h' && A.y < g + 0.35 ? g : A.y; F.vy = lerp(F.vy || 0, (y - F.y) / Math.max(dt, 0.02), Math.min(1, dt * 6)); F.y = lerp(F.y, y, Math.min(1, dt * 11)); F.air = F.y > g + 0.45; F.ph += dt * strideOf(F.sp);
    av.m.root.position.set(F.x, F.y, F.z); if (r.k === 'h') { sit(av.m, F.ph, F.sp); av.m.root.rotation.y = F.yaw + clamp(wrap(av.yaw - F.yaw), -1.1, 1.1); if (q.toolOf(A) === 'lance' && av.m.armR) { av.m.armR.rotation.set(-0.55, 0, 0.1); if (av.m.elbR) av.m.elbR.rotation.x = -0.9; } } else D.mate(av, F, r, dt);
  }

  // ---- The screen
  const focusOf = () => { if (L || q.trip()) return null; const p = P(); let b = null, bs = 0.32; for (const a of off() ? [MH[meI()]] : S.horses) if (a && !a.gone && dist(a, p) < 5 && riderOf(a) < 0 && !(a.flee > 0)) { const s = q.lookScore(a.x, a.y + 1.2, a.z, 0.9); if (s.d < 5.6 && s.a < bs) { bs = s.a; b = a; } } return b || (off() ? null : D.focus()); };
  const stat = v => v > 0.75 ? 'splendid' : v > 0.5 ? 'very good' : v > 0.25 ? 'good' : 'fair';
  const sheet = a => `Speed ${stat(a.sw)}, breath ${stat(a.br)}, heart ${stat(a.he)}`, state = a => a.age < 1 ? `A foal, ${Math.round(a.age * 100)}% grown` : a.hp < maxOf(a) * 0.35 ? 'Hurt, and resting' : a.m === 1 ? 'In the stable' : a.m === 2 ? 'Waiting where you left it' : a.m === 4 ? 'On its way home' : a.m === 3 ? 'Coming to you' : 'Grazing nearby';
  function openHorse(a) {
    const id = a.id, A = () => byId(id) || a; q.openMenu({ get title() { return NAMES[A().n]; }, sub: () => `${state(A())}. Strength ${Math.round(A().hp / maxOf(A()) * 100)}%. ${sheet(A())}`, rows: () => [
      { t: 'Ride', s: A().age < 1 ? 'Too young yet' : 'Or press E beside it', off: A().age < 1 || A().hp < maxOf(A()) * 0.35, f: () => { if (dist(A(), P()) < 6) ask('up', id); else ask('call'); } },
      ...TACK.map(([n, c, e, s], i) => ({ t: tacked(A(), i) ? `${n}: worn` : n, s: q.era() < e ? `Comes in the ${AGE[e]}` : s, c: tacked(A(), i) ? '' : q.costText(c), off: tacked(A(), i) || q.era() < e || A().age < 1 || (i > 0 && !tacked(A(), 0)), no: !tacked(A(), i) && !q.canPay(c), f: () => { ask('tack', id, i); return true; } })),
      { t: A().m === 2 ? 'Let it graze' : 'Wait here', s: 'Beside a hitching post you tie it up', f: () => ask('tie', id) }, { t: 'Send it to the stable', s: 'It rests and heals there', off: A().m === 1 || !stables().length, f: () => ask('home', id) },
      { t: 'Another name', s: `Now ${NAMES[A().n]}`, f: () => { ask('name', id, (A().n + 1) % NAMES.length); return true; } }, { t: 'Set it free', s: 'It goes back to the wild herds', f: () => ask('free', id) }] }); }
  function openStable(b) {
    const k = keyOf(b); q.openMenu({ title: q.lvOf(b).name, sub: () => `${inside(k).length} of ${beds(b)} beds taken. ${mine().length} ${mine().length === 1 ? 'horse is' : 'horses are'} yours. Press X anywhere to whistle for one`, rows: () => { const bt = S.bt[k], can = canRide(), lv = q.lvOf(b); return [
      ...mine().filter(a => a.k === k || !a.k).slice(0, 7).map(a => ({ t: NAMES[a.n], s: `${state(a)}. ${sheet(a)}`, f: () => { openHorse(a); return true; } })),
      { t: 'Buy a horse', s: can ? 'A trader brings one to the door' : 'Your people do not ride yet. That comes in the next age', c: q.costText(BUY), off: !can || inside(k).length >= beds(b), no: !q.canPay(BUY), f: () => { ask('buy', k); return true; } },
      { t: bt ? bt[0] ? `A foal is on the way: ${Math.round(bt[1] * 100)}%` : 'Foal: waiting' : 'Hope for a foal', s: !lv.foal ? 'Needs a long stable' : 'Two grown horses resting here. Foals take after the better parent', c: bt ? '' : q.costText({ food: 40 }), off: !lv.foal, no: !bt && !q.canPay({ food: 40 }), f: () => { ask('breed', k); return true; } },
      ...q.train(b, 'rider'), ...q.better(b), ...q.raze(b)]; } }); return true;
  }
  function openIt(o) { if (o.dragon) return D.open(o); if (o.id < 0) return ask('up', o.id); if (o.o) return ask('up', o.id); ask(o.fed >= 3 ? 'try' : 'feed', o.id); }
  function prompt(o) { if (o.dragon) return D.prompt(o); if (o.id < 0) return '<kbd>E</kbd> Ride'; if (o.o) return `<kbd>E</kbd> ${o.age < 1 ? `${NAMES[o.n]}, a foal` : `Ride ${NAMES[o.n]}`}<br><small>X to look after it</small>`; if (!canRide()) return 'Wild horse<br><small>Nobody here has learned to ride yet</small>'; return o.fed >= 3 ? '<kbd>E</kbd> Climb on its back, gently<br><small>Keep your balance with A and D</small>' : `<kbd>E</kbd> Feed the wild horse: ${OAT} food<br><small>${o.fed ? `${3 - o.fed} more. ` : ''}Walk, do not run. Stand still when it looks up</small>`; }
  /** A key was pressed. True when it was ours. */
  function key(code) { if (code !== 'KeyX') return false; if (q.menu()) return false; if (L) { if (L.k === 'h') ask('down'); else D.down(L); return true; } if (T < cool) return true; cool = T + 0.6; const o = focusOf(); if (o?.dragon) { D.care(o); return true; } if (o && o.id < 0) { ask('up', o.id); return true; } if (o?.o) { openHorse(o); return true; } ask('call'); return true; }

  // ---- The friend's side
  const horseRow = a => [a.id, a.c, r2(a.x), r2(a.z), r2(a.yaw), (a.o ? 1 : 0) | (a.eat ? 2 : 0) | (a.flee > 0 ? 4 : 0) | (a.test ? 8 : 0) | (a.rear > 0 ? 16 : 0) | (a.gone ? 32 : 0), Math.round(a.hp), a.m, a.n, r2(a.sw), r2(a.br), r2(a.he), r2(a.age), a.fed, a.tk, a.k];
  function row(full) {
    const o = { r: ride.map(r => r ? [r.k, r.id, ...(r.at || [])] : 0), j: J.slice() }; if (full) { sent = new Map(); sentSlow = ''; o.full = 1; o.v = off() ? 1 : 0; } if (!full && beat++ % 2) return o; const list = off() ? MH.filter(Boolean) : S.horses, a = [], x = [], ids = new Set(); for (const h of list) { ids.add(h.id); const r = horseRow(h); if (riderOf(h) >= 0) { r[2] = r[3] = r[4] = 0; } const k = r.join(); if (sent.get(h.id) !== k) { sent.set(h.id, k); a.push(horseRow(h)); } } for (const id of sent.keys()) if (!ids.has(id)) { x.push(id); sent.delete(id); }
    if (a.length) o.a = a; if (x.length) o.x = x; const s = { fav: S.fav, bt: S.bt }, k = JSON.stringify(s); if (k !== sentSlow) { sentSlow = k; o.s = s; } const d = off() ? null : D.row(full); if (d) o.d = d; return o;
  }
  const mendRide = r => Array.isArray(r) && (r[0] === 'h' && Number.isInteger(r[1]) || (r[0] === 'd' || r[0] === 'g') && (r[1] === 0 || r[1] === 1)) ? { k: r[0], id: r[1], ...(Number.isFinite(r[2]) && Number.isFinite(r[3]) ? { at: [clamp(r[2], -1290, 1290), clamp(r[3], -1290, 1290)] } : {}) } : null;
  function see(m) {
    if (!m || typeof m !== 'object') return; if (m.full) { S.horses.length = 0; MH = [null, null]; } if (Array.isArray(m.x)) for (const id of m.x) { const i = S.horses.findIndex(a => a.id === id); if (i >= 0) S.horses.splice(i, 1); }
    for (const r of Array.isArray(m.a) ? m.a.slice(0, 90) : []) { if (!Array.isArray(r) || r.length < 15 || !r.slice(0, 15).every(Number.isFinite)) continue; const id = r[0] | 0, neg = id < 0 && id >= -2; let a = byId(id); const x = clamp(r[2], -1290, 1290), z = clamp(r[3], -1290, 1290); if (!a) { if (S.horses.length > 90) continue; a = add({ x, z, yaw: r[4] }); a.id = id; if (neg) { S.horses.pop(); MH[-id - 1] = a; } } if (dist(a, { x, z }) > 14) { a.x = x; a.z = z; } a.tx = x; a.tz = z; a.tyaw = r[4]; a.c = int(r[1], 0, COATS.length - 1); a.o = r[5] & 1; a.eat = r[5] & 2 ? 1 : 0; a.flee = r[5] & 4 ? 1 : 0; a.test = r[5] & 8 ? a.test || { t: 0 } : null; if (r[5] & 16 && !(a.rear > 0)) a.rear = 0.9; a.gone = r[5] & 32 ? 1 : 0; a.hp = clamp(r[6], 0, 400); a.m = int(r[7], 0, 4); a.n = int(r[8], 0, NAMES.length - 1); a.sw = clamp(r[9], 0, 1); a.br = clamp(r[10], 0, 1); a.he = clamp(r[11], 0, 1); a.age = clamp(r[12], 0, 1); a.fed = int(r[13], 0, 3); a.tk = int(r[14], 0, 7); a.k = typeof r[15] === 'string' ? r[15].slice(0, 12) : ''; }
    if (Array.isArray(m.r)) ride = [0, 1].map(i => mendRide(m.r[i])); if (Array.isArray(m.j)) J = [0, 1].map(i => int(m.j[i], 0, 1e6)); if (m.s && typeof m.s === 'object') { S.fav = mendFav(m.s.fav); S.bt = mendBt(m.s.bt); } if (m.d) D.see(m.d);
  }
  function glide(dt) { for (const a of off() ? MH : S.horses) { if (!a) continue; a.rear = Math.max(0, a.rear - dt); if (a.tx === undefined || riderOf(a) >= 0) continue; const k = Math.min(1, dt * 6), mx = (a.tx - a.x) * k, mz = (a.tz - a.z) * k; a.x += mx; a.z += mz; a.sp = lerp(a.sp, Math.min(12, Math.hypot(mx, mz) / Math.max(dt, 0.001)), Math.min(1, dt * 8)); turn(a, a.tyaw, dt, 5); } }

  // ---- Saving
  const mendFav = f => [0, 1].map(i => f?.[i] === 'd' || Number.isInteger(f?.[i]) ? f[i] : ''), okKey = k => typeof k === 'string' && /^-?\d{1,4},-?\d{1,4}$/.test(k), mendBt = o => { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 20)) if (okKey(k) && Array.isArray(o[k])) r[k] = [o[k][0] ? 1 : 0, clamp(num(o[k][1]), 0, 1)]; return r; };
  const data = () => ({ v: 1, herds: S.herds, fav: S.fav, bt: S.bt, horses: S.horses.map(a => [a.c, r2(a.x), r2(a.z), r2(a.yaw), Math.floor(a.hp), a.o, a.h, a.k, a.m === 3 ? 0 : a.m, r2(a.sw), r2(a.br), r2(a.he), r2(a.age), a.n, a.fed, a.tk, S.fav[0] === a.id ? 1 : 0, S.fav[1] === a.id ? 1 : 0]), dragon: D.data() });
  /** Anything missing or damaged is made good. A world from before horses gets its herds now. Nobody is ever loaded in the saddle. */
  function load(d) {
    S = blank(); ride = [null, null]; J = [0, 0]; MH = [null, null]; if (L) { L = null; showBar('mtHp', false); showBar('mtBr', false); el().bal[0].hidden = true; } F.on = 0; T = 0; cool = 0; struck = new WeakMap(); S.next = 240; slowT = 0; sent = new Map(); sentSlow = ''; wasOff = off(); const ok = d && typeof d === 'object' && !Array.isArray(d); D.load(ok ? d.dragon : null, q.guest() || off() || !ok); if (q.guest() || off() || !ok) return;
    if (ok && Array.isArray(d.herds) && d.herds.length === HERD.length && d.herds.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) < 1200))) S.herds = d.herds.map(p => p.slice()); S.bt = mendBt(d.bt); S.fav = mendFav(d.fav).map(f => f === 'd' ? 'd' : '');
    for (const r of Array.isArray(d.horses) ? d.horses.slice(0, MOST) : []) { if (!Array.isArray(r) || !Number.isFinite(r[1]) || !Number.isFinite(r[2]) || Math.max(Math.abs(r[1]), Math.abs(r[2])) > 1290) continue; const a = add({ c: int(r[0], 0, COATS.length - 1), x: r[1], z: r[2], yaw: num(r[3]), o: r[5] ? 1 : 0, h: int(r[6], 0, HERD.length - 1), k: okKey(r[7]) ? r[7] : '', m: int(r[8], 0, 4), sw: clamp(num(r[9], 0.3), 0, 1), br: clamp(num(r[10], 0.3), 0, 1), he: clamp(num(r[11], 0.3), 0, 1), age: clamp(num(r[12], 1), 0, 1), n: int(r[13], 0, NAMES.length - 1), fed: int(r[14], 0, 3), tk: int(r[15], 0, 7) }); a.hp = clamp(num(r[4], HP), 1, maxOf(a)); if (a.m === 3) a.m = 0; stay(a); if (r[16]) S.fav[0] = a.id; if (r[17]) S.fav[1] = a.id; }
  }

  // ---- One frame
  const D = dragons(q, { ask, idx, meI, seat, letGo, legal, ride: () => ride, byId, V, dye, era, sit, local: () => L, showBar, nudge: () => { }, favour: (i, k) => { S.fav[i] = k; }, T: () => T, friendView: () => F, calm });
  function tick(dt, live) {
    T += dt; if (wasOff !== off()) { wasOff = off(); ride = [null, null]; J = [0, 0]; MH = [null, null]; if (L) stop(); D.cut(); } if (q.guest()) glide(dt); else if (live) sim(dt); else for (const a of S.horses) a.sp = 0; if (!off()) D.tick(dt, live && !q.guest());
    const r = ride[meI()]; if (r && (!L || L.k !== r.k || L.id !== r.id)) { if (L) stop(); start(r); } else if (!r && L) stop(); const p = P();
    if (L) { const a = L.k === 'h' ? byId(L.id) : D.of(L); if (a) { showBar('mtHp', true, L.k === 'h' ? a.hp / maxOf(a) : a.hp / a.max); showBar('mtBr', !L.test, L.k === 'h' ? L.breath / 100 : D.breath(L)); } } else if (live && !q.trip() && !q.under(p) && !q.away(p)) for (const a of off() ? MH : S.horses) if (a && !a.gone && a.m !== 1) { const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz); if (d < 0.8 && d > 0.01) { p.x += dx * (0.8 - d) / d * 0.4; p.z += dz * (0.8 - d) / d * 0.4; } }
    draw(dt); if (!off()) D.draw(dt); else D.hide();
  }
  /** How high the rider's eyes are above where they would stand. */
  const lift = () => !L ? 0 : L.k !== 'h' ? D.lift(L) : LIFT - (L.dip || 0) + (L.rear > 0 ? Math.sin(L.rear / 0.9 * Math.PI) * 0.3 : 0) + (calm.matches ? 0 : L.test ? Math.sin(L.ph) * 0.07 : L.air ? 0 : Math.abs(Math.sin(L.ph)) * (Math.abs(L.sp) < 0.4 ? 0 : Math.abs(L.sp) < 7.6 ? 0.045 : 0.075));
  const on = h => ride[idx(h)]?.k === 'h';
  return {
    get S() { return S; }, get L() { return L; }, get ride() { return ride; }, get V() { return V; }, dragon: D, tick, cmd, row, see, data, load, move, lift, share, fallen, mate, key, focus: focusOf, open: openIt, prompt, openStable, sit, add, stables, byId, list: () => off() ? [] : S.horses,
    riding: () => !!L, roll: () => calm.matches || !L ? 0 : L.k === 'h' ? -L.lean * 0.5 : D.roll(L), clear: p => !!L && L.k === 'h' && L.air && p === P(), over: p => !!L && L.k !== 'h' && p === P() && D.clear(L, p),
    /** Holding the right button with the sword out lowers the lance. */
    couch: () => !!L && L.k === 'h' && !L.test && q.mouse.r && P().slot === 2, busy: () => !!L && (L.k !== 'h' ? D.busy(L) : !!L.test), reach: h => on(h) ? 0.7 : 0, blow: h => on(h) ? 1 + Math.min(0.5, V[idx(h)].v / 24) : 1, high: h => D.high(h), boss: () => off() ? null : D.boss(), strike: (me, far, dmg) => off() ? false : D.strike(me, far, dmg), arrow: (p, dmg, me) => off() ? false : D.arrow(p, dmg, me),
    hoard: (h, site) => off() ? undefined : D.hoard(h, site), safe: p => D.safe(p), marks: dot => { if (off()) return; for (const a of S.horses) if (riderOf(a) < 0 && a.m !== 1) dot(a, 3, a.o ? '#ffd9a0' : '#a87a55'); D.marks(dot); },
    /** The one playing here falls: off at once, before the screen goes dark. */
    off() { if (!L) return; stop(); if (!q.guest()) letGo(meI()); },
    hint: () => !L ? '' : L.test ? 'Keep the mark in the middle with <kbd>A</kbd> and <kbd>D</kbd>' : L.k !== 'h' ? D.hint(L) : L.t < 7 ? '<kbd>X</kbd> Get down. <kbd>Shift</kbd> Gallop. <kbd>Space</kbd> Jump<br><small>Hold the right button to lower your lance</small>' : '', brief: () => off() ? canRide() ? 'Press X to whistle for a horse' : '' : '',
  };
}
