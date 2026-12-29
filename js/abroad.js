// The world over the sea: real countries, their feuds, their rulers, and the shore you land on.
import { clamp, lerp, smooth, rng, noise, fbm } from './world.js';
import { newLook, mendLook, mendRefit } from './ships.js';
export const FX = 3000, away = x => x > 1500; // foreign shores lie far to the east of the valley

// str: how strong they are. foes and pals: old quarrels and friendships. look: 0 mail and kettle hats, 1 northmen, 2 robes and hoods
export const REGIONS = [['north', 'The northern seas', 1], ['europe', 'The kingdoms of Europe', 1], ['east', 'The eastern empires', 2], ['far', 'The far side of the world', 3]];
const L = (id, n, adj, r, lon, lat, str, col, biome, look, title, names, foes, pals, note) => ({ id, n, adj, r, lon, lat, str, col, biome, look, title, names, foes, pals, note });
export const LANDS = [
  L('ireland', 'Ireland', 'Irish', 'north', -8, 53, 1, 0x3f8a4a, 'green', 0, 'High King', ['Brian', 'Conor', 'Niall', 'Cormac', 'Fergal'], ['england', 'norway'], ['scotland'], 'Many small kings, one proud crown'),
  L('scotland', 'Scotland', 'Scottish', 'north', -4, 57.5, 1, 0x2f5fa8, 'green', 0, 'King', ['Malcolm', 'Robert', 'Duncan', 'Kenneth', 'Alasdair'], ['england', 'norway'], ['france', 'ireland'], 'Hill fighters who never forget a border'),
  L('norway', 'Norway', 'Norse', 'north', 9, 61, 2, 0xa8332a, 'snow', 1, 'Viking King', ['Harald', 'Sigurd', 'Olaf', 'Erik', 'Magnus'], ['england', 'denmark', 'scotland'], ['russia'], 'Vikings. Their ships are the best in the north'),
  L('denmark', 'Denmark', 'Danish', 'north', 10, 56, 2, 0xc23a3a, 'green', 1, 'Viking King', ['Knud', 'Valdemar', 'Svend', 'Gorm', 'Erik'], ['norway', 'germany', 'england'], ['poland'], 'Vikings who once ruled England, and say so often'),
  L('england', 'England', 'English', 'north', -1, 52, 3, 0xb03030, 'green', 0, 'King', ['Edward', 'Henry', 'Richard', 'William', 'John'], ['france', 'scotland', 'norway'], ['portugal'], 'Longbows, and a claim to the French throne'),
  L('france', 'France', 'French', 'europe', 2.5, 47, 3, 0x2b4fb0, 'green', 0, 'King', ['Philippe', 'Louis', 'Charles', 'Jean', 'Raoul'], ['england', 'germany'], ['scotland'], 'Heavy knights and heavier pride'),
  L('germany', 'Germany', 'German', 'europe', 10.5, 51, 4, 0xd0a030, 'green', 0, 'Emperor', ['Friedrich', 'Otto', 'Heinrich', 'Konrad', 'Ludwig'], ['france', 'rome', 'poland'], ['spain'], 'A hundred princes under one emperor, most days'),
  L('portugal', 'Portugal', 'Portuguese', 'europe', -8, 39.5, 2, 0x2f8a5a, 'dry', 0, 'King', ['Afonso', 'Dinis', 'Pedro', 'Sancho', 'Duarte'], ['spain'], ['england'], 'Sailors first. England’s oldest friend'),
  L('spain', 'Spain', 'Spanish', 'europe', -4, 40, 4, 0xd8a020, 'dry', 0, 'King', ['Alfonso', 'Fernando', 'Ramiro', 'Sancho', 'Jaime'], ['portugal', 'france'], ['germany'], 'Castles on every hill, and gold to pay for more'),
  L('rome', 'Rome', 'Roman', 'europe', 12.5, 42, 4, 0x8a2032, 'dry', 0, 'Consul', ['Marcus', 'Lucius', 'Gaius', 'Titus', 'Aurelius'], ['germany', 'byzantium', 'egypt'], ['france'], 'The legions are gone. Rome says they are only resting'),
  L('poland', 'Poland', 'Polish', 'europe', 19, 52, 3, 0xd8d8d8, 'snow', 0, 'King', ['Kazimierz', 'Boleslaw', 'Mieszko', 'Stefan', 'Jan'], ['germany', 'russia', 'mongols'], ['denmark'], 'Horsemen of the open plain'),
  L('byzantium', 'Byzantium', 'Byzantine', 'east', 29, 41, 5, 0x7a3a9a, 'dry', 0, 'Emperor', ['Alexios', 'Basil', 'Manuel', 'Leo', 'Nikephoros'], ['turks', 'rome', 'persia'], ['russia'], 'Romans of the east, behind the greatest walls on earth'),
  L('turks', 'Ottoman Turkey', 'Ottoman', 'east', 33, 39.5, 5, 0xb02a2a, 'dry', 2, 'Sultan', ['Osman', 'Murad', 'Mehmed', 'Orhan', 'Bayezid'], ['byzantium', 'persia', 'poland'], ['france'], 'They want Constantinople, and they are patient'),
  L('russia', 'Russia', 'Russian', 'east', 37, 56, 4, 0x4a6ab0, 'snow', 0, 'Grand Prince', ['Vladimir', 'Yaroslav', 'Ivan', 'Dmitri', 'Oleg'], ['mongols', 'poland'], ['byzantium', 'norway'], 'Vikings settled its rivers long ago'),
  L('egypt', 'Egypt', 'Egyptian', 'east', 30, 27, 5, 0xc8a040, 'desert', 2, 'Sultan', ['Baibars', 'Qalawun', 'Yusuf', 'Aybak', 'Khalil'], ['rome', 'turks', 'mongols'], ['mali'], 'They stopped the Mongols when no one else could'),
  L('persia', 'Persia', 'Persian', 'east', 53, 33, 5, 0x2f8a8a, 'desert', 2, 'Shah', ['Abbas', 'Khosrow', 'Dariush', 'Tahmasp', 'Rostam'], ['byzantium', 'turks', 'mongols'], ['india'], 'Old when Rome was young'),
  L('mali', 'Mali', 'Malian', 'far', -5, 14, 5, 0xe0b030, 'desert', 2, 'Mansa', ['Musa', 'Sundiata', 'Suleyman', 'Uli', 'Kanku'], ['spain'], ['egypt'], 'The richest crown in the world'),
  L('india', 'India', 'Indian', 'far', 78, 22, 6, 0xe08030, 'dry', 2, 'Maharaja', ['Prithvi', 'Rajendra', 'Harsha', 'Krishna', 'Bhoja'], ['persia', 'mongols'], ['mali'], 'More soldiers than you have arrows'),
  L('mongols', 'Mongolia', 'Mongol', 'far', 104, 47, 7, 0x4a5a7a, 'dry', 2, 'Khan', ['Temur', 'Batu', 'Ogedei', 'Kublai', 'Hulagu'], ['china', 'japan', 'russia', 'poland', 'persia'], [], 'They have never lost a war they remembered'),
  L('china', 'China', 'Chinese', 'far', 110, 33, 7, 0xc03028, 'green', 2, 'Emperor', ['Zhao', 'Li', 'Zhu', 'Hongwu', 'Taizong'], ['mongols', 'japan'], ['persia'], 'A wall so long that no one has walked it all'),
  L('japan', 'Japan', 'Japanese', 'far', 138, 36.5, 6, 0xd8d0c8, 'green', 0, 'Shogun', ['Yoritomo', 'Tadayori', 'Masamune', 'Kiyomori', 'Takeda'], ['mongols', 'china'], [], 'Twice the Mongols came by sea. Twice the wind answered'),
  L('mexica', 'Aztec Mexico', 'Aztec', 'far', -99, 19.5, 6, 0x2f9a7a, 'green', 2, 'Emperor', ['Itzcoatl', 'Ahuitzotl', 'Tizoc', 'Axayacatl', 'Acamapich'], ['spain'], ['inca'], 'A city on a lake, at the end of the world'),
  L('inca', 'Inca Peru', 'Inca', 'far', -73, -13, 6, 0xd86a30, 'green', 2, 'Sapa Inca', ['Pachacuti', 'Huayna', 'Viracocha', 'Yupanqui', 'Roca'], ['spain'], ['mexica'], 'Roads across the clouds'),
];
export const landOf = id => LANDS.find(l => l.id === id), landIx = id => LANDS.findIndex(l => l.id === id);
// Why they quarrel. The pair is looked up both ways round
const WHY = { 'england|france': 'the French crown, which England says was promised to it', 'england|scotland': 'a border that moves every time someone draws it', 'england|norway': 'a throne that a Viking died trying to take', 'denmark|norway': 'who may call himself king of the north', 'denmark|germany': 'the toll on every ship through the straits', 'france|germany': 'the river between them', 'germany|rome': 'who has the right to crown an emperor', 'poland|germany': 'the amber coast', 'portugal|spain': 'a kingdom Spain still calls a province', 'rome|byzantium': 'which of them is the real Rome', 'byzantium|turks': 'the walls of Constantinople', 'persia|turks': 'the road to Baghdad', 'mongols|china': 'the Great Wall, from both sides', 'mongols|japan': 'two fleets at the bottom of the sea', 'mongols|russia': 'tribute no one wants to pay any longer', 'england|ireland': 'land taken with a letter and kept with a sword', 'egypt|mongols': 'a battle the Mongols say they did not lose', 'spain|mexica': 'gold', 'spain|inca': 'silver' };
export const why = (a, b) => WHY[a + '|' + b] || WHY[b + '|' + a] || 'an insult at a wedding, forty years ago';

