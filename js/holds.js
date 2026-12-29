// Villages, walled towns and strongholds in your own land. Each region is a small state with three of them.
// You march there on foot. At the gate you can talk, or you can take what you want.
import * as W from './world.js';
import { holdSites, LIM } from './wild.js';
import { landIx } from './abroad.js';
const { clamp } = W, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const STATES = {
  north: { n: 'the Reach clans', one: 'the Reach', kin: 'the snow people', res: 'iron', col: 0x5f7f9c, land: 'norway', say: 'Hard people, and good smiths' },
  south: { n: 'the Gold Hill lords', one: 'the Gold Hills', kin: 'the grass people', res: 'food', col: 0xc79a2e, land: 'spain', say: 'Full barns, and proud of them' },
  west: { n: 'the Russet clans', one: 'the Russet Woods', kin: 'the red leaf people', res: 'wood', col: 0x9a4a24, land: 'scotland', say: 'They know every tree by name' },
  east: { n: 'the Lake towns', one: 'the Lake Country', kin: 'the reed people', res: 'gold', col: 0x2f7f78, land: 'denmark', say: 'Traders, with walls round their money' },
};
export const REG = Object.keys(STATES), KIND = ['Village', 'Walled town', 'Stronghold'], KIND0 = ['Small camp', 'Camp', 'Great camp'], NEED = [2, 4, 6];
const STAND = { free: '', ally: 'Your friends', vassal: 'Pays you tribute', ruled: 'Yours', burnt: 'Burned down' }, NAMES = ['Orm', 'Hesta', 'Bram', 'Ysolt', 'Garrick', 'Maud', 'Tove', 'Eadric', 'Runa', 'Cole', 'Wynn', 'Isolde'], BY = ['the Tall', 'One-ear', 'the Quiet', 'Ironhand', 'the Old', 'Red', 'the Lucky', 'Longstride'];

/** Buildings only these places have. */
export const HOLD_B = {
  elderhouse: { name: 'Elder’s house', hp: 520, w: 6.4, d: 5.4, h: 6, foe: 1, shape: 'house3' }, chiefhall: { name: 'Chief’s hall', hp: 900, w: 9, d: 7.5, h: 9, foe: 1, shape: 'hall2' },
  lordkeep: { name: 'Lord’s keep', hp: 1300, w: 9.5, d: 9.5, h: 14, foe: 1, shape: 'keep2' }, kintent: { name: 'Hide tent', hp: 160, w: 4, d: 3.6, h: 3, foe: 1, shape: 'tent2' }, kinhall: { name: 'Elder’s tent', hp: 320, w: 4.6, d: 4.2, h: 3.4, foe: 1, shape: 'tent3' },
};
const HEART = ['elderhouse', 'chiefhall', 'lordkeep', 'kinhall'];

/** Fills in anything an older or damaged save is missing. */
export function mendHolds(d) {
  const n = (v, a, b, o) => Number.isFinite(v) ? clamp(v, a, b) : o, S = { h: {}, rel: {}, nx: {}, inc: 60, tm: 0 }; for (const r of REG) { S.rel[r] = n(d?.rel?.[r], -100, 100, 0); S.nx[r] = n(d?.nx?.[r], 0, 2000, 0); } if (!d || typeof d !== 'object') return S; S.inc = n(d.inc, 0, 60, 60);
  for (const r of REG) for (let i = 1; i < 4; i++) { const id = `h_${r}_${i}`, q = d.h?.[id]; if (!q || typeof q !== 'object') continue; S.h[id] = { st: Object.hasOwn(STAND, q.st) ? q.st : 'free', pow: n(q.pow, 0.4, 1.5, 1), rich: n(q.rich, 0, 1, 1), t: n(q.t, 0, 2000, 0), lent: n(q.lent, 0, 2000, 0), slack: n(q.slack, 0, 600, 300), men: (Array.isArray(q.men) ? q.men : []).filter(m => Array.isArray(m) && typeof m[0] === 'string' && m[0].length < 12 && [1, 2, 3, 4, 5].every(k => Number.isFinite(m[k]))).slice(0, 20).map(m => m.slice(0, 6)) }; }
  return S;
}

