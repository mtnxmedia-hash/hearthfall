// Life in the sea: swimming and diving, oysters, crabs and crab pots, small boats, swordfish, whales, and the work that goes with them.
// The host's game runs the animals and a friend sees them. Each player steers their own boat, and may ride in the other's.
import * as THREE from 'three';
import { heightAt, shoreX, offing, swell, smooth, clamp, lerp, rng, time } from './world.js';
import { SOLID, geo, swimmer, kelpMat } from './art.js';
import { model } from './models.js';
import * as HB from './harbor.js';
import { AIR } from './fx.js';

const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const CZ = 56, CX = shoreX(CZ), num = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d, int = (v, a, b, d) => Number.isInteger(v) ? clamp(v, a, b) : d;
/** The fishing camp on the beach, a short walk south of the pier, and where the small boats lie. */
export const CAMP = { x: CX - 12, z: CZ }, LAND = [{ x: CX + 0.5, z: CZ + 5, yaw: Math.PI / 2 }, { x: CX + 0.5, z: CZ + 10, yaw: Math.PI / 2 }];
export const BOATS = [null,
  { n: 'Dugout canoe', m: 'dugout', L: 5.2, seat: -1.35, mate: 0.75, bow: 2.3, v: 4.3, hold: 45, cost: { wood: 45 }, gain: 'Two can sit in it. A line holds a whale for 45 seconds' },
  { n: 'Plank boat', m: 'plankboat', L: 6.2, seat: -1.9, mate: 1.2, bow: 2.8, v: 5.7, hold: 100, cost: { wood: 120, gold: 20 }, gain: 'A third faster. A line holds more than twice as long' },
  { n: 'Whaleboat', m: 'whaleboat', L: 8.2, seat: -2.5, mate: 2.1, bow: 3.7, v: 7.4, hold: 1e9, cost: { wood: 240, iron: 20, gold: 60 }, gain: 'Fast enough for anything that swims. The line never tears loose' }];
export const HARPS = [null,
  { n: 'Bone harpoon', dmg: 42, cost: { wood: 20, stone: 10 }, gain: 'Press 3 on the water, hold the click, and let go to throw' },
  { n: 'Barbed harpoon', dmg: 60, cost: { wood: 30, stone: 30, iron: 8 }, gain: 'Hits almost half as hard again' },
  { n: 'Toggle harpoon', dmg: 84, cost: { wood: 40, iron: 30, gold: 40 }, gain: 'Hits twice as hard as bone' }];
export const POTS = [null,
  { n: 'Wicker pots', count: 3, hold: 4, t: 55, cost: { wood: 20 }, gain: '3 pots that hold 4 crabs each' },
  { n: 'Hazel pots', count: 5, hold: 6, t: 42, cost: { wood: 60 }, gain: '5 pots that hold 6, and they fill faster' },
  { n: 'Netted pots', count: 8, hold: 8, t: 30, cost: { wood: 110, gold: 30 }, gain: '8 pots that hold 8, and they fill fastest' }];
export const LUNGS = [null,
  { n: 'Beach diver', air: 24, sp: 1, luck: 0.1 }, { n: 'Trained diver', air: 38, sp: 1.15, luck: 0.15, cost: { food: 60 }, gain: 'Holds a breath half as long again, and swims faster' },
  { n: 'Pearl diver', air: 58, sp: 1.3, luck: 0.22, cost: { food: 140, gold: 40 }, gain: 'Nearly a minute under, and an eye for pearls' }];
export const WHALES = [
  { n: 'Grey whale', m: 'whale', s: 0.9, L: 10, R: 1.25, hp: 260, v: 6.6, give: { food: 180, gold: 40 }, tint: 0xffffff, off: [125, 190] },
  { n: 'Right whale', m: 'whale', s: 1.22, L: 13.6, R: 1.7, hp: 460, v: 7.4, give: { food: 320, gold: 90 }, tint: 0x6d7276, off: [170, 260] },
  { n: 'The Old White', m: 'cachalot', s: 1.12, L: 18, R: 2.1, hp: 880, v: 8, give: { food: 600, gold: 260 }, tint: 0xffffff, off: [220, 320] }];
const TASKS = [
  { k: 'oyster', n: 6, t: 'Breakfast from the rocks', s: 'Oysters grow on the stones just off this beach. Swim out, look down, and dive for 6', give: { food: 30, wood: 30 } },
  { k: 'crab', n: 5, t: 'Mind your fingers', s: 'Catch 5 crabs by hand in the shallows. Come at them quickly', give: { food: 30, wood: 40 } },
  { k: 'sword', n: 1, t: 'The long-nosed thief', s: 'A swordfish has been tearing the nets. Bring it in', boat: 1, harp: 1, give: { gold: 40, food: 40 } },
  { k: 'whale', w: 0, n: 1, t: 'There she blows', s: 'A grey whale is feeding in the bay. Put a harpoon in her, hold on, and tow her home', boat: 1, harp: 1, give: { gold: 60, food: 80 } },
  { k: 'pot', n: 10, t: 'Ten from the pots', s: 'Drop your pots from the boat, give them time, and haul up 10 crabs', boat: 1, pot: 1, give: { gold: 30, food: 40 } },
  { k: 'sword', n: 3, t: 'Three blades', s: 'Three swordfish are hunting the same shoal. Take them all', boat: 1, harp: 1, give: { gold: 90, food: 60 } },
  { k: 'whale', w: 1, n: 1, t: 'The black back', s: 'A right whale, further out and twice as strong. She turns on boats', boat: 2, harp: 2, give: { gold: 140, food: 140 } },
  { k: 'whale', w: 2, n: 1, t: 'The Old White', s: 'Two old harpoons stand in his back, from boats that never came home. Nobody has landed him', boat: 3, harp: 3, give: { gold: 400, food: 300 } },
];
/** The work never runs out. After the first eight, more comes along, and it pays better with time. */
export const task = i => { if (i < TASKS.length) return TASKS[i]; const q = i - TASKS.length, r = rng(i * 77 + 5), k = ['oyster', 'whale', 'sword', 'pot', 'whale'][q % 5], up = 1 + Math.min(1.5, q * 0.06), w = r() < 0.5 ? 0 : 1, n = { oyster: 8 + (r() * 6 | 0), sword: 2 + (r() * 3 | 0), pot: 10 + (r() * 8 | 0), whale: 1 }[k]; return { k, w, n, t: { oyster: 'Oysters for a feast', sword: 'Blades off the point', pot: 'The market wants crabs', whale: w ? 'Another black back' : 'Spouts in the bay' }[k], s: { oyster: `Bring up ${n} oysters`, sword: `Take ${n} swordfish`, pot: `Haul ${n} crabs in your pots`, whale: `Bring in a ${WHALES[w].n.toLowerCase()}` }[k], boat: k === 'oyster' ? 0 : k === 'whale' ? w + 1 : 1, harp: k === 'whale' ? w + 1 : k === 'sword' ? 1 : 0, pot: k === 'pot' ? 1 : 0, give: { gold: Math.round({ oyster: 35, sword: 80, pot: 40, whale: 90 + w * 70 }[k] * up), food: Math.round(60 * up) } }; };
const DID = ['oyster', 'crab', 'sword', 'whale', 'pearl'];
/** Fills in anything an older or damaged save is missing. */
export function mendSea(d) {
  const o = { boat: 0, harp: 0, pot: 0, lung: 1, pearls: 0, pots: [], beds: {}, job: 0, on: 0, got: 0, white: 0, quiet: 0, did: Object.fromEntries(DID.map(k => [k, 0])), seen: 0 }; if (!d || typeof d !== 'object') return o;
  o.boat = int(d.boat, 0, 3, 0); o.harp = int(d.harp, 0, 3, 0); o.pot = int(d.pot, 0, 3, 0); o.lung = int(d.lung, 1, 3, 1); o.pearls = int(d.pearls, 0, 9999, 0); o.job = int(d.job, 0, 99999, 0); o.on = d.on ? 1 : 0; o.got = int(d.got, 0, 99, 0); o.white = d.white ? 1 : 0; o.quiet = num(d.quiet, 0, 900, 0); o.seen = d.seen ? 1 : 0;
  for (const k of DID) o.did[k] = int(d.did?.[k], 0, 1e6, 0); if (d.beds && typeof d.beds === 'object') for (const k of Object.keys(d.beds).slice(0, 200)) { const q = d.beds[k]; if (/^\d{1,3}$/.test(k) && Array.isArray(q) && Number.isInteger(q[0]) && q[0] > 0) o.beds[k] = [Math.min(3, q[0]), num(q[1], 0, 300, 240)]; }
  o.pots = (Array.isArray(d.pots) ? d.pots : []).filter(p => Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite) && p[0] > 400 && p[0] < 1400 && Math.abs(p[1]) < 1290).slice(0, 8).map(p => [p[0], p[1], clamp(p[2], 0, 8)]); return o;
}
const REGROW = 240, wetAt = (x, z) => x > 400 && x < 1500 && offing(x, z) > 0, surf = (x, z) => swell(x, z, time.value), bedAt = (x, z) => heightAt(x, z);

