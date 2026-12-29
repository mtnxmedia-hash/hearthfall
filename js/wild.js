// The open land past the mountains: snow to the north, gold hills to the south, autumn woods to the west, lakes to the east.
// The shape of the ground is the same in every world. What stands on it comes from the world's own seed.
import * as THREE from 'three';
import * as W from './world.js';
import { ART, SOLID, SOLID_FAR, LEAF, LEAF_FAR, nearU } from './art.js';
import { MAT, GLOW } from './models.js';
const { clamp, lerp, smooth, noise, fbm, riverX, rng, shoreX } = W;

export const LIM = 1290;            // as far as anybody can walk
const EDGE = 282, OLD = 330;        // ground up to EDGE never changes; the old ground mesh reaches OLD
const TILE = 110, C = 2, K = 55;    // a tile is 55 cells of 2 m, on the old lattice
const T0 = -14, TN = 28;            // tiles run from -14 to 13, which is 1540 m each way
export const REGION = {
  north: { n: 'The White Reach', say: 'The White Reach. Snow lies here all year' }, south: { n: 'The Gold Hills', say: 'The Gold Hills. Long grass, warm wind' },
  west: { n: 'The Russet Woods', say: 'The Russet Woods. It is always autumn here' }, east: { n: 'The Lake Country', say: 'The Lake Country. Still water, and plenty of it' },
};
const RN = ['north', 'south', 'west', 'east'], WAY = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };

// ---------- The shape of the land ----------
const R4 = [0, 0, 0, 0];
/** How much of each region is here: north, south, west, east, adding up to one. The answer is reused, so read it at once. */
function region(x, z) {
  const X = x + (fbm(x * 0.004 + 3, z * 0.004 + 8, 2) - 0.5) * 300, Z = z + (fbm(x * 0.004 + 41, z * 0.004 + 77, 2) - 0.5) * 300, q = 1 / (X * X + Z * Z + 1), p = v => { const c = v * v * q; return c * c * c; }, a = p(X), b = p(Z), s = a + b;
  R4[0] = Z < 0 ? b / s : 0; R4[1] = Z >= 0 ? b / s : 0; R4[2] = X < 0 ? a / s : 0; R4[3] = X >= 0 ? a / s : 0; return R4;
}
export function regionAt(x, z) { const r = region(x, z); let b = 0; for (let i = 1; i < 4; i++) if (r[i] > r[b]) b = i; return RN[b]; }
const rim = (x, z) => Math.max(Math.abs(x), Math.abs(z));
const outerAt = (x, z) => smooth(356, 480, rim(x, z) + (noise(x * 0.012 + 7, z * 0.012 + 3) - 0.5) * 50);
const passZ = x => (x < 0 ? -60 : 10) + 9 * Math.sin((Math.abs(x) - EDGE) * 0.02);
/** Distance to the nearest trail out of the valley. */
const trailD = (x, z) => Math.min(Math.abs(x) >= EDGE - 14 ? Math.abs(z - passZ(x)) : 999, Math.abs(z) >= EDGE - 14 ? Math.abs(x - riverX(z) + 19) : 999);
const TARN = [-1, 1].map(s => ({ x: riverX(s * 800), z: s * 800, r: 72 }));

/** The land before anything is built on it. */
function natural(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), m = Math.max(ax, az), outer = outerAt(x, z), rd = Math.abs(x - riverX(z)); let h = 0;
  if (outer < 1) { // the mountains, exactly as the valley has them, with ways through
    const pw = Math.max(ax > EDGE ? smooth(34, 12, Math.abs(z - passZ(x))) : 0, az > EDGE ? smooth(54, 27, rd) : 0) * smooth(EDGE, 300, m), L = W.LAKE;
    h = 1.4 + Math.pow(fbm(x * 0.013 + 40, z * 0.013 + 12, 5), 1.7) * 17; h += smooth(0.5, 0.78, fbm(x * 0.011 + 90, z * 0.011 + 33, 3)) * 20;
    const ld = Math.hypot(x - L.x, z - L.z); if (ld < L.r * 1.25 + 4) h = lerp(-2.6, h, smooth(L.r * 0.62, L.r * 1.25, ld + (noise(x * 0.09, z * 0.09) - 0.5) * 7));
    if (pw > 0) h = lerp(h, 3 + fbm(x * 0.013 + 40, z * 0.013 + 12, 2) * 6, pw * 0.85);
    h += smooth(284, 332, m + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 26) * (34 + fbm(x * 0.045 + 7, z * 0.045, 4) * 46) * (1 - pw);
  }
  if (outer > 0) {
    const [n, s, w, e] = region(x, z); let g = 0;
    if (n > 0.002) { const r = 1 - Math.abs(2 * fbm(x * 0.0052 + 60, z * 0.0052 + 20, 4) - 1); g += n * (4 + Math.pow(fbm(x * 0.009 + 11, z * 0.009 + 5, 4), 1.6) * 26 + Math.pow(r, 9) * 34 * smooth(0.42, 0.6, fbm(x * 0.004 + 9, z * 0.004 + 2, 2))); }
    if (s > 0.002) g += s * (3.5 + smooth(0.22, 0.8, fbm(x * 0.0085 + 70, z * 0.0085 + 31, 2)) * 34 + fbm(x * 0.03 + 4, z * 0.03 + 9, 3) * 3);
    if (w > 0.002) g += w * (3.5 + Math.pow(fbm(x * 0.012 + 22, z * 0.012 + 64, 4), 1.5) * 27);
    if (e > 0.002) { const L = fbm(x * 0.0082 + 15, z * 0.0082 + 90, 3), k = smooth(0.49, 0.42, L); g += e * lerp(1.9 + fbm(x * 0.014 + 81, z * 0.014 + 7, 4) * (2.5 + 17 * smooth(0.48, 0.66, L)), -1.2, k * smooth(0.25, 0.6, e)); }
    h = lerp(h, g, outer);
  }
  if (rd < 74 && az > EDGE) { const run = smooth(815, 790, az); if (outer > 0) h = lerp(h, 1.7 + rd * 0.02, smooth(70, 22, rd) * outer * run * 0.88); h = lerp(h, -0.95, smooth(15, 5.5, rd) * run); }
  if (az > 680 && az < 920) { const t = TARN[z < 0 ? 0 : 1], d = Math.hypot(x - t.x, z - t.z); if (d < 110) h = lerp(-1.2, h, smooth(t.r * 0.62, t.r * 1.25, d + (noise(x * 0.05, z * 0.05) - 0.5) * 24)); }
  const sea = x > 330 ? x - shoreX(z) : -999, wall = m > 1150 ? smooth(4, -110, sea) : 0;
  if (sea > -120) { // beach, then a bed that falls away. Here and there the land stands up as a headland
    const rough = smooth(0.52, 0.7, fbm(x * 0.011 + 31, z * 0.011 + 57, 3)) * smooth(60, 110, Math.abs(z - 10)), beach = sea < 0 ? 0.25 - sea * 0.045 : Math.max(-10, -sea * 0.075 - 0.05 + (noise(x * 0.05, z * 0.05) - 0.5) * smooth(10, 60, sea) * 2);
    h = lerp(h, beach, smooth(-118 + rough * 100, -10 + rough * 12, sea)); }
  if (wall) h += wall * smooth(1215, 1425, m + (noise(x * 0.015, z * 0.015) - 0.5) * 60) * 150; // the end of the world is a wall of rock
  return h;
}