const EPI = ['the Bold', 'the Grim', 'the Young', 'the Proud', 'the Red', 'the Patient', 'the Loud', 'the Unlucky', 'the Clever', 'the Hard', 'Half-hand', 'the Pious'];
/** The same seed and count always give the same ruler, so both players see the same names. */
export function ruler(l, s, seed) { const r = rng(seed * 31 + landIx(l.id) * 977 + s.gen * 131); return `${l.title} ${l.names[(r() * l.names.length) | 0]} ${EPI[(r() * EPI.length) | 0]}`; }
export function newWorld(seed = (Math.random() * 1e6) | 0) {
  const lands = {}; for (const l of LANDS) lands[l.id] = { rel: 0, st: 'free', gen: 0, pow: l.str, tax: 0 }; return { seed, lands, fleet: { ship: 0, warship: 0 }, look: newLook(), refit: mendRefit(), yard: [], t: 0, next: 150, won: 0, log: [] };
}
/** What you left standing in a country you rule: buildings, and the people who live there. */
export const mendTown = t => { const ok = (r, a) => Array.isArray(r) && typeof r[0] === 'string' && r[0].length < 14 && a.every(i => Number.isFinite(r[i])) && away(r[1]) && Math.abs(r[1] - FX) < 200 && Math.abs(r[2]) < 200; return { b: (Array.isArray(t.b) ? t.b : []).filter(r => ok(r, [1, 2, 3, 4, 5, 6, 7])).slice(0, 220).map(r => [r[0], r[1], r[2], r[3], clamp(r[4], 0, 1), Math.max(1, r[5]), clamp(r[6] | 0, 1, 3), clamp(r[7], 0, 7), r[8] ? 1 : 0]), f: (Array.isArray(t.f) ? t.f : []).filter(r => ok(r, [1, 2, 3, 5])).slice(0, 80).map(r => [r[0], r[1], r[2], r[3] | 0, typeof r[4] === 'string' ? r[4].slice(0, 8) : null, Math.max(1, r[5]), clamp(r[6] | 0, 0, 4)]) }; };
/** Soldiers needed to keep a country you rule from rising: more if you emptied its vaults, fewer with its old ruler as governor. */
export const guardFor = s => s.how === 'seize' || s.how === 'execute' ? 8 : s.how === 'govern' ? 3 : 5;
/** What a settled country sends home each minute. A governor keeps a share. */
export function yieldOf(s) { const cut = s.how === 'govern' ? 0.75 : 1, o = { gold: Math.round(9 * s.pow * cut), food: Math.round(10 * s.pow * cut), wood: 0, stone: 0 }; for (const r of s.town?.b || []) { if (r[4] < 1) continue; const l = r[6]; if (r[0] === 'house') o.gold += 2 * l; if (r[0] === 'farm') o.food += 8 * l; if (r[0] === 'store') { o.wood += 10 * l; o.stone += 6 * l; } if (r[0] === 'smithy') o.gold += 5 * l; if (r[0] === 'keep') o.gold += 12; } return o; }
/** Fills in anything an older or damaged save is missing. */
export function mendWorld(d) { const w = newWorld(1); if (!d || typeof d !== 'object') return newWorld(); const n = (v, o) => Number.isFinite(v) ? v : o; w.seed = n(d.seed, 1); w.t = n(d.t, 0); w.next = n(d.next, 150); w.won = n(d.won, 0); w.look = mendLook(d.look); w.refit = mendRefit(d.refit); w.places = {}; if (d.places && typeof d.places === 'object') for (const k in d.places) if (d.places[k]) w.places[k] = 1; for (const k in w.fleet) w.fleet[k] = clamp(n(d.fleet?.[k], 0) | 0, 0, 12); w.yard = (Array.isArray(d.yard) ? d.yard : []).filter(y => y && y.k in w.fleet).map(y => ({ k: y.k, t: n(y.t, 10) })); w.log = (Array.isArray(d.log) ? d.log : []).slice(-12).map(String); for (const l of LANDS) { const s = d.lands?.[l.id]; if (s) w.lands[l.id] = { rel: clamp(n(s.rel, 0), -100, 100), st: ['free', 'ally', 'vassal', 'ruled'].includes(s.st) ? s.st : 'free', gen: n(s.gen, 0), pow: clamp(n(s.pow, l.str), 1, 10), tax: n(s.tax, 0), ...(s.st === 'ruled' && ['seize', 'ruled', 'govern', 'levy', 'execute'].includes(s.how) ? { how: s.how } : {}), ...(s.st === 'ruled' && s.town ? { town: mendTown(s.town) } : {}) }; } return w; }
export const mood = r => r >= 60 ? 'Devoted' : r >= 25 ? 'Friendly' : r > -20 ? 'Wary' : r > -60 ? 'Hostile' : 'Sworn enemies';
export const STAND = { free: '', ally: 'Your ally', vassal: 'Pays you tribute', ruled: 'Ruled by you' };
/** Who will be waiting on the shore. */
export function garrison(l, s) { const p = s.pow; return { natfoot: Math.round(4 + p * 1.7), natbow: Math.round(2 + p * 1.1), nataxe: Math.round(p * 0.9), wall: p < 2.5 ? 1 : p < 5 ? 2 : 3, towers: Math.min(4, 1 + Math.floor(p / 2)), ships: Math.min(5, Math.ceil(p * 0.7)) }; }