/** q: what it needs from the game. See main.js. */
export function sea(q) {
  const { scene } = q; let S = mendSea(null), list = [], shots = [], nid = 1, beds = [], bedSeed = null, guide = 0, said = {}, slowT = 0, potT = 0;
  const seat = [-1, -1], hull = LAND.map(l => ({ ...l, v: 0, y: 0, rx: 0, rz: 0 })), air = { v: 24, dip: 0 }, me = () => q.guest() ? 1 : 0, off = () => q.off(), on = () => !off() && !q.trip(), hero = i => q.guest() ? (i ? q.me() : q.mate()) : q.heroes()[i];
  let low = 0, under = false, drop0 = 0, wind = 0, ask = (...a) => q.run('sea', ...a), root = null, near = false;
  const stone = () => q.stone(), price = c => { if (!c || !stone()) return c; const o = {}; for (const k in c) { const [to, n] = k === 'gold' ? ['hide', c[k] / 4] : k === 'iron' ? ['stone', c[k] * 2] : [k, c[k]]; o[to] = (o[to] || 0) + Math.ceil(n); } return o; };
  const boat = () => BOATS[S.boat], lung = () => LUNGS[S.lung], drive = i => seat[i] === i, inBoat = () => seat[me()] >= 0;
  const layBeds = () => { const s = q.seed(); if (s === bedSeed) return beds; bedSeed = s; beds = []; const r = rng(((s | 0) ^ 0x5ea1) >>> 0); const put = (z, o) => { const x = shoreX(z) + o; if (heightAt(x, z) < -2.3) beds.push({ i: beds.length, x, z, y: heightAt(x, z), rot: r() * TAU, s: 0.9 + r() * 0.4 }); }; for (const [dz, o] of [[-14, 44], [6, 52], [20, 46], [30, 62], [-26, 60], [-4, 76]]) put(CZ + dz, o + r() * 5); for (let z = -640; z < 640; z += 17) if (Math.abs(z - CZ) > 40) put(z + r() * 12, 40 + r() * 58); return beds; };
  const left = b => 3 - (S.beds[b.i]?.[0] || 0);

  // ---------- Your own body in the water ----------
  /** Moves the player when they swim or row. Returns false on land, where the ordinary walk takes over. */
  function move(dt, mx, mz) {
    const P = q.me(), k = q.keys; if (inBoat()) { row(dt, mx, mz); return true; } if (!wetAt(P.x, P.z) || q.away(P) || (q.pier() && P.y > -0.3)) { low = 0; under = false; return false; }
    const bed = bedAt(P.x, P.z), top = surf(P.x, P.z) - 1.22; if (bed > top - 0.3) { low = 0; under = false; return false; }
    if (P.y > top + 0.4) { drop0 = 1; low = 0; under = false; return false; } if (drop0) { drop0 = 0; P.vy = 0; splash(P.x, P.z, 12); }
    const l = Math.hypot(mx, mz), run = (k.ShiftLeft || k.ShiftRight || q.stick.run) && l > 0.1 && P.st > 1; P.st = clamp(P.st + (run ? -9 : 9) * dt, 0, 100); const sp = (run ? 3.9 : 2.7) * lung().sp * (P.draw ? 0.6 : 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw), f = -mz;
    if (!under && P.y < top - 0.7) under = true; if (!under && f > 0.1 && P.pitch < -0.4) { under = true; P.y = Math.min(P.y, top - 0.2); q.sfx('splash'); }
    const cp = under ? Math.cos(P.pitch) : 1, wx = (mx * c - f * s * cp) * sp, wz = (-mx * s - f * c * cp) * sp, wy = under ? Math.sin(P.pitch) * f * sp + (k.Space ? 2.4 : 0) : 0, e = Math.min(1, dt * 4.5); P.vx = lerp(P.vx || 0, wx, e); P.vz = lerp(P.vz || 0, wz, e); P.vy = lerp(P.vy || 0, wy, e);
    const px = P.x, pz = P.z; P.x += P.vx * dt; P.z += P.vz * dt; q.collide(P, 0.38); q.barred(P, px, pz); const b2 = bedAt(P.x, P.z), t2 = surf(P.x, P.z) - 1.22; if (under) { P.y = clamp(P.y + P.vy * dt, Math.min(b2 + 0.12, t2), t2); if (P.y >= t2 - 0.03 && P.vy > -0.1) { under = false; P.vy = 0; } } else P.y = lerp(P.y, t2, Math.min(1, dt * 7));
    low = smooth(0.05, 0.9, t2 - P.y); P.v = Math.hypot(P.vx, P.vy, P.vz); P.jumped = false; P.bob += P.v * dt * 0.8; if (!under && P.v > 1 && Math.floor(P.bob / Math.PI) !== P.bl) { P.bl = Math.floor(P.bob / Math.PI); q.sfx('splash'); } if (wetAt(P.x, P.z) && P.x > shoreX(P.z) + reach(P) - 1) say1('edge', 'Too far to swim. You need a boat to go further');
    return true;
  }
  const say1 = (k, t, gap = 14) => { if (q.time() < (said[k] || 0)) return; said[k] = q.time() + gap; q.note(t); };
  /** How far out from the shore a person may be. Beside a boat you may swim anywhere. */
  function reach(p) { if (off() || !p.isPlayer || p.x < 400) return 104; const i = q.heroes().indexOf(p); if (i >= 0 && seat[q.guest() ? me() : i] >= 0) return 900; return S.boat && hull.some((h, j) => (j === 0 || q.two()) && Math.hypot(h.x - p.x, h.z - p.z) < 60) ? 900 : 104; }
  function breathe(dt) {
    const P = q.me(), full = lung().air, wet = !inBoat() && wetAt(P.x, P.z) && !q.away(P) && P.y + 1.66 - low * 1.05 < surf(P.x, P.z) - 0.02; if (!wet) { if (air.dip > 3) q.sfx('gasp'); air.dip = 0; air.v = Math.min(full, air.v + dt * full * 0.45); return; }
    air.dip += dt; const was = air.v; air.v = Math.max(0, air.v - dt); if (was > full * 0.3 && air.v <= full * 0.3) q.note('You are running out of breath. Swim up'); if (Math.random() < dt * 1.1) for (let i = 0; i < 4; i++) q.spray(P.x - Math.sin(P.yaw) * 0.4 + rand(-0.1, 0.1), P.y + 0.5, P.z - Math.cos(P.yaw) * 0.4 + rand(-0.1, 0.1), { vy: rand(0.9, 1.6), vx: rand(-0.2, 0.2), vz: rand(-0.2, 0.2), l: rand(0.8, 1.6), s: rand(0.03, 0.07), e: 1.7, r: 0.8, gr: 0.95, b: 1, a: 0.8 });
    if (air.v <= 0) { air.t = (air.t || 0) + dt; if (air.t > 0.5) { air.t = 0; ask('drown'); } }
  }

  // ---------- Boats ----------
  const spot = (h, z) => ({ x: h.x + Math.sin(h.yaw) * z, z: h.z + Math.cos(h.yaw) * z });
  function row(dt, mx, mz) {
    const P = q.me(), i = seat[me()], h = hull[i], b = boat(), mine = i === me(), k = q.keys; if (!b || (!mine && seat[1 - me()] !== i)) return leave();
    if (mine) {
      const hard = (k.ShiftLeft || k.ShiftRight || q.stick.run) && mz < -0.1 && P.st > 1; P.st = clamp(P.st + (hard ? -8 : 12) * dt, 0, 100); const tow = list.some(c => c.tow === i), want = -mz * b.v * (mz > 0 ? 0.45 : hard ? 1.3 : 1) * (tow ? 0.62 : 1), line = list.find(c => c.line === i && c.st !== 'dead' && c.k === 'whale'); h.v = lerp(h.v, want, Math.min(1, dt * 0.9)); const was = h.yaw; h.yaw = wrap(h.yaw - mx * dt * (0.55 + 0.35 * Math.min(1, Math.abs(h.v) / 4)) * (line ? 0.4 : 1));
      let dx = Math.sin(h.yaw) * h.v * dt, dz = Math.cos(h.yaw) * h.v * dt; if (line) { const w = tail(line), d = Math.hypot(w.x - h.x, w.z - h.z), L = 21; if (d > L) { const p = Math.min(d - L, 10.5 * dt); dx += (w.x - h.x) / d * p; dz += (w.z - h.z) / d * p; h.yaw = wrap(h.yaw + wrap(Math.atan2(w.x - h.x, w.z - h.z) - h.yaw) * Math.min(1, dt * 1.6)); h.pull = Math.min(1, (h.pull || 0) + dt * 2); } else h.pull = Math.max(0, (h.pull || 0) - dt); } else h.pull = 0;
      const nx = h.x + dx, nz = h.z + dz, bow = { x: nx + Math.sin(h.yaw) * Math.sign(h.v || 1) * b.L * 0.42, z: nz + Math.cos(h.yaw) * Math.sign(h.v || 1) * b.L * 0.42 }, hb = heightAt(bow.x, bow.z); if (hb > -0.12 && hb > heightAt(h.x, h.z) + 0.01) h.v *= 1 - Math.min(1, dt * 9); else { h.x = clamp(nx, 400, 1262); h.z = clamp(nz, -1100, 1100); } keepOff(h); P.yaw += wrap(h.yaw - was);
    } else { if (h.was !== undefined) { const d = wrap(h.yaw - h.was); if (Math.abs(d) < 0.3) P.yaw += d; } h.was = h.yaw; P.st = Math.min(100, P.st + 14 * dt); }
    const w = spot(h, mine ? b.seat : b.mate); P.x = w.x; P.z = w.z; P.y = h.y + 0.04; P.vx = P.vz = P.vy = 0; P.v = 0; low = 0; under = false;
  }
  /** The pier and the ships beside it are solid. */
  function keepOff(h) { if (!q.pierUp()) return; const x0 = HB.HX + 8, x1 = HB.PIER.x1 + 3, z = h.z - HB.HZ, w = 9; if (h.x > x0 && h.x < x1 && Math.abs(z) < w) { if (x1 - h.x < w - Math.abs(z)) h.x = x1; else h.z = HB.HZ + (z < 0 ? -w : w); h.v *= 0.9; } }
  function board(i) { const P = q.me(), h = hull[i]; if (!S.boat || !on() || q.riding() || inBoat() || Math.hypot(h.x - P.x, h.z - P.z) > 5) return; if (i !== me() && seat[1 - me()] !== i) return q.note('That one is your friend’s. They have the oars'); seat[me()] = i; h.was = undefined; P.yaw = h.yaw + Math.PI; P.pitch = -0.05; q.sfx('build'); q.shut(); if (i === me()) say1('row', 'W and S row, A and D steer, Shift rows hard. E for what you can do', 90); }
  function leave(quiet) {
    const P = q.me(), i = seat[me()]; if (i < 0) return; const h = hull[i]; seat[me()] = -1; let best = null; for (const [a, r] of [[1.57, 1.9], [-1.57, 1.9], [0, 4.6], [1.57, 3], [-1.57, 3], [3.14, 4.4]]) { const x = h.x + Math.sin(h.yaw + a) * r, z = h.z + Math.cos(h.yaw + a) * r, y = heightAt(x, z), s = y > -1.1 ? y + 9 : 0; if (y < 3 && (!best || s > best.s)) best = { x, z, s }; }
    P.x = best.x; P.z = best.z; P.y = Math.max(heightAt(P.x, P.z), surf(P.x, P.z) - 1.22); P.vx = P.vz = P.vy = 0; if (i === me()) h.v = 0; if (!quiet) q.sfx('splash');
  }
  /** Boats lie where you leave them. One left far behind is brought back to the beach. */
  function hulls(dt) {
    for (let i = 0; i < 2; i++) {
      const h = hull[i], mine = i === me(); if (!mine && h.tx !== undefined && q.two()) { h.tx += Math.sin(h.tyaw) * h.v * dt; h.tz += Math.cos(h.tyaw) * h.v * dt; const k = Math.min(1, dt * 8); if (Math.hypot(h.tx - h.x, h.tz - h.z) > 20) { h.x = h.tx; h.z = h.tz; h.yaw = h.tyaw; } h.x += (h.tx - h.x) * k; h.z += (h.tz - h.z) * k; h.yaw = wrap(h.yaw + wrap(h.tyaw - h.yaw) * k); }
      if (mine && seat[i] !== i) { h.v = 0; const P = q.me(); if (far(h, LAND[i]) > 14 && Math.hypot(h.x - P.x, h.z - P.z) > 130 && P.x < shoreX(P.z)) { Object.assign(h, LAND[i], { v: 0 }); if (P.x > 330) q.note('Your boat is back on the beach by the fishing camp'); } }
      const f = heightAt(h.x, h.z) + 0.2, a = spot(h, 1.8), b = spot(h, -1.8), y = Math.max(f, surf(h.x, h.z) + 0.1), k = Math.min(1, dt * 5); h.y = lerp(h.y, y, k); h.rx = lerp(h.rx, -(Math.max(heightAt(a.x, a.z) + 0.2, surf(a.x, a.z)) - Math.max(heightAt(b.x, b.z) + 0.2, surf(b.x, b.z))) / 3.6 * 0.8 + (h.pull || 0) * 0.05, k); h.rz = lerp(h.rz, Math.sin(time.value * 1.1 + i) * (f > -0.3 ? 0.05 : 0.025), k);
    }
  }

  // ---------- The animals. The host's game moves them ----------
  const add = (k, x, z, o = {}) => { const c = { id: nid++, k, x, z, y: Math.min(-0.6, bedAt(x, z) + 1), yaw: rand(TAU), v: 0, st: 'swim', t: rand(4, 9), hp: 1, max: 1, line: -1, tow: -1, pins: 0, p: rand(9), w: 0, ...o }; if (k === 'whale') { const W = WHALES[c.w]; c.hp = c.max = W.hp; } if (k === 'sword') c.hp = c.max = 110; list.push(c); return c; };
  const radius = c => c.k === 'whale' ? WHALES[c.w].R : c.k === 'sword' ? 0.42 : 0.35, long = c => c.k === 'whale' ? WHALES[c.w].L : c.k === 'sword' ? 2.4 : 0.4, tail = c => ({ x: c.x - Math.sin(c.yaw) * long(c) * 0.1, z: c.z - Math.cos(c.yaw) * long(c) * 0.1 });
  const drop = c => { list = list.filter(o => o !== c); }, seas = () => q.heroes().map((h, i) => ({ h, i })).filter(o => o.h.hp > 0 && o.h.x > 360 && o.h.x < 1500 && !q.away(o.h));
  const job = () => task(S.job), whaleJob = () => S.on && job().k === 'whale' && S.got < job().n;
  function stock(H, dt) {
    const wh = list.filter(c => c.k === 'whale'); S.quiet = Math.max(0, S.quiet - dt);
    if (whaleJob() && !wh.some(c => c.w === job().w && (c.st !== 'dead' || c.tow >= 0 || c.t > 0))) { const w = job().w, W = WHALES[w]; for (const c of wh) if (c.st !== 'dead' && c.line < 0) drop(c); whaleAt(w, W.off); }
    else if (!wh.length && !S.quiet) whaleAt(S.job > 6 && Math.random() < 0.3 ? 1 : 0, [140, 230]);
    const crabs = list.filter(c => c.k === 'crab'); for (const c of crabs) if (!H.some(o => far(o.h, c) < 75)) drop(c); if (crabs.length < 8) for (const { h } of H) { const a = rand(TAU), d = rand(14, 42), x = h.x + Math.sin(a) * d, z = h.z + Math.cos(a) * d, o = x - shoreX(z), y = heightAt(x, z); if (o > -5 && o < 24 && y < 0.6) add('crab', x, z, { y, st: 'walk', yaw: rand(TAU) }); }
    const sw = list.filter(c => c.k === 'sword' && c.st !== 'dead'); for (const c of sw) if (!H.some(o => far(o.h, c) < 170)) drop(c); if (sw.length < (S.on && job().k === 'sword' ? 3 : 1)) for (const { h } of H) { const a = rand(TAU), d = rand(38, 80), x = h.x + Math.sin(a) * d, z = h.z + Math.cos(a) * d; if (x - shoreX(z) > 62 && heightAt(x, z) < -4.4) { add('sword', x, z, { y: -2.2 }); break; } }
  }
  function whaleAt(w, [a, b]) { for (let i = 0; i < 60; i++) { const z = CZ + rand(-1, 1) * (80 + b * 0.35), x = CX + rand(a, b); if (offing(x, z) > 60 && x < 1150) return add('whale', x, z, { w, y: -4, st: 'swim', t: rand(5, 14), yaw: rand(-0.6, 0.6) }); } }
  function steer(c, want, rate, dt) { c.yaw = wrap(c.yaw + clamp(wrap(want - c.yaw), -rate * dt, rate * dt)); }
  /** Keeps a big animal out of the shallows. */
  function room(c, want) { const a = { x: c.x + Math.sin(want) * 26, z: c.z + Math.cos(want) * 26 }, o = a.x - shoreX(a.z); if (o < 78) return Math.PI / 2 + clamp((c.z - CZ) * 0.002, -0.5, 0.5); if (a.x > 1190) return -Math.PI / 2; if (Math.abs(a.z) > 900) return a.z > 0 ? Math.PI : 0; return want; }
  const at3 = i => { const s = seat[i], h = s >= 0 ? hull[s] : hero(i); return { x: h.x, z: h.z, y: s >= 0 ? h.y : h.y + 0.6 }; };
  function whale(c, dt) {
    const W = WHALES[c.w], deep = -W.R * 2.6; c.t -= dt; let v = 0, y = deep; if (c.line >= 0) lineTick(c, dt);
    if (c.st === 'dead') return deadWhale(c, W, dt);
    if (c.st === 'swim') { v = 1.7; if (c.turn === undefined || Math.random() < dt * 0.12) c.turn = c.yaw + rand(-0.9, 0.9); steer(c, room(c, c.turn), 0.25, dt); if (c.t <= 0) { c.st = 'blow'; c.t = 10; } }
    else if (c.st === 'blow') { v = 0.9; y = -W.R * 0.62; steer(c, room(c, c.yaw), 0.15, dt); if (c.t <= 0) { c.st = 'sound'; c.t = 5; } }
    else if (c.st === 'sound') { v = 2.2; y = deep * 1.25; steer(c, room(c, c.yaw), 0.3, dt); if (c.t <= 0) { c.st = 'swim'; c.t = rand(20, 32); c.turn = undefined; } }
    else if (c.st === 'run') { v = W.v * (0.72 + 0.28 * c.hp / c.max); y = -W.R * 1.25; steer(c, room(c, c.turn + Math.sin(time.value * 0.5 + c.p) * 0.6), 0.55, dt); if (c.t <= 0) { c.st = 'spent'; c.t = 10; if (c.line >= 0) q.tell(hero(c.line), 'It is tiring. Close in and throw again'); } }
    else if (c.st === 'spent') { v = 0.7; y = -W.R * 0.58; steer(c, room(c, c.yaw), 0.15, dt); if (c.t <= 0) { const t = prey(c); if (t !== null && c.w > 0 && Math.random() < (c.w > 1 ? 0.65 : 0.4)) { c.st = 'ram'; c.t = 9; c.aim = t; q.snd('whale', c); q.say(`${c.w > 1 ? 'He' : 'She'} is turning on the boat. Row clear`); } else flee(c, 9); } }
    else if (c.st === 'ram') { const t = at3(c.aim), d = Math.hypot(t.x - c.x, t.z - c.z); v = 5.6; y = -W.R * 0.8; steer(c, Math.atan2(t.x - c.x, t.z - c.z), 0.6, dt); if (d < W.L * 0.42 + 1.4) { bump(c, W); } else if (c.t <= 0) flee(c, 7); }
    c.v = lerp(c.v, v, Math.min(1, dt * 0.9)); const bed = bedAt(c.x, c.z) + W.R * 1.15; c.y = lerp(c.y, Math.max(bed, y + (y > -W.R ? surf(c.x, c.z) * 0.6 : 0)), Math.min(1, dt * 0.55)); c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt;
  }
  const prey = c => { let b = null, bd = 60; for (const { i } of seas()) { const t = at3(i), d = Math.hypot(t.x - c.x, t.z - c.z); if (d < bd) { bd = d; b = i; } } return b; };
  function flee(c, t) { const p = prey(c); c.st = 'run'; c.t = t + rand(4); const a = p === null ? null : at3(p); c.turn = a ? Math.atan2(c.x - a.x, c.z - a.z) + rand(-0.5, 0.5) : c.yaw; }
  function bump(c, W) {
    const who = seat[c.aim] >= 0 ? [0, 1].filter(i => hero(i) && seat[i] === seat[c.aim]) : [c.aim]; q.snd('crash', c); splash(c.x + Math.sin(c.yaw) * W.L / 2, c.z + Math.cos(c.yaw) * W.L / 2, 26); for (const i of who) { q.harm(hero(i), (c.w > 1 ? 24 : 15) * q.tough()); if (c.w > 1 || S.boat < 2) event(i, 'tip'); else event(i, 'shove', c.yaw); } flee(c, 10);
  }
  function lineTick(c, dt) {
    const i = c.line, h = hull[i]; c.held = (c.held || 0) + dt; const gone = !drive(i), d = Math.hypot(h.x - c.x, h.z - c.z); if (gone || d > 90) { c.line = -1; c.held = 0; if (c.st !== 'dead') q.tell(hero(i) || q.me(), 'The line is gone'); return; }
    if (c.k === 'whale' && c.st !== 'dead' && c.held > boat().hold) { c.line = -1; c.held = 0; q.say('The line tears loose. A better boat would hold longer'); }
  }
  function deadWhale(c, W, dt) {
    c.v = 0; if (c.landed) { c.y = lerp(c.y, Math.max(bedAt(c.x, c.z) + W.R * 0.7, -W.R * 0.3), Math.min(1, dt)); if (c.t <= 0) drop(c); return; }
    if (c.tow >= 0) {
      const i = c.tow, h = hull[i]; if (!drive(i)) { c.idle = (c.idle || 0) + dt; } else { c.idle = 0; c.t = 300; const L = W.L / 2 + 7, d = Math.hypot(h.x - c.x, h.z - c.z), s = { x: h.x - Math.sin(h.yaw) * 2.5, z: h.z - Math.cos(h.yaw) * 2.5 }; if (d > L) { const a = Math.atan2(s.x - c.x, s.z - c.z), k = Math.min(d - L, 9 * dt); steer(c, a, 0.8, dt); c.x += Math.sin(a) * k; c.z += Math.cos(a) * k; } }
      if (Math.hypot(c.x - LAND[0].x, c.z - LAND[0].z) < 40 || (c.x - shoreX(c.z) < 30 && Math.abs(c.z - CZ) < 60)) return land(c, W);
    }
    c.y = lerp(c.y, -W.R * 0.45 + surf(c.x, c.z) * 0.6, Math.min(1, dt * 0.8)); if (c.t <= 0) { drop(c); S.quiet = 60; q.say('The sea has taken the whale'); }
  }
  function land(c, W) {
    c.landed = 1; c.tow = -1; c.line = -1; c.t = 45; S.did.whale++; S.quiet = 420; const g = price2(W.give); q.gift(g); q.snd('horn', 8); q.say(`${W.n} brought in. ${text(g)}`); if (c.w === 2) { S.white = 1; } count('whale', 1, c.w); q.save();
  }
  /** Before anybody knows gold, the sea pays in hides and stone. */
  const price2 = o => { if (!stone()) return { ...o }; const r = { ...o }; if (r.gold) { r.hide = Math.round(r.gold / 3); delete r.gold; } return r; }, text = o => Object.entries(o).filter(e => e[1]).map(([k, v]) => `${v} ${k}`).join(', ');
  function fish(c, dt) {
    c.t -= dt; if (c.line >= 0) lineTick(c, dt); if (c.st === 'dead') { c.v = 0; c.y = lerp(c.y, -0.25 + surf(c.x, c.z), Math.min(1, dt)); if (c.t <= 0) drop(c); return; } let v = 3.4, y = -2.6;
    if (c.st === 'leap') { c.vy -= 9.5 * dt; c.y += c.vy * dt; c.pitch = clamp(c.vy * 0.17, -0.9, 0.9); c.x += Math.sin(c.yaw) * 6.5 * dt; c.z += Math.cos(c.yaw) * 6.5 * dt; if (c.vy < 0 && c.y < -0.6) { c.st = 'swim'; c.t = rand(12, 26); splash(c.x, c.z, 10); c.pitch = 0; } return; }
    if (c.st === 'mad') { const i = c.aim, h = hero(i); if (!h || h.hp <= 0 || c.rage <= 0) { c.st = 'swim'; c.t = 6; } else { const t = at3(i), d = Math.hypot(t.x - c.x, t.z - c.z); c.rage -= dt; y = clamp(t.y - 0.3, -9, -0.8); if (c.t > 0) { v = 7.5; steer(c, room2(c, c.turn), 1.8, dt); } else { v = 8.8; steer(c, Math.atan2(t.x - c.x, t.z - c.z), 2.3, dt); if (d < (seat[i] >= 0 ? 2.6 : 1.7) && Math.abs(c.y - t.y) < 2.2) { q.harm(h, (seat[i] >= 0 ? 8 : 17) * q.tough()); q.snd('hit', c); c.t = rand(3, 4.6); c.turn = c.yaw + rand(-0.7, 0.7); } } } }
    else { if (c.turn === undefined || Math.random() < dt * 0.3) c.turn = c.yaw + rand(-1.3, 1.3); steer(c, room2(c, c.turn), 1, dt); if (c.t <= 0) { c.st = 'leap'; c.y = -0.6; c.vy = 6.6; splash(c.x, c.z, 8); q.snd('splash', c); return; } }
    if (c.line >= 0) { const h = hull[c.line], d = Math.hypot(h.x - c.x, h.z - c.z); v *= 0.7; if (d > 22) { c.x += (h.x - c.x) / d * (d - 22); c.z += (h.z - c.z) / d * (d - 22); } }
    c.v = lerp(c.v, v, Math.min(1, dt * 2.5)); c.y = lerp(c.y, Math.max(bedAt(c.x, c.z) + 0.6, y), Math.min(1, dt * 1.6)); c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt;
  }
  const room2 = (c, want) => { const x = c.x + Math.sin(want) * 12, z = c.z + Math.cos(want) * 12; return x - shoreX(z) < 48 ? Math.PI / 2 : x > 1230 ? -Math.PI / 2 : want; };
  function crab(c, H, dt) {
    let run = null, bd = 4.2; for (const { h, i } of H) if (seat[i] < 0) { const d = Math.hypot(h.x - c.x, h.z - c.z); if (d < bd && Math.abs(h.y - c.y) < 2.5) { bd = d; run = h; } } c.t -= dt; if (run && !(c.stop > 0)) { c.turn = Math.atan2(c.x - run.x, c.z - run.z) + Math.sin(c.p + time.value) * 0.8; c.v = 1.9; c.dash = (c.dash || 0) + dt; if (c.dash > 1.6) { c.dash = 0; c.stop = 1.7; } } else { c.stop = Math.max(0, (c.stop || 0) - dt); if (c.t <= 0) { c.t = rand(1.5, 5); c.turn = rand(TAU); c.go = Math.random() < 0.5; } c.v = c.stop > 0 ? 0 : c.go ? 0.35 : 0; }
    const x = c.x + Math.sin(c.turn || 0) * c.v * dt, z = c.z + Math.cos(c.turn || 0) * c.v * dt, o = x - shoreX(z); if (o > -7 && o < 27) { c.x = x; c.z = z; } c.yaw = (c.turn || 0) + Math.PI / 2; c.y = heightAt(c.x, c.z); // sideways, as crabs do
  }
  function hit(c, dmg, i, thrown) {
    if (c.st === 'dead' || !c.hp) return; const W = WHALES[c.w], h = hero(i); if (c.k === 'crab') return catchCrab(h, c); c.hp -= dmg * (c.k === 'whale' && c.st === 'spent' ? 1.6 : 1); q.mark(h); q.puff(c.x, Math.min(-0.1, c.y + radius(c)), c.z, 12, 0.44, 0.05, 0.05, 1.6, 0.12); if (thrown) c.pins = Math.min(3, c.pins + 1);
    if (thrown && c.line < 0 && drive(seat[i]) && c.hp > 0) { c.line = seat[i]; c.held = 0; if (c.k === 'whale') q.tell(h, 'The line is fast. Hold on'); }
    if (c.hp <= 0) { c.hp = 0; c.st = 'dead'; c.t = 240; if (c.k === 'sword') { q.snd('splash', c); if (c.line >= 0) return bring(c); c.t = 90; return q.tell(h, 'The swordfish floats up. Fetch it'); } q.snd('whale', c); splash(c.x, c.z, 30); if (c.line >= 0) { c.tow = c.line; q.say(`The ${W.n.replace(/^The /, '').toLowerCase()} rolls over. Tow it to the fishing camp`); } else q.say('It rolls over. Bring a boat beside it and press E to tie on a line'); c.line = -1; return; }
    if (c.k === 'sword') { c.st = 'mad'; c.aim = i; c.rage = 20; c.t = 1.4; c.turn = c.yaw + rand(-0.8, 0.8); c.pitch = 0; } else if (c.st !== 'run' && c.st !== 'ram') { q.snd('whale', c); splash(c.x - Math.sin(c.yaw) * W.L / 2, c.z - Math.cos(c.yaw) * W.L / 2, 22); if (c.st !== 'spent' || Math.random() < 0.45) flee(c, 9); }
  }
  function bring(c) { drop(c); S.did.sword++; const g = { food: 45 }; q.gift(g, 1); q.say('Swordfish aboard. 45 food'); q.snd('pick', c); count('sword', 1); }
  function catchCrab(h, c) { drop(c); S.did.crab++; q.gift({ food: 5 }, 1); q.snd('pick', h); if (Math.random() < 0.18) { q.harm(h, 3); q.tell(h, 'It got your finger. +5 food'); } else q.tell(h, 'A crab. +5 food'); count('crab', 1); }
  function count(k, n, w) { if (!S.on) return; const j = job(); if (j.k !== k || (k === 'whale' && w !== j.w)) return; S.got = Math.min(j.n, S.got + n); if (S.got < j.n) return; S.on = 0; S.got = 0; S.job++; const g = price2(j.give); q.gift(g); q.snd('done'); q.say(`${j.t}: done. ${text(g)}`); if (k === 'whale' && w === 2) q.card('The Old White', 'They pull three harpoons out of him on the beach. One is yours. The other two are so old that nobody can name the boats. The children give him a name anyway, and it is yours.'); q.save(); }
  /** Harpoons in the air and in the water. dmg 0 is only for show. */
  function fly(dt) {
    for (const s of shots) { s.t += dt; if (s.stuck) continue; for (let n = 0; n < 4 && !s.stuck; n++) { const h = dt / 4, wet = s.y < surf(s.x, s.z) && wetAt(s.x, s.z); if (wet && !s.wet) { s.wet = 1; if (s.show) splash(s.x, s.z, 5); } const k = wet ? 1 - 1.5 * h : 1; s.vx *= k; s.vy = s.vy * k - (wet ? 2 : 9.5) * h; s.vz *= k; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h; if (s.dmg) for (const c of list) if (c.st !== 'dead' && touch(c, s)) { hit(c, s.dmg, s.i, 1); s.stuck = 1; s.t = 9; break; } if (s.y < heightAt(s.x, s.z)) { s.stuck = 1; s.t = Math.max(s.t, 2.4); } } } shots = shots.filter(s => { if (s.t < 4) return true; if (s.m) scene.remove(s.m); return false; });
  }
  function touch(c, s) { const dx = s.x - c.x, dz = s.z - c.z, L = long(c) / 2, R = radius(c), sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), l = dx * sn + dz * cs, a = dx * cs - dz * sn; if (Math.abs(l) > L) return false; const r = R * (c.k === 'whale' ? 1.12 * Math.sqrt(1 - (l / L) ** 2 * 0.75) : 1) + (c.k === 'crab' ? 0.15 : 0.25); return Math.hypot(a, s.y - c.y) < r; }
  function launch(i, a, dmg) { const [x, y, z, vx, vy, vz] = a; shots.push({ x, y, z, vx, vy, vz, i, dmg, t: 0, show: 1 }); if (shots.length > 14) { const s = shots.shift(); if (s.m) scene.remove(s.m); } }
  /** The host's half of everything in the water. */
  function run(dt) {
    const H = seas(); if (!off()) { potT += dt; if (potT > 1) { const p = POTS[S.pot]; if (p) for (const o of S.pots) o[2] = Math.min(p.hold, o[2] + potT / p.t); for (const k in S.beds) { const b = S.beds[k]; b[1] -= potT; if (b[1] <= 0) { b[0]--; b[1] = REGROW; if (b[0] <= 0) delete S.beds[k]; } } potT = 0; } }
    if (!H.length || !on()) { if (list.length) list = []; return; } if ((slowT -= dt) <= 0) { slowT = 0.8; stock(H, 0.8); } for (const c of [...list]) { if (c.k === 'whale') whale(c, dt); else if (c.k === 'sword') fish(c, dt); else crab(c, H, dt); if (!Number.isFinite(c.x + c.y + c.z)) drop(c); }
  }

  // ---------- What a player can ask for. The host checks and does it ----------
  const LADDER = { boat: BOATS, harp: HARPS, pot: POTS, lung: LUNGS }, atCamp = h => Math.hypot(h.x - CAMP.x, h.z - CAMP.z) < 9;
  const DO = {
    better(h, i, k) { if (!Object.hasOwn(LADDER, k) || !atCamp(h)) return; const n = LADDER[k][S[k] + 1]; if (!n) return; const c = price(n.cost); if (!q.canPay(c)) return; q.pay(c); S[k]++; q.snd('build', h); q.say(`${n.n}. ${n.gain}`); q.save(); },
    task(h, i) { if (S.on || !atCamp(h)) return; const j = job(); if (lack(j)) return; S.on = 1; S.got = 0; q.snd('done', h); q.say(j.t); },
    quit(h) { if (!S.on) return; S.on = 0; S.got = 0; q.say('You leave that job for another day'); },
    pearls(h) { if (!S.pearls || stone() || !atCamp(h)) return; const n = S.pearls; S.pearls = 0; q.gift({ gold: n * 15 }, 1); q.snd('coin', h); q.say(`${n} ${n > 1 ? 'pearls' : 'pearl'} sold for ${n * 15} gold`); },
    pick(h, i, id) { const b = layBeds()[id]; if (!b || left(b) <= 0 || seat[i] >= 0 || Math.hypot(h.x - b.x, h.z - b.z) > 3.6 || h.y - b.y > 2.4 || q.time() < (h.pickT || 0)) return; h.pickT = q.time() + 0.45; const o = S.beds[b.i] ||= [0, REGROW]; o[0]++; S.did.oyster++; q.gift({ food: 4 }, 1); q.snd('pick', h); const pearl = Math.random() < lung().luck; if (pearl) { S.pearls++; S.did.pearl++; q.snd('coin', h); } q.tell(h, pearl ? stone() ? 'An oyster, with a pearl in it. Keep it until somebody wants one' : 'A pearl. Sell it at the fishing camp. +4 food' : 'An oyster. +4 food'); count('oyster', 1); },
    grab(h, i, id) { const c = list.find(o => o.id === id); if (!c || Math.hypot(c.x - h.x, c.z - h.z) > 3 || Math.abs(h.y - c.y) > 2.6) return; if (c.k === 'crab') catchCrab(h, c); },
    gaff(h, i, id) { const c = list.find(o => o.id === id); if (c?.k === 'sword' && c.st === 'dead' && far(c, h) < 7) bring(c); },
    tie(h, i, id) { const c = list.find(o => o.id === id); if (c?.k !== 'whale' || c.st !== 'dead' || c.landed || !drive(seat[i]) || far(c, hull[seat[i]]) > WHALES[c.w].L / 2 + 9) return; c.tow = seat[i]; c.t = 300; q.snd('build', h); q.tell(h, 'Made fast. Tow it to the fishing camp'); },
    pot(h, i) { const p = POTS[S.pot], x = h.x, z = h.z; if (!p || seat[i] < 0 || S.pots.length >= p.count) return; if (heightAt(x, z) > -1.4) return q.tell(h, 'Too shallow here. Row out a little'); if (S.pots.some(o => Math.hypot(o[0] - x, o[1] - z) < 9)) return q.tell(h, 'Too close to another pot'); S.pots.push([+x.toFixed(1), +z.toFixed(1), 0]); q.snd('splash', h); q.tell(h, `Pot down. ${p.count - S.pots.length} left`); },
    haul(h, i, n) { const o = S.pots[n], p = POTS[S.pot]; if (!o || !p || Math.hypot(o[0] - h.x, o[1] - h.z) > 6.5) return; const k = Math.floor(o[2]); S.pots.splice(n, 1); if (k) { q.gift({ food: k * 5 }, 1); S.did.crab += k; } q.snd('pick', h); q.tell(h, k ? `${k} ${k > 1 ? 'crabs' : 'crab'}. +${k * 5} food. The pot is yours to set again` : 'Empty. Give it longer next time'); if (k) count('pot', k); },
    throw(h, i, x, y, z, vx, vy, vz) { const a = [x, y, z, vx, vy, vz]; if (!S.harp || !a.every(Number.isFinite) || Math.hypot(x - h.x, z - h.z) > 5 || Math.hypot(vx, vy, vz) > 34 || q.time() < (h.harpT || 0) || h.hp <= 0) return; h.harpT = q.time() + 0.9; launch(i, a, HARPS[S.harp].dmg * clamp(Math.hypot(vx, vy, vz) / 27, 0.35, 1)); if (i === 0) q.emit('S', 'throw', ...a.map(v => Math.round(v * 100) / 100)); q.snd('swing', h); },
    drown(h, i) { if (seat[i] >= 0 || !wetAt(h.x, h.z) || q.time() < (h.drownT || 0)) return; h.drownT = q.time() + 0.35; q.harm(h, 4.5); },
    cut(h, i) { for (const c of list) { if (c.line === seat[i]) { c.line = -1; c.held = 0; } if (c.tow === seat[i]) { c.tow = -1; } } q.tell(h, 'You let the line go'); },
  };
  function cmd(h, what, ...a) { const i = q.heroes().indexOf(h); if (i < 0 || !on() || q.away(h) || !Object.hasOwn(DO, what)) return; DO[what](h, i, ...a); }
  const lack = j => (j.boat || 0) > S.boat ? `Needs a ${BOATS[j.boat].n.toLowerCase()}` : (j.harp || 0) > S.harp ? `Needs a ${HARPS[j.harp].n.toLowerCase()}` : (j.pot || 0) > S.pot ? 'Needs crab pots' : '';
  /** Things the host decides that happen to one player's own body or boat. */
  function event(i, k, a) { if (i === me()) happen(k, a); else q.emit('S', k, a ?? 0); }
  function happen(k, ...a) {
    if (k === 'throw') { if (a.length === 6 && a.every(Number.isFinite)) launch(0, a, 0); } else if (k === 'splash') splash(a[0], a[1], Math.min(40, a[2]), 1); else if (k === 'tip' && inBoat()) { const i = seat[me()], h = hull[i], P = q.me(); seat[me()] = -1; P.x = h.x + rand(-2, 2); P.z = h.z + 2.5; P.y = surf(P.x, P.z) - 2.4; under = true; P.vy = -1; if (i === me()) h.v = 0; q.note('You are in the water. Get back in the boat'); q.sfx('crash'); q.sfx('splash'); }
    else if (k === 'shove' && inBoat() && seat[me()] === me()) { const h = hull[me()]; h.x += Math.sin(a[0]) * 3; h.z += Math.cos(a[0]) * 3; h.v = 0; h.yaw = wrap(h.yaw + 0.6); q.sfx('crash'); }
  }
  function splash(x, z, n, got) { if (!got && !q.guest()) q.emit('S', 'splash', Math.round(x), Math.round(z), n); const y = surf(x, z); for (let i = 0; i < n; i++) q.spray(x + rand(-1, 1) * n * 0.05, y, z + rand(-1, 1) * n * 0.05, { vx: rand(-1.6, 1.6), vy: rand(1.5, 3 + n * 0.12), vz: rand(-1.6, 1.6), g: 8, l: rand(0.5, 1.2), s: 0.14 + n * 0.007, e: 2.2, r: 0.92, gr: 0.97, b: 1, a: 0.7 }); q.sfx('splash', Math.hypot(x - q.me().x, z - q.me().z)); }

  // ---------- Looking at things, and menus ----------
  function focus() {
    if (!on()) return null; const P = q.me(), i = me(); if (P.x < 380 || P.x > 1500 || q.away(P)) return null;
    if (inBoat()) { const h = hull[seat[i]], w = list.find(c => c.k === 'whale' && c.st === 'dead' && !c.landed && c.tow < 0 && drive(i) && far(c, h) < WHALES[c.w].L / 2 + 8); if (w) return { k: 'tie', id: w.id, label: 'Tie a line to the whale' }; const s = list.find(c => c.k === 'sword' && c.st === 'dead' && far(c, h) < 6); if (s) return { k: 'gaff', id: s.id, label: 'Pull the swordfish aboard' }; const n = S.pots.findIndex(o => Math.hypot(o[0] - P.x, o[1] - P.z) < 5.5); if (n >= 0) return { k: 'haul', id: n, label: `Haul the pot (${Math.floor(S.pots[n][2])} in it)` }; return { k: 'boat', label: S.pot && S.pots.length < POTS[S.pot].count ? 'Get out, or drop a crab pot' : 'Get out' }; }
    if (S.boat) for (const j of [i, 1 - i]) { const h = hull[j]; if (j === 1 - i && (!q.two() || seat[j] !== j)) continue; if (Math.hypot(h.x - P.x, h.z - P.z) < 3.1 && !under) return { k: 'board', id: j, label: j === i ? `Take the ${boat().n.toLowerCase()}` : 'Climb in with your friend' }; }
    let best = null, bd = 9; for (const c of list) { if (c.k === 'crab' || (c.k === 'sword' && c.st === 'dead')) { const d = Math.hypot(c.x - P.x, c.z - P.z), R = c.k === 'crab' ? 2.2 : 5; if (d < R && Math.abs(c.y - P.y) < 2.5 && d < bd) { bd = d; best = c.k === 'crab' ? { k: 'grab', id: c.id, label: 'Grab the crab' } : { k: 'gaff', id: c.id, label: 'Take the swordfish' }; } } }
    if (best) return best; for (const b of layBeds()) { if (Math.abs(b.x - P.x) > 3 || Math.abs(b.z - P.z) > 3 || Math.hypot(b.x - P.x, b.z - P.z) > 2.8) continue; if (left(b) <= 0) return null; if (P.y - b.y < 2) return { k: 'pick', id: b.i, label: `Take an oyster (${left(b)} left)` }; } if (atCamp(P) && Math.hypot(P.x - CAMP.x, P.z - CAMP.z) < 5.5) return { k: 'camp', label: 'The fishing camp' }; return null;
  }
  function use(f) { if (f.k === 'camp') return campMenu(); if (f.k === 'board') return board(f.id); if (f.k === 'boat') { if (!S.pot || S.pots.length >= POTS[S.pot].count) { if (!list.some(c => c.line === seat[me()] || c.tow === seat[me()])) return leave(); } return boatMenu(); } ask(f.k, f.id); }
  const boatMenu = () => q.openMenu({ title: boat().n, sub: () => `${S.pot ? `${S.pots.length} of ${POTS[S.pot].count} pots are down. ` : ''}Your boat stays where you leave it.`, rows: () => [{ t: 'Get out', f: () => leave() }, ...(S.pot ? [{ t: 'Drop a crab pot here', s: 'Come back later and haul it up', off: S.pots.length >= POTS[S.pot].count, f: () => { ask('pot'); } }] : []), ...(list.some(c => c.line === seat[me()] || c.tow === seat[me()]) ? [{ t: 'Let the line go', f: () => { ask('cut'); } }] : [])] });
  function rung(k, title) { const L = LADDER[k], n = L[S[k] + 1], c = n && price(n.cost), now = L[S[k]]; return { t: n ? `${title}: ${n.n.toLowerCase()}` : `${now.n}`, s: n ? n.gain : 'The best there is', c: n ? q.costText(c) : '', off: !n, no: !!n && !q.canPay(c), f: () => { ask('better', k); return true; } }; }
  const campMenu = () => q.openMenu({ title: 'The fishing camp', sub: () => `Brought in so far: ${S.did.oyster} oysters, ${S.did.crab} crabs, ${S.did.sword} swordfish and ${S.did.whale} ${S.did.whale === 1 ? 'whale' : 'whales'}.`, rows: () => { const j = job(), no = lack(j); return [
    S.on ? { t: `${j.t}: ${S.got} of ${j.n}`, s: `${j.s}. Choose this to give it up`, f: () => { ask('quit'); return true; } } : { t: j.t, s: `${no ? no + '. ' : ''}${j.s}`, c: text(price2(j.give)), off: !!no, f: () => { ask('task'); } },
    rung('boat', S.boat ? 'Better boat' : 'Make a boat'), rung('harp', S.harp ? 'Better harpoon' : 'Make a harpoon'), rung('pot', S.pot ? 'Better pots' : 'Make crab pots'), rung('lung', 'Learn to dive deeper'), ...(S.pearls ? [{ t: `Sell ${S.pearls} ${S.pearls > 1 ? 'pearls' : 'pearl'}`, s: stone() ? 'Nobody has gold to give for them yet' : '15 gold for each', off: stone(), f: () => { ask('pearls'); return true; } }] : [])]; } });
  /** One line for the maps and lists, so the camp can be found. */
  const guideRow = () => off() ? [] : [{ t: guide ? 'Stop looking for the fishing camp' : 'The sea: go to the fishing camp', s: `Diving, oysters, crabs, swordfish and whales. ${Math.round(far(q.me(), CAMP) / 10) * 10} m ${q.compass(CAMP.x - q.me().x, CAMP.z - q.me().z)}`, f: () => { guide = guide ? 0 : 1; if (guide) q.note('Follow the marker down to the sea'); } }];
  const campAt = () => ({ x: CAMP.x, z: CAMP.z, y: heightAt(CAMP.x, CAMP.z) + 2 }), closest = (k, p) => list.filter(c => c.k === k && c.st !== 'dead').sort((a, b) => far(a, p) - far(b, p))[0];
  function goal() {
    if (!on()) return null; const P = q.me(), i = me(); if (q.away(P)) return null; const tow = list.find(c => c.tow >= 0 && c.tow === seat[i]), line = list.find(c => c.k === 'whale' && c.line >= 0 && c.line === seat[i]);
    if (tow) return { title: 'Tow it home', hint: 'Row back to the fishing camp. The whale follows on the line.', obj: [], at: campAt };
    if (line) return { title: WHALES[line.w].n, hint: { run: 'It is running with the line. Stay with the boat and let it tire.', spent: 'It is worn out. Close in and throw. Hits count for more now.', ram: 'It is coming for you. Row out of its way.' }[line.st] || 'Close in and throw again.', obj: [{ label: 'Strength left', get: () => [Math.ceil((1 - line.hp / line.max) * 100), 100] }], at: () => ({ x: line.x, z: line.z, y: 1 }) };
    if (S.on && (P.x > 340 || guide)) { const j = job(), o = [{ label: { oyster: 'Oysters', crab: 'Crabs by hand', sword: 'Swordfish', pot: 'Crabs from your pots', whale: WHALES[j.w]?.n }[j.k], get: () => [S.got, j.n] }], need = (j.boat && !inBoat()), H = { oyster: 'Swim out, look down and press W to dive. E takes an oyster. Watch your breath, and Space brings you up.', crab: 'They run sideways, then stop for breath. Get close and press E.', sword: 'Row out over deep water. Press 3 for the harpoon, hold the click and let go. An angry one comes for you.', pot: 'Drop pots from the boat with E. They fill while you do other things.', whale: 'Look for the spouts. Get close, press 3, hold the click and let go. Then hold on.' }[j.k];
      return { title: j.t, hint: need ? 'Take your boat from the beach by the camp. E gets you in.' : H, obj: o, at: () => { if (need) { const h = hull[i]; return { x: h.x, z: h.z, y: h.y + 1 }; } if (j.k === 'oyster') { const b = layBeds().filter(b => left(b) > 0).sort((a, b) => far(a, P) - far(b, P))[0]; return b && { x: b.x, z: b.z, y: b.y + 0.4 }; } if (j.k === 'pot') { const p = S.pots.filter(p => p[2] >= 1).sort((a, b) => b[2] - a[2])[0]; return p ? { x: p[0], z: p[1], y: 1 } : null; } const c = closest(j.k, P); return c ? { x: c.x, z: c.z, y: j.k === 'crab' ? c.y : 1 } : null; } }; }
    if (guide) { if (far(P, CAMP) < 7) { guide = 0; return null; } return { title: 'The fishing camp', hint: 'Take the east trail down to the sea, then walk south along the beach.', obj: [], at: campAt }; } return null;
  }

  // ---------- The harpoon in your hand ----------
  const armed = () => { const P = q.me(); return S.harp && on() && !q.away(P) && !q.riding() && (inBoat() || (wetAt(P.x, P.z) && P.y < -0.6)) ? 'harpoon' + S.harp : null; };
  function aim(dt, want) {
    const P = q.me(); if (want && P.cd <= 0) { P.draw = Math.min(1, P.draw + dt * 1.5); return; } if (P.draw > 0.2) { const f = q.fwd(), c = q.camera.position, v = 11 + 16 * P.draw, a = [c.x + f.x * 0.7, c.y - 0.05 + f.y * 0.7, c.z + f.z * 0.7, f.x * v, f.y * v + 1, f.z * v].map(n => Math.round(n * 100) / 100); ask('throw', ...a); if (q.guest()) launch(1, a, 0); q.sfx('swing'); P.cd = 1.25; P.kick = 1; } P.draw = 0;
  }
  /** A blade or an axe in reach of something in the water. */
  function strike(h, r, base) { const i = q.heroes().indexOf(h); if (!on() || i < 0 || h.x < 400) return false; for (const c of list) { if (c.st === 'dead') continue; const d = Math.hypot(c.x - h.x, c.z - h.z); if (d > r + long(c) / 2 + 1 || Math.abs(c.y - h.y - 0.6) > radius(c) + 2) continue; const f = q.dirOf(h), s = { x: h.x + f.x * r * 0.8, y: Math.min(h.y + 0.9 + f.y * r * 0.8, c.y + radius(c)), z: h.z + f.z * r * 0.8 }; if (touch(c, s) || d < r * 0.9) { hit(c, base, i); return true; } } return false; }

  // ---------- Drawing ----------
  const pool = new Map(), M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), O = new THREE.Vector3(); let decor = null, cellAt = '', camp = null, solids = [], hullM = [null, null], hullLvl = 0, potM = [], ropes = [], ceil = null, schools = null;
  function meshOf(c) {
    const g = new THREE.Group(), n = c.k === 'whale' ? WHALES[c.w].m : c.k === 'sword' ? 'swordfish' : 'crab'; const gm = geo('b_' + n); if (!gm) { g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(radius(c), radius(c), long(c) / 2), new THREE.MeshStandardMaterial({ color: 0x4a5a64, roughness: 0.7 }))); return g; }
    const u = { value: new THREE.Vector4() }, mat = c.k === 'crab' ? SOLID : swimmer(u, c.k === 'sword'); if (c.k === 'whale') mat.color.setHex(WHALES[c.w].tint); const m = new THREE.Mesh(gm, mat); m.receiveShadow = true; m.frustumCulled = c.k === 'crab'; m.scale.setScalar(c.k === 'whale' ? WHALES[c.w].s : c.k === 'crab' ? 0.66 : 1); g.add(m); g.userData = { u, pins: [], ph: rand(9) };
    if (c.k !== 'crab') for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(geo('w_harpoon1'), SOLID), W = c.k === 'whale'; p.position.set(W ? (i - 1) * 0.5 : 0, radius(c) * (W ? 1.05 : 0.5), W ? (0.7 - i * 0.9) : 0); p.rotation.set(-1.15, (i - 1) * 0.6, 0); if (W) { p.translateZ(0.9); p.scale.setScalar(1.15); } p.visible = false; g.add(p); g.userData.pins.push(p); } return g;
  }
  function draw(dt) {
    const seen = new Set(); for (const c of list) {
      seen.add(c.id); let g = pool.get(c.id); if (!g) { g = meshOf(c); pool.set(c.id, g); root.add(g); g.position.set(c.x, c.y, c.z); } const k = Math.min(1, dt * (q.guest() ? 9 : 30)), p = g.position; if (q.guest() && c.v && c.st !== 'dead') { c.x += Math.sin(c.k === 'crab' ? c.yaw - Math.PI / 2 : c.yaw) * c.v * dt; c.z += Math.cos(c.k === 'crab' ? c.yaw - Math.PI / 2 : c.yaw) * c.v * dt; } if (Math.hypot(p.x - c.x, p.z - c.z) > 12) p.set(c.x, c.y, c.z); p.x += (c.x - p.x) * k; p.y += (c.y - p.y) * k; p.z += (c.z - p.z) * k;
      const U = g.userData; g.rotation.order = 'YXZ'; g.rotation.y += wrap(c.yaw - g.rotation.y) * k; if (c.k === 'crab') { g.position.y += Math.abs(Math.sin(time.value * 16 + c.id)) * 0.02 * Math.min(1, c.v); g.rotation.z = Math.sin(time.value * 17 + c.id) * 0.06 * Math.min(1, c.v); continue; }
      const dy = (c.y - (U.y ?? c.y)) / Math.max(dt, 0.01); U.y = c.y; U.rx = lerp(U.rx || 0, c.k === 'sword' ? -(c.pitch || 0) : clamp(-dy * 0.22, -0.4, 0.4), Math.min(1, dt * 2)); g.rotation.x = U.rx; g.rotation.z = lerp(g.rotation.z, c.st === 'dead' ? 2.5 : 0, Math.min(1, dt * 0.7));
      if (U.u) { U.ph += dt * (c.k === 'sword' ? 5 + c.v * 1.7 : 0.8 + c.v * 0.55) * (c.st === 'dead' ? 0 : 1); U.u.value.set(U.ph, c.st === 'dead' ? 0.02 : c.k === 'sword' ? 0.2 : 0.55 + 0.05 * c.v, long(c) / 2 / (c.k === 'whale' ? WHALES[c.w].s : 1), 0); } U.pins?.forEach((m, i) => { m.visible = i < c.pins; });
      if (c.k === 'whale' && c.st !== 'dead') { const W = WHALES[c.w], up = c.y > -W.R * 1.05; U.bt = (U.bt || 0) - dt; if (up && U.bt <= 0 && (c.st === 'blow' || c.st === 'spent')) { U.bt = 3.3; spout(c, W); } if (up && c.v > 2 && Math.random() < dt * 9) q.spray(c.x + rand(-1, 1) * W.R, 0.1, c.z + rand(-1, 1) * W.R, { vy: rand(0.6, 2), vx: rand(-1, 1), vz: rand(-1, 1), g: 6, l: 0.8, s: 0.5, e: 2.4, r: 0.93, gr: 0.97, b: 1, a: 0.5 }); }
    }
    for (const [id, g] of pool) if (!seen.has(id)) { root.remove(g); pool.delete(id); }
    for (const s of shots) { if (!s.m) { s.m = new THREE.Mesh(geo('w_harpoon' + Math.max(1, S.harp)) || new THREE.BoxGeometry(0.03, 0.03, 2), SOLID); scene.add(s.m); } s.m.position.set(s.x, s.y, s.z); if (!s.stuck) s.m.lookAt(s.x - s.vx, s.y - s.vy, s.z - s.vz); s.m.visible = s.t < 4 && !(s.stuck && s.t > 8); }
    boats(dt); potsDraw(); lines();
  }
  function spout(c, W) { const f = W.L * (c.w > 1 ? 0.44 : 0.3), x = c.x + Math.sin(c.yaw) * f, z = c.z + Math.cos(c.yaw) * f, d = Math.hypot(x - q.me().x, z - q.me().z); for (let i = 0; i < 34; i++) q.spray(x + rand(-0.15, 0.15), 0.4 + rand(0.4), z + rand(-0.15, 0.15), { vx: rand(-0.7, 0.7) + (c.w > 1 ? Math.sin(c.yaw) * 2.2 : 0), vy: rand(3, 7.5), vz: rand(-0.7, 0.7) + (c.w > 1 ? Math.cos(c.yaw) * 2.2 : 0), g: 4.2, l: rand(1, 2.2), s: 0.55, e: 3.2, r: 0.93, gr: 0.96, b: 0.98, a: 0.55 }); q.sfx('spout', d * 0.4); }
  /** Keeps the sea out of an open boat: nothing is drawn, but the water behind it is hidden. */
  function lid(b) { const s = new THREE.Shape(), W = { dugout: 0.4, plankboat: 0.74, whaleboat: 0.88 }[b.m], Y = { dugout: 0.27, plankboat: 0.38, whaleboat: 0.46 }[b.m], L = b.L / 2 * 0.95, n = 12, w = z => W * Math.pow(Math.max(0, 1 - Math.abs(z) ** 2.6), 0.7); for (let i = 0; i <= n; i++) { const z = i / n * 2 - 1; s[i ? 'lineTo' : 'moveTo'](w(z), z * L); } for (let i = n; i--;) { const z = i / n * 2 - 1; s.lineTo(-w(z), z * L); } const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).translate(0, Y, 0), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })); m.renderOrder = 60; return m; }
  function boats(dt) {
    if (hullLvl !== S.boat) { for (const m of hullM) if (m) root.remove(m.g); hullM = [null, null]; hullLvl = S.boat; } if (!S.boat) return; const b = boat();
    for (let i = 0; i < 2; i++) {
      const show = i === 0 || q.two(), h = hull[i]; if (!hullM[i]) { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(model(b.m), lid(b)); const oars = []; for (const z of S.boat > 2 ? [b.seat + 0.6, b.seat + 2.1, b.seat + 3.6] : [b.seat + 0.55]) for (const s of [1, -1]) { const w = new THREE.Group(), o = model('oar'); o.scale.set(s * (S.boat > 1 ? 1 : 0.75), 1, 1); w.add(o); w.position.set(s * (S.boat > 1 ? 0.35 : 0.15), 0.42 + (S.boat > 1 ? 0.12 : 0), z); w.userData.s = s; g.add(w); oars.push(w); } root.add(g); hullM[i] = { g, oars, ph: 0 }; }
      const m = hullM[i]; m.g.visible = show; if (!show) continue; m.g.position.set(h.x, h.y, h.z); m.g.rotation.set(h.rx, h.yaw, h.rz); const go = Math.min(1, Math.abs(h.v) / 1.5) * (seat[i] === i ? 1 : 0); m.k = lerp(m.k || 0, go, Math.min(1, dt * 4)); m.ph += dt * (1.6 + Math.abs(h.v) * 0.45) * Math.sign(h.v || 1); for (const o of m.oars) { const s = o.userData.s; o.rotation.set(0, s * Math.cos(m.ph) * 0.5 * m.k + (1 - m.k) * s * -1.25, s * (-0.28 + Math.max(-0.1, Math.sin(m.ph)) * 0.3) * m.k + (1 - m.k) * s * 0.02); }
      if (Math.abs(h.v) > 1.5 && Math.random() < dt * Math.abs(h.v) * 2) { const w = spot(h, b.L * 0.42); q.spray(w.x + rand(-0.4, 0.4), h.y + 0.1, w.z + rand(-0.4, 0.4), { vx: rand(-0.7, 0.7), vy: rand(0.4, 1.1), vz: rand(-0.7, 0.7), g: 3, l: rand(0.4, 0.8), s: 0.22, e: 2.4, r: 0.92, gr: 0.96, b: 1, a: 0.45 }); }
    }
  }
  function potsDraw() { while (potM.length < S.pots.length) { const g = new THREE.Group(), f = model('float'), p = model('crabpot' + Math.max(1, S.pot)); g.add(f, p); g.userData = { f, p }; root.add(g); potM.push(g); } potM.forEach((g, i) => { const o = S.pots[i]; g.visible = !!o; if (!o) return; const y = heightAt(o[0], o[1]); g.userData.p.position.set(o[0], y, o[1]); g.userData.f.position.set(o[0] + 0.6, surf(o[0], o[1]) - 0.04, o[1]); g.userData.f.rotation.z = Math.sin(time.value * 1.3 + i) * 0.16; }); }
  const ropeMat = new THREE.LineBasicMaterial({ color: 0xcdb98a });
  function lines() {
    let n = 0; for (const c of list) { const i = c.line >= 0 ? c.line : c.tow; if (i < 0 || c.k === 'crab') continue; let r = ropes[n]; if (!r) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48), 3)); r = ropes[n] = new THREE.Line(g, ropeMat); r.frustumCulled = false; root.add(r); } n++; r.visible = true; const h = hull[i], a = spot(h, c.tow >= 0 ? -boat().L * 0.45 : boat().bow), g = pool.get(c.id)?.position || c, W = radius(c), ex = c.tow >= 0 ? { x: g.x + Math.sin(c.yaw) * long(c) * 0.42, z: g.z + Math.cos(c.yaw) * long(c) * 0.42 } : g, y1 = h.y + 0.6, y2 = g.y + W * (c.tow >= 0 ? 0.6 : 1), d = Math.hypot(ex.x - a.x, ex.z - a.z), sag = Math.max(0, (24 - d) * 0.07), p = r.geometry.attributes.position; for (let j = 0; j < 16; j++) { const t = j / 15; p.setXYZ(j, lerp(a.x, ex.x, t), lerp(y1, y2, t) - Math.sin(t * Math.PI) * sag, lerp(a.z, ex.z, t)); } p.needsUpdate = true; }
    for (; n < ropes.length; n++) ropes[n].visible = false;
  }
  /** Stones, weed, corals and starfish on the sea bed, laid out the same way every time, only round the eye. */
  const CELL = 14, SPAN = 4, KIND = [['srock', 60, SOLID], ['kelp', 64, 0], ['weed', 150, 0], ['coral', 60, SOLID], ['star', 50, SOLID]];
  function floor(eye) {
    const dive = eye.x > shoreX(eye.z) - 60; if (!decor) { if (!dive) return; decor = KIND.map(([n, max, m]) => { const g = geo('b_' + n); if (!g) return null; const i = new THREE.InstancedMesh(g, m || kelpMat(), max); i.frustumCulled = false; i.receiveShadow = true; i.count = 0; root.add(i); return i; }); decor.beds = new Map(); }
    for (const m of decor) if (m) m.visible = dive; for (const m of decor.beds.values()) m.visible = dive; if (!dive) return; const cx = Math.floor(eye.x / CELL), cz = Math.floor(eye.z / CELL), key = cx + ',' + cz + ',' + bedSeed; if (key !== cellAt) {
      cellAt = key; const n = [0, 0, 0, 0, 0]; for (let i = -SPAN; i <= SPAN; i++) for (let j = -SPAN; j <= SPAN; j++) { const gx = cx + i, gz = cz + j, r = rng((Math.imul(gx, 73856093) ^ Math.imul(gz, 19349663)) >>> 0); r(); const grove = r(); for (let k = 0; k < 7; k++) { const x = (gx + r()) * CELL, z = (gz + r()) * CELL, a = r(), s = r(), y = heightAt(x, z), o = x - shoreX(z); if (y > -1.1 || o < 8) continue; const t = a < 0.13 ? 0 : grove > 0.55 && y < -3.4 && a < 0.62 ? 1 : a < 0.7 ? 2 : a < 0.85 && y < -2.4 ? 3 : 4, q2 = decor[t]; if (!q2 || n[t] >= KIND[t][1]) continue; const z2 = t === 1 ? Math.min(1.7, Math.max(0.5, (-y - 1) / 3.1)) * (0.7 + s * 0.35) : 0.7 + s * 0.8; q2.setMatrixAt(n[t]++, M4.compose(V.set(x, y - (t === 0 ? 0.12 : 0.03), z), Q.setFromEuler(E.set(0, s * 40, 0)), O.set(z2, z2, z2))); } } decor.forEach((m, i) => { if (m) { m.count = n[i]; m.instanceMatrix.needsUpdate = true; } });
    }
    for (const b of layBeds()) { const d = Math.hypot(b.x - eye.x, b.z - eye.z), k = left(b); let m = decor.beds.get(b.i); if (d > 75) { if (m) { root.remove(m); decor.beds.delete(b.i); } continue; } if (m && m.userData.k !== k) { root.remove(m); m = null; } if (!m) { m = model('oyster' + k); m.userData.k = k; m.position.set(b.x, b.y - 0.04, b.z); m.rotation.y = b.rot; m.scale.setScalar(b.s); root.add(m); decor.beds.set(b.i, m); } }
  }
  /** Little fish that keep together and shy away from you. Each player sees their own. */
  function shoal(eye, wet, dt) {
    if (!schools) { if (!wet) return; const g = geo('b_smallfish'); if (!g) return; const m = new THREE.InstancedMesh(g, SOLID, 66); m.frustumCulled = false; root.add(m); schools = { m, l: Array.from({ length: 3 }, () => ({ x: 0, y: -99, z: 0, a: rand(TAU), f: Array.from({ length: 22 }, () => ({ x: rand(-1.6, 1.6), y: rand(-0.7, 0.7), z: rand(-1.8, 1.8), p: rand(9) })) })) }; }
    schools.m.visible = wet; if (!wet) return; let n = 0; for (const s of schools.l) { const d = Math.hypot(s.x - eye.x, s.z - eye.z); if (d > 34 || s.y < -50) { const a = rand(TAU), x = eye.x + Math.sin(a) * rand(12, 26), z = eye.z + Math.cos(a) * rand(12, 26), bed = heightAt(x, z); if (bed < -2.4) { s.x = x; s.z = z; s.y = lerp(bed + 0.9, -1.1, rand()); } else s.y = -99; } if (d < 4) s.a += wrap(Math.atan2(s.x - eye.x, s.z - eye.z) - s.a) * Math.min(1, dt * 5); else s.a += Math.sin(time.value * 0.4 + s.f[0].p) * dt * 0.6; const v = d < 5 ? 4.2 : 1.1; if (heightAt(s.x + Math.sin(s.a) * 5, s.z + Math.cos(s.a) * 5) > s.y - 0.5) s.a += dt * 2.4; s.x += Math.sin(s.a) * v * dt; s.z += Math.cos(s.a) * v * dt; const c = Math.cos(s.a), w = Math.sin(s.a); for (const f of s.f) { const t = time.value * 1.4 + f.p, x = f.x + Math.sin(t) * 0.2, z = f.z + Math.cos(t * 0.7) * 0.3; schools.m.setMatrixAt(n++, M4.compose(V.set(s.x + x * c + z * w, s.y + f.y + Math.sin(t * 0.8) * 0.12, s.z - x * w + z * c), Q.setFromEuler(E.set(0, s.a + Math.sin(time.value * 9 + f.p) * 0.22, 0)), O.set(1, 1, 1))); } } schools.m.instanceMatrix.needsUpdate = true;
  }
  function buildCamp() {
    camp = new THREE.Group(); const put = (n, x, z, rot = 0, s = 1) => { const m = model(n); m.position.set(x, heightAt(x, z) - 0.04, z); m.rotation.y = rot; m.scale.setScalar(s); camp.add(m); return m; }, box = (x, z, rot, hx, hz) => solids.push({ x, z, rot, hx, hz, camp: 1 }); put('fishrack', CAMP.x - 3.2, CZ - 3.4, 0.5); box(CAMP.x - 3.2, CZ - 3.4, 0.5, 1.9, 0.7); put('fishrack', CAMP.x - 4.6, CZ + 3.6, 1.2); box(CAMP.x - 4.6, CZ + 3.6, 1.2, 1.9, 0.7); put('seachest', CAMP.x, CZ, Math.PI / 2 + 0.2); box(CAMP.x, CZ, Math.PI / 2 + 0.2, 0.55, 0.4); put('nets', CAMP.x + 1, CZ - 8, 0.4); box(CAMP.x + 1, CZ - 8, 0.4, 2.1, 0.4); for (const [x, z, k] of [[1.6, 2.4, 1], [2.3, 3, 2], [1.7, 3.3, 1]]) put('crabpot' + k, CAMP.x + x, CZ + z, x * 3); camp.traverse(o => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } }); scene.add(camp);
  }
  function show(eye) {
    const want = !off(), vis = want && eye.x > 200 && eye.x < 1500 && !q.below(eye.x); if (vis && !camp) buildCamp(); if (camp) camp.visible = vis; if (want !== show.was && camp) { show.was = want; for (let i = q.solid.length; i--;) if (q.solid[i].camp) q.solid.splice(i, 1); if (want) q.solid.push(...solids); }
    near = vis && eye.x > 330; if (!root) { if (!near) return false; root = new THREE.Group(); scene.add(root); } root.visible = near; return near;
  }
  /** Runs once a frame on both computers, after everybody has moved. */
  function tick(dt, going) {
    const eye = q.camera.position, P = q.me(); if (!q.two() && !q.guest()) { seat[1] = -1; } if (off() || q.trip()) { if (inBoat() && q.trip()) { seat[me()] = -1; Object.assign(hull[me()], LAND[me()], { v: 0 }); } if (off()) seat[me()] = -1; } if (P.hp <= 0 && inBoat()) { seat[me()] = -1; } if (!off()) hulls(dt); if (going) { if (!q.guest()) run(dt); fly(dt); if (on()) breathe(dt); }
    if (going && on() && !S.seen && P.x > 385 && !q.guest() && !q.away(P)) { S.seen = 1; q.say('The sea. There is a fishing camp on the beach, south of here. Swim, dive, or make a boat'); }
    if (!show(eye)) return; draw(dt); floor(eye); shoal(eye, wetEye, dt);
  }
  let wetEye = false;
  /** Colours the water when the eye is under it. Returns true then, so the sky can be put away. */
  function light(fog, night, sky, tops) {
    const e = q.camera.position, w = !off() && e.x > 400 && e.x < 1500 && !q.below(e.x) && offing(e.x, e.z) > 0 && e.y < surf(e.x, e.z) - 0.03; if (w !== wetEye) { wetEye = w; sky.visible = !w; scene.background = w ? new THREE.Color() : null; if (ceil) ceil.visible = w; } if (!w) return false;
    const d = clamp(-e.y / 11, 0, 1), k = 1 - 0.86 * night; fog.color.setRGB(lerp(0.055, 0.012, d) * k, lerp(0.27, 0.115, d) * k, lerp(0.31, 0.17, d) * k); fog.density = lerp(0.052, 0.068, d); scene.background.copy(fog.color); for (const t of tops) t.visible = false; { const g = AIR.glow.value; g.x = g.y = g.z = 0; }
    if (!ceil) { ceil = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 1, 1).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { t: time, c: { value: fog.color }, e: { value: e }, d: { value: 0 }, n: { value: 0 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying vec3 w;uniform vec3 c,e;uniform float t,d,n;float r(vec2 p){float a=0.;for(int i=0;i<3;i++){p+=sin(p.yx*1.7+t*vec2(.9,1.1))*.35;a+=abs(sin(p.x)+cos(p.y));p=p*1.9+3.;}return a/6.;}void main(){float l=length(w-e),k=(e.y-w.y)/-l;float win=smoothstep(.52,.78,k+(r(w.xz*.9)-.5)*.16);float g=pow(max(0.,1.-r(w.xz*.55)),3.);vec3 b=mix(c*1.35,vec3(.55,.9,.95)*(1.-n*.88),win*.8)+vec3(.5,.8,.8)*g*.8*(1.-n*.9);gl_FragColor=vec4(mix(c,b,exp(-l*l*d*d)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); ceil.frustumCulled = false; scene.add(ceil); }
    ceil.visible = true; ceil.position.set(e.x, Math.max(surf(e.x, e.z), e.y + 0.05), e.z); ceil.material.uniforms.d.value = fog.density * 0.72; ceil.material.uniforms.n.value = night; return true;
  }
  /** The other player's body: lying along the water when they swim under, sitting when they row. */
  function mate(av) { const i = 1 - me(), r = av.m.root; if (off()) return; if (seat[i] >= 0 && boat()) { const h = hull[seat[i]], w = spot(h, seat[i] === i ? boat().seat : boat().mate); r.position.set(w.x, h.y - 0.52, w.z); av.x = w.x; av.z = w.z; r.rotation.set(0, h.yaw, 0); av.m.legL.rotation.x = av.m.legR.rotation.x = -1.42; if (Math.abs(h.v) > 0.4 && seat[i] === i && av.m.armL) { const a = Math.sin((hullM[seat[i]]?.ph || 0)) * 0.45 - 1; av.m.armL.rotation.x = av.m.armR.rotation.x = a; } return; } const A = q.mate(); if (!A || !wetAt(A.x, A.z) || q.away(A)) return; const top = surf(A.x, A.z) - 1.22; if (heightAt(A.x, A.z) > top - 0.3) return; const k = smooth(0.1, 0.7, top - A.y); r.position.y = A.y + k * 0.5; r.rotation.order = 'YXZ'; r.rotation.x = 1.15 * k; av.m.legL.rotation.x = Math.sin(time.value * 5) * 0.4; av.m.legR.rotation.x = -av.m.legL.rotation.x; av.my = r.position.y; }

  // ---------- Saving and playing together ----------
  const r2 = v => Math.round(v * 100) / 100, KN = ['whale', 'sword', 'crab'], ST = ['swim', 'blow', 'sound', 'run', 'spent', 'ram', 'dead', 'leap', 'mad', 'walk'];
  return {
    move, focus, use, goal, strike, armed, aim, cmd, tick, light, mate, reach, guideRow, campMenu, board, leave, happen: (k, ...a) => happen(k, ...a), mend: mendSea, inBoat, armedAt: armed,
    get S() { return S; }, get list() { return list; }, get beds() { return layBeds(); }, hull, seat, air, CAMP, LAND, left, job, add, hit, get under() { return wetEye; }, get diving() { return under; }, get shots() { return shots; }, stock: () => { slowT = 0; }, get stats() { return { pool: pool.size, near }; },
    idle() { low = 0; under = false; }, /** Where soldiers wait when their leader swims or rows off. */ shore: h => !off() && h.x > 400 && (h.y < -0.6 || (i => i >= 0 && seat[q.guest() ? me() : i] >= 0)(q.heroes().indexOf(h))) && wetAt(h.x, h.z) ? [shoreX(h.z) - 7, h.z] : null,
    lift: () => -(inBoat() ? 0.5 : 1.05 * low), busy: () => inBoat() || under, dry: h => { const i = q.heroes().indexOf(h); return i >= 0 && seat[q.guest() ? me() : i] >= 0; }, find: () => { guide = 1; },
    key(code) { if (off() || !['KeyB', 'KeyX', 'KeyL', 'KeyV'].includes(code) || (!inBoat() && !under)) return false; if (code === 'KeyB') q.note(inBoat() ? 'You can build when you are back on land' : 'Not under water'); return true; },
    hud: () => ({ show: air.v < lung().air - 0.05 && !off(), v: air.v / lung().air * 100 }),
    safe(p) { return !off() && wetAt(p.x, p.z) && heightAt(p.x, p.z) < -1 && !q.pier(p) ? { ...p, x: LAND[me()].x - 6, z: LAND[me()].z } : p; },
    marks(dot) { if (off() || q.me().x < 300) return; dot(CAMP, 7, '#ffd9a0'); if (!near) return; for (const o of S.pots) dot({ x: o[0], z: o[1] }, 4, o[2] >= 1 ? '#ff9a5a' : '#c9a13f'); if (S.boat) hull.forEach((h, i) => { if (i === me() || q.two()) dot(h, 5, i === me() ? '#ffffff' : '#ffd35a'); }); for (const c of list) if (c.k === 'whale') dot(c, 8, c.st === 'dead' ? '#9fb4bd' : '#5fb0d0', c.w === job().w && !!whaleJob()); },
    pose: () => { const h = hull[me()]; return off() ? [0, 0, 0, 0, 0] : [seat[me()] + 1, h.x, h.z, h.yaw, h.v]; },
    readPose(a) { const i = 1 - me(), h = hull[i]; if (a.length < 5 || off()) return; seat[i] = S.boat ? clamp(a[0] | 0, 0, 2) - 1 : -1; if (a[1] < 380) return; h.tx = clamp(a[1], 380, 1290); h.tz = clamp(a[2], -1290, 1290); h.tyaw = wrap(a[3]); h.v = clamp(a[4], -12, 12); },
    data: () => S, load(d) { S = mendSea(d); list = []; for (const s of shots) if (s.m) scene.remove(s.m); shots = []; seat[0] = seat[1] = -1; LAND.forEach((l, i) => Object.assign(hull[i], l, { v: 0, tx: undefined })); bedSeed = null; guide = 0; said = {}; air.v = lung().air; low = 0; under = false; cellAt = ''; slowT = 0; for (const g of potM) root?.remove(g); potM = []; },
    /** Quick: the animals, while anybody is by the sea. */
    row: () => list.length ? list.map(c => [c.id, KN.indexOf(c.k), c.w, r2(c.x), r2(c.y), r2(c.z), r2(c.yaw), r2(c.v), ST.indexOf(c.st), r2(c.hp), c.pins, c.line, c.tow, r2(c.pitch || 0), c.landed ? 1 : 0]) : 0,
    see(l) { const was = new Map(list.map(c => [c.id, c])); list = (Array.isArray(l) ? l : []).slice(0, 40).filter(a => Array.isArray(a) && a.length === 15 && a.every(Number.isFinite) && KN[a[1]]).map(a => { const c = was.get(a[0]) || { id: a[0], k: KN[a[1]], w: clamp(a[2] | 0, 0, 2) }; [c.x, c.y, c.z, c.yaw, c.v] = a.slice(3, 8); c.st = ST[a[8]] || 'swim'; c.hp = a[9]; c.max = c.k === 'whale' ? WHALES[c.w].hp : 110; c.pins = a[10]; c.line = clamp(a[11] | 0, -1, 1); c.tow = clamp(a[12] | 0, -1, 1); c.pitch = a[13]; c.landed = a[14]; return c; }); },
    slow: () => S, seeSlow(d) { const b = S.boat; S = mendSea(d); if (!b && S.boat) hull.forEach((h, i) => { if (i === me()) Object.assign(h, LAND[i], { v: 0 }); }); },
  };
}