// ---------- What stands where ----------
const mix = (...a) => { let h = 2166136261; for (const v of a) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; } return h >>> 0; };
const CELL = 230, FIRST = { north: ['Frost', 'Rime', 'Wolf', 'Pale', 'Hoar', 'Skarn', 'Winter', 'Raven', 'Flint', 'Bleak'], south: ['Gold', 'Barley', 'Sun', 'Lark', 'Honey', 'Amber', 'Hare', 'Wheat', 'Poppy', 'Broom'], west: ['Russet', 'Ember', 'Crow', 'Bracken', 'Owl', 'Thorn', 'Rook', 'Hollow', 'Maple', 'Badger'], east: ['Reed', 'Heron', 'Mist', 'Otter', 'Silver', 'Willow', 'Swan', 'Still', 'Lily', 'Kingfisher'] };
const LAST = ['wick', 'holt', 'fell', 'stead', 'ham', 'den', 'combe', 'gate', 'moor', 'ridge', 'ley', 'garth'];
const TITLE = { ruin: ['$ Abbey', 'The ruins of $', '$ Priory', 'Old $ Keep'], camp: ['The $ camp', 'The $ outlaws', 'The $ hideout'], circle: ['The $ Stones', 'The $ Ring'], wreck: ['The wreck at $', 'The $ wreck'], village: ['$'], view: ['$ Beacon', '$ Lookout', '$ Cairn'] };
/** Before there are houses there are no ruins, wagons or towers either: the same places, as the first people would find them. */
const OLD_KIND = { ruin: 'circle', wreck: 'view' }, OLD_TITLE = { ruin: ['The $ Stones', 'The $ Ring'], camp: ['The $ strangers'], circle: ['The $ Stones', 'The $ Ring'], wreck: ['$ Cairn'], village: ['The $ kin'], view: ['$ Cairn'] };
const SIZE = { ruin: 13, camp: 17, circle: 12, wreck: 12, village: 25, view: 9 };
const tierOf = (x, z) => rim(x, z) < 620 ? 1 : rim(x, z) < 900 ? 2 : 3;
/** Is this a spot you could level off and build on? */
function fits(x, z, r) {
  const m = rim(x, z); if (m < 400 + r || m > 1175 || (x > 330 && x - shoreX(z) > -34 - r) || Math.abs(x - riverX(z)) < 34 + r || (m < 720 && trailD(x, z) < r + 6)) return false; const h = natural(x, z); if (h < 2.2) return false;
  for (let i = 0; i < 8; i++) { const a = i * 0.785, q = natural(x + Math.sin(a) * r * 1.3, z + Math.cos(a) * r * 1.3); if (q < 1.1 || Math.abs(q - h) > r * 0.5) return false; } return true;
}
const DOOR = ['cave', 'tomb', 'mine', 'ruin'], plans = new Map();
/** Every place in one world. The same seed always gives the same list. */
function plan(seed) {
  seed |= 0; if (plans.has(seed)) return plans.get(seed); const L = [], D = [], used = new Set();
  for (let cx = -6; cx < 6; cx++) for (let cz = -6; cz < 6; cz++) {
    const r = rng(mix(seed, cx + 50, cz + 90, 7)), roll = r(), nm = r(), nl = r(), tl = r(), rot = r() * 6.283, luck = r(), pick = ['ruin', 'camp', 'circle', 'wreck', 'view', 'village'], cut = [0.22, 0.44, 0.57, 0.69, 0.83, 1.01], kind = pick[cut.findIndex(c => roll < c)]; let best = null, bh = -99;
    for (let i = 0; i < 16; i++) { const x = (cx + 0.5) * CELL + (r() - 0.5) * 165, z = (cz + 0.5) * CELL + (r() - 0.5) * 165; if (!fits(x, z, SIZE[kind])) continue; const h = kind === 'view' ? natural(x, z) : 0; if (h > bh) { bh = h; best = [x, z]; } if (kind !== 'view') break; }
    if (!best) continue; const x = Math.round(best[0]), z = Math.round(best[1]), reg = regionAt(x, z), F = FIRST[reg]; let i = (nm * 10) | 0, j = (nl * 12) | 0, n = F[i] + LAST[j]; while (used.has(n)) { j = (j + 1) % 12; if (j === ((nl * 12) | 0)) i = (i + 1) % 10; n = F[i] + LAST[j]; } used.add(n);
    L.push({ id: `s${cx + 6}_${cz + 6}`, kind, n: TITLE[kind][(tl * TITLE[kind].length) | 0].replace('$', n), old: OLD_TITLE[kind][(tl * OLD_TITLE[kind].length) | 0].replace('$', n), x, z, r: SIZE[kind], rot, region: reg, tier: tierOf(x, z), chest: kind === 'camp' || luck < { ruin: 0.8, circle: 0.35, wreck: 0.85, view: 0.4, village: 0 }[kind], h: Math.max(2.4, natural(x, z)) });
  }
  RN.forEach((reg, q) => { const r = rng(mix(seed, q, 4242)); for (let depth = 1; depth < 4; depth++) for (let i = 0; i < 1500; i++) {
    const [lo, hi] = [[430, 620], [630, 880], [890, 1150]][depth - 1], far = lo + r() * (hi - lo), side = (r() - 0.5) * 1.5 * far, w = WAY[reg], x = Math.round(w[0] ? w[0] * far : side), z = Math.round(w[1] ? w[1] * far : side);
    if (!fits(x, z, 14) || regionAt(x, z) !== reg || L.some(s => Math.hypot(s.x - x, s.z - z) < s.r * 2 + 46) || D.some(s => Math.hypot(s.x - x, s.z - z) < 180)) continue;
    D.push({ id: `d_${reg}_${depth}`, x, z, rot: Math.atan2(-x, -z), region: reg, depth, kind: DOOR[(q + depth) % 4], r: 14, h: Math.max(2.4, natural(x, z)) }); break; } });
  const H = []; RN.forEach((reg, q) => { const r = rng(mix(seed, q, 9191)); for (let depth = 1; depth < 4; depth++) for (let i = 0; i < 2500; i++) { // people who live out here: a village, a town and a stronghold in each region
    const [lo, hi] = [[450, 660], [660, 900], [880, 1130]][depth - 1], R = [27, 31, 38][depth - 1], far = lo + r() * (hi - lo), side = (r() - 0.5) * 1.6 * far, w = WAY[reg], x = Math.round(w[0] ? w[0] * far : side), z = Math.round(w[1] ? w[1] * far : side), slack = i > 1600 ? 0.72 : 1;
    if (!fits(x, z, R * slack) || regionAt(x, z) !== reg || (x > 330 && x - shoreX(z) > -R * 2 - 12) || Math.abs(x - riverX(z)) < R * 2 + 22 || TARN.some(t => Math.hypot(t.x - x, t.z - z) < 110 + R * 2) || [...L, ...D].some(s => Math.hypot(s.x - x, s.z - z) < s.r * 2 + R * 2 * slack + 4) || H.some(s => Math.hypot(s.x - x, s.z - z) < 250)) continue;
    const F = FIRST[reg]; let k = (r() * 120) | 0, n = F[k % 10] + LAST[(k / 10) | 0]; while (used.has(n)) { k = (k + 1) % 120; n = F[k % 10] + LAST[(k / 10) | 0]; } used.add(n); H.push({ id: `h_${reg}_${depth}`, kind: 'hold', n, x, z, r: R, rot: Math.atan2(-x, -z), region: reg, depth, h: Math.max(2.4, natural(x, z)) }); break; } });
  const p = { L, D, H, all: [...L, ...D, ...H], by: new Map(L.map(s => [s.id, s])) }; plans.set(seed, p); if (plans.size > 3) plans.delete(plans.keys().next().value); return p;
}
/** Where dungeon doors stand: level ground 14 m across each way, sloping back into the land by 28 m, with no trees on it.
 *  rot turns a model so its +z side looks back toward the valley. depth 1 is near, 3 is far. There are up to 12, three in each region. */
export function dungeonSites(seed) { return plan(seed).D.map(({ id, kind, x, z, rot, region, depth }) => ({ id, kind, x, z, rot, region, depth })); }
/** Where people live out here: up to 12 places, three in each region. rot turns the gate toward the valley. */
export const holdSites = seed => plan(seed).H;
/** The landmarks of a world: {id, kind, n, x, z, r, rot, region, tier, chest}. */
export const landmarks = seed => plan(seed).L;

// ---------- Height, one lattice point at a time ----------
let seedNow = 1, tiles = new Array(TN * TN), version = 0;
class Tile { constructor(tx, tz) { this.tx = tx; this.tz = tz; this.x = tx * TILE; this.z = tz * TILE; this.h = new Float32Array(K * K).fill(NaN); this.sites = plan(seedNow).all.filter(s => Math.hypot(Math.max(this.x - s.x, 0, s.x - this.x - TILE), Math.max(this.z - s.z, 0, s.z - this.z - TILE)) < s.r * 2.1); this.lod = -1; this.mesh = null; this.nodes = null; } }
const tileOf = (tx, tz) => tx < T0 || tz < T0 || tx >= T0 + TN || tz >= T0 + TN ? null : tiles[(tx - T0) * TN + tz - T0] ||= new Tile(tx, tz);
const raw = (x, z, sites) => { let h = natural(x, z); for (const s of sites) { const d = Math.hypot(x - s.x, z - s.z); if (d < s.r * 2) h = lerp(s.h, h, smooth(s.r, s.r * 2, d)); } return h + (noise(x * 0.35, z * 0.35) - 0.5) * 0.22; };
let lx = 999, lz = 999, lt = null;
/** Height at a lattice point. gi and gj count 2 m steps from the middle of the valley. */
function vh(gi, gj) {
  if (Math.abs(gi) * C <= EDGE && Math.abs(gj) * C <= EDGE) return W.heightAt(gi * C, gj * C);
  const tx = Math.floor(gi / K), tz = Math.floor(gj / K); if (tx !== lx || tz !== lz) { lx = tx; lz = tz; lt = tileOf(tx, tz); } if (!lt) return gi * C > 1000 ? -10 : 150;
  const k = (gj - tz * K) * K + gi - tx * K, v = lt.h[k]; return v === v ? v : lt.h[k] = Math.fround(raw(gi * C, gj * C, lt.sites)); // rounded as the store rounds it, so the first answer is also every later one
}
/** Height of the ground out here, triangle for triangle. Works anywhere outside the valley, drawn or not. */
export function wildHeight(x, z) {
  const gx = clamp(x, -1538, 1538) / C, gz = clamp(z, -1538, 1538) / C, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  if (fx + fz <= 1) { const a = vh(i, j); return a + (fx && fx * (vh(i + 1, j) - a)) + (fz && fz * (vh(i, j + 1) - a)); }
  const c = vh(i + 1, j + 1); return c + (1 - fx) * (vh(i, j + 1) - c) + (1 - fz) * (vh(i + 1, j) - c);
}
/** Lays out another world's places. The hills themselves do not move. */
export function useSeed(seed) { seed = Number.isFinite(seed) ? seed | 0 : 1; if (seed === seedNow) return false; seedNow = seed; tiles = new Array(TN * TN); lx = 999; lt = null; version++; return true; }
const slope = (x, z) => W.slopeAt(x, z);

// ---------- Saved state ----------
const okId = k => typeof k === 'string' && k.length < 16 && /^[a-z]+[\w:]*$/.test(k), okTile = k => typeof k === 'string' && /^-?\d{1,2},-?\d{1,2}$/.test(k);
/** Fills in anything an older or damaged save is missing. */
export function mendWild(d) {
  const s = { found: {}, felled: {} }; if (!d || typeof d !== 'object') return s;
  if (d.found && typeof d.found === 'object') for (const k of Object.keys(d.found).slice(0, 400)) if (okId(k)) s.found[k] = d.found[k] === 2 ? 2 : 1;
  if (d.felled && typeof d.felled === 'object') for (const k of Object.keys(d.felled).slice(0, 800)) { const t = d.felled[k]; if (!okTile(k) || !t || typeof t !== 'object') continue; const o = {}; let n = 0; for (const i of Object.keys(t).slice(0, 400)) if (/^\d{1,3}$/.test(i) && Number.isFinite(t[i])) { o[i] = clamp(t[i], 0, 3000); n++; } if (n) s.felled[k] = o; }
  return s;
}