export function holds(q) {
  let S = mendHolds(null), live = new Map(), folkT = 0, slowT = 0, catchT = 0, last = '', mark = null, wars = {}, sites = null, seedWas = null, talkAt = null, warn = {};
  const off = () => q.off(), list = () => { const s = q.seed(); if (s !== seedWas) { sites = holdSites(s); seedWas = s; } return sites || []; }, by = id => list().find(s => s.id === id), rec = id => S.h[id] ||= { st: 'free', pow: 1, rich: 1, t: 0, lent: 0, slack: 300, men: [] };
  const st = id => S.h[id]?.st || 'free', state = s => STATES[s.region], who = s => q.stone() ? state(s).kin : state(s).n, kindOf = s => (q.stone() ? KIND0 : KIND)[s.depth - 1], up = id => live.get(id);
  const chief = s => { const k = Math.abs(s.x * 7 + s.z * 13); return `${NAMES[k % 12]} ${BY[(k >> 3) % 8]}`; }, title = s => q.stone() ? 'Elder' : ['Elder', 'Chief', 'Lord'][s.depth - 1];
  /** The settlement whose ground this is, or nothing. Both players work it out from the same list. */
  const at = (x, z, pad = 6) => { if (off() || Math.abs(x) > LIM + 9) return null; for (const s of list()) if (Math.abs(x - s.x) < s.r + pad && Math.abs(z - s.z) < s.r + pad && Math.hypot(x - s.x, z - s.z) < s.r + pad) return s; return null; };
  const spot = (s, x, z) => { const c = Math.cos(s.rot), n = Math.sin(s.rot); return [s.x + x * c + z * n, s.z - x * n + z * c]; }, ring = s => s.r - 6, walled = s => s.depth > 1 && !q.stone(), door = s => { const [x, z] = spot(s, 0, walled(s) ? ring(s) : 9); return { x, z }; };
  const warOf = id => q.guest() ? wars[id] || 0 : up(id)?.war || 0;
  const mood = r => r >= 40 ? 'friendly' : r > -15 ? 'wary' : r > -45 ? 'angry' : 'at war with you';

  function layout(s) {
    const out = [], age = q.age(), d = s.depth, put = (k, x, z, face, lvl = 1, len = 0) => { const [a, b] = spot(s, x, z); out.push([k, a, b, s.rot + face, lvl, len]); };
    if (q.stone()) { put('kinhall', 0, -8, 0); for (let i = 0; i < 3 + d * 2; i++) { const a = 0.75 + i * (4.78 / (2 + d * 2)); put('kintent', Math.sin(a) * (10 + d * 2), Math.cos(a) * (10 + d * 2), a + Math.PI); } return out; }
    put(HEART[d - 1], 0, d === 1 ? -9 : -7, 0); const H = d === 1 ? [[-13, -3, 'house', 1.2], [13, -3, 'house', -1.2], [-11, 9, 'house', 2], [12, 9, 'store', -2]] : d === 2 ? [[-13, -6, 'house', 1.4], [13, -6, 'house', -1.4], [-13, 6, 'barracks', 1.57], [13, 6, 'store', -1.57]] : [[-17, -8, 'house', 1.4], [17, -8, 'house', -1.4], [-18, 3, 'barracks', 1.57], [18, 3, 'smithy', -1.57], [-14, 14, 'house', 2.2], [14, 14, 'store', -2.2], [-9, -21, 'house', 0.3], [9, -21, 'house', -0.3]];
    for (const [x, z, k, f] of H) put(k, x, z, f, d > 2 || age > 2 ? 2 : 1); if (d === 1) return out;
    const R = ring(s), n = Math.round(R * 1.03), pt = i => { const a = (i - 0.5) / n * Math.PI * 2 + s.rot; return [s.x + Math.sin(a) * R, s.z + Math.cos(a) * R]; }, L = clamp(d - 1 + (age > 2 ? 1 : 0), 1, 3);
    for (let i = 0; i < n; i++) { const p = pt(i), w = pt(i + 1), l = Math.hypot(w[0] - p[0], w[1] - p[1]), x = (p[0] + w[0]) / 2, z = (p[1] + w[1]) / 2, rot = Math.atan2(-(w[1] - p[1]), w[0] - p[0]); if (i) out.push(['wall', x, z, rot, L, l]); else { out.push(['gate', x, z, rot, L, 0]); const e = (l - 4.4) / 2; if (e > 0.1) for (const k of [-1, 1]) out.push(['wall', x + k * (2.2 + e / 2) * Math.cos(rot), z - k * (2.2 + e / 2) * Math.sin(rot), rot, L, e]); } }
    for (const [x, z] of d === 2 ? [[-7, R - 6], [7, R - 6]] : [[-8, R - 6], [8, R - 6], [-R + 6, -3], [R - 6, -3]]) put('tower', x, z, 0, d - 1); return out;
  }
  /** Who defends it: [kind, how many]. */
  function guard(s) {
    const r = rec(s.id), age = q.age(), d = s.depth; if (r.st === 'burnt') return []; if (r.st === 'ruled') return [['natfoot', Math.max(1, r.men.length)]]; const k = Math.max(2, Math.round(([4, 8, 12][d - 1] + age * [0.8, 1.6, 2][d - 1]) * (1 + q.more() * 0.5) * r.pow)); if (q.stone()) return [['kin', Math.max(2, Math.round(k * 0.8))]];
    const bow = Math.round(k * (d === 1 ? 0.2 : 0.33)), ax = d === 1 ? 0 : Math.round(k * 0.17 * (d - 1)); return [['natfoot', Math.max(1, k - bow - ax)], ['natbow', bow], ['nataxe', ax]].filter(a => a[1]);
  }
  const force = s => guard(s).reduce((a, b) => a + b[1], 0), people = id => q.units().filter(u => u.hold === id && u.hp > 0 && !u.dead), mine = id => q.builds().filter(b => b.hold === id);
  const peaceful = (id, on) => { const o = up(id); if (!o) return; for (const u of people(id)) { u.peace = u.safe = on; u.target = null; } for (const b of mine(id)) { b.safe = b.calm = on; if (b.kind === 'gate') { b.open = on; b.held = q.time() + 4; } } q.dirty(); };

  function raise(s) { const o = { s, todo: st(s.id) === 'burnt' ? [] : layout(s), folk: [], war: 0, n: 0, t: 0 }; live.set(s.id, o); q.grid(live); }
  /** Puts up a few pieces at a time, so nobody feels it. */
  function rising(o) {
    const s = o.s, id = s.id; for (let i = 0; i < 2 && o.todo.length; i++) { const [k, x, z, rot, lvl, len] = o.todo.shift(), b = q.build(k, x, z, rot, lvl, len); b.hold = id; b.safe = b.calm = true; if (k === 'gate') { b.open = true; b.sw = 1; } } if (o.todo.length) return; o.done = 1; q.dirty(); if (st(id) === 'burnt') return;
    const ix = landIx(st(id) === 'ruled' ? 'france' : state(s).land), post = []; let i = 0; if (walled(s)) for (let k = 0; k < 10; k++) { const a = s.rot + (k % 2 ? 1 : -1) * (0.17 + (k >> 1) * 0.2), R = ring(s) - 2; post.push([s.x + Math.sin(a) * R, s.z + Math.cos(a) * R]); }
    for (const [k, n] of guard(s)) for (let j = 0; j < n; j++, i++) { let x, z, o2 = {}; if (k === 'natbow' && post.length) { [x, z] = post.shift(); o2 = { post: 1 }; } else { const a = i * 2.4, R = 3 + (i % 5) * 1.7; [x, z] = spot(s, Math.sin(a) * R, Math.cos(a) * R + 4); } q.unit(q.arm(k, j), x, z, { hold: id, peace: true, safe: true, face: s.rot, v: q.stone() ? s.x & 7 : ix * 2 + (j % 2), ...o2 }); }
    if (st(id) !== 'ruled') { const [x, z] = spot(s, 0, 0.5), k = q.stone() ? 'kin' : s.depth === 3 ? 'ruler' : 'warlord', hp = Math.round([170, 280, 430][s.depth - 1] * q.tough()); o.chief = q.unit(k, x, z, { hold: id, chief: 1, peace: true, safe: true, face: s.rot, v: ix * 2 }); o.chief.hp = o.chief.max = hp; }
    if (S.rel[s.region] <= -45 && !['vassal', 'ruled', 'ally'].includes(st(id))) o.grudge = 1;
  }
  function drop(id) { const o = up(id); if (!o) return; live.delete(id); for (const u of q.units()) if (u.hold === id) q.remove(u); for (const b of mine(id)) q.raze(b, false); clearFolk(o); q.grid(live); q.dirty(); }
  const clearFolk = o => { for (const u of o.folk) q.scene.remove(u.m.root); o.folk = []; };

  function war(id, why) { const o = up(id), s = by(id); if (!o?.done || o.war || ['burnt', 'ruled'].includes(st(id))) return false; o.war = 1; rec(id).st = 'free'; peaceful(id, false); S.rel[s.region] = Math.max(-100, S.rel[s.region] - (why === 'grudge' ? 0 : 25)); q.horn(s); q.say(why === 'grudge' ? `${s.n} remembers you. The gate is shut` : `${s.n} takes up arms`); q.push(); return true; }
  /** They have had enough. The rest lay down their weapons and wait to hear what you want. */
  function beaten(id) { const o = up(id); if (!o || o.war !== 1) return; o.war = 2; for (const u of people(id)) { u.safe = u.calm = true; u.target = null; } for (const b of mine(id)) { b.safe = b.calm = true; if (b.kind === 'gate') b.open = true; } q.dirty(); q.age1(); q.say(`${o.s.n} gives up`); talkAt = { id, t: q.time() + 1.6 }; q.push(); }
  function parley(id) {
    const s = by(id), r = rec(id), n = NEED[s.depth - 1], c = o => ['hold', `${id}/${o}`], enough = q.near(s, 90).filter(u => !u.mach).length >= n; q.lord(up(id)?.chief?.dead ? ['An old smith', `of ${s.n}`] : [`${title(s)} ${chief(s)}`, `of ${s.n}`], landIx(state(s).land) * 2, q.stone() ? 'kin' : up(id)?.chief?.dead ? 'villager' : s.depth === 3 ? 'ruler' : 'warlord');
    q.talk([['lord', `Stop. ${s.n} has buried enough people for one day.`], ['lord', 'You walked all this way. So tell me what you came for.'], { choice: [
      { text: 'Load up whatever we can carry', get: 'Good loot. They will want it back', flag: c('raid'), then: [['lord', 'Take it. We know the way to your fire too.']] },
      { text: 'Pay me every season, and keep your walls', get: 'A steady share', flag: c('vassal'), then: [['lord', 'We have paid worse people. All right.']] },
      ...(enough ? [{ text: `${s.n} is mine now`, get: `More, every minute. Leaves ${n} soldiers here`, flag: c('ruled'), then: [['lord', 'Then feed it, and guard it. It is your roof that leaks now.']] }] : []),
      { text: 'Get up. I would rather have you as a friend', get: 'They will lend you fighters', flag: c('ally'), then: [['lord', 'That is a strange way to knock. …All right. Your hand, then.']] },
      { text: 'Burn it', get: 'Everything they own, and a long memory', flag: c('sack'), then: [['lord', 'Then let us walk out first. All of us. You can have the walls.']] }] }], () => { });
  }
  const loot = (s, m) => { const k = [1, 1.9, 3.2][s.depth - 1] * (1 + q.age() * 0.35) * m * (0.25 + 0.75 * rec(s.id).rich), o = {}, add = (r, v) => { o[r] = Math.round((o[r] || 0) + v * k); }; if (q.stone()) { add('food', 60); add('hide', 14); add('wood', 30); } else { add('food', 55); add('wood', 40); add('gold', 35); add(state(s).res, 60); } return o; };
  /** What you decided at the end of a raid. */
  function choose(v) {
    const [id, k] = String(v).split('/'), s = by(id), o = up(id), r = s && rec(id); if (!s || !o || o.war !== 2) return; const reg = s.region, rel = (a, b = 0) => { S.rel[reg] = clamp(S.rel[reg] + a, -100, 100); if (b) for (const x of REG) if (x !== reg) S.rel[x] = clamp(S.rel[x] + b, -100, 100); }; o.war = 0; r.pow = Math.max(0.5, r.pow - 0.15); if (mark === id) mark = null;
    if (k === 'raid') { q.gift(loot(s, 1)); r.rich = 0.1; r.st = 'free'; rel(-15); }
    if (k === 'vassal') { q.gift(loot(s, 0.3)); r.st = 'vassal'; rel(8); }
    if (k === 'ally') { r.st = 'ally'; rel(60, 6); r.lent = 0; }
    if (k === 'sack') { q.gift(loot(s, 1.6)); r.st = 'burnt'; r.t = 900; r.rich = 0.2; rel(-45, -10); o.burn = 1; for (const u of people(id)) { u.calm = false; u.peace = u.safe = true; u.leave = 1; } q.push(); q.save(); return; }
    if (k === 'ruled') { q.gift(loot(s, 0.5)); r.st = 'ruled'; r.slack = 300; r.men = []; rel(-10); station(id, NEED[s.depth - 1]); }
    for (const u of people(id)) { u.calm = false; u.hp = Math.max(u.hp, u.max * 0.5); } if (k === 'ruled') { for (const u of q.units()) if (u.hold === id) q.remove(u); o.chief = null; peaceful(id, true); refill(o); } else peaceful(id, true); for (const b of mine(id)) q.dress(b); whole(reg); q.push(); q.save();
  }
  /** Fills a place with whoever should be standing in it now. */
  const refill = o => { o.todo = []; o.done = 0; rising(o); };
  const whole = reg => { const L = list().filter(s => s.region === reg); if (L.length > 1 && L.every(s => ['vassal', 'ruled'].includes(st(s.id)))) q.card(`<h2>${STATES[reg].one[0].toUpperCase() + STATES[reg].one.slice(1)} is yours</h2><p>Every fire in ${STATES[reg].one} burns with your leave. All of its places now send a quarter more.</p>`); };
  /** Soldiers who stay behind to hold a place. */
  function station(id, n) { const r = rec(id), s = by(id), L = q.near(s, 90).filter(u => !u.mach && !u.beast).sort((a, b) => far(a, s) - far(b, s)).slice(0, n); for (const u of L) { r.men.push([u.kind, u.v, Math.round(u.hp), u.max, u.grp || 1, u.kills || 0]); q.remove(u); } if (L.length) q.say(`${L.length} ${L.length > 1 ? 'soldiers stay' : 'soldier stays'} to hold ${s.n}`); return L.length; }
  function recall(id, h) { const r = rec(id), n = r.men.length; r.men.forEach((m, i) => q.back(m, h.x + Math.cos(i) * 2.2, h.z + Math.sin(i) * 2.2)); r.men = []; if (n) q.say(`${n} ${n > 1 ? 'soldiers fall' : 'soldier falls'} in behind you`); }

  /** Everything a player can ask for at the gate. Only the host runs this. */
  function act(h, id, k) {
    const s = by(id), o = up(id); if (!s || !o?.done || off() || far(h, s) > s.r + 16 || o.war) return; const r = rec(id), my = q.near(h, 70).reduce((a, u) => a + (u.max || 60) / 95, 0) + 1.5, their = force(s) + s.depth, reg = s.region; if (r.st === 'burnt') return;
    if (k === 'raid') { if (r.st === 'ruled') return; war(id); return; }
    if (k === 'gift') { const c = q.stone() ? { food: 40 } : { gold: 50 }; if (!q.pay(c)) return q.tell(h, 'You cannot spare that'); S.rel[reg] = clamp(S.rel[reg] + 14, -100, 100); q.tell(h, `${s.n} thanks you. ${who(s)[0].toUpperCase() + who(s).slice(1)} are ${mood(S.rel[reg])}`); if (S.rel[reg] >= 60 && r.st === 'free') { r.st = 'ally'; q.say(`${s.n} calls you a friend`); } }
    if (k === 'demand' && r.st === 'free') { if (q.time() - (o.asked ?? -99) < 60) return q.tell(h, 'They have given their answer'); o.asked = q.time(); if (my > their * 1.5) { r.st = 'vassal'; S.rel[reg] = clamp(S.rel[reg] - 5, -100, 100); q.say(`${s.n} counts your soldiers, and pays`); if (mark === id) mark = null; whole(reg); } else { S.rel[reg] = clamp(S.rel[reg] - 12, -100, 100); q.tell(h, `They laugh. ${my < their ? 'They have more fighters than you brought' : 'You would need a bigger army for that'}`); } }
    if (k === 'men' && r.st === 'ally') { if (r.lent > 0) return q.tell(h, 'They have nobody to spare yet'); r.lent = 720; const n = s.depth + 1; for (let i = 0; i < n; i++) q.back([q.stone() ? 'hunter' : i % 3 === 2 ? 'archer' : 'spear', s.x + i, 0, 0, 1, 0], h.x + Math.cos(i * 2) * 2.4, h.z + Math.sin(i * 2) * 2.4); q.say(`${n} fighters of ${s.n} join you`); }
    if (k === 'more' && r.st === 'ruled') { if (!station(id, Math.max(1, NEED[s.depth - 1] - r.men.length))) q.tell(h, 'No soldiers near enough to stay'); refit(o); }
    if (k === 'home' && r.st === 'ruled') { recall(id, h); r.slack = 300; q.say(`${s.n} has nobody to hold it. It will rise in five minutes`); refit(o); }
    q.push(); q.save();
  }
  const refit = o => { for (const u of q.units()) if (u.hold === o.s.id) q.remove(u); refill(o); };
  function menu(id) {
    const s = by(id), r = rec(id), run = k => () => { q.run('hold', id, k); }, reg = STATES[s.region], T = r.st, n = NEED[s.depth - 1];
    return { title: s.n, sub: () => `${kindOf(s)} of ${who(s)}. ${reg.say}. They are ${mood(S.rel[s.region])}.<br>${T === 'ruled' ? `${r.men.length} of your soldiers hold it. It needs ${n}.` : `About ${force(s)} fighters, led by ${title(s)} ${chief(s)}.`}`, rows: () => [
      ...(T === 'ruled' ? [{ t: 'Leave soldiers here', s: r.men.length >= n ? 'Enough are here already' : `${n - r.men.length} more keep it quiet`, off: r.men.length >= n, f: run('more') }, { t: 'Take them all with you', s: 'Nobody holds the place, and it may rise', off: !r.men.length, f: run('home') }] : []),
      ...(T === 'ally' ? [{ t: 'Ask for fighters', s: r.lent > 0 ? `They need ${Math.ceil(r.lent / 60)} more minutes` : `${s.depth + 1} join your army`, off: r.lent > 0, f: run('men') }] : []),
      ...(T !== 'ruled' ? [{ t: 'Bring a gift', s: q.stone() ? '40 food. They warm to you' : '50 gold. They warm to you', f: run('gift') }] : []),
      ...(T === 'free' ? [{ t: 'Ask for tribute', s: 'They pay if your army looks big enough', f: run('demand') }] : []),
      ...(T !== 'ruled' ? [{ t: 'Take up arms', s: T === 'free' ? 'The gate shuts, and the raid begins' : 'This ends what you had with them', f: run('raid') }] : []), { t: 'Walk on', s: '', f: () => { } }] };
  }
  /** The list of places in your own land, nearest first. */
  function book(h, open) {
    const L = [...list()].sort((a, b) => far(h, a) - far(h, b)), T = L.filter(s => ['vassal', 'ruled'].includes(st(s.id))).length;
    return { title: 'Your own land', wide: 1, sub: () => `Four small states share this land with you. Pick a place and march there. Your army follows on foot.${T ? ` ${T} of ${L.length} answer to you.` : ''}`, rows: () => [...(mark ? [{ t: 'Stop the march', s: `You were going to ${by(mark)?.n}`, f: () => { mark = null; } }] : []), ...L.map(s => ({ t: s.n, s: `${kindOf(s)} of ${who(s)}, ${Math.round(far(h, s) / 10) * 10} m ${q.compass(s.x - h.x, s.z - h.z)}. ${st(s.id) === 'burnt' ? 'Nobody lives there now' : st(s.id) === 'ruled' ? `${rec(s.id).men.length} of your soldiers hold it` : `About ${force(s)} fighters`}`, c: STAND[st(s.id)] || (S.rel[s.region] <= -45 ? 'At war' : ''), f: () => { mark = s.id; q.note(`March on ${s.n}. Follow the marker, and your soldiers follow you`); } }))], ...(open || {}) };
  }
  function goal() {
    if (off()) return null; const hot = list().find(s => warOf(s.id) && far(q.me(), s) < 120); if (hot) { const s = hot, w = warOf(s.id), L = q.units().filter(u => u.team && !u.calm && !u.dead && u.hp > 0 && far(u, s) < s.r + 14), c = L.find(u => ['ruler', 'warlord'].includes(u.kind)) || [...L].sort((a, b) => b.max - a.max)[0], D = door(s), inside = far(q.me(), s) < ring(s) - 1, gate = mine2(s).find(b => b.kind === 'gate' && !b.open); return { title: `The raid on ${s.n}`, hint: w === 2 ? 'They have laid down their weapons.' : `Beat ${title(s)} ${chief(s)}, or everyone who fights for them.${gate ? ' Your sword and your soldiers can break the gate. Rams and mangonels do it faster, so let them go first and keep your soldiers back from the towers.' : ''} T gives your companies orders, F changes formation.`, obj: [{ label: 'Beat them', get: () => [w === 2 ? 1 : 0, 1] }], at: () => gate && !inside ? { ...D, y: W.heightAt(D.x, D.z) + 2 } : c ? { x: c.x, z: c.z, y: c.y ?? W.heightAt(c.x, c.z) } : { x: s.x, z: s.z, y: W.heightAt(s.x, s.z) } }; }
    const s = mark && by(mark); if (!s) return null; const D = door(s); return { title: `March on ${s.n}`, hint: `${kindOf(s)} of ${who(s)}. About ${force(s)} fighters. Your soldiers follow you on foot. At the gate press E to talk, or to begin the raid. M changes your mind.`, obj: [{ label: `Reach ${s.n}`, get: () => [far(q.me(), s) < s.r + 10 ? 1 : 0, 1] }], at: () => ({ ...D, y: W.heightAt(D.x, D.z) + 2 }) };
  }
  const mine2 = s => q.builds().filter(b => b.team && Math.hypot(b.x - s.x, b.z - s.z) < s.r);
  function focus(h) { if (off()) return null; for (const s of list()) { if (Math.abs(h.x - s.x) > s.r + 12 || Math.abs(h.z - s.z) > s.r + 12 || st(s.id) === 'burnt') continue; const o = up(s.id); if (q.guest() ? wars[s.id] : !o?.done || o.war) continue; const D = door(s); if (far(h, D) < (walled(s) ? 7 : 6) || far(h, s) < 4.5) return { hold: s.id, label: `Speak with ${s.n}` }; } return null; }

  // People who only live there. Each game moves its own, and nobody can hurt them.
  function folk(dt) {
    const e = q.eye(); folkT -= dt; let make = folkT <= 0; if (make) folkT = 0.4; for (const s of list()) { const d = Math.hypot(e.x - s.x, e.z - s.z); let o = up(s.id); if (d > 120 && !o?.folk.length && !o?.fire) continue; if (!o) { if (!q.guest() || d > 120) continue; o = { s, folk: [], guest: 1 }; live.set(s.id, o); }
      const quiet = q.guest() ? !wars[s.id] : !o.war && o.done, show = d < 115 && quiet && st(s.id) !== 'burnt'; if (o.guest && d > 160) { clearFolk(o); fire(o, false); live.delete(s.id); continue; } fire(o, d < 130 && st(s.id) !== 'burnt'); if (!show) { if (o.folk.length) clearFolk(o); continue; }
      if (make && o.folk.length < 3 + s.depth) { make = false; const i = o.folk.length, a = i * 1.7 + 1, [x, z] = spot(s, Math.sin(a) * 6, Math.cos(a) * 6 + 3), v = (Math.abs(s.x) + i * 3) % 6, m = q.person('villager', v); q.scene.add(m.root); o.folk.push({ m, kind: 'villager', v, x, z, y: W.heightAt(x, z), yaw: a, face: a, ph: 0, wk: 0, swing: 0, wind: 0, working: 0, cd: 0, to: null, rest: 1 + i }); }
      const B = mine2(s); for (const u of o.folk) { u.mv = 0; if (u.to) { const dx = u.to[0] - u.x, dz = u.to[1] - u.z, l = Math.hypot(dx, dz), nx = u.x + dx / l * dt * 1.3, nz = u.z + dz / l * dt * 1.3; if (l < 0.4 || B.some(b => Math.hypot(b.x - nx, b.z - nz) < Math.max(b.hx, b.hz) + 0.7) || Math.hypot(nx - s.x, nz - s.z) < 1.5) { u.to = null; u.rest = 2 + Math.random() * 6; } else { u.face = Math.atan2(dx, dz); u.mv = 1.3; u.x = nx; u.z = nz; } } else if ((u.rest -= dt) < 0) { const a = Math.random() * 6.283, r = 3 + Math.random() * (ring(s) * 0.55); u.to = [s.x + Math.sin(a) * r, s.z + Math.cos(a) * r]; } q.animate(u, dt); } }
  }
  function fire(o, on) { if (on && !o.fire) { const m = q.model('fire'), [x, z] = spot(o.s, 0, 2.6), y = W.heightAt(x, z); m.position.set(x, y, z); q.scene.add(m); o.fire = { m, f: { x, z, s: 1 } }; q.fires().push(o.fire.f); } if (!on && o.fire) { q.scene.remove(o.fire.m); const F = q.fires(), i = F.indexOf(o.fire.f); if (i >= 0) F.splice(i, 1); o.fire = null; } }

  /** Soldiers who fell far behind on a long march close up again where nobody is looking. */
  function closeUp() { for (const u of q.army()) { const L = q.lead(u); if (!L || Math.max(Math.abs(L.x), Math.abs(L.z)) < 330 || far(u, L) < 70 || q.heroes().some(h => far(h, u) < 45)) continue; const a = Math.atan2(u.x - L.x, u.z - L.z); for (let i = 0; i < 8; i++) { const b = a + (i % 2 ? 1 : -1) * i * 0.2, r = 34 + Math.random() * 10, x = L.x + Math.sin(b) * r, z = L.z + Math.cos(b) * r; if (W.heightAt(x, z) > 0.6 && W.slopeAt(x, z) < 0.7 && !at(x, z, 4)) { u.x = x; u.z = z; u.y = W.heightAt(x, z); u.nav = null; break; } } } }
  // Where each player has walked, so an army strung out behind takes the same way through the hills
  const steps = new Map(); let stepT = 0;
  function track(dt) { if ((stepT -= dt) > 0) return; stepT = 0.4; for (const h of q.heroes()) { let t = steps.get(h); if (!t) steps.set(h, t = []); const e = t[t.length - 1], d = e ? Math.hypot(e[0] - h.x, e[1] - h.z) : 99; if (d > 60) t.length = 0; if (d > 5) { t.push([h.x, h.z]); if (t.length > 420) t.shift(); } } }
  /** The next place to walk to for somebody far behind their leader, or nothing when they can simply go there. */
  function follow(u, L) {
    if (far(u, L) < 42 || Math.max(Math.abs(L.x), Math.abs(L.z), Math.abs(u.x), Math.abs(u.z)) < 250) return null; const t = steps.get(L); if (!t || t.length < 4) return null; if (!(q.time() < u.trailT)) { u.trailT = q.time() + 0.8 + Math.random() * 0.4; let b = -1, bd = 1e9; for (let i = 0; i < t.length; i++) { const d = Math.hypot(t[i][0] - u.x, t[i][1] - u.z) - i * 0.02; if (d < bd) { bd = d; b = i; } } const c = t[Math.min(t.length - 1, b + 2)], w = ((u.id % 5) - 2) * 0.9; u.trail = [c[0] + w, c[1] - w * 0.6]; } return u.trail;
  }
  /** A place you robbed sends its fighters to your door. */
  function anger(dt) {
    if (!q.ready()) return; for (const reg of REG) { const L = list().filter(s => s.region === reg && st(s.id) === 'free'); if (S.rel[reg] > -30 || !L.length) { S.nx[reg] = 0; warn[reg] = 0; continue; } if (!S.nx[reg]) S.nx[reg] = 420 + Math.random() * 300; S.nx[reg] = Math.max(0.01, S.nx[reg] - dt); const s = L[L.length - 1];
      if (S.nx[reg] < 75 && !warn[reg]) { warn[reg] = 1; q.horn(); q.say(`Riders in the ${reg}. ${s.n} is marching on you`); } if (S.nx[reg] > 0.02) continue; S.nx[reg] = 0; warn[reg] = 0; S.rel[reg] = Math.min(-20, S.rel[reg] + 16); const n = Math.round((2.5 + q.age() * 1.3 + s.depth * 0.6) * (1 + q.more() * 0.5)); q.band(reg, n, landIx(STATES[reg].land), s); q.push(); }
  }
  function seasons(dt) { // once a second
    for (const id in S.h) { const r = S.h[id], s = by(id); if (!s) continue; r.rich = Math.min(1, r.rich + dt / 900); r.pow = Math.min(1, r.pow + dt / 1500); if (r.lent > 0) r.lent = Math.max(0, r.lent - dt); if (r.st === 'burnt' && !up(id) && (r.t -= dt) <= 0) { r.st = 'free'; r.t = 0; r.pow = 0.6; q.push(); }
      if (r.st === 'ruled') { if (r.men.length < NEED[s.depth - 1]) { const was = r.slack; r.slack -= dt; if (was > 60 && r.slack <= 60) q.say(`${s.n} is close to rising. Bring soldiers`); if (r.slack <= 0) { r.st = 'free'; r.slack = 300; r.men = []; S.rel[s.region] = clamp(S.rel[s.region] - 20, -100, 100); q.say(`${s.n} has thrown your people out`); if (up(id)) { refit(up(id)); for (const b of mine(id)) q.dress(b); } q.push(); } } else r.slack = 300; } }
    S.inc -= dt; if (S.inc > 0) return; S.inc = 60; const o = {}; for (const s of list()) { const T = st(s.id); if (T !== 'vassal' && T !== 'ruled') continue; const all = list().filter(x => x.region === s.region).every(x => ['vassal', 'ruled'].includes(st(x.id))), k = [1, 1.8, 3][s.depth - 1] * (T === 'ruled' ? 1 : 0.5) * (all ? 1.25 : 1), add = (r, v) => { o[r] = Math.round((o[r] || 0) + v * k); }; if (q.stone()) { add('food', 14); add('hide', 3); } else { add(state(s).res, 16); add('food', 8); add('gold', 5); } }
    if (Object.keys(o).length) { S.tm = (S.tm + 1) % 5; q.gift(o, S.tm !== 1); }
  }
  const states = () => Object.fromEntries([...live.values()].filter(o => o.war).map(o => [o.s.id, o.war]));

  return {
    B: HOLD_B, at, list, focus, goal, menu, book, act, choose, war, beaten, st, rec, up, guard, force, by, door, ring, parley, drop, live: () => live, follow, hot: () => [...live.values()].some(o => o.war), data: () => S, mark: v => { if (v !== undefined) mark = v; return mark; }, anger, wars: () => wars,
    colour(x, z) { const s = at(x, z); return s && st(s.id) !== 'ruled' ? state(s).col : null; },
    load(d) { for (const o of live.values()) { clearFolk(o); fire(o, false); } live = new Map(); q.grid(live); S = mendHolds(d); mark = null; talkAt = null; wars = {}; steps.clear(); warn = {}; seedWas = null; last = ''; },
    /** A blow lands on something here. True when it should do nothing more. */
    struck(t, from, dmg) {
      const o = up(t.hold); if (!o) return false; if (o.war === 1) { if (t.chief && t.hp - dmg <= t.max * 0.15) { t.hp = Math.max(1, t.max * 0.15); beaten(t.hold); return true; } return false; }
      if (from?.isPlayer && !o.war && !['burnt', 'ruled'].includes(st(t.hold))) { if (q.time() - (o.poke ?? -99) < 5) war(t.hold); else { o.poke = q.time(); q.say(`Strike again, and ${o.s.n} will fight`); } } return true;
    },
    razed(b) { const id = b.hold; q.raze(b, true); if (HEART.includes(b.kind)) beaten(id); },
    marks(dot, tri) { if (off()) return; for (const s of list()) { const T = st(s.id); tri(s, { free: S.rel[s.region] <= -45 ? '#ff4b38' : '#f3ecdd', burnt: '#777', ally: '#7fe08a', vassal: '#ffd35a', ruled: '#7fb2ff' }[T], s.id === mark); } },
    row(full) { const v = { h: Object.fromEntries(Object.entries(S.h).map(([k, r]) => [k, [r.st, +r.pow.toFixed(1), +r.rich.toFixed(1), Math.ceil(r.lent / 60) * 60, r.men.length]])), rel: S.rel, w: states() }, j = JSON.stringify(v); if (!full && j === last) return undefined; last = j; return v; },
    see(v) { if (!v || typeof v !== 'object') return; const was = JSON.stringify(Object.entries(S.h).map(([k, r]) => [k, r.st === 'ruled'])), d = mendHolds({ rel: v.rel, h: Object.fromEntries(Object.entries(v.h || {}).filter(([, r]) => Array.isArray(r)).map(([k, r]) => [k, { st: r[0], pow: r[1], rich: r[2], lent: r[3], men: Array.from({ length: clamp(r[4] | 0, 0, 20) }, () => ['spear', 0, 1, 1, 1, 0]) }])) }); S = d; wars = v.w && typeof v.w === 'object' ? v.w : {}; if (JSON.stringify(Object.entries(S.h).map(([k, r]) => [k, r.st === 'ruled'])) !== was) for (const b of q.builds()) if (b.team && at(b.x, b.z)) q.dress(b); },
    /** Peaceful fighters stand about, and turn to look at you. Those told to leave walk out of the gate and away. */
    stand(u, dt) { const o = up(u.hold); if (u.leave && o) { const D = door(o.s), out = far(u, o.s) > ring(o.s) + 3, a = o.s.rot + 0.5; if (!out && !(u.leave > 1)) { if (q.go(u, D.x, D.z, dt, 1.2, 1)) u.leave = 2; } else { u.leave = 2; q.go(u, o.s.x + Math.sin(a) * 160, o.s.z + Math.cos(a) * 160, dt, 3, 1); } if (far(u, o.s) > ring(o.s) + 45) q.remove(u); return; } const h = q.heroes().find(h => far(h, u) < 7); if (h) u.face = Math.atan2(h.x - u.x, h.z - u.z); else if (u.home && far(u, u.home) > 1) q.go(u, u.home.x, u.home.z, dt, 0.8, 0.7); },
    tick(dt) {
      if (off()) { if (live.size) for (const id of [...live.keys()]) { const o = up(id); fire(o, false); q.guest() ? (clearFolk(o), live.delete(id)) : drop(id); } return; } folk(dt); if (q.guest()) return;
      const H = q.trip() ? [] : q.heroes().filter(h => Math.abs(h.x) < LIM + 9); for (const s of list()) { const e = Math.min(1e9, ...H.map(h => far(h, s))), o = up(s.id); if (!o) { if (e < 175 && live.size < 3) raise(s); continue; } if (e > 240) { fire(o, false); drop(s.id); if (talkAt?.id === s.id) talkAt = null; continue; }
        if (!o.done) { rising(o); continue; } if (e < s.r + 30 && !o.near) { o.near = 1; q.say(st(s.id) === 'burnt' ? `What is left of ${s.n}` : `${s.n}. ${kindOf(s)} of ${who(s)}`); } if (o.grudge && e < s.r + 24) { o.grudge = 0; war(s.id, 'grudge'); } if (mark === s.id && e < s.r + 4 && !o.war && ['ruled', 'ally', 'vassal', 'burnt'].includes(st(s.id))) mark = null;
        if (o.burn) { o.t -= dt; if (o.t <= 0) { o.t = 0.7; const b = mine(s.id).find(b => b.kind !== 'wall'); if (b) { q.blaze(b); q.raze(b, true); } else o.burn = 0; } }
        if (o.war === 1 && (o.t -= dt) <= 0) { o.t = 0.5; if (o.chief?.dead || !people(s.id).some(u => !u.calm)) beaten(s.id); } }
      if (talkAt && q.time() > talkAt.t && q.playing()) { const id = talkAt.id; talkAt = null; if (up(id)?.war === 2) parley(id); }
      track(dt); slowT += dt; if (slowT >= 1) { seasons(slowT); anger(slowT); slowT = 0; } if ((catchT -= dt) <= 0) { catchT = 1.5; closeUp(); }
    },
  };
}