// ---------- The shore ----------
export const TOWN = { x: FX, z: -96, r: 33 }, SEA_END = 330;
export const townIn = p => Math.hypot(p.x - TOWN.x, p.z - TOWN.z) < TOWN.r;
const S = 460, N = 230, C = S / N; let H = null, ph = 0;
export const coast = x => { const u = x - FX; return 10 * Math.sin(u * 0.021 + ph) + 7 * Math.sin(u * 0.049 + ph * 2.3) - 2; };
export const phase = () => ph;
function raw(x, z, biome, seed) {
  const d = coast(x) - z, u = x - FX; if (d < 0) return Math.max(-7, d * 0.2 - 0.12);
  let h = 0.1 + smooth(0, 20, d) * 1.7 + smooth(18, 90, d) * Math.pow(fbm(x * 0.014 + seed, z * 0.014 + 3, 5), 1.6) * (biome === 'desert' ? 12 : 21);
  const road = smooth(12, 3, Math.abs(u)) * (z > TOWN.z ? 1 : 0); h = lerp(h, 0.1 + smooth(0, 20, d) * 1.7 + smooth(12, 62, d) * 1.6, road);
  h = lerp(3.4, h, smooth(TOWN.r * 1.12, TOWN.r * 2, Math.hypot(u, z - TOWN.z)));
  h += smooth(168, 222, Math.max(Math.abs(u), -z) + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 26) * smooth(6, 60, d) * (26 + fbm(x * 0.045 + 7, z * 0.045, 4) * 40); h += (noise(x * 0.35, z * 0.35) - 0.5) * 0.2; return lerp(h, -7, smooth(206, 226, Math.max(Math.abs(u), -z))); // it is an island: cliffs, then the sea
}
/** Lays out one country's coast and returns its height function. */
export function shape(l) { const seed = landIx(l.id) * 13.7 + 4; ph = landIx(l.id) * 1.37; H = new Float32Array((N + 1) * (N + 1)); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = raw(FX - S / 2 + i * C, j * C - S / 2, l.biome, seed); return high; }
export function high(x, z) {
  if (z > S / 2 - 2 || z < 2 - S / 2 || Math.abs(x - FX) > S / 2 - 2) return -7; const gx = clamp((x - FX + S / 2) / C, 0, N - 0.001), gz = clamp((z + S / 2) / C, 0, N - 0.001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, w = N + 1, a = H[j * w + i], d = H[j * w + i + 1], b = H[(j + 1) * w + i], c = H[(j + 1) * w + i + 1];
  return fx + fz <= 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
}
export const GRID = { S, N, C, h: () => H };
/** Where the walls, gate, towers and houses of their town stand. */
export function townPlan(l, s) {
  const g = garrison(l, s), out = [], n = 34, r = TOWN.r, T = TOWN, pt = i => [T.x + Math.sin((i - 0.5) / n * Math.PI * 2) * r, T.z + Math.cos((i - 0.5) / n * Math.PI * 2) * r];
  for (let i = 0; i < n; i++) { const p = pt(i), q = pt(i + 1), d = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, rot = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); if (i) out.push(['wall', x, z, rot, g.wall, d]); else { out.push(['gate', x, z, rot, g.wall, 0]); const e = (d - 4.4) / 2; for (const k of [-1, 1]) out.push(['wall', x + k * (2.2 + e / 2) * Math.cos(rot), z - k * (2.2 + e / 2) * Math.sin(rot), rot, g.wall, e]); } }
  for (let i = 0; i < g.towers; i++) { const k = [[-9, 24], [9, 24], [-24, 4], [24, 4]][i]; out.push(['tower', T.x + k[0], T.z + k[1], 0, Math.min(3, g.wall), 0]); }
  out.push(['capital', T.x, T.z - 14, 0, 1, 0]); const rr = rng(landIx(l.id) * 71 + 5); [[-15, -4], [15, -4], [-17, 9], [17, 9], [-16, -17], [16, -17]].forEach(([x, z], i) => out.push([i === 1 ? 'barracks' : i === 4 ? 'smithy' : 'house', T.x + x, T.z + z, Math.round(Math.atan2(-x, -z + 8) / 0.785) * 0.785, 1 + (rr() < 0.3 + s.pow * 0.08 ? 1 : 0), 0])); return out;
}