// ---------- Colour and surface ----------
const PT = { path: 0, litter: 0, rock: 0, snow: 0, r: 1, g: 1, b: 1, o: 0 };
/** Matches the way the valley floor is painted, then lets each region have its way. */
function paint(gi, gj, x, z, y, s) {
  const n = fbm(x * 0.04, z * 0.04, 3), wood = fbm(x * 0.022 + 5, z * 0.022 + 80, 3), sand = smooth(1.5, 0.5, y), o = outerAt(x, z), m = rim(x, z), k = 0.94 + noise(gi, gj) * 0.12, dry = smooth(0.42, 0.28, n), lush = smooth(0.45, 0.62, n), b = 1 + sand * 0.5;
  let path = sand, lit = smooth(0.44, 0.6, wood) * 0.92, snow = smooth(38, 50, y + n * 10) * smooth(1.7, 0.7, s), r = k * b * (1 + dry * 0.35 - lush * 0.16), g = k * b * (1 + dry * 0.12), bl = k * b * (1 - lush * 0.12);
  if (m < 700) path = Math.max(path, smooth(3.6, 1.2, trailD(x, z) + (noise(x * 0.5, z * 0.5) - 0.5) * 2) * smooth(700, 600, m) * 0.95);
  if (o > 0) { const [N, S, Wt, E] = region(x, z), v = (n - 0.5) * 1.2, S1 = S * o, W1 = Wt * o, E1 = E * o; snow = Math.max(snow * (1 - o * clamp(S1 + E1 * 0.7, 0, 1)), smooth(0.3, 0.62, N + v * 0.5) * o * smooth(1.35, 0.75, s) * smooth(-0.6, 0.5, y));
    lit = clamp(lit * (1 - S1 * 0.85 - E1 * 0.4) + W1 * (0.34 + v * 0.7), 0, 0.95); r *= 1 + S1 * 0.95 + W1 * 0.45; g *= 1 + S1 * 0.32 - W1 * 0.02 + E1 * 0.06; bl *= 1 - S1 * 0.42 - W1 * 0.32; }
  if (m > 380) for (const q of plan(seedNow).H) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > q.r * 2.3 || Math.abs(dz) > q.r * 2.3) continue; const c = Math.cos(q.rot), w = Math.sin(q.rot), lx = dx * c - dz * w, lz = dx * w + dz * c, f = (noise(x * 0.4, z * 0.4) - 0.5) * 7, p = Math.max(smooth(q.r * 0.86, q.r * 0.5, Math.hypot(dx, dz) + f), lz > 0 ? smooth(4, 1.6, Math.abs(lx) + f * 0.25) * smooth(q.r * 2.2, q.r * 1.5, lz) : 0) * 0.93; path = Math.max(path, p); snow *= 1 - p * 0.92; }
  PT.path = path; PT.litter = lit * (1 - path); PT.rock = smooth(0.55, 0.95, s); PT.snow = snow; PT.r = r; PT.g = g; PT.b = bl; PT.o = o; return PT;
}

// ---------- The land you can see ----------
const LOD = [1, 3, 8].map(step => { const q = []; for (let i = 0; i < K; i += step) q.push(i); if (step === 8) q.pop(); q.push(K); return q; }), SKIRT = [3, 6, 16];
const indexOf = n => { // the grid, then a skirt round the edge that hides the join between fine and coarse ground
  const q = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, d = a + 1, b = a + n, c = b + 1; q.push(a, b, d, b, c, d); }
  for (let e = 0; e < 4; e++) for (let i = 0; i < n - 1; i++) { const at = k => e === 0 ? k : e === 1 ? (n - 1) * n + k : e === 2 ? k * n : k * n + n - 1, a = at(i), b = at(i + 1), c = n * n + e * n + i, d = c + 1; q.push(a, b, c, b, d, c, a, c, b, b, c, d); } return new THREE.BufferAttribute(new Uint16Array(q), 1);
};
const AMOUNT = { tree: 36, bush: 70, stone: 160, gold: 140, iron: 180 }, RAD = { tree: 0.45, bush: 0.7, stone: 1.3, gold: 1.3, iron: 1.3 }, RICH = { north: ['iron', 'stone', 'iron', 'gold'], south: ['gold', 'bush', 'gold', 'stone'], west: ['bush', 'stone', 'bush', 'iron'], east: ['bush', 'gold', 'stone', 'bush'] };
const M4 = new THREE.Matrix4(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();

/** The living half: ground, trees, grass and places, brought in and out around whoever is out here. */
export function wild(d) {
  const { scene, nodes, solid } = d, group = new THREE.Group(); scene.add(group);
  let S = mendWild(null), job = null, jobs = [], planT = 0, stamp = version, on = false, homeSkirt = null, folkT = 0, foundT = 1, campT = 0, growT = 0, dirty = true, spot = [1e9, 0], doors = null, old = !!d.stone(), roamT = 6, deerT = 2;
  const kindOf = s => old && OLD_KIND[s.kind] || s.kind, nameOf = s => old ? s.old : s.n, off = () => !!d.off();
  const eye = new THREE.Vector3(), grid = new Map();
  const pools = [[], [], []], index = LOD.map(q => indexOf(q.length)), shown = new Set(), live = new Set(), news = { found: {}, nodes: new Map() }, stat = { ms: 0, worst: 0, frames: 0, over: 0, step: 0, why: '', log: [] };

  // Ground
  const blank = l => { const n = LOD[l].length, v = n * n + 4 * n, g = new THREE.BufferGeometry(), f = (k, s) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v * s), s)); f('position', 3); f('normal', 3); f('color', 3); f('aW', 4); f('aSnow', 1); g.setIndex(index[l]); g.boundingSphere = new THREE.Sphere(); const m = new THREE.Mesh(g, d.terrain.material); m.receiveShadow = true; m.matrixAutoUpdate = false; return m; };
  function normal(gi, gj, a, k) { const E = vh(gi + 1, gj), Q = vh(gi - 1, gj), N = vh(gi, gj - 1), Z = vh(gi, gj + 1), sw = vh(gi - 1, gj + 1), ne = vh(gi + 1, gj - 1), x = -(2 * (E - Q) + Z - sw + ne - N), z = -(2 * (Z - N) + sw - Q + E - ne), l = 1 / Math.hypot(x, 12, z); a[k] = x * l; a[k + 1] = 12 * l; a[k + 2] = z * l; return Math.hypot(E - Q, Z - N) / 4; }
  function* ground(T, l) {
    const q = LOD[l], n = q.length, m = pools[l].pop() || blank(l), A = m.geometry.attributes, P = A.position.array, N = A.normal.array, F = A.color.array, w = A.aW.array, sn = A.aSnow.array; let lo = 1e9, hi = -1e9, im = null, g = null; T.building = m;
    if (l === 0 && !T.map) { T.map = document.createElement('canvas'); T.map.width = T.map.height = K; g = T.map.getContext('2d'); im = g.createImageData(K, K); }
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) {
      const gi = T.tx * K + q[i], gj = T.tz * K + q[j], x = gi * C, z = gj * C, k = j * n + i, y = vh(gi, gj); P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; if (y < lo) lo = y; if (y > hi) hi = y; const s = normal(gi, gj, N, k * 3), p = paint(gi, gj, x, z, y, s);
      F[k * 3] = p.r; F[k * 3 + 1] = p.g; F[k * 3 + 2] = p.b; w[k * 4] = p.path; w[k * 4 + 1] = p.litter; w[k * 4 + 2] = 0; w[k * 4 + 3] = p.rock; sn[k] = p.snow;
      if (im && i < K && j < K) { const o = (j * K + i) * 4, sh = clamp(1 - N[k * 3] * 0.7, 0.6, 1.35), [N1, S1, W1, E1] = region(x, z), u = p.o; let c = y < 0 ? [70, 120, 150] : [128 + u * (S1 * 72 + W1 * 48), 142 + u * (S1 * 24 - W1 * 34), 88 - u * (S1 * 22 + W1 * 30 - E1 * 4)]; if (y >= 0) { c = c.map((v, e) => lerp(lerp(v * sh, [226, 233, 240][e] * sh, p.snow), [190, 160, 112][e], p.path * 0.7)); } im.data.set([...c, 255], o); }
    } if (l === 0 || j % 4 === 3) yield; }
    if (im) g.putImageData(im, 0, 0);
    for (let e = 0; e < 4; e++) for (let i = 0; i < n; i++) { const a = e === 0 ? i : e === 1 ? (n - 1) * n + i : e === 2 ? i * n : i * n + n - 1, b = n * n + e * n + i; for (let c = 0; c < 3; c++) { P[b * 3 + c] = P[a * 3 + c]; N[b * 3 + c] = N[a * 3 + c]; F[b * 3 + c] = F[a * 3 + c]; } P[b * 3 + 1] -= SKIRT[l]; for (let c = 0; c < 4; c++) w[b * 4 + c] = w[a * 4 + c]; sn[b] = sn[a]; }
    for (const k in A) A[k].needsUpdate = true; m.geometry.boundingSphere.center.set(T.x + 55, (lo + hi - SKIRT[l]) / 2, T.z + 55); m.geometry.boundingSphere.radius = Math.hypot(78, (hi - lo + SKIRT[l]) / 2) + 1;
    T.building = null; drop(T); T.mesh = m; m.visible = true; T.lod = l; group.add(m); shown.add(T);
  }
  const drop = T => { if (T.mesh) { group.remove(T.mesh); pools[T.lod].push(T.mesh); T.mesh = null; T.lod = -1; } shown.delete(T); };
  /** The old ground keeps its shape. Its outer edge gets smooth light, a skirt, and the start of each trail. */
  function mendEdge() {
    const g = d.terrain.geometry, A = g.attributes, N = A.normal.array, w = W.SEG + 1, H = W.SEG / 2, last = W.SEG;
    for (let j = 0; j <= last; j++) for (let i = 0; i <= last; i++) { const x = (i - H) * C, z = (j - H) * C, k = j * w + i; if (i === 0 || j === 0 || i === last || j === last) normal(i - H, j - H, N, k * 3); if (A.aW && rim(x, z) > EDGE - 14) { const t = smooth(3.6, 1.2, trailD(x, z) + (noise(x * 0.5, z * 0.5) - 0.5) * 2) * smooth(EDGE - 14, EDGE, rim(x, z)) * 0.95; if (t > A.aW.array[k * 4]) A.aW.array[k * 4] = t; } }
    A.normal.needsUpdate = true; if (A.aW) A.aW.needsUpdate = true; if (homeSkirt) return; const edge = []; for (let i = 0; i < last; i++) edge.push(i); for (let j = 0; j < last; j++) edge.push(j * w + last); for (let i = last; i > 0; i--) edge.push(last * w + i); for (let j = last; j >= 0; j--) edge.push(j * w);
    const s = new THREE.BufferGeometry(), n = edge.length, ix = []; for (const k in A) { const a = A[k], o = new Float32Array(n * 2 * a.itemSize); edge.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) o[i * a.itemSize + c] = o[(n + i) * a.itemSize + c] = a.array[v * a.itemSize + c]; if (k === 'position') o[(n + i) * 3 + 1] -= 4; }); s.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize)); }
    for (let i = 0; i < n - 1; i++) ix.push(i, i + 1, n + i, i + 1, n + i + 1, n + i, i, n + i, i + 1, i + 1, n + i, n + i + 1); s.setIndex(ix); homeSkirt = new THREE.Mesh(s, d.terrain.material); scene.add(homeSkirt);
  }

  // Trees, berries and ore. Everything keeps the number it was tried with, so a felled tree is always the same tree
  class Node {
    constructor(T, i, type, geo, x, z, s, amount, leaf) { Object.assign(this, { T, i, type, geo, x, z, s, full: amount, leaf, r: RAD[type] * (type === 'tree' ? s : 1), rot: noise(x * 7.1, z * 7.1) * 31, tint: 0.82 + noise(x * 3.3, z * 5.1) * 0.34, far: null }); this.y = W.heightAt(x, z); const f = S.felled[T.tx + ',' + T.tz]?.[i]; this.a = f === undefined ? amount : Math.min(f, amount); }
    get amount() { return this.a; }
    set amount(v) { v = Math.max(0, v); if (v === this.a) return; const was = this.a; this.a = v; note(this); if (was > 0 !== v > 0) { this.draw(); dirty = true; } }
    pose() { return M4.compose(V1.set(this.x, this.y - 0.08, this.z), Q1.setFromAxisAngle(UP, this.rot), V2.setScalar(this.a > 0 ? this.s : 0)); }
    shade(leaf) { return leaf && this.leaf ? COL.copy(this.leaf) : this.type === 'iron' ? COL.setRGB(this.tint * 0.78, this.tint * 0.42, this.tint * 0.3) : COL.setRGB(this.tint, this.tint, this.tint * 0.95); }
    draw() { if (this.far) for (const m of this.far) { m.setMatrixAt(this.k, this.pose()); m.instanceMatrix.needsUpdate = true; } }
    /** Felled or used up. Nodes.remove hands over to this. */
    wild(fx, dx = 1, dz = 0) {
      this.amount = 0; if (!fx || this.type !== 'tree') return; const piv = new THREE.Group(); piv.position.set(this.x, this.y, this.z);
      for (const [g, m, leaf] of parts(this.geo, 0)) { const o = new THREE.InstancedMesh(g, m, 1); o.setMatrixAt(0, M4.compose(V1.set(0, 0, 0), Q1.setFromAxisAngle(UP, this.rot), V2.setScalar(this.s))); o.setColorAt(0, this.shade(leaf)); o.castShadow = true; o.frustumCulled = false; piv.add(o); }
      scene.add(piv); nodes.falling.push({ piv, t: 0, ax: new THREE.Vector3(dz, 0, -dx).normalize() });
    }
  }
  const parts = (g, far) => { if (!nodes.art) return [[nodes.geos[g], MAT, 0]]; const a = nodes.art[g][far], tree = /pine|oak|birch|dead/.test(g); return [[a.wood, far ? SOLID_FAR : SOLID, 0], ...(a.leaf ? [[a.leaf, far ? LEAF_FAR : LEAF, 1]] : [])]; };
  const key8 = (x, z) => Math.floor(x / 8) * 1000 + Math.floor(z / 8), LEAVES = { west: [[2.9, 0.85, 0.35], [3.1, 1.45, 0.3], [2.4, 0.55, 0.3], [2.2, 1.3, 0.4]], south: [[1.7, 1.25, 0.5], [1.4, 1.2, 0.6]], north: [[1.5, 1.7, 2.3], [1.9, 2.1, 2.9]], east: [[0.9, 1.05, 0.85], [1.1, 1.15, 0.8]] };
  function* plant(T) {
    const L = [], r = rng(mix(seedNow, T.tx + 40, T.tz + 80, 99)), v = mix(T.tx, T.tz, 5) & 1, keep = T.sites, mid = regionAt(T.x + 55, T.z + 55);
    const clear = (x, z, pad) => { const m = rim(x, z); if (m < EDGE + 3 || m > LIM + 20 || (m < 700 && trailD(x, z) < 3.4 + pad)) return false; if (Math.abs(z) > EDGE && Math.abs(z) < 815 && Math.abs(x - riverX(z)) < 13 + pad) return false; for (const s of keep) if (Math.hypot(x - s.x, z - s.z) < s.r + (s.depth ? 7 : 2) + pad) return false; else if (s.kind === 'hold') { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.rot), w = Math.sin(s.rot), lz = dx * w + dz * c; if (lz > 0 && lz < s.r * 2.3 + 6 && Math.abs(dx * c - dz * w) < 5.5 + pad) return false; } /* the road to a gate stays open */ for (const q of signs()) if (Math.hypot(x - q.x, z - q.z) < 3) return false; const h = W.heightAt(x, z); return h > 1.2 && h < 52 && slope(x, z) < 0.78; };
    const put = n => { L.push(n); }, metal = old, near = (x, z, g) => { for (const n of L) if (Math.hypot(n.x - x, n.z - z) < g) return true; return false; };
    for (let i = 0; i < 300; i++) {
      const x = T.x + r() * TILE, z = T.z + r() * TILE, a = r(), b = r(), s = r(), c = r(); if (i % 24 === 23) yield; const w = fbm(x * 0.022 + 5, z * 0.022 + 80, 3), o = outerAt(x, z), [N, So, We, Ea] = region(x, z), thick = smooth(0.4, 0.62, w), want = lerp(thick * 0.55 + 0.03, N * (thick * 0.55 + 0.05) + So * (thick * thick * 0.24 + 0.025) + We * (thick * 0.7 + 0.3) + Ea * (thick * 0.42 + 0.06), o);
      if (a > want || !clear(x, z, 0) || near(x, z, 2.7)) continue; const reg = o < 0.5 ? '' : b < N ? 'north' : b < N + So ? 'south' : b < N + So + We ? 'west' : 'east', high = W.heightAt(x, z) > 16;
      const kind = !reg ? (high ? 'pine' : c < 0.3 ? 'birch' : 'oak') : reg === 'north' ? (c < 0.9 ? 'pine' : 'dead') : reg === 'south' ? 'oak' : reg === 'west' ? (c < 0.55 ? 'oak' : 'birch') : c < 0.5 ? 'birch' : c < 0.85 ? 'oak' : 'pine', q = reg && LEAVES[reg], t = q && q[(noise(x * 1.7, z * 1.7) * q.length) | 0], f = 0.85 + s * 0.3;
      put(new Node(T, i, 'tree', kind + v, x, z, (reg === 'west' ? 0.95 : 0.85) + s * 0.65, AMOUNT.tree, t && new THREE.Color(t[0] * f, t[1] * f, t[2] * f)));
    }
    yield; const far = Math.max(0, (rim(T.x + 55, T.z + 55) - 330) / 900), cx = T.x + 14 + r() * 82, cz = T.z + 14 + r() * 82, type = RICH[mid][(r() * 4) | 0], many = r() < 0.34 + far * 0.4 ? 2 + ((r() * (2 + far * 4)) | 0) : 0;
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, e = 2 + r() * 8, x = cx + Math.sin(a) * e, z = cz + Math.cos(a) * e; if (i >= many || !clear(x, z, 1.5) || near(x, z, 3.2)) continue; const t = metal && (type === 'gold' || type === 'iron') ? 'stone' : type; put(new Node(T, 310 + i, t, t, x, z, 1 + far * 0.35, Math.round(AMOUNT[t] * (1 + far * 2.2)))); }
    T.nodes = L; for (const n of L) { const k = key8(n.x, n.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n); } live.add(T); dirty = true;
  }
  function* trees(T) { // the light version, for a distance
    const by = {}, out = []; for (const n of T.nodes) (by[n.geo] ||= []).push(n);
    for (const g in by) { const ms = []; for (const [ge, ma, leaf] of parts(g, nodes.art ? 1 : 0)) { const m = new THREE.InstancedMesh(ge, ma, by[g].length); by[g].forEach((n, i) => { m.setMatrixAt(i, n.pose()); m.setColorAt(i, n.shade(leaf)); }); m.receiveShadow = true; m.computeBoundingSphere(); ms.push(m); out.push(m); yield; } by[g].forEach((n, i) => { n.far = ms; n.k = i; n.draw(); }); }
    for (const m of out) group.add(m); T.trees = out;
  }
  const clearTile = T => { fell(T); for (const n of T.nodes || []) { const k = key8(n.x, n.z), g = grid.get(k); if (!g) continue; const i = g.indexOf(n); if (i >= 0) g.splice(i, 1); if (!g.length) grid.delete(k); } T.nodes = null; live.delete(T); };
  const fell = T => { if (T.trees) { for (const m of T.trees) { group.remove(m); m.dispose(); } T.trees = null; for (const n of T.nodes) n.far = null; } };
  const near = {}, CAP = 260;
  /** Full detail for whatever stands close by. */
  function closeUp() {
    if (!nodes.art || (!dirty && Math.hypot(eye.x - spot[0], eye.z - spot[1]) < 1.5)) return; dirty = false; spot = [eye.x, eye.z]; const R = nearU.value + 1.6, used = {};
    for (const T of live) { if (rectD(T, eye) > R) continue; for (const n of T.nodes) { if (n.a <= 0 || Math.hypot(n.x - eye.x, n.z - eye.z) > R) continue; const ms = near[n.geo], i = used[n.geo] || 0; if (i >= CAP) continue; used[n.geo] = i + 1; for (const m of ms) { m.setMatrixAt(i, n.pose()); m.setColorAt(i, n.shade(m.leaf)); } } }
    for (const k in near) for (const m of near[k]) { const c = used[k] || 0; if (c || m.count) { m.count = c; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } m.visible = c > 0; }
  }
  const rectD = (T, p) => Math.hypot(Math.max(T.x - p.x, 0, p.x - T.x - TILE), Math.max(T.z - p.z, 0, p.z - T.z - TILE));
  /** Remembers what was cut, for the save and for the friend. */
  function note(n) { const k = n.T.tx + ',' + n.T.tz, F = S.felled; if (n.a >= n.full) { if (F[k]) { delete F[k][n.i]; if (!Object.keys(F[k]).length) delete F[k]; } } else (F[k] ||= {})[n.i] = n.a; news.nodes.set(k + ',' + n.i, n.a >= n.full ? -1 : n.a); }
  function growBack() { // the woods slowly close over where nobody is looking
    const ks = Object.keys(S.felled); if (!ks.length || Math.random() * 300 > ks.reduce((n, k) => n + Object.keys(S.felled[k]).length, 0)) return; const k = ks[(Math.random() * ks.length) | 0], [tx, tz] = k.split(',').map(Number); if (d.heroes().some(h => Math.hypot(h.x - tx * TILE - 55, h.z - tz * TILE - 55) < 240)) return;
    const is = Object.keys(S.felled[k]), i = is[(Math.random() * is.length) | 0]; if (+i >= 310 && Math.random() < 0.8) return; setNode(k, +i, -1); news.nodes.set(k + ',' + i, -1);
  }
  function setNode(k, i, a) { const [tx, tz] = k.split(',').map(Number), T = tileOf(tx, tz); if (!T) return; const n = T.nodes?.find(q => q.i === i); if (n) { n.amount = a < 0 ? n.full : Math.min(a, n.full); return; } if (a < 0) { if (S.felled[k]) { delete S.felled[k][i]; if (!Object.keys(S.felled[k]).length) delete S.felled[k]; } } else (S.felled[k] ||= {})[i] = a; }

  // Grass, in the same blades as the valley
  const GC = 24, lawn = new Map(), spare = [], blades = ART.ok && !ART.touch ? 1140 : 370;
  function* mow(cx, cz) {
    const key = cx + ',' + cz, r = rng(mix(cx, cz, 31)); let o = spare.pop(); if (!o) { const m = new THREE.InstancedMesh(d.grass.geo, d.grass.mat, blades), f = d.grass.bloom && new THREE.InstancedMesh(d.grass.bloom, d.grass.mat, 40); m.setColorAt(0, COL.setRGB(1, 1, 1)); f?.setColorAt(0, COL); m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(); if (f) f.boundingSphere = m.boundingSphere; o = { m, f }; }
    const { m, f } = o; let c = 0, b = 0, lo = 1e9, hi = -1e9; const x0 = cx * GC, z0 = cz * GC, hue = [0xe0524a, 0xf4eef8, 0x8576dd, 0xf2c94a][(r() * 4) | 0], keep = plan(seedNow).all.filter(s => Math.hypot(s.x - x0 - 12, s.z - z0 - 12) < s.r + 18);
    for (let i = 0; i < blades; i++) {
      if (i % 40 === 39) yield; const x = x0 + r() * GC, z = z0 + r() * GC, q = r(), s = 0.7 + r() * 0.8, a = r() * 6.28, u = r(), y = W.heightAt(x, z); if (y < 0.7 || y > 34 || slope(x, z) > 0.8 || (rim(x, z) < 700 && trailD(x, z) < 2.6) || keep.some(k => Math.hypot(x - k.x, z - k.z) < k.r * 0.55)) continue;
      const n = fbm(x * 0.04, z * 0.04, 3), e = outerAt(x, z), [N, So, We, Ea] = region(x, z), k = 0.35 + n; if (q > k * (1 - e * (N * 0.93 + We * 0.35)) + e * So * 0.3) continue; if (y < lo) lo = y; if (y > hi) hi = y;
      const t = s * (1 + e * (So * 0.55 - N * 0.3)); m.setMatrixAt(c, M4.compose(V1.set(x, y - 0.03, z), Q1.setFromAxisAngle(UP, a), V2.set(t, t, t))); COL.setHex(n < 0.42 ? 0x8d8850 : n > 0.55 ? 0x536b30 : 0x66783a); if (e > 0) { COL.r *= 1 + e * (So * 1.15 + We * 0.75); COL.g *= 1 + e * (So * 0.5 - We * 0.05); COL.b *= 1 - e * (So * 0.15 + We * 0.3); } m.setColorAt(c++, COL);
      if (f && b < 40 && N * e < 0.4 && u < 0.03 + e * (So + Ea) * 0.03) { f.setMatrixAt(b, M4.compose(V1.set(x + 0.2, y - 0.02, z), Q1, V2.setScalar(s))); f.setColorAt(b++, COL.setHex(hue)); }
    }
    m.full = c; m.count = c; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; m.boundingSphere.center.set(x0 + 12, c ? (lo + hi) / 2 : 0, z0 + 12); m.boundingSphere.radius = 18 + (c ? (hi - lo) / 2 : 0); if (f) { f.full = f.count = b; f.instanceMatrix.needsUpdate = f.instanceColor.needsUpdate = true; group.add(f); } group.add(m); lawn.set(key, { ...o, x: x0 + 12, z: z0 + 12 });
  }
  const cutLawn = (k, o) => { group.remove(o.m); if (o.f) group.remove(o.f); lawn.delete(k); spare.push({ m: o.m, f: o.f }); };
  function lawnTick() { const far = 46 + 30 * Math.min(1, ART.dense); for (const [k, o] of lawn) { const e = Math.hypot(o.x - eye.x, o.z - eye.z), v = e < far; o.m.visible = v && o.m.full > 0; if (o.f) o.f.visible = v && o.f.full > 0; if (v) { const q = ART.dense * clamp(1.32 - e / 52, 0.16, 1); o.m.count = Math.ceil(o.m.full * q); if (o.f) o.f.count = Math.ceil(o.f.full * q); } if (e > 120) cutLawn(k, o); } }

  // Places
  let posts = null;
  /** Signposts where each way leaves the valley, and where it comes out on the far side. */
  function signs() {
    if (posts) return posts; posts = []; for (const reg of RN) for (const at of [272, 424]) { const [wx, wz] = WAY[reg], x = wx ? wx * at : riverX(wz * at) - 19, z = wz ? wz * at : passZ(wx * at); let px = x, pz = z; for (const o of [4.2, -4.2, 5.6, -5.6, 7]) { px = x + (wx ? 0 : o); pz = z + (wx ? o : 0); let ok = W.slopeAt(px, pz) < 0.9 && W.heightAt(px, pz) > 1; for (const n of nodes.list) if (n.type === 'tree' && Math.hypot(n.x - px, n.z - pz) < 2) ok = false; if (ok) break; } posts.push({ id: `sign:${reg}${at < 300 ? 1 : 2}`, reg, x: px, z: pz, out: at < 300, rot: Math.atan2(-wx, -wz) }); } return posts;
  }
  /** Where every piece of a place goes: [model, x, z, turn, {s size, y lift, rx, rz lean, box}]. */
  function layout(s) {
    if (s.parts) return s.parts; const kind = kindOf(s), r = rng(mix(seedNow, s.x, s.z)), L = [], c = Math.cos(s.rot), n = Math.sin(s.rot), at = (x, z) => [s.x + x * c + z * n, s.z - x * n + z * c], put = (m, x, z, rot = 0, o = {}) => { const [a, b] = at(x, z); L.push([m, a, b, rot + s.rot, o]); };
    s.fires = []; const fire = (x, z, k = 1) => { const [a, b] = at(x, z); s.fires.push({ x: a, z: b, s: k }); };
    if (kind === 'ruin' && r() < 0.35) { put('shrine', 0, 0, 0, { box: [1.3, 0.8] }); put('ruinarch', 0, 9, 0, { posts: 1 }); for (const [x, z, t] of [[-8, -4, 1.571], [8, 3, 1.571], [-4, -8.5, 0]]) put(r() < 0.5 ? 'ruinwall' : 'ruinwall2', x, z, t, { box: [2.1, 0.5] }); for (let i = 0; i < 5; i++) { const a = r() * 6.283; put('rubble', Math.sin(a) * 8, Math.cos(a) * 8, a, { s: 0.7 + r() * 0.6 }); } s.at = at(5.6, -5); }
    else if (kind === 'ruin') { const w = 5 + r() * 2, l = 6 + r() * 3; for (const [x, z, t] of [[-w, -l / 2, 1.571], [-w, l / 2, 1.571], [w, -l / 2, 1.571], [w, l / 2, 1.571], [-w / 2, -l, 0], [w / 2, -l, 0]]) if (r() < 0.82) put(r() < 0.45 ? 'ruinarch' : r() < 0.5 ? 'ruinwall' : 'ruinwall2', x, z, t, { box: [2.1, 0.5] }); put('ruinarch', 0, l, 0, { posts: 1 }); for (let i = 0; i < 5; i++) put('rubble', (r() - 0.5) * w * 3, (r() - 0.5) * l * 2.4, r() * 6, { s: 0.7 + r() * 0.6 }); put('altar', 0, -l + 2, 0, { box: [1.3, 0.7] }); s.at = at(-1.8, -l + 3.4); }
    else if (kind === 'camp' && old) { for (const a of [0.5, 1.9, 3, 4.4]) put('tent', Math.sin(a) * 8, Math.cos(a) * 8, a + Math.PI, { box: [1.7, 1.5] }); put('fire', 0, 0, 0, { box: [0.6, 0.6] }); fire(0, 0); put('rack', 5, 4, 0.6, { box: [1.2, 0.5] }); s.at = at(-2.6, -2.4); }
    else if (kind === 'camp') { for (const a of [0.5, 1.9, 3, 4.4]) put('tent', Math.sin(a) * 8, Math.cos(a) * 8, a + Math.PI, { box: [1.5, 1.5] }); put('fire', 0, 0, 0, { box: [0.6, 0.6] }); fire(0, 0); for (let i = 0; i < 9; i++) { const a = 0.9 + i * 0.55; put('ashwall', Math.sin(a) * 15, Math.cos(a) * 15, a, { box: [2.6, 0.5] }); } put('warbanner', 3.4, -4, 0.4, { s: 0.8 }); s.at = at(-2.6, -2.4); }
    else if (kind === 'circle') { const k = 8 + ((r() * 4) | 0), R = 7.5 + r() * 2; for (let i = 0; i < k; i++) { const a = i / k * 6.283, low = r() < 0.14; put(r() < 0.5 ? 'menhir' : 'menhir2', Math.sin(a) * R, Math.cos(a) * R, a, low ? { rx: 1.45, y: 0.35 } : { s: 0.85 + r() * 0.35, rz: (r() - 0.5) * 0.14, box: [0.6, 0.45] }); } put('altar', 0, 0, 0, { box: [1.3, 0.7] }); s.at = at(0, 2.2); }
    else if (kind === 'wreck') { if (s.region === 'east' || s.region === 'north') { put('ship', 0, 0, 0.3, { rz: 0.32, y: -0.45, box: [1.7, 6] }); put('crates', 4.6, 3, 0.4, { box: [0.9, 0.6] }); put('crates', -5, -4, 2, { box: [0.9, 0.6] }); } else { put('wagon', 0, 0, 0.3, { rz: 0.16, box: [1, 1.8] }); put('wagon', 5, 5, 1.9, { rz: -0.9, y: 0.6, box: [1, 1.8] }); put('crates', -3, 2, 0.4, { box: [0.9, 0.6] }); put('crates', 2, -4, 2, { box: [0.9, 0.6] }); } s.at = at(-4, 1); }
    else if (kind === 'village' && old) { const k = 5; for (let i = 0; i < k; i++) { const a = 0.55 + i * 6.283 / (k + 0.35); put(['tent2', 'tent3', 'tent'][i % 3], Math.sin(a) * 13, Math.cos(a) * 13, a + Math.PI, { box: [2, 1.8] }); } put('fire', 0, 0, 0, { box: [0.6, 0.6] }); fire(0, 0, 1.2); put('rack', 6, -4, 0.8, { box: [1.2, 0.5] }); s.at = at(4, 7); }
    else if (kind === 'village') { const k = 5 + (s.tier > 1 ? 1 : 0), names = ['house', 'house2', 'store', 'house', 'farm', 'house2']; for (let i = 0; i < k; i++) { const a = 0.55 + i * 6.283 / (k + 0.35), m = names[i], R = 16.5; put(m, Math.sin(a) * R, Math.cos(a) * R, a + Math.PI, { box: m === 'farm' ? null : [3.1, 2.5] }); } put('hearth', 0, 0, 0, { box: [1.1, 1.1] }); fire(0, 0, 1.2); put('wagon', 6, -4, 0.8, { box: [1, 1.8] }); put('crates', -6, 3, 0.2, { box: [0.9, 0.6] }); s.at = at(4, 7); }
    else { if (old) put('menhir', 0, -1, 0, { s: 1.2, box: [0.7, 0.5] }); else put('lookout', 0, -1, 0, { box: [1.6, 1.6] }); put('cairn', 4.5, 3, r() * 6, { box: [0.8, 0.8] }); put('rubble', -4, 4, 1, {}); put('fire', -3.5, 2, 0, { box: [0.6, 0.6] }); fire(-3.5, 2); s.at = at(3, -4); }
    if (s.chest) { L.push([old ? 'den_sack' : 'chest', s.at[0], s.at[1], s.rot + 0.5, { box: old ? [0.45, 0.4] : [0.55, 0.36] }]); } return s.parts = L;
  }
  const built = new Map(), solidOn = new Map();
  function* raise(s) { // each model once, however many times it stands here
    const g = new THREE.Group(), by = {}; let lid = null; for (const q of s.reg ? [['signpost', s.x, s.z, s.rot, {}]] : layout(s)) (by[q[0]] ||= []).push(q);
    if (by.chest) by.chestlid = by.chest;
    for (const k in by) { const src = d.model(k); yield; for (const o of src.children) { if (!o.isMesh) continue; const lone = o.material === GLOW || k === 'chestlid', set = (q, m) => { const [, x, z, rot, p] = q; V1.set(x, W.heightAt(x, z) - 0.05 + (p.y || 0), z); return m.compose(V1, Q1.setFromEuler(E1.set(p.rx || 0, rot, p.rz || 0, 'YXZ')), V2.setScalar(p.s || 1)); };
      if (lone) for (const q of by[k]) { const m = new THREE.Mesh(o.geometry, o.material); set(q, M4).decompose(m.position, m.quaternion, m.scale); if (k === 'chestlid') { m.rotation.order = 'YXZ'; m.position.x -= Math.sin(q[3]) * 0.3; m.position.z -= Math.cos(q[3]) * 0.3; m.position.y += 0.5; lid = m; m.castShadow = true; } g.add(m); }
      else { const m = new THREE.InstancedMesh(o.geometry, o.material, by[k].length); by[k].forEach((q, i) => { m.setMatrixAt(i, set(q, M4)); m.setColorAt(i, COL.setRGB(1, 1, 1)); }); /* white, so it shares the rocks' shader and nothing compiles mid-walk */ m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); } } }
    group.add(g); built.set(s.id, { s, g, lid, folk: [] });
  }
  const raze = b => { group.remove(b.g); b.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); for (const u of b.folk) scene.remove(u.m.root); built.delete(b.s.id); };
  /** Walls you bump into, and fires, near anybody who is out here. */
  function solids() {
    const H = d.heroes().filter(h => !d.away(h.x)), F = d.fires(); for (const s of [...plan(seedNow).L, ...signs()]) { const e = Math.min(1e9, ...H.map(h => Math.hypot(h.x - s.x, h.z - s.z))), has = solidOn.get(s.id);
      if (e < 120 && !has) { const q = [], f = []; for (const [, x, z, rot, p] of s.reg ? [['', s.x, s.z, s.rot, { box: [0.2, 0.2] }]] : layout(s)) { if (p.box) q.push({ x, z, rot, hx: p.box[0], hz: p.box[1], wild: 1 }); if (p.posts) for (const k of [-1.85, 1.85]) q.push({ x: x + Math.cos(rot) * k, z: z - Math.sin(rot) * k, rot, hx: 0.4, hz: 0.5, wild: 1 }); } for (const p of s.fires || []) f.push({ ...p, y: W.heightAt(p.x, p.z) + 0.25 }); solid.push(...q); F.push(...f); solidOn.set(s.id, { q, f }); }
      else if (has && e > 160) unsolid(s.id); else if (has) for (const f of has.f) if (!F.includes(f)) F.push(f); }
  }
  function unsolid(id) { const h = solidOn.get(id); if (!h) return; for (const q of h.q) { const i = solid.indexOf(q); if (i >= 0) solid.splice(i, 1); } const F = d.fires(); for (const q of h.f) { const i = F.indexOf(q); if (i >= 0) F.splice(i, 1); } solidOn.delete(id); }
  /** A few people about in each village. They are only for show, and each game moves its own. */
  function folk(dt) {
    folkT -= dt; const make = folkT <= 0; if (make) folkT = 0.35; let made = false; for (const b of built.values()) { if (b.s.kind !== 'village') continue; const e = Math.hypot(b.s.x - eye.x, b.s.z - eye.z);
      if (e > 110) { for (const u of b.folk) scene.remove(u.m.root); b.folk.length = 0; continue; }
      if (make && !made && e < 95 && b.folk.length < 4) { made = true; const i = b.folk.length, v = mix(b.s.x, i) % 6, m = d.person('villager', v), a = i * 1.6 + 0.6, x = b.s.x + Math.sin(a) * 6, z = b.s.z + Math.cos(a) * 6; scene.add(m.root); b.folk.push({ m, kind: 'villager', v, x, z, y: W.heightAt(x, z), yaw: a, face: a, ph: 0, wk: 0, swing: 0, wind: 0, working: 0, cd: 0, to: null, rest: 1 + i }); }
      for (const u of b.folk) { const h = d.heroes()[0], n = Math.hypot(h.x - u.x, h.z - u.z); if (n < 4) u.face = Math.atan2(h.x - u.x, h.z - u.z); else if (u.to) { const dx = u.to[0] - u.x, dz = u.to[1] - u.z, l = Math.hypot(dx, dz); if (l < 0.4) { u.to = null; u.rest = 3 + Math.random() * 7; } else { u.face = Math.atan2(dx, dz); u.mv = 1.3; u.x += dx / l * dt * 1.3; u.z += dz / l * dt * 1.3; for (const q of solidOn.get(b.s.id)?.q || []) if (Math.abs(q.x - u.x) < q.hx + 1 && Math.abs(q.z - u.z) < q.hz + 1) { u.x -= dx / l * dt * 2.6; u.z -= dz / l * dt * 2.6; u.to = null; u.rest = 1; break; } } } else if ((u.rest -= dt) < 0) { const a = Math.random() * 6.283, r = 3 + Math.random() * 8; u.to = [b.s.x + Math.sin(a) * r, b.s.z + Math.cos(a) * r]; } d.animate(u, dt); } }
  }

  // Finding things
  const find = (k, v) => { S.found[k] = v; news.found[k] = v; }, far = (h, s) => Math.hypot(h.x - s.x, h.z - s.z), size = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
  const lead = (h, n = 1) => plan(seedNow).L.filter(s => !S.found[s.id]).sort((a, b) => far(h, a) - far(h, b)).slice(0, n).map(s => `${nameOf(s)}, ${size(far(h, s))} ${d.compass(s.x - h.x, s.z - h.z)}`);
  const LINE = { ruin: s => s.chest ? 'Somebody left a chest here' : 'Nobody has lived here for a hundred years', camp: () => old ? 'They do not want you here' : 'Clear it out and take what they stole', circle: () => 'Nobody remembers who raised them', wreck: s => s.chest ? 'Something is still worth saving' : 'Picked clean long ago', village: () => 'The people wave you in and fill your packs', view: () => 'You can see for miles' };
  const LOOT = { ruin: { gold: 90, stone: 80 }, camp: { gold: 120, food: 90, wood: 60 }, circle: { gold: 150 }, wreck: { wood: 120, iron: 70, gold: 40 }, view: { gold: 60, food: 60 } }, OLD_LOOT = { ruin: { stone: 60, hide: 14 }, camp: { food: 90, hide: 22 }, circle: { stone: 60, hide: 14 }, wreck: { food: 80, wood: 60 }, view: { food: 70, hide: 8 } };
  function look(dt) { // the host keeps watch for both players
    if ((foundT -= dt) > 0) return; foundT = 0.45; const L = plan(seedNow).L;
    for (const h of d.heroes()) { if (d.away(h.x)) continue; const m = rim(h.x, h.z); if (h.hp <= 0 || m < 300) continue; if (m > 430) { const g = regionAt(h.x, h.z); if (!S.found['r:' + g]) { find('r:' + g, 1); d.say(REGION[g].say); d.snd('age'); } }
      for (const s of L) if (!S.found[s.id] && far(h, s) < s.r + 16) { find(s.id, 1); d.snd('done', h); const kn = kindOf(s), v = kn === 'view' && lead(h, 2); d.say(`${nameOf(s)}. ${LINE[kn](s)}${v?.length ? `: ${v.join('; ')}` : ''}`); if (s.kind === 'village') d.gift({ food: 60 * s.tier }); } }
  }
  function camps(dt) { // outlaws come to their fire when somebody comes near
    if ((campT -= dt) > 0) return; campT = 0.7; const H = d.heroes(), age = d.age(); for (const s of plan(seedNow).L) { if (s.kind !== 'camp') continue; const e = Math.min(...H.map(h => far(h, s))); if (e > 75) { if (e > 135) for (const u of d.foesAt(s.id)) { u.hp = 0; u.dead = 7.9; } continue; }
      if (S.found[s.id] === 2 || d.foesAt(s.id).length || d.time() - (s.held ?? -999) < 240) continue; s.held = d.time(); const k = Math.round((3 + s.tier * 2 + age) * (1 + d.more())), K5 = old ? ['kin'] : ['raider', 'ashbow', 'raider', age > 1 ? 'shield' : 'raider', age > 1 ? 'berserker' : 'raider'];
      for (let i = 0; i < k; i++) { const a = i / k * 6.283, q = 4 + (i % 3) * 1.4; d.spawn(i === 0 && s.tier > 1 && age > 0 && !old ? 'captain' : K5[i % K5.length], s.x + Math.sin(a) * q, s.z + Math.cos(a) * q, s.id); } }
  }
  /** Animals that live out here. They keep to their own ground and only a player who comes close wakes them. At most six at once. */
  const PACK = { north: ['wolf', 3, 'mammoth', 1], south: ['lion', 1, 'lion', 2], west: ['bear', 1, 'wolf', 2], east: ['wolf', 2, 'bear', 1] };
  function roam(dt) {
    if ((roamT -= dt) > 0) return; roamT = 5; const H = d.heroes(), L = d.foesAt('wild'); for (const u of L) if (H.every(h => far(h, u) > 150)) { u.hp = 0; u.dead = 7.9; }
    for (const h of H) { if (d.away(h.x) || h.hp <= 0 || rim(h.x, h.z) < 400) { h.roam = 0; continue; } if (L.some(u => far(h, u) < 150) || L.length > 3) continue; h.roam = (h.roam || 12 + Math.random() * 20) - 5; if (h.roam > 0) continue; h.roam = 35 + Math.random() * 45;
      const a = Math.random() * 6.283, x = h.x + Math.sin(a) * 58, z = h.z + Math.cos(a) * 58, q = PACK[regionAt(x, z)], two = Math.random() < 0.3 ? 2 : 0; if (!open(x, z) || plan(seedNow).all.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 25)) { h.roam = 5; continue; }
      const k = old ? (q[two] === 'lion' ? 'lion' : 'wolf') : q[two]; for (let i = 0; i < q[two + 1]; i++) { const px = x + i * 2.4, pz = z + (i % 2) * 2; if (open(px, pz)) d.spawn(k, px, pz, 'wild'); } }
  }
  const open = (x, z) => rim(x, z) < 1180 && W.heightAt(x, z) > 1 && slope(x, z) < 0.6 && Math.abs(x - riverX(z)) > 16;
  /** Half the deer follow whoever is walking the open land. The rest always stay in the valley. */
  function graze(dt) {
    if ((deerT -= dt) > 0) return; deerT = 1.5; const D = d.deer(), H = d.heroes(); for (let i = 6; i < D.length; i++) { const q = D[i]; if (q.dead || H.some(h => far(h, q) < 170)) continue; const out = H.filter(h => !d.away(h.x) && rim(h.x, h.z) > 400), h = out[(Math.random() * out.length) | 0]; if (!h && rim(q.x, q.z) < 300) continue;
      const a = Math.random() * 6.283, x = h ? h.x + Math.sin(a) * 75 : -46 + Math.random() * 8, z = h ? h.z + Math.cos(a) * 75 : 60 + Math.random() * 8; if (h && !open(x, z)) continue; q.x = x; q.z = z; q.y = W.heightAt(x, z); q.sp = 0; q.t = 2; }
  }
  const TALK = ['Travellers. We do not get many.', 'The road is quiet this year. Mostly.', 'Mind the camps. Not everybody out here is kind.', 'My gran walked to your valley once. She said it was small.'];
  const who = id => typeof id === 'string' ? id.startsWith('sign:') ? signs().find(s => s.id === id) : plan(seedNow).by.get(id.replace('folk:', '')) : null;
  const reach = h => { if (off()) return null; for (const s of signs()) if (far(h, s) < 2.6) return { id: s.id, label: 'Read the signpost' }; for (const s of plan(seedNow).L) { if (far(h, s) > s.r + 6) continue; layout(s); if (s.chest && S.found[s.id] !== 2 && Math.hypot(h.x - s.at[0], h.z - s.at[1]) < 2.6) return { id: s.id, label: old ? 'Untie the bundle' : 'Open the chest' }; if (s.kind === 'village') { const u = built.get(s.id)?.folk.find(u => Math.hypot(u.x - h.x, u.z - h.z) < 2.4); if (u) return { id: 'folk:' + s.id, label: 'Talk' }; } } return null; };
  /** A player uses something out here. Only the host runs this, and it checks everything again. */
  function use(h, id) {
    const s = who(id); if (!s || off()) return; if (s.reg) { if (far(h, s) > 4) return; const next = lead(h, 2); return d.tell(h, `${s.out ? `${REGION[s.reg].n}, over the pass` : `Home lies ${d.compass(-s.x, -s.z)}, through this pass`}${next.length ? `. ${next.join('. ')}` : ''}`); }
    if (id.startsWith('folk:')) { if (s.kind !== 'village' || far(h, s) > s.r + 8) return; const n = lead(h, 1); return d.tell(h, `${TALK[(Math.random() * TALK.length) | 0]}${n.length ? ` Have you seen ${n[0]}?` : ''}`); }
    layout(s); if (!s.chest || S.found[s.id] === 2 || Math.hypot(h.x - s.at[0], h.z - s.at[1]) > 3.4) return; if (d.foesAt(s.id).some(u => u.hp > 0 && !u.dead)) return d.tell(h, 'Deal with its keepers first');
    find(s.id, 2); const k = (1 + d.age() * 0.4) * (0.6 + s.tier * 0.5), got = Object.fromEntries(Object.entries((old ? OLD_LOOT : LOOT)[s.kind]).map(([r, v]) => [r, Math.round(v * k)])); d.gift(got); d.snd('done', h); d.say(`${nameOf(s)}: ${Object.entries(got).map(([r, v]) => `${v} ${r}`).join(', ')}`); d.save();
  }

  // Coming and going
  const wantLod = (e, was) => { const a = was === 0 ? 14 : 0, b = was >= 0 && was < 2 ? 18 : 0; return e < 125 + a ? 0 : e < 290 + b ? 1 : e < 590 || (was >= 0 && e < 660) ? 2 : -1; };
  function look4work(seen = true) {
    jobs = []; const H = d.heroes().filter(h => !d.away(h.x)), t0 = v => Math.floor(v / TILE), add = (p, T, k, run) => jobs.push({ p, T, k, run });
    if (seen) for (let tx = Math.max(T0, t0(eye.x) - 6); tx <= Math.min(T0 + TN - 1, t0(eye.x) + 6); tx++) for (let tz = Math.max(T0, t0(eye.z) - 6); tz <= Math.min(T0 + TN - 1, t0(eye.z) + 6); tz++) {
      const T = tileOf(tx, tz), e = rectD(T, eye), home = tx >= -3 && tx < 3 && tz >= -3 && tz < 3, inner = tx >= -2 && tx < 2 && tz >= -2 && tz < 2; if (!home) { const l = wantLod(e, T.lod); if (l >= 0 && l !== T.lod) add(e - (T.lod < 0 ? 400 : l < T.lod ? 60 : -300), T, 'g' + l, () => ground(T, l)); }
      if (!inner && e < 410) { if (!T.nodes) add(e - 40, T, 'p', () => plant(T)); else if (!T.trees) add(e - 50, T, 't', () => trees(T)); }
    }
    for (const h of H) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const T = tileOf(t0(h.x + i * 40), t0(h.z + j * 40)); if (T && !T.nodes && rim(h.x, h.z) > 230) add(-900, T, 'p', () => plant(T)); }
    if (seen && d.grass?.geo && rim(eye.x, eye.z) > 200) { const far = 46 + 30 * Math.min(1, ART.dense), a = Math.floor(eye.x / GC), b = Math.floor(eye.z / GC); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const cx = a + i, cz = b + j, e = Math.hypot((cx + 0.5) * GC - eye.x, (cz + 0.5) * GC - eye.z); if (e > far + 14 || (cx >= -12 && cx < 12 && cz >= -12 && cz < 12) || lawn.has(cx + ',' + cz) || rim((cx + 0.5) * GC, (cz + 0.5) * GC) > 1330) continue; add(e - 90, null, 'l' + cx + ',' + cz, () => mow(cx, cz)); } }
    if (seen) for (const s of [...plan(seedNow).L, ...signs()]) { const e = far(eye, s); if (e < (s.reg ? 170 : 400) && !built.has(s.id)) add(e - 45, null, s.id, () => raise(s)); }
    for (const T of shown) if (rectD(T, eye) > 660) drop(T); for (const T of live) { const e = rectD(T, eye); if (T.trees && e > 450) fell(T); if ((e > 520 || !seen) && H.every(h => rectD(T, h) > 200)) clearTile(T); } for (const b of [...built.values()]) if (far(eye, b.s) > 460) raze(b);
    // from inside the valley, on foot, the mountains and the haze hide the woods and places far beyond them, so they are not drawn
    if (seen) { const near = rim(eye.x, eye.z) < 250 && eye.y < 60 ? 300 : 1e9; for (const T of live) if (T.trees) { const v = rectD(T, eye) < near; for (const m of T.trees) m.visible = v; } for (const b of built.values()) b.g.visible = far(eye, b.s) < near; for (const T of shown) T.mesh.visible = near > 1e6 || rectD(T, eye) < 440; }
    jobs.sort((a, b) => b.p - a.p);
  }
  function wipe() { for (const s of plan(seedNow).L) s.parts = null; job = null; jobs = []; for (const T of [...shown]) drop(T); for (const T of [...live]) clearTile(T); grid.clear(); for (const [k, o] of [...lawn]) cutLawn(k, o); for (const b of [...built.values()]) raze(b); for (const id of [...solidOn.keys()]) unsolid(id); for (const k in near) for (const m of near[k]) { m.count = 0; m.visible = false; } dirty = true; on = false; }
  function work(ms) {
    const end = performance.now() + ms; do { if (!job) { const j = jobs.pop(); if (!j) return; job = { it: j.run(), k: j.k, T: j.T }; } const t = performance.now(), k = job.k; if (job.it.next().done) job = null; const e = performance.now() - t; if (e > stat.step) { stat.step = e; stat.why = k; } } while (performance.now() < end);
  }
  /** Puts the dungeon doors where this world has them. */
  const hang = () => { if (doors !== seedNow) { doors = seedNow; d.doors(dungeonSites(seedNow)); } };
  function tick(dt) {
    const t0 = performance.now(), at = d.eye(), was = old; old = !!d.stone(); if (useSeed(d.seed()) || stamp !== version || was !== old) { stamp = version; wipe(); } hang();
    const below = d.below(at.x), gone = !below && d.away(at.x), host = !d.guest() && d.live() && !off(); if (host) { look(dt); camps(dt); roam(dt); graze(dt); if ((growT += dt) > 20) { growT = 0; growBack(); } }
    if (gone && on) { wipe(); d.terrain.visible = true; } if (below || gone) { if ((planT -= dt) <= 0) { planT = 0.25; look4work(!gone); solids(); } work(1); return; } // down a dungeon everything waits as it was left; abroad only a friend's surroundings are kept
    eye.copy(at); on = true;
    const out = rim(eye.x, eye.z); d.terrain.visible = out < OLD + 640; if (homeSkirt) homeSkirt.visible = d.terrain.visible; d.water.position.x = out > 200 ? Math.round(eye.x / 10) * 10 : 0; d.water.position.z = out > 200 ? Math.round(eye.z / 10) * 10 : 0; d.water.scale.set(2.1, 1, 2.1);
    if ((planT -= dt) <= 0) { planT = 0.25; look4work(); solids(); } closeUp(); lawnTick(); folk(dt); for (const b of built.values()) if (b.lid) { const w = S.found[b.s.id] === 2 ? -1.9 : 0; if (b.lid.rotation.x !== w) b.lid.rotation.x = Math.abs(b.lid.rotation.x - w) < 0.01 ? w : lerp(b.lid.rotation.x, w, Math.min(1, dt * 4)); }
    work(clamp(2.1 - (performance.now() - t0), 0.3, 2)); const ms = performance.now() - t0; stat.ms = lerp(stat.ms, ms, 0.05); stat.worst = Math.max(stat.worst, ms); stat.frames++; if (ms > 3) { stat.over++; if (stat.log.length < 20) stat.log.push(`${ms.toFixed(1)} ms, ${stat.why} ${stat.step.toFixed(1)}`); } stat.step = 0; stat.why = '';
  }
  if (nodes.art) for (const k in nodes.art) near[k] = parts(k, 0).map(([g, m, leaf]) => { const o = new THREE.InstancedMesh(g, m, CAP); o.setColorAt(0, COL.setRGB(1, 1, 1)); o.count = 0; o.visible = false; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.leaf = leaf; group.add(o); return o; });
  mendEdge(); for (const k of ['ruinarch', 'ruinwall', 'ruinwall2', 'rubble', 'menhir', 'menhir2', 'altar', 'wagon', 'crates', 'signpost', 'lookout', 'cairn', 'chest', 'chestlid', 'house', 'house2', 'store', 'farm', 'hearth', 'ship', 'tent', 'fire', 'ashwall', 'warbanner', 'shrine', 'tent2', 'tent3', 'rack', 'den_sack']) d.model(k); // unpacked now, so nothing stutters later

  return {
    tick, use, focus: reach, stat, data: () => S, /** Follow a new seed at once, so what comes next in the same message finds its doors. */
    sync() { if (useSeed(d.seed()) || stamp !== version) { stamp = version; wipe(); } hang(); },
    load(s) { useSeed(d.seed()); old = !!d.stone(); wipe(); hang(); S = mendWild(s); news.found = {}; news.nodes.clear(); stamp = version; },
    /** Trees and rocks near a point, for bumping into and for chopping. */
    *near(x, z) { if (off()) return; const cx = Math.floor(x / 8), cz = Math.floor(z / 8); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const g = grid.get((cx + i) * 1000 + cz + j); if (g) for (const n of g) if (n.a > 0) yield n; } },
    around(x, z, r) { const o = []; if (!off()) for (const T of live) if (rectD(T, { x, z }) < r) for (const n of T.nodes) if (n.a > 0 && Math.abs(n.x - x) < r && Math.abs(n.z - z) < r) o.push(n); return o; },
    /** What changed since last time, for the friend. All of it when full. Null when there is nothing to tell. */
    row(full) { const F = Object.entries(full ? S.found : news.found).flat(), N = []; if (full) for (const k in S.felled) for (const i in S.felled[k]) N.push(...k.split(',').map(Number), +i, S.felled[k][i]); else for (const [k, a] of news.nodes) N.push(...k.split(',').map(Number), a); news.found = {}; news.nodes.clear(); return full || F.length || N.length ? [full ? 1 : 0, F, N] : null; },
    see(m) {
      if (!Array.isArray(m) || !Array.isArray(m[1]) || !Array.isArray(m[2])) return; if (useSeed(d.seed()) || stamp !== version) { wipe(); stamp = version; }
      if (m[0]) { const was = S.felled; S = mendWild(null); for (const k in was) for (const i of Object.keys(was[k])) setNode(k, +i, -1); }
      for (let i = 0; i + 1 < m[1].length && i < 800; i += 2) if (okId(m[1][i])) S.found[m[1][i]] = m[1][i + 1] === 2 ? 2 : 1;
      for (let i = 0; i + 3 < m[2].length && i < 160000; i += 4) { const [tx, tz, n, a] = m[2].slice(i, i + 4); if ([tx, tz, n].every(Number.isInteger) && Number.isFinite(a) && n >= 0 && n < 400 && tileOf(tx, tz)) setNode(`${tx},${tz}`, n, a < 0 ? -1 : Math.min(a, 3000)); } news.found = {}; news.nodes.clear();
    },
    /** Paints the small map out here, the places you have found, and the way home. */
    drawMap(c, at, R, k) {
      if (rim(at.x, at.z) + R < 300) return; const to = (x, z) => [148 + (x - at.x) * k, 148 + (z - at.z) * k], f = v => Math.floor(v / TILE); for (let tx = f(at.x - R); tx <= f(at.x + R); tx++) for (let tz = f(at.z - R); tz <= f(at.z + R); tz++) { if (tx >= -3 && tx < 3 && tz >= -3 && tz < 3) continue; const T = tiles[(tx - T0) * TN + tz - T0]; if (T?.map) c.drawImage(T.map, ...to(T.x, T.z), TILE * k + 1, TILE * k + 1); }
      for (const s of plan(seedNow).L) { if (!S.found[s.id]) continue; const [x, y] = to(s.x, s.z); if (Math.hypot(x - 148, y - 148) > 134) continue; c.fillStyle = s.kind === 'village' ? '#ffd35a' : '#f3ecdd'; c.strokeStyle = '#101c33'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 8, y); c.lineTo(x, y + 9); c.lineTo(x - 8, y); c.closePath(); c.stroke(); c.fill(); }
      const a = Math.atan2(-at.z, -at.x), x = 148 + Math.cos(a) * 128, y = 148 + Math.sin(a) * 128; c.fillStyle = '#ff8a3a'; c.strokeStyle = '#101c33'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x + 10, y - 1); c.lineTo(x + 7, y - 1); c.lineTo(x + 7, y + 9); c.lineTo(x - 7, y + 9); c.lineTo(x - 7, y - 1); c.lineTo(x - 10, y - 1); c.closePath(); c.stroke(); c.fill();
      const t = size(Math.hypot(at.x, at.z)); c.font = '700 21px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; const tx = 148 + Math.cos(a) * 96, ty = 148 + Math.sin(a) * 102; c.strokeText(t, tx, ty); c.fillStyle = '#fff'; c.fillText(t, tx, ty);
    },
    debug: { built, shown, live, lawn, tile: tileOf, jobs: () => jobs.length + (job ? 1 : 0), signs, seed: () => seedNow },
  };
}