// ---------- The world map ----------
const LAND = ['-168,66 -140,70 -95,73 -82,68 -60,58 -66,45 -80,32 -81,25 -90,30 -97,26 -97,20 -88,21 -84,10 -78,8 -90,14 -106,20 -114,30 -124,42 -132,56 -152,60', '-78,8 -62,10 -50,0 -35,-7 -40,-22 -56,-36 -68,-54 -75,-48 -71,-20 -81,-5', '-10,36 -9,43 -1,44 -4,48 4,52 9,55 11,58 5,60 14,68 28,71 45,67 70,72 105,77 140,72 178,68 160,60 142,58 134,44 127,40 122,31 109,20 106,10 100,14 92,21 80,14 77,8 72,20 60,25 56,27 48,30 58,22 44,13 35,29 35,36 27,37 24,38 20,42 14,45 18,40 12,43 8,44 2,42 -1,37', '-6,35 10,37 20,31 33,31 43,11 51,11 40,-4 40,-16 32,-28 20,-35 12,-18 9,2 -8,5 -17,14 -13,27', '-6,50 1,51 -1,55 -2,58 -6,58 -4,54', '-10,52 -6,52 -6,55 -9,55', '131,31 139,35 142,43 137,37', '114,-22 130,-12 143,-12 153,-28 146,-39 131,-32 115,-34', '-50,60 -22,70 -30,82 -60,80 -54,68', '96,4 106,-6 118,-4 118,5 108,2', '-22,64 -14,65 -18,67'];
const X = lon => (lon + 130) * 1.35, Y = lat => (74 - lat) * 1.62;
/** The chart above the menu. at: the country being looked at. */
export function chart(w, at, region) {
  const hx = c => '#' + c.toString(16).padStart(6, '0'), home = [X(-22), Y(50)], sel = at && landOf(at), box = { north: [X(-32), Y(66), 78, 40], europe: [X(-28), Y(60), 82, 44], east: [X(-22), Y(64), 128, 72], far: [0, 0, 385, 178] }[region] || [0, 0, 385, 178], u = box[2] / 385, T = { ally: '#7fe08a', vassal: '#ffd35a', ruled: '#7fb2ff' };
  return `<svg class="chart" viewBox="${box.join(' ')}" role="img" aria-label="Map of the world"><rect width="385" height="178" fill="#1d3a5c"/>${LAND.map(p => `<polygon points="${p.split(' ').map(q => { const [a, b] = q.split(',').map(Number); return `${X(a).toFixed(1)},${Y(b).toFixed(1)}`; }).join(' ')}" fill="#c9b78c" stroke="#7a6a48" stroke-width="${0.9 * u + 0.1}" stroke-linejoin="round"/>`).join('')}${sel ? `<path d="M${home} Q${(home[0] + X(sel.lon)) / 2},${Math.min(home[1], Y(sel.lat)) - 14 * u - 2} ${X(sel.lon)},${Y(sel.lat)}" fill="none" stroke="#fff" stroke-width="${1.6 * u + 0.1}" stroke-dasharray="${5 * u} ${4 * u}"/>` : ''}${LANDS.map(l => { const s = w.lands[l.id], r = (l.id === at ? 7 : 4.4) * (0.25 + u * 0.75); return `<circle cx="${X(l.lon)}" cy="${Y(l.lat)}" r="${r}" fill="${hx(l.col)}" stroke="${T[s.st] || (s.rel < -20 ? '#ff6a58' : '#fff')}" stroke-width="${1.8 * u + 0.25}"/>`; }).join('')}<path d="m${home[0]},${home[1] - 6 * (0.3 + u * 0.7)} ${4.5 * (0.3 + u * 0.7)},${9 * (0.3 + u * 0.7)} h${-9 * (0.3 + u * 0.7)}z" fill="#ff8a3a" stroke="#fff" stroke-width="${1.2 * u + 0.1}"/></svg>`;
}
