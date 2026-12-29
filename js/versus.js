// Versus: two friends, two worlds. Raid each other's real base, duel, or race to take the other's hall.
// Your own world never leaves your computer. A match is fought in a throwaway copy, and only its agreed result is written into the two saves.
import { NEEDS } from './dawn.js';
import { settleRace, sturdyOf, behind, WARN } from './race.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), fin = Number.isFinite, obj = d => !!d && typeof d === 'object' && !Array.isArray(d), own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const int = (v, a, b, d = a) => fin(v) ? clamp(Math.trunc(v), a, b) : d, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, zero = () => Array(kinds).fill(0), sum = a => a.reduce((x, y) => x + y, 0);
let kinds = 5; // how many stores the game has
const esc = t => String(t).slice(0, 400).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), okId = s => typeof s === 'string' && /^[a-z0-9]{12}$/.test(s);
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => 'abcdefghijklmnopqrstuvwxyz234567'[n & 31]).join('');
export const cleanName = s => (typeof s === 'string' ? s.slice(0, 80) : '').normalize('NFC').replace(/[^\p{L}\p{N} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 18);
const sign = s => { let h = 2166136261, g = 5381; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 16777619); g = Math.imul(g, 33) + s.charCodeAt(i) | 0; } return (h >>> 0).toString(36) + (g >>> 0).toString(36); };

/** What a match may cost. s: share of each store at stake, m: never more than this of anything. */
export const STAKES = { raid: { s: 0.2, m: 150 }, conquest: { s: 0.1, m: 100 }, duel: { s: 0, m: 0 }, storm: { s: 0.1, m: 60 }, supplies: { s: 0.05, m: 40 } };
export const MODES = { raid: { n: 'Raid', time: 480 }, duel: { n: 'Duel', time: 300, first: 3 }, conquest: { n: 'Conquest', time: 420 }, storm: { n: 'March', time: 300 } };
/** What a soldier becomes when a fight is pulled back towards the lower age. */
const DOWN = { rider: 'spear', musket: 'archer', cannon: 'mangonel', mangonel: 'archer', knight: 'spear', ram: 'spear', spear: 'hunter', archer: 'hunter' };
export const SHIELD = 30 * 60e3, TRUCE = 24 * 3600e3, PERMIT = 7 * 24 * 3600e3, TEXT = 60000, FIELD = 24, SCAR = 0.65, FLOOR = 0.35;
const MOST = { hall: 1, keep: 6, tower: 24, gate: 14, wall: 220 }, WK = ['leg', 'att', 'left', 'grace', 's0', 's1', 'bank', 'loads', 'fill', 'carry', 'done', 'hall', 't0', 'h0', 't1', 'h1', 'quit', 'd0', 'd1', 'on'];

/** The plain rules: no screen, no network. B, LV, U and RES are the game's own tables. */
export function rules({ B, LV, U, RES, mendLook = d => ({}), now = () => Date.now() }) {
  kinds = RES.length;
  const ageOf = (k, l) => (l > 1 ? LV[k]?.[l]?.age : null) ?? B[k].age ?? 0, most = (k, l) => LV[k]?.[l]?.hp ?? B[k].hp, troops = Object.keys(U).filter(k => U[k].troop && !U[k].foe);
  const vec = (a, top = 1e6) => RES.map((r, i) => int(a?.[i], 0, top, 0));
  /** A compact picture of a saved world. d is a save, led its versus ledger. */
  function snapshot(d, led) {
    const n = {}; for (const u of d.units) if (troops.includes(u[0])) { const q = n[u[0]] ||= [0, 0]; q[0]++; q[1] += Math.min(5, Math.floor((u[8] || 0) / 3)); }
    return JSON.stringify({ v: 1, wid: led.wid, name: led.name, dn: d.dawn?.n || 0, age: d.age, up: [d.up?.steel || 0, d.up?.mail || 0], vet: Object.fromEntries(troops.map(k => [k, d.vet?.[k] || 0])), res: RES.map(r => Math.floor(d.res[r] || 0)), look: mendLook(d.world?.look), folk: d.units.filter(u => u[0] === 'villager').length,
      a: Object.entries(n).map(([k, [c, s]]) => [k, c, Math.round(s / c)]), b: d.builds.filter(b => own(B, b[0]) && !B[b[0]].foe && b[4] >= 1).map(b => { const l = clamp(b[6] || 1, 1, (LV[b[0]]?.length || 2) - 1); return [b[0], r2(b[1]), r2(b[2]), r3(b[3]), Math.round(clamp(b[5] / most(b[0], l), 0, 1) * 100), l, b[0] === 'wall' ? r2(b[7] || B.wall.w) : 0]; }) });
  }
  /** Reads a snapshot that came from another computer. Anything odd is dropped or pulled back to what the game allows; null when it is not a base at all. */
  function mendSnap(text) {
    if (typeof text !== 'string' || text.length > TEXT) return null; let d; try { d = JSON.parse(text); } catch { return null; } if (!obj(d) || d.v !== 1 || !okId(d.wid) || !Array.isArray(d.b) || !Array.isArray(d.a) || d.b.length > 400 || d.a.length > 40) return null;
    const topAge = Math.max(...Object.keys(LV).flatMap(k => LV[k].map(l => l?.age || 0))), dn = int(d.dn, 0, 3), age = dn ? 0 : int(d.age, 0, topAge), n = {}, b = [], early = (k, l) => k === 'hall' ? 1 : l > 1 ? LV[k]?.[l]?.early || 9 : own(NEEDS, k) ? NEEDS[k] : 9, tooNew = (k, l) => dn ? early(k, l) > dn : ageOf(k, l) > age;
    for (const r of d.b) {
      if (!Array.isArray(r) || !own(B, r[0]) || B[r[0]].foe || !r.slice(1, 7).every(fin) || r.length < 7) continue; const k = r[0]; if (Math.hypot(r[1], r[2]) > 125 || tooNew(k, 1)) continue; if (k === 'hall' && Math.hypot(r[1], r[2]) > 1) continue;
      if ((n[k] = (n[k] || 0) + 1) > (own(MOST, k) ? MOST[k] : 40) || b.length >= 320) continue; let l = int(r[5], 1, (LV[k]?.length || 2) - 1); if (dn && k === 'hall') l = 1; while (l > 1 && tooNew(k, l)) l--; b.push([k, r2(r[1]), r2(r[2]), r3(r[3] % (Math.PI * 2)), int(r[4], 10, 100), l, k === 'wall' ? r2(clamp(r[6], 0.4, 7)) : 0]);
    }
    if (n.hall !== 1 && !b.some(r => r[0] === 'hall')) return null; const a = [], seen = new Set(); let men = 0;
    for (const r of d.a) { if (!Array.isArray(r) || !troops.includes(r[0]) || seen.has(r[0]) || (U[r[0]].age || 0) > age) continue; seen.add(r[0]); const c = int(r[1], 0, Math.min(90 - men, U[r[0]].machine ? 8 : 60)); men += c; if (c) a.push([r[0], c, int(r[2], 0, 5)]); }
    return { v: 1, wid: d.wid, name: cleanName(d.name), dn, age, up: [int(d.up?.[0], 0, 5), int(d.up?.[1], 0, 5)], vet: Object.fromEntries(troops.map(k => [k, int(obj(d.vet) ? d.vet[k] : 0, 0, 5)])), res: vec(d.res), look: mendLook(d.look), folk: int(d.folk, 0, 120), a, b };
  }
  /** Which of the eight ages a base is in: three of stone, then the five of the main game. */
  const stage = s => s.dn || 4 + s.age, born = k => U[k].age ? 4 + U[k].age : 2;
  /**
   * Pulls both sides to within one age of the lower one, so nobody meets muskets with clubs. Used for every march in a race,
   * and for raids and conquest as soon as one side still lives in the stone ages. Both computers get the same answer.
   */
  function level(snaps, att, mode) {
    if (!snaps[0] || !snaps[1] || mode === 'duel' || (mode !== 'storm' && !snaps[0].dn && !snaps[1].dn)) return snaps; const top = o => Math.max(0, ...Object.values(o.vet));
    const out = snaps.map((s, i) => {
      const o = snaps[1 - i], arm = Math.min(stage(s), stage(o) + 1), n = {}; for (let [k, c, v] of s.a) { while (DOWN[k] && born(k) > arm) k = DOWN[k]; const q = n[k] ||= [0, 0]; q[1] = Math.round((q[0] * q[1] + c * v) / (q[0] + c)); q[0] += c; }
      const b = s.dn ? s.b : s.b.flatMap(q => { let l = q[5]; while (l > 1 && 4 + ageOf(q[0], l) > arm) l--; return (q[0] === 'tower' || q[0] === 'keep') && 4 + ageOf(q[0], l) > arm ? [] : [[...q.slice(0, 5), l, q[6]]]; });
      return { ...s, arm, b, up: s.up.map((v, j) => Math.min(v, o.up[j] + 1)), vet: Object.fromEntries(Object.entries(s.vet).map(([k, v]) => [k, Math.min(v, top(o) + 1)])), a: Object.entries(n).map(([k, [c, v]]) => [k, c, v]) };
    }), count = s => sum(s.a.map(q => q[1])), def = out[1 - att], more = Math.min(6, Math.ceil(def.folk / 3)) - count(def);
    if (more > 0) { const h = def.a.find(q => q[0] === 'hunter'); if (h) h[1] += more; else def.a.push(['hunter', more, 0]); } // villagers take up spears to guard their own home
    const n = out.map(s => Math.min(FIELD, count(s))); out.forEach((s, i) => { const cap = Math.max(6, Math.ceil(n[1 - i] * 1.5) + 2), all = count(s); let left = cap; if (all > cap) s.a = s.a.map(([k, c, v]) => { const q = Math.min(left, Math.max(1, Math.round(c * cap / all))); left -= q; return [k, q, v]; }).filter(q => q[1] > 0); });
    if (mode === 'storm') def.sturdy = r2(sturdyOf(behind(stage(def), stage(out[att])))); return out;
  }
  /** The soldiers who take the field: a fair share of each kind, never more than FIELD, never more than four machines. */
  function field(s) { let left = FIELD, eng = 4; const all = sum(s.a.map(r => r[1])), k = Math.min(1, FIELD / Math.max(1, all)), out = []; for (const [kind, n, v] of s.a) { let c = Math.min(left, Math.max(1, Math.round(n * k))); if (U[kind].machine) { c = Math.min(c, eng); eng -= c; } if (c > 0) { out.push([kind, c, v]); left -= c; } } return out; }
  function score(s) {
    let castle = 0, village = s.folk * 4, army = 0; for (const [k, , , , hp, l, len] of s.b) { const q = l * (0.5 + hp / 200); if (k === 'wall') castle += 2 * q * len / 4.2; else if (k === 'gate') castle += 8 * q; else if (k === 'tower') castle += 30 * q; else if (k === 'keep') castle += 90 * q; else if (k === 'hall') { castle += 25 * q; village += 25 * q; } else village += (k === 'house' ? 10 : 16) * q; }
    for (const [k, n, v] of s.a) army += n * Math.sqrt(U[k].hp * U[k].dmg / U[k].cd) * 0.35 * (1 + 0.12 * (s.vet[k] || 0)) * (1 + 0.06 * v); army *= (1 + 0.1 * s.up[0]) * (1 + 0.1 * s.up[1]); village += Math.sqrt(sum(s.res)) * 1.5; const o = { castle: Math.round(castle), army: Math.round(army), village: Math.round(village) }; o.all = o.castle + o.army + o.village; return o;
  }
  const part = (res, q) => res.map(v => Math.min(Math.floor(v * q.s), q.m));
  /** Both computers work this out from the same two snapshots, and compare. lose[i] is the most that side i can ever pay. */
  function terms({ id, mode, att, snaps, honour }) {
    const free = honour || !snaps[0] || !snaps[1] || mode === 'duel', lose = [0, 1].map(i => free || (mode === 'storm' && i !== att) ? zero() : mode === 'storm' ? part(snaps[i].res, STAKES.storm) : part(snaps[i].res, mode === 'raid' ? (i === att ? STAKES.supplies : STAKES.raid) : STAKES.conquest)); return { id, mode, att, wids: snaps.map(s => s?.wid || ''), lose, honour: free ? 1 : 0 };
  }
  function mendTerms(t) { return obj(t) && okId(t.id) && own(MODES, t.mode) && (t.att === 0 || t.att === 1) && Array.isArray(t.lose) && Array.isArray(t.wids) ? { id: t.id, mode: t.mode, att: t.att, wids: [0, 1].map(i => okId(t.wids[i]) ? t.wids[i] : ''), lose: [0, 1].map(i => vec(t.lose[i], STAKES.raid.m)), honour: t.honour ? 1 : 0 } : null; }
  /** Turns the last state of a match into who won and what moves. Both computers run this. pay: which side pays, or -1. */
  function judge(T, w) {
    const { mode, att, lose } = T; let win = -1, pay = -1, take = zero(); const q = w.quit === 0 || w.quit === 1 ? w.quit : -1;
    if (mode === 'duel') win = q >= 0 ? 1 - q : w.s0 > w.s1 ? 0 : w.s1 > w.s0 ? 1 : -1;
    else if (mode === 'raid') { const def = 1 - att, n = Math.max(1, w.loads), k = clamp(w.bank, 0, n) / n; win = k >= 0.5 || (q === def && k > 0) ? att : def; if (k > 0) { pay = def; take = lose[def].map(v => Math.floor(v * k)); } else { pay = att; take = lose[att].slice(); } }
    else if (mode === 'storm') { win = q >= 0 ? 1 - q : w.t0 > 0 ? att : 1 - att; if (win !== att) { pay = att; take = lose[att].slice(); } }
    else { win = q >= 0 ? 1 - q : w.t0 && w.t1 ? (w.t1 < w.t0 ? 1 - att : att) : w.t0 ? att : w.t1 ? 1 - att : Math.abs(w.h0 - w.h1) < 1 ? -1 : w.h0 > w.h1 ? att : 1 - att; if (win >= 0) { pay = 1 - win; take = lose[pay].slice(); } }
    if (!sum(take)) pay = -1; return { win, pay, take: pay < 0 ? zero() : take };
  }
  const mendState = a => { if (!Array.isArray(a) || a.length !== WK.length || !a.every(fin)) return null; const w = {}; WK.forEach((k, i) => w[k] = clamp(a[i], -1, 1e4)); w.leg = int(w.leg, 0, 1); w.att = int(w.att, 0, 1); w.quit = int(w.quit, -1, 1, -1); for (const k of ['s0', 's1', 'bank', 'done']) w[k] = int(w[k], 0, 255); w.loads = int(w.loads, 0, 6); w.carry = int(w.carry, -1, 5); w.on = int(w.on, 0, 2); return w; };
  /** Is this the end of the match I was watching? Scores can only have moved a step since the last thing I saw. */
  function agree(T, w, seen, iQuit) { if (!w) return false; if (!seen) return false; if (w.quit >= 0 && w.quit === iQuit.me && !iQuit.said) return false; for (const k of ['s0', 's1', 'bank']) if (w[k] < seen[k] || w[k] > seen[k] + 1) return false; if (w.loads !== seen.loads || w.leg !== seen.leg || w.att !== seen.att) return false; for (const k of ['t0', 'h0']) if (seen.leg === 1 && Math.abs(w[k] - seen[k]) > 0.5) return false; if ((T.mode === 'conquest' && w.t1 || T.mode === 'storm' && w.t0) && seen.hall > 40) return false;
    const over = seen.left < 2 && w.left < 0.1; return w.quit >= 0 || (T.mode === 'raid' ? over || w.bank >= w.loads : T.mode === 'duel' ? over || Math.max(w.s0, w.s1) >= MODES.duel.first : T.mode === 'storm' ? over || w.t0 > 0 : w.leg === 1 && (over || w.t1 > 0)); }
  const mendHarm = h => (Array.isArray(h) ? h : []).slice(0, 320).filter(r => Array.isArray(r) && r.length === 3 && r.every(fin)).map(r => [r2(r[0]), r2(r[1]), int(r[2], 0, 100)]);
  /** Scars from a raid. Nothing falls below a third of its strength, and your builders put it right. list: [{x, z, max, hp, set(hp)}] */
  function scar(list, harm) { let n = 0; for (const [x, z, p] of harm) { const b = p > 4 && list.find(b => !b.hit && Math.abs(b.x - x) < 0.06 && Math.abs(b.z - z) < 0.06); if (!b) continue; b.hit = 1; const hp = Math.round(Math.max(b.max * FLOOR, b.hp - b.max * SCAR * p / 100)); if (hp < b.hp) { b.set(hp); n++; } } return n; }

  // ---------- The ledger: kept inside the save, so goods and the note about them are always written together ----------
  const freshLedger = () => ({ v: 1, wid: newId(), name: '', play: false, away: false, truce: 0, shield: 0, rec: [0, 0, 0], open: {}, out: [], done: [], claims: [], permits: [] });
  function mendLedger(d) {
    const l = freshLedger(); if (!obj(d)) return l; if (okId(d.wid)) l.wid = d.wid; l.name = cleanName(d.name); l.play = d.play === true; l.away = d.away === true; l.truce = clamp(fin(d.truce) ? d.truce : 0, 0, now() + TRUCE); l.shield = clamp(fin(d.shield) ? d.shield : 0, 0, now() + SHIELD); l.rec = [0, 1, 2].map(i => int(d.rec?.[i], 0, 99999));
    if (obj(d.open)) for (const k of Object.keys(d.open).slice(0, 12)) { const q = d.open[k], T = mendTerms(q?.T); if (T && T.id === k && okId(q.pal)) l.open[k] = { T, pal: q.pal, me: q.me ? 1 : 0, ...(q.solo ? { solo: 1 } : {}), ...(Array.isArray(q.due) ? { due: vec(q.due, STAKES.raid.m) } : {}) }; }
    for (const q of (Array.isArray(d.out) ? d.out : []).slice(0, 20)) if (obj(q) && okId(q.id) && okId(q.to)) l.out.push({ id: q.id, to: q.to, name: cleanName(q.name), take: vec(q.take, STAKES.raid.m) }); l.done = (Array.isArray(d.done) ? d.done : []).filter(okId).slice(-60);
    for (const q of (Array.isArray(d.claims) ? d.claims : []).slice(0, 8)) if (obj(q) && okId(q.id) && okId(q.to)) l.claims.push({ id: q.id, to: q.to, take: vec(q.take, STAKES.raid.m), harm: mendHarm(q.harm), ...(q.lost ? { lost: 1 } : {}) }); for (const q of (Array.isArray(d.permits) ? d.permits : []).slice(-4)) if (obj(q) && okId(q.id) && okId(q.pal) && fin(q.till)) l.permits.push({ id: q.id, pal: q.pal, till: Math.min(q.till, now() + PERMIT), lose: vec(q.lose, STAKES.raid.m) }); return l;
  }
  const shut = (l, id) => { delete l.open[id]; if (!l.done.includes(id)) l.done = [...l.done, id].slice(-60); };
  // A book is { res: {food: 1, ...}, led, builds: [...] }. Each of these is one step, written to disk whole or not at all.
  const steps = {
    start(k, T, pal, me, solo) { if (k.led.open[T.id] || k.led.done.includes(T.id)) return false; k.led.open[T.id] = { T, pal, me, ...(solo ? { solo: 1 } : {}) }; return true; },
    /** The agreed end of a match on side `me`. The payer sets goods aside; the payee notes what is on its way. */
    end(k, id, R, harm) {
      const o = k.led.open[id]; if (!o) return false; const { T, me } = o, def = 1 - T.att; k.led.rec[R.win < 0 ? 2 : R.win === me ? 0 : 1]++; if (T.mode === 'storm') settleRace(k.race, me, T.att, R.win === T.att); if (T.mode === 'raid' && me === def && !T.honour) { scar(k.builds, harm); if (R.pay === def) k.led.shield = now() + SHIELD; }
      if (R.pay === me && !T.honour) { const take = R.take.map((v, i) => Math.min(v, T.lose[me][i], Math.floor(k.res[RES[i]] || 0))); RES.forEach((r, i) => k.res[r] = (k.res[r] || 0) - take[i]); shut(k.led, id); if (sum(take)) k.led.out.push({ id, to: o.pal, name: '', take }); }
      else if (R.pay === 1 - me && !T.honour) { o.due = R.take.map((v, i) => Math.min(v, T.lose[1 - me][i])); } else shut(k.led, id); return true;
    },
    /** Goods arrive. Answers 'got' when they are (or already were) in the store, 'void' when this world knows nothing of them. */
    paid(k, id, take, pal) { const o = k.led.open[id]; if (k.led.done.includes(id) && !o) return 'got'; if (!o || o.pal !== pal) return 'void'; const top = o.due || o.T.lose[1 - o.me]; if (!Array.isArray(take) || !RES.every((r, i) => Number.isInteger(take[i]) && take[i] >= 0 && take[i] <= top[i])) return 'bad'; RES.forEach((r, i) => k.res[r] = (k.res[r] || 0) + take[i]); shut(k.led, id); k.led.claims = k.led.claims.filter(c => c.id !== id); return 'got'; },
    /** The friend answered. 'got' closes the note, 'void' puts the goods back where they came from. */
    answer(k, id, a, pal) { const i = k.led.out.findIndex(q => q.id === id && q.to === pal); if (i < 0) return false; const [q] = k.led.out.splice(i, 1); if (a === 'void') RES.forEach((r, n) => k.res[r] = (k.res[r] || 0) + q.take[n]); return true; },
    /** The friend has nothing more to send, so matches that never ended are called off. */
    clear(k, pal) { let n = 0; for (const id in k.led.open) if (k.led.open[id].pal === pal && !k.led.claims.some(c => c.id === id)) { delete k.led.open[id]; n++; } return n; },
    permit(k, pal) { const L = k.led; if (L.permits.some(p => p.pal === pal && p.till > now() + 3600e3)) return L.permits.find(p => p.pal === pal); L.permits = L.permits.filter(p => p.pal !== pal); const p = { id: newId(), pal, till: now() + PERMIT, lose: part(RES.map(r => k.res[r] || 0), STAKES.raid) }; L.permits.push(p); return p; },
    /** A raid made while you were away. Only good once, only with a pass this world gave out. */
    claim(k, id, take, harm, pal) {
      const i = k.led.permits.findIndex(p => p.id === id && p.pal === pal); if (i < 0 || k.led.permits[i].till < now() || !k.led.away) return null; const [p] = k.led.permits.splice(i, 1), top = part(RES.map(r => k.res[r] || 0), STAKES.raid), t = RES.map((r, n) => Math.min(int(take?.[n], 0, STAKES.raid.m), p.lose[n], Math.max(0, top[n])));
      RES.forEach((r, n) => k.res[r] -= t[n]); scar(k.builds, harm); k.led.shield = now() + SHIELD; k.led.rec[1]++; k.led.out.push({ id, to: pal, name: '', take: t }); return t;
    },
    /** They tried your base while you were away, and your army held. Their supplies are yours. */
    held(k, id, pal) { const i = k.led.permits.findIndex(p => p.id === id && p.pal === pal); if (i < 0) return false; k.led.permits.splice(i, 1); k.led.rec[0]++; k.led.open[id] = { T: { id, mode: 'raid', att: 0, wids: ['', ''], lose: [RES.map(() => STAKES.supplies.m), zero()], honour: 0 }, pal, me: 1 }; return true; },
  };
  return { snapshot, mendSnap, stage, level, field, score, terms, mendTerms, judge, mendState, agree, mendHarm, scar, freshLedger, mendLedger, steps, vec, most };
}

const dyed = new Map();
/** Dresses a rival in red: blue and green cloth turns red, while steel, leather and skin stay as they are. */
export function redden(root) {
  root.traverse(o => {
    const c = o.isMesh && o.geometry.attributes.color; if (!c) return; let q = dyed.get(o.geometry);
    if (!q) { q = o.geometry.clone(); const a = q.attributes.color, s = a.array, n = a.itemSize, top = a.normalized ? 255 : 1; for (let i = 0; i < s.length; i += n) { const m = Math.max(s[i + 1], s[i + 2]); if (m > s[i] * 1.2 && m > 0.08 * top) { s[i] = Math.min(top, m * 1.25); s[i + 1] = m * 0.28; s[i + 2] = m * 0.24; } } a.needsUpdate = true; dyed.set(o.geometry, q); }
    o.geometry = q;
  }); return root;
}
export function versus(D) {
  const HAS = !!D.race; D.race ||= () => ({ card: () => null, see() { }, no: () => 'There is no race' }); D.unjoin ||= () => { }; // a game without the race's hooks plays as it always did
  const { G, P, A, RES, B, LV, U } = D, rule = rules(D), { steps } = rule, $ = s => document.querySelector(s), Q = 'hearthfall.rival', t = () => performance.now();
  let L = null, M = null; // L: the ledger of the world being played here. M: one for somebody with no world yet
  const S = { on: false, phase: 'idle', link: null, host: true, apart: false, pal: null, met: false, todo: [], heard: 0, beat: 0, m: null, snaps: [null, null], T: null, w: null, seen: null, ords: null, hold: 0, holds: 0, ask: null, out: '', msg: '', board: false, conn: null, harm: [], st: [] };
  const me = () => S.host ? 0 : 1, side = team => S.host ? team : 1 - team, ledger = () => L && D.mine() ? L : (() => { const d = D.read(); return d ? rule.mendLedger(d.versus) : M ||= rule.freshLedger(); })();
  const put = m => S.link?.send(['v', m]), palName = () => S.pal?.name || S.solo?.name || 'Your friend', busy = () => !['idle', 'asked', 'asking'].includes(S.phase);
  const goods = v => RES.map((r, i) => v[i] ? `${v[i]} ${r}` : '').filter(Boolean).join(', ') || 'nothing';

  /** Changes stores and ledger together. In your running world that means a save; if the game cannot save right now, nothing changes and false comes back. */
  function book(f) {
    if (D.mine() && L) {
      const res = { ...G.res }, led = JSON.stringify(L), run = G.race && { ...G.race }, hp = []; const k = { res: G.res, led: L, race: G.race, builds: G.builds.filter(b => !b.team && b.prog >= 1).map(b => ({ x: b.x, z: b.z, max: b.max, hp: b.hp, set: v => { hp.push([b, b.hp]); b.hp = v; } })) }, r = f(k);
      if (r && D.save()) return r; Object.assign(G.res, res); if (run) G.race = run; L = rule.mendLedger(JSON.parse(led)); for (const [b, v] of hp) b.hp = v; return r ? null : r;
    }
    const d = D.read(); if (!d) { const k = { res: {}, led: M ||= rule.freshLedger(), builds: [] }; return f(k); }
    const led = rule.mendLedger(d.versus), k = { res: d.res, led, race: d.race, builds: d.builds.map(b => ({ x: b[1], z: b[2], max: rule.most(b[0], b[6] || 1), hp: b[5], set: v => b[5] = v })) }, r = f(k); if (!r) return r; d.versus = led; return D.write(d) ? r : null;
  }
  const set = (k, v) => book(b => { b.led[k] = v; return true; });

  // ---------- Meeting: names, bases, and any old business ----------
  function meet(link, host, apart) { if (S.link === link) return; Object.assign(S, { link, host, apart: !!apart, met: false, pal: null, todo: [], heard: t(), phase: 'idle', ask: null, msg: '' }); hi(); }
  /** A fresh picture of my own world, or null. */
  function mySnap() { const d = D.read(); if (!d || (d.dawn && !HAS)) return null; let led = d.versus; if (!okId(led?.wid)) { book(() => true); led = D.read()?.versus; } return rule.snapshot(d, rule.mendLedger(led)); }
  function hi(again) {
    const l = ledger(), ready = l.play; let pass = null; if (ready && l.away && !G.race && S.met && S.pal?.wid && l.truce < Date.now() && l.shield < Date.now()) { const p = book(k => ({ ...steps.permit(k, S.pal.wid) })); if (p) pass = { id: p.id, till: p.till, lose: p.lose }; }
    put({ k: 'hi', wid: l.wid, name: l.name, play: ready, truce: l.truce > Date.now(), shield: l.shield > Date.now(), snap: ready ? mySnap() : null, pass, again: again ? 1 : 0, race: D.race().card(), ...(again === 2 ? { re: 1 } : {}) });
  }
  const refresh = () => { if (S.link) hi(1); draw(); };
  function old() {
    if (Object.entries(ledger().open).some(([id, o]) => o.solo && !o.due && o.pal === S.pal.wid)) book(k => { for (const id in k.led.open) { const o = k.led.open[id]; if (o.solo && !o.due) { shutRaid(k.led, id, o.pal); } } return true; }); // a raid nobody finished counts as beaten off
    const l = ledger(); for (const c of l.claims) if (c.to === S.pal.wid) put({ k: 'claim', id: c.id, take: c.take, harm: c.harm, lost: c.lost ? 1 : 0 }); for (const q of l.out) if (q.to === S.pal.wid) put({ k: 'paid', id: q.id, take: q.take }); put({ k: 'clear' });
  }
  const shutRaid = (l, id, to) => { delete l.open[id]; l.done.push(id); l.claims.push({ id, to, take: zero(), harm: [], lost: 1 }); };
  /** Messages about goods wait their turn, and wait again while this world cannot save. */
  function deliver() {
    while (S.todo.length && S.pal) {
      const m = S.todo[0], pal = S.pal.wid; let r = true;
      if (m.k === 'paid') { r = okId(m.id) ? book(k => { const a = steps.paid(k, m.id, m.take, pal); return a === 'got' ? { a, n: 1 } : { a }; }) : { a: 'bad' }; if (r) { if (r.a === 'bad') r.a = 'void'; put({ k: r.a, id: m.id }); if (r.a === 'got' && sum(rule.vec(m.take))) { S.msg = `${goods(rule.vec(m.take))} brought home`; D.note(esc(S.msg)); } } }
      else if (m.k === 'got' || m.k === 'void') r = book(k => { steps.answer(k, m.id, m.k, pal); k.led.claims = k.led.claims.filter(c => c.id !== m.id); if (m.k === 'void') delete k.led.open[m.id]; return true; });
      else if (m.k === 'heard') r = book(k => { k.led.claims = k.led.claims.filter(c => c.id !== m.id || !c.lost); return true; });
      else if (m.k === 'claim' && m.lost) { r = book(k => { if (okId(m.id)) steps.held(k, m.id, pal); return true; }); if (r) put({ k: 'heard', id: m.id }); }
      else if (m.k === 'claim') { r = book(k => { if (k.led.out.some(q => q.id === m.id) || k.led.done.includes(m.id)) return { old: 1 }; const got = okId(m.id) && steps.claim(k, m.id, m.take, rule.mendHarm(m.harm), pal); return got ? { got } : { no: 1 }; }); if (r?.no) put({ k: 'void', id: m.id }); if (r?.old || r?.got) { const q = ledger().out.find(q => q.id === m.id); if (q) put({ k: 'paid', id: q.id, take: q.take }); else put({ k: 'void', id: m.id }); } if (r?.got) { S.msg = `${palName()} raided you while you were away and took ${goods(r.got)}. Your town is shielded for half an hour.`; D.note(esc(S.msg)); } }
      else if (m.k === 'clear') { r = book(k => { steps.clear(k, pal); return true; }); if (r) { S.met = true; hi(1); } }
      if (r === null) return; S.todo.shift(); if (S.phase === 'settle' && !left()) home(); draw();
    }
  }
  const left = () => { const l = ledger(); return S.T && !!l.open[S.T.id]; };

  // ---------- Asking, agreeing ----------
  const TALK = { raid: a => a ? 'raid your base' : 'be raided by you', duel: () => 'fight you in a duel', conquest: () => 'race you for each other’s halls', truce: () => 'make a truce for a day', war: () => 'end the truce', race: () => 'race you from the cave up', storm: () => 'march on your home' };
  function why(mode, theirs) {
    const l = ledger(), p = S.pal; if (!S.link || !p) return 'Your friend is not here'; if (!S.met) return 'Settling old business first. If a story card or a fight is open for either of you, finish it'; if (busy()) return 'You are already in a match'; if (mode === 'truce' || mode === 'war' || mode === 'race') return ''; if (mode === 'storm') return D.race().no(!theirs); if (mode !== 'duel' && (G.race || p.race)) return G.race ? 'Not during the race. March on their home instead' : `${palName()} is in a race. Finish it first`; if (!l.play) return 'Turn versus on first'; if (!p.play) return `${palName()} has versus turned off`; if (l.truce > Date.now() || p.truce) return 'You have a truce';
    if (mode !== 'duel') { if (!D.read()) return 'Start your own story first, so you have a base'; if (D.read().dawn && !HAS) return 'Cavemen can duel for now. Raids need a town from the main story'; if (!p.snap) return `${palName()} has no base yet`; if (l.out.length > 8) return 'Too many goods still on the road'; } return '';
  }
  function ask(mode, att, night) { const no = why(mode) || (mode === 'storm' && D.mine() && !D.save() ? 'You are in the middle of something. Finish the fight, then try again' : ''); if (no) { S.msg = no; return draw(); } S.ask = { id: newId(), mode, att, mine: 1, at: t(), night: night ? 1 : 0 }; S.phase = 'asking'; put({ k: 'ask', id: S.ask.id, mode, att, night: night ? 1 : 0 }); S.msg = ''; draw(); }
  function reply(yes) {
    const q = S.ask; if (S.phase !== 'asked' || !q) return; if (yes) { S.phase = 'idle'; const no = why(q.mode, 1); S.phase = 'asked'; if (no) { S.msg = no; yes = false; } }
    put({ k: yes ? 'yes' : 'no', id: q.id }); if (!yes) { idle(); return draw(); } agreed();
  }
  const idle = () => { S.phase = 'idle'; S.ask = null; S.T = null; S.snaps = [null, null]; S.mustered = [0, 0]; };
  /** Both have said yes and saved. Each makes a fresh world of its own, and the two say hello again from there. */
  function off() {
    if (S.phase !== 'muster' || S.ask?.mode !== 'race' || !S.go[0] || !S.go[1]) return; const { id } = S.ask, host = S.host, pal = palName(), name = ledger().name; idle(); if (D.net.on) { D.unlink(); S.apart = true; }
    S.board = false; S.last = null; S.pal = null; S.met = false; S.todo = []; S.heard = t(); D.race().begin(id, host, pal); L = rule.mendLedger({ name, play: true }); D.save(); hi(2); draw();
  }
  function agreed() {
    const q = S.ask; if (q.mode === 'race') { if (D.mine() && !D.save()) { S.phase = 'muster'; return cancel('One of you is in the middle of something. Finish the fight or the talk, then try again'); } S.phase = 'muster'; S.at = t(); if (!S.go || S.go.id !== q.id) S.go = Object.assign([0, 0], { id: q.id }); S.go[me()] = 1; put({ k: 'go', id: q.id }); draw(); return off(); } if (q.mode === 'truce' || q.mode === 'war') { set('truce', q.mode === 'truce' ? Date.now() + TRUCE : 0); idle(); S.msg = q.mode === 'truce' ? 'You have a truce for a day' : 'The truce is over'; return refresh(); }
    S.phase = 'muster'; S.at = t(); S.sig = [null, null]; S.mustered = [0, 0]; if (D.mine() && !D.save()) return cancel('One of you is in the middle of something. Finish the fight or the talk, then try again'); const s = mySnap(); if (!s && q.mode !== 'duel') return cancel('Start your own story first, so you have a base');
    put({ k: 'muster', id: q.id, snap: s, shield: ledger().shield > Date.now() ? 1 : 0 }); take(me(), s, ledger().shield > Date.now()); draw();
  }
  function cancel(text, quiet) { if (!quiet) put({ k: 'off', id: S.ask?.id, why: text }); const id = S.T?.id || S.ask?.id; idle(); if (id) book(k => { delete k.led.open[id]; return true; }); S.msg = text; draw(); }
  function take(i, text, shield) {
    const q = S.ask; S.snaps[i] = text === null ? null : rule.mendSnap(text); if ((text !== null && !S.snaps[i]) || (!S.snaps[i] && q.mode !== 'duel')) return cancel('Your friend’s base could not be read'); S.mustered[i] = 1 + (shield ? 1 : 0); if (!S.mustered[0] || !S.mustered[1]) return;
    if (S.snaps[0] && S.snaps[1] && S.snaps[0].wid === S.snaps[1].wid) return cancel('You are both playing the same world'); S.T = rule.terms({ id: q.id, mode: q.mode, att: q.att, snaps: S.snaps, honour: q.mode === 'raid' && S.mustered[1 - q.att] > 1 }); S.T.night = q.night ? 1 : 0; S.snaps = rule.level(S.snaps, q.att, q.mode); if (S.T.wids[1 - me()] && S.T.wids[1 - me()] !== S.pal.wid) return cancel('Your friend changed worlds');
    if (!book(k => steps.start(k, S.T, S.pal.wid, me()))) return cancel('Your game could not save just now'); const g = sign(JSON.stringify([S.T, S.snaps])); S.sig[me()] = g; put({ k: 'set', id: q.id, sig: g }); ready();
  }
  function ready() { if (!S.sig?.[0] || !S.sig[1] || S.phase !== 'muster') return; if (S.sig[0] !== S.sig[1]) return cancel('Your two games did not agree on the terms'); if (S.host) begin(); }
  function begin() { S.phase = 'fight'; S.on = true; S.at = t(); S.seen = null; S.said = 0; S.ords = D.orders().map(q => q && { ...q, lead: 1, rival: 1, o: 'guard' }); S.harm = []; S.msg = ''; S.board = false; S.last = null; A.team = 1; if (S.link) { if (S.apart) D.link(S.link, S.host); if (S.host) put({ k: 'begin', id: S.T.id }); } D.stage(); if (S.host) { S.w = { leg: 0, att: S.T.att, left: MODES[S.T.mode].time, grace: 6, s0: 0, s1: 0, bank: 0, loads: 0, fill: 0, carry: -1, done: 0, hall: 100, t0: 0, h0: 0, t1: 0, h1: 0, quit: -1, d0: 0, d1: 0, on: 1 }; build(); } draw(); }

  // ---------- The field ----------
  const sheet = i => S.T?.mode === 'duel' ? { up: { steel: 0, mail: 0 }, vet: {}, gun: false, age: 1 } : { up: { steel: S.snaps[i].up[0], mail: S.snaps[i].up[1] }, vet: S.snaps[i].vet, gun: (S.snaps[i].arm ?? rule.stage(S.snaps[i])) > 7 && S.snaps[i].b.some(b => b[0] === 'foundry'), age: S.snaps[i].age };
  const dry = (x, z) => D.heightAt(x, z) > 0.5 && D.slopeAt(x, z) < 0.45, defender = () => S.snaps[1 - S.w.att];
  /** Where the attackers gather: dry ground on the hall's side of the river, out of reach of towers if there is any. Both games work it out the same way. */
  function campOf(s) {
    let b = null; for (let i = 0; i < 36; i++) for (const r of [72, 84, 96, 108]) { const a = Math.PI + i / 36 * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!dry(x, z) || !dry(x + 4, z) || !dry(x - 4, z) || !dry(x, z + 4) || !dry(x, z - 4)) continue; let wet = 0; for (let k = 0.45; k < 1; k += 0.05) if (D.heightAt(x * k, z * k) < 0) wet++;
      let near = 99, shot = 0; for (const q of s.b) { const d = Math.hypot(q[1] - x, q[2] - z); near = Math.min(near, d); if ((q[0] === 'tower' || q[0] === 'keep') && d < LV[q[0]][q[5]].far + 6) shot++; } const v = wet * 40 + shot * 30 + (near < 18 ? 200 : near < 26 ? 40 : 0) + Math.abs(r - 84) * 0.4 + Math.abs(Math.sin((a - Math.PI) / 2)) * 14 + D.slopeAt(x, z) * 20; if (!b || v < b.v) b = { x, z, v, yaw: Math.atan2(x, z) }; }
    return b || { x: 0, z: -84, yaw: Math.PI };
  }
  function pitOf() { let b = null; for (let r = 60; r < 130; r += 7) for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, x = Math.round(Math.sin(a) * r), z = Math.round(Math.cos(a) * r); let lo = 99, hi = -99; for (let k = 0; k < 12; k++) for (const q of [6, 12, 17]) { const h = D.heightAt(x + Math.sin(k / 6 * Math.PI) * q, z + Math.cos(k / 6 * Math.PI) * q); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo < 0.6 || (D.places || []).some(p => Math.hypot(p[0] - x, p[1] - z) < 36)) continue; const v = hi - lo + (r - 60) * 0.02; if (!b || v < b.v) b = { x, z, v }; } return b || { x: 60, z: 40 }; }
  const stationsOf = s => s.b.map((b, i) => [b, i]).filter(([b]) => b[0] === 'store' || b[0] === 'hall').sort((a, b) => (b[0][0] === 'hall') - (a[0][0] === 'hall') || b[0][5] - a[0][5] || a[1] - b[1]).slice(0, 5).map(([b, i]) => ({ x: b[1], z: b[2], i, kind: b[0] }));
  /** Everything both games can work out alone from the snapshots. */
  function plot() { const w = S.w, T = S.T; S.key = T.id + w.leg; if (T.mode === 'duel') { const c = pitOf(); S.pit = c; S.spots = [{ x: c.x, z: c.z + 9, yaw: 0 }, { x: c.x, z: c.z - 9, yaw: Math.PI }]; S.st = []; S.camp = null; return; } const s = defender(); S.camp = campOf(s); const far = Math.hypot(S.camp.x, S.camp.z), h = { x: S.camp.x / far, z: S.camp.z / far }; let d = 9.5; while (d < 26 && s.b.some(b => b[0] !== 'farm' && b[0] !== 'hall' && Math.hypot(b[1] - h.x * d, b[2] - h.z * d) < 4.5)) d += 1; const dfn = { x: h.x * d, z: h.z * d, yaw: Math.atan2(-h.x, -h.z) }; S.spots = []; S.spots[w.att] = S.camp; S.spots[1 - w.att] = dfn; S.st = T.mode === 'raid' ? stationsOf(s) : []; }
  /** Builds the field on the host: the defender's real base in the same valley, both armies, both players. */
  function build() {
    const T = S.T, w = S.w; D.clear(); S.fell = 0; plot(); const s = T.mode === 'duel' ? null : defender(), dn = s ? s.dn : S.snaps[0]?.dn && S.snaps[1]?.dn ? Math.min(S.snaps[0].dn, S.snaps[1].dn) : 0; D.era(dn); const def = s ? 1 - w.att : 0; w.loads = S.st.length; w.hall = 100; w.grace = 6; w.carry = -1; w.fill = 0; S.down = [0, 0]; S.guard = 0;
    Object.assign(G, { world: D.newWorld(), age: s ? s.age : 1, step: D.lastStep, flags: { done: true }, res: Object.fromEntries(RES.map(r => [r, 0])), hand: Object.fromEntries(RES.map(r => [r, 0])), up: { ...sheet(0).up }, day: T.night ? 0.93 : 0.36, dayTo: null, intro: false, auto: { town: false, walls: false } }); for (const k in G.vet) G.vet[k] = sheet(0).vet[k] || 0; for (const q of G.ords) if (q) q.o = w.att === 0 ? 'follow' : 'guard'; for (const q of S.ords) if (q) { q.o = w.att === 1 && S.link ? 'follow' : 'guard'; q.at = null; q.form = 'line'; }
    if (!s) { D.addBuilding('hall', 0, 0, 0, 1, undefined, 1, 0, 0, 0).safe = true; const c = S.pit, n = 26, r = 16.5; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; D.addBuilding('wall', c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, a, 1, undefined, 1, 2 * Math.PI * r / n, 0, 0).safe = true; } }
    else s.b.forEach(([k, x, z, rot, hp, lvl, len], i) => { const b = D.addBuilding(k, x, z, rot, 1, rule.most(k, lvl) * hp / 100, lvl, len, 0, def); b.vi = i; if (k === 'hall' && s.sturdy > 1) { b.max = Math.round(b.max * s.sturdy); b.hp *= s.sturdy; } b.was = b.hp; });
    if (s) for (const i of [0, 1]) { const at = S.spots[i], tm = i, sh = sheet(i); let n = 0; for (const [k, c, v] of rule.field(S.snaps[i])) for (let j = 0; j < c; j++, n++) { const a = n * 2.4, r = 3 + Math.sqrt(n) * 1.5, max = Math.round(U[k].hp * (1 + 0.15 * (sh.vet[k] || 0)) * (1 + 0.05 * v)), q = { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r }; D.collide(q, 0.4); D.addUnit(k, q.x, q.z, { team: tm, hp: max, max, kills: v * 3, grp: 1 }); } }
    const busyAt = S.spots.map(q => [q, s ? 9 : 17.5]); for (const n of G.nodes.list) if (n.amount > 0 && (busyAt.some(([q, r]) => Math.hypot(n.x - q.x, n.z - q.z) < r) || (S.pit && !s && Math.hypot(n.x - S.pit.x, n.z - S.pit.z) < 18.5) || (Math.abs(n.x) < 130 && Math.abs(n.z) < 130 && G.obst.some(o => !o.off && Math.abs(o.x - n.x) + Math.abs(o.z - n.z) < o.hx + o.hz + n.r + 2 && D.edge(o, n.x, n.z) < n.r)))) G.nodes.remove(n, false);
    D.survey(); D.resend(); stand(0); stand(1); S.tick = 0; if (T.mode === 'duel' || w.leg) tellBoth(w.leg ? 'Now the other way round' : 'First to three. Sword or bow, block with the right mouse button'); else { const cave = T.mode === 'storm' || dn; tell(teamHero(w.att), cave ? 'There is their smoke. Go quietly, or go fast' : D.arrive()); tell(teamHero(1 - w.att), cave ? 'They are coming over the hill. Stand together' : 'Raiders on the road. Man the walls'); }
  }
  const teamHero = i => i === (S.host ? 0 : 1) ? P : A;
  /** Puts a player on their mark with full strength. The friend's own game moves the friend, so it has to say it has done so. */
  function stand(i) { const h = teamHero(i), q = S.spots[i]; S.down[i] = 0; h.max = 100 + 15 * sheet(i).up.mail; h.hp = h.max; h.hurtT = 9; h.x = q.x; h.z = q.z; h.y = D.ground(q.x, q.z); h.yaw = q.yaw; h.st = 100; if (h === P) { P.vx = P.vz = P.vy = 0; P.pitch = 0; P.draw = 0; if (P.slot === 1) P.slot = 2; } else if (S.link) { S.hold = ++S.holds; put({ k: 'spot', n: S.hold, x: r2(q.x), z: r2(q.z), yaw: r3(q.yaw) }); } }
  const tellBoth = x => { D.note(x); if (S.link) put({ k: 'note', t: x }); }, tell = (h, x) => { if (h === P) D.note(x); else if (S.link) put({ k: 'note', t: x }); };

  /** One step of a match, on the computer that runs it. */
  function run(dt) {
    const w = S.w, T = S.T; if (S.phase !== 'fight') return D.idle(dt); D.step(dt); if (S.phase !== 'fight') return; if (S.fell) { S.fell = 0; w.left -= dt; if (T.mode === 'storm') { w.hall = 0; w.t0 = Math.max(0.1, r2(MODES.storm.time - w.left)); w.h0 = 100; return finish(); } return leg(1); } if (w.grace > 0) { w.grace = Math.max(0, w.grace - dt); if (!w.grace) D.snd('horn'); return; } w.left -= dt;
    for (const i of [0, 1]) if (S.down[i] > 0 && (S.down[i] -= dt) <= 0) { if (T.mode === 'duel') { if (Math.max(w.s0, w.s1) >= MODES.duel.first) return finish(); G.shots = G.shots.filter(s => (D.drop(s.m), false)); w.grace = 3; stand(0); stand(1); return; } stand(i); }
    if (T.mode === 'raid') loot(dt); else if (T.mode === 'conquest' || T.mode === 'storm') { w.hall = G.hall?.team === 1 - w.att && G.builds.includes(G.hall) ? Math.max(0, G.hall.hp / G.hall.max * 100) : 0; }
    if (w.left <= 0) { if (T.mode === 'conquest') return leg(0); finish(); }
  }
  /** Taking from the stores: stand by a storehouse or the hall, fill a sack, and carry it back to camp. */
  function loot(dt) {
    const w = S.w, i = w.att, h = teamHero(i), foe = teamHero(1 - i), alive = h.hp > 0 && !S.down[i]; if (!alive) { w.carry = -1; w.fill = 0; return; }
    if (w.carry >= 0) { if (Math.hypot(h.x - S.camp.x, h.z - S.camp.z) < 7) { w.bank++; w.done |= 1 << w.carry; w.carry = -1; D.snd('coin'); tellBoth(`${w.bank} of ${w.loads} sacks carried off`); if (w.bank >= w.loads) finish(); } return; }
    let at = -1; S.st.forEach((q, k) => { if (w.done & 1 << k) return; const b = G.builds.find(b => b.vi === q.i), d = b ? D.edge(b.obst, h.x, h.z) : Math.hypot(h.x - q.x, h.z - q.z) - 2; if (d < 2.2) { at = k; S.ruin = !b; } }); const held = (S.link || S.solo?.foe) && foe.hp > 0 && Math.hypot(foe.x - h.x, foe.z - h.z) < 3.2;
    if (at !== S.fillAt) { w.fill = 0; S.fillAt = at; } if (at >= 0 && !held) { w.fill += dt / (S.ruin ? 1.5 : 5); if (w.fill >= 1) { w.fill = 0; w.carry = at; D.snd('pick'); tell(h, 'Your sack is full. Get it back to your camp'); tell(foe, 'They have a sack of your goods. Stop them'); } } else if (at < 0) w.fill = 0;
  }
  function leg(taken) { const w = S.w, full = MODES.conquest.time, used = r2((w.leg && w.t0 ? w.t0 : full) - w.left); w['t' + w.leg] = taken ? Math.max(0.1, used) : 0; w['h' + w.leg] = r2(100 - (taken ? 0 : w.hall)); if (w.leg) return finish(); w.leg = 1; w.att = 1 - w.att; w.left = w.t0 || full; build(); }
  function down(h, from) {
    const i = h === P ? me() : 1 - me(), w = S.w; h.hp = 0; if (S.down[i] > 0) return; w['s' + (1 - i)]++; S.down[i] = S.T.mode === 'duel' ? 2.6 : 7; if (h === P) { P.draw = 0; P.block = false; } D.snd('die', h); const o = teamHero(1 - i); if (S.T.mode === 'duel' || from === o) { tell(o, 'You struck them down'); tell(h, 'They struck you down'); } else tell(h, 'You fall. Your people carry you back');
  }
  function razed(b) { if (S.phase !== 'fight') return; D.remove(b); if (b.kind === 'hall' && (S.T.mode === 'conquest' || S.T.mode === 'storm')) { S.w.hall = 0; S.fell = 1; return; } if (b.kind === 'hall' || b.kind === 'store') tellBoth(`${b.kind === 'hall' ? 'The hall' : 'A storehouse'} is broken open`); }
  /** Harm to each building, by where it stands, so the owner's save can find it. */
  const wounds = () => S.T.mode !== 'raid' || S.T.honour ? [] : defender().b.flatMap(([k, x, z, , hp, l], i) => { const b = G.builds.find(b => b.vi === i), was = rule.most(k, l) * hp / 100, p = Math.round((b ? Math.max(0, b.was - b.hp) : was) / rule.most(k, l) * 100); return p > 4 ? [[x, z, Math.min(100, p)]] : []; });
  function finish(quit = -1) {
    if (S.phase !== 'fight') return; const w = S.w; w.quit = quit; w.left = Math.max(0, w.left); S.harm = wounds(); S.phase = 'sign'; S.at = t(); D.snd('age'); if (S.link) { put({ k: 'end', id: S.T.id, w: pack(), harm: S.harm }); draw(); } else { S.R = rule.judge(S.T, w); const R = S.R, c = S.solo;
      book(k => { const o = k.led.open[S.T.id]; if (!o) return false; k.led.rec[R.win === 0 ? 0 : 1]++; if (R.pay === 1) { k.led.open[S.T.id] = { ...o, due: R.take }; k.led.claims.push({ id: S.T.id, to: c.wid, take: R.take, harm: S.harm }); } else { const take = R.take.map((v, i) => Math.min(v, Math.floor(k.res[RES[i]] || 0))); if (R.pay === 0 && sum(take)) { RES.forEach((r, i) => k.res[r] = (k.res[r] || 0) - take[i]); k.led.out.push({ id: S.T.id, to: c.wid, name: '', take }); } shutRaid(k.led, S.T.id, c.wid); } return true; }); S.phase = 'settle'; home(); }
  }
  const pack = () => WK.map(k => r2(S.w[k]));
  /** Writes my side of an agreed result. */
  function settle() { const T = S.T, R = S.R = rule.judge(T, S.w), id = T.id; S.phase = 'settle'; S.at = t(); const r = book(k => steps.end(k, id, R, S.harm)); if (r) { const q = ledger().out.find(q => q.id === id); if (q) put({ k: 'paid', id, take: q.take }); } if (!left()) home(); else draw(); }
  /** Back to your own world. The field is thrown away. */
  function home(note) {
    const was = S.on, solo = S.solo, live = S.host || S.apart || solo; if (S.R && S.T) S.last = { mode: S.T.mode, att: S.T.att, R: S.R, honour: S.T.honour, me: me(), w: S.w, name: palName(), solo: !!solo }; S.on = false; S.hold = 0; S.w = S.seen = null; S.R = null; S.solo = null; S.st = []; A.team = 0; A.hp = A.max = 100; idle(); if (!was) return; if (S.host && S.link) put({ k: 'home' }); if (S.apart) D.unlink(); if (live) D.home(); else D.refollow(); if (note) S.msg = note; S.board = true; D.free(); draw(); if (S.link) hi(1);
  }
  /** The friend is gone. Nothing half finished is kept: goods already set aside wait in the ledger for the next meeting. */
  function lost(l, text) {
    if (!S.link || (l && l !== S.link)) return false; const apart = S.apart, was = S.on, ended = S.phase === 'settle'; const c = S.conn, k = S.link; S.link = null; S.conn = null; S.met = false; S.pal = null; S.todo = [];
    if (apart) { try { k.close(); c?.close(); D.unjoin(); } catch { } } if (was) { const go = apart || S.host; if (!go) { S.on = false; S.hold = 0; A.team = 0; S.w = S.seen = S.R = null; idle(); } else home(ended ? '' : 'The connection dropped, so the match is off. Nothing was lost on either side'); } else idle(); S.board = !G.race && (apart || was); if (G.race && was) D.note('The connection dropped, so the march is off. Nothing was lost'); if (!S.msg) S.msg = text || 'Your friend has gone'; bar(); draw(); return apart;
  }

  // ---------- Messages ----------
  function hear(m) {
    if (!obj(m) || typeof m.k !== 'string') return; S.heard = t(); const q = S.ask, right = q && m.id === q.id;
    if (m.k === 'hi') {
      const s = m.snap === null ? null : rule.mendSnap(m.snap), first = !S.pal; if (!okId(m.wid) || (s && s.wid !== m.wid) || (!first && busy())) return; if (m.re) { S.met = false; S.todo = []; if (!first) hi(); } if (m.wid === ledger().wid) { if (S.host) return; book(k => { const f = rule.freshLedger(); Object.assign(k.led, f, { name: k.led.name, play: k.led.play }); return true; }); hi(); } // a copy of the host's world becomes a world of its own
      S.pal = { wid: m.wid, name: cleanName(m.name), play: m.play === true, truce: m.truce === true, shield: m.shield === true, snap: s, race: obj(m.race) && okId(m.race.id) ? m.race.id : '' }; D.race().see(m.race); if (s && obj(m.pass) && okId(m.pass.id) && fin(m.pass.till)) D.keep(Q, JSON.stringify({ snap: m.snap, id: m.pass.id, till: m.pass.till, lose: rule.vec(m.pass.lose, STAKES.raid.m) })); else if (S.met && m.again) D.keep(Q, ''); if (first || m.re) old(); draw();
    } else if (['paid', 'got', 'void', 'claim', 'heard', 'clear'].includes(m.k)) { if (S.todo.length < 60) S.todo.push(m); deliver(); }
    else if (m.k === 'race') D.race().see(m); else if (m.k === 'go') { if (right && q.mode === 'race' && (S.phase === 'muster' || S.phase === 'asking' || S.phase === 'asked')) { if (!S.go || S.go.id !== q.id) S.go = Object.assign([0, 0], { id: q.id }); S.go[1 - me()] = 1; off(); } }
    else if (m.k === 'ask') {
      if (!okId(m.id) || !own(TALK, m.mode) || (m.att !== 0 && m.att !== 1)) return; const no = S.phase === 'asking' && S.host ? 'busy' : why(m.mode, 1) || (S.phase === 'asked' ? 'busy' : ''); if (no) return put({ k: 'no', id: m.id, why: no === 'busy' ? '' : 'Your friend can’t play that just now' });
      S.ask = { id: m.id, mode: m.mode, att: m.att, at: t(), night: m.night === 1 ? 1 : 0 }; S.phase = 'asked'; D.snd('horn'); if (m.mode === 'storm') { D.note(`${esc(palName())} is marching on your home. They will be here in ${WARN} seconds`); return draw(); } D.note(`${esc(palName())} wants to ${TALK[m.mode](m.att !== me())}. Press Y to answer`); draw();
    } else if (m.k === 'yes') { if (right && S.phase === 'asking') agreed(); } else if (m.k === 'no') { if (right && S.phase === 'asking') { idle(); S.msg = m.why ? String(m.why).slice(0, 120) : q.mode === 'storm' ? `${palName()} is busy with a fight of their own. Try again soon` : `${palName()} said not now`; draw(); } }
    else if (m.k === 'off') { if (right && (S.phase === 'muster' || S.phase === 'asked')) cancel(String(m.why || 'Called off').slice(0, 120), 1); }
    else if (m.k === 'muster') { if (right && S.phase === 'muster' && !S.mustered[1 - me()] && (m.snap === null || typeof m.snap === 'string')) take(1 - me(), m.snap, !!m.shield); } else if (m.k === 'set') { if (right && S.phase === 'muster' && typeof m.sig === 'string') { S.sig[1 - me()] = m.sig.slice(0, 40); ready(); } }
    else if (m.k === 'begin') { if (!S.host && S.phase === 'muster' && S.T && m.id === S.T.id && S.sig[0] === S.sig[1]) begin(); } else if (m.k === 'end') { if (S.host || S.phase !== 'fight' || m.id !== S.T.id) return; const w = rule.mendState(m.w); if (!rule.agree(S.T, w, S.seen, { me: 1, said: S.said })) { put({ k: 'odd', id: m.id }); S.phase = 'settle'; S.R = null; book(k => { delete k.led.open[S.T.id]; return true; }); return home('Your two games saw different endings, so nothing changes hands'); } S.w = w; S.harm = rule.mendHarm(m.harm); put({ k: 'sign', id: m.id }); settle(); }
    else if (m.k === 'sign') { if (S.host && S.phase === 'sign' && m.id === S.T.id) settle(); } else if (m.k === 'odd') { if (S.host && S.phase === 'sign' && m.id === S.T.id) { book(k => { delete k.led.open[S.T.id]; return true; }); home('Your two games saw different endings, so nothing changes hands'); } }
    else if (m.k === 'home') { if (!S.host && S.on) home(); } else if (m.k === 'spot') { if (!S.host && S.on && [m.n, m.x, m.z, m.yaw].every(fin)) { Object.assign(P, { x: clamp(m.x, -200, 200), z: clamp(m.z, -200, 200), yaw: m.yaw, pitch: 0, vx: 0, vz: 0, vy: 0, draw: 0 }); if (P.slot === 1) P.slot = 2; P.y = D.ground(P.x, P.z); S.mark = { x: P.x, z: P.z, yaw: P.yaw }; put({ k: 'at', n: m.n }); } }
    else if (m.k === 'at') { if (S.host && m.n === S.hold) S.hold = 0; } else if (m.k === 'note') { if (!S.host && S.on) D.note(esc(String(m.t).slice(0, 160))); } else if (m.k === 'reel') { if (S.on && !S.host) { P.cd = Math.max(P.cd, 1.2); P.swing = 0; } } else if (m.k === 'leave') { if (S.host && S.phase === 'fight') finish(1); }
  }
  /** Everything that comes down the line passes here first. True means it was ours. */
  function data(m, l) { if (!S.link || l !== S.link || !Array.isArray(m)) return false; S.heard = t(); if (m[0] === 'v') { hear(m[1]); return true; } if (!D.net.on) { if (m[0] === 'bye') lost(l, 'Your friend has gone'); return true; } return false; }
  function pulse() {
    const n = t(); if (S.link && !D.net.on) { if (n - S.beat > 4000) { S.beat = n; put({ k: 'beat' }); } if (S.apart && n - S.heard > 20000) lost(null, 'The connection to your friend was lost'); } if (S.todo.length) deliver();
    if (S.phase === 'asked' && S.ask.mode === 'storm') { const w = n - S.ask.at; if (w > 100000) reply(false); else if (w > WARN * 1000 && (!D.mine() || D.save())) reply(true); } if ((S.phase === 'asking' || S.phase === 'asked') && n - S.ask.at > (S.ask.mode === 'storm' ? 125000 : 60000)) { idle(); S.msg = 'No answer'; draw(); } if (S.phase === 'muster' && n - S.at > 20000) cancel('Your friend’s game did not answer'); if (S.phase === 'sign' && n - S.at > 8000) home('Your friend’s game did not agree the result in time, so nothing changes hands'); if (S.phase === 'settle' && S.on && n - S.at > 5000) home();
  }
  /** Joins a friend's room but keeps your own world running. */
  function join(code) {
    code = D.tidy(code); if (code.length !== 6) { S.msg = 'The code has 6 letters and numbers'; return draw(); } if (S.link || D.net.on || S.joining) return; S.joining = 1; S.msg = 'Connecting…'; draw(); const end = x => { S.joining = 0; S.msg = x; draw(); };
    let c = null; D.joinRoom(code, { open(l) { l.send(['hello', D.ver, D.worldId(), 'apart']); }, fail: end, data(m, l) { if (m[0] === 'no') { c?.close(); return end(String(m[1]).slice(0, 160)); } if (m[0] === 'yes' && !S.link) { S.joining = 0; S.conn = c; D.keep('hearthfall.friend', code); meet(l, false, 1); return; } if (data(m, l)) return; if (m[0] === 'bye') return lost(l, 'Your friend has gone'); if (S.on && l === S.link) D.world(m); }, close() { if (!lost(S.link, 'The connection to your friend ended')) end('The connection closed. Try again'); } }).then(r => { c = r; if (S.link) S.conn = r; }, e => end(e.message));
  }

  // ---------- Raiding a copy while your friend is away ----------
  function rival() { let d; try { d = JSON.parse(D.kept(Q)); } catch { return null; } const s = obj(d) && okId(d.id) && fin(d.till) && rule.mendSnap(d.snap); return s && d.till > Date.now() ? { snap: s, id: d.id, lose: rule.vec(d.lose, STAKES.raid.m), wid: s.wid, name: s.name || 'Your friend' } : null; }
  function away() {
    const c = rival(), l = ledger(); if (!c || busy() || S.link || D.net.on) return; if (!l.play) { S.msg = 'Turn versus on first'; return draw(); } if (l.truce > Date.now()) { S.msg = 'You have a truce'; return draw(); } if (l.done.includes(c.id) || l.claims.some(q => q.id === c.id)) { D.keep(Q, ''); return draw(); } if (D.mine() && !D.save()) { S.msg = 'You are in the middle of something. Finish the fight or the talk, then try again'; return draw(); }
    const s = mySnap(), mine = s && rule.mendSnap(s); if (!mine) { S.msg = 'Start your own story first, so you have an army'; return draw(); } S.host = true; S.snaps = [mine, c.snap]; S.T = rule.terms({ id: c.id, mode: 'raid', att: 0, snaps: S.snaps }); S.snaps = rule.level(S.snaps, 0, 'raid'); S.T.lose[1] = S.T.lose[1].map((v, i) => Math.min(v, c.lose[i])); if (!book(k => steps.start(k, S.T, c.wid, 0, 1))) { S.msg = 'Your game could not save just now'; return draw(); } S.solo = { wid: c.wid, name: c.name }; S.apart = false; D.keep(Q, ''); begin();
  }
  function leave() { if (S.phase !== 'fight') return; if (S.host) finish(0); else { S.said = 1; put({ k: 'leave' }); } S.board = false; draw(); }

  // ---------- Small answers the rest of the game asks for ----------
  /** Player against player: is the other hero inside this swing? */
  function strike(h, reach, base, tool) { const f = h === P ? A : P; if (!S.on || !S.link || still() || !(f.hp > 0)) return false; const d = Math.hypot(f.x - h.x, f.z - h.z); if (d > reach + 0.35 || Math.abs(f.y - h.y) > 2.2) return false; const a = Math.atan2(-(f.x - h.x), -(f.z - h.z)) - h.yaw; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > (tool ? 0.5 : 0.85)) return false; D.hurt(f, base * (h.combo === 2 ? 1.5 : 1), h, 'hit', { heavy: !tool && h.combo === 2 }); return true; }
  const still = () => S.phase !== 'fight' || S.w?.grace > 0, reel = h => { if (h === P) { P.cd = Math.max(P.cd, 1.2); P.swing = 0; } else if (h === A) put({ k: 'reel' }); };
  /** What each player may order in a match: their own soldiers and gates, nothing else. */
  function order(h, k, ...a) {
    if (!S.host || !S.on) return; if (k === 'mount') return D.mount?.(h, ...a); const tm = h === P ? 0 : 1, O = tm ? S.ords : G.ords; if (k === 'gate') { const b = G.builds.find(b => b.id === a[0]); if (b?.kind !== 'gate' || b.team !== tm || Math.hypot(b.x - h.x, b.z - h.z) > 7) return; const shut = b.want ?? b.sw > 0.5; b.open = !shut; b.held = shut ? G.t + 6 : 0; G.dirty = true; return tell(h, shut ? 'Gate shut' : 'Gate open. Anyone can walk in'); }
    if (k !== 'order' && k !== 'form') return k === 'rise' ? undefined : tell(h, 'Not during a match'); const sel = int(k === 'form' ? a[0] : a[3], 0, 4, 0), list = sel ? [sel] : [1, 2, 3, 4]; if (k === 'form') { const F = D.forms, f = F[(F.indexOf(O[sel || 1].form) + 1) % F.length]; for (const n of list) O[n].form = f; return tell(h, D.formText(f)); }
    const [o, x, z] = a; if (!own(D.ORD, o) || (o === 'go' && ![x, z].every(fin))) return; const s = Math.sin(h.yaw), c = Math.cos(h.yaw); for (const n of list) { const q = O[n]; q.o = o; q.seek = 0; q.prey = null; if (o === 'go') q.at = { x: clamp(x, -200, 200), z: clamp(z, -200, 200), yaw: h.yaw }; if (o === 'hold') q.at = { x: h.x - s * 5, z: h.z - c * 5, yaw: h.yaw }; } let n = 0; for (const u of G.units) if (u.team === tm && !u.dead && U[u.kind].troop) { u.target = null; u.think = 0; n++; } D.snd('horn', 25); tell(h, n ? `Troops ${D.ORD[o] === 'guarding the town' && S.w.att === (tm ? 1 - me() : me()) ? 'guarding the camp' : D.ORD[o]}` : 'You have no soldiers left');
  }
  /** Where "guard" and "patrol" are centred: the hall for its owner, the camp for the raiders. */
  const base = q => { const i = q.rival ? 1 - me() : me(); return S.w && S.camp && S.w.att === i ? S.camp : G.hall || { x: 0, z: 0 }; };
  function row() { return S.on && S.w ? { w: pack(), o: S.ords.slice(1).map(q => [q.o, q.form]), u: sheet(1).up, v: sheet(1).vet } : null; }
  /** Rewrites the host's slow message so the guest sees their own soldiers, forge and orders, never the host's. */
  function slow(m) { if (!S.on) return m; const v = row(); return { ...m, vs: v, ords: S.ords.slice(1).map(q => [q.o, q.form, 1]), up: [v.u.steel, v.u.mail], vet: v.v }; }
  function see(v) { if (!S.on || S.host || !obj(v)) return; const w = rule.mendState(v.w); if (!w) return; S.w = w; S.seen = { ...w }; if (S.key !== S.T.id + w.leg) plot(); }
  const place = () => { if (P.slot === 1) P.slot = 2; if (S.mark) Object.assign(P, S.mark, { vx: 0, vz: 0, vy: 0 }); P.y = D.ground(P.x, P.z); };
  function goal() {
    const w = S.w, T = S.T, i = me(); if (!w) return { title: 'To arms', hint: '', obj: [] }; if (T.mode === 'duel') return { title: `Duel with ${esc(palName())}`, hint: '2 is your sword, 3 your bow. Hold the right mouse button to block, or press it just in time to parry.', obj: [{ label: 'Rounds won', get: () => [w['s' + i], 3] }] }; const att = w.att === i, camp = () => ({ x: S.camp.x, z: S.camp.z });
    if (T.mode === 'raid') { const at = att ? () => { if (w.carry >= 0) return camp(); let b = null, bd = 1e9; S.st.forEach((q, k) => { const d = Math.hypot(q.x - P.x, q.z - P.z); if (!(w.done & 1 << k) && d < bd) { bd = d; b = q; } }); return b && { x: b.x, z: b.z }; } : () => w.carry >= 0 ? camp() : null; return att ? { title: `Raid on ${esc(palName())}`, hint: w.carry >= 0 ? 'Carry the sack back to your camp. If you fall, you drop it.' : 'Break in, stand by the hall or a storehouse to fill a sack, then carry it to your camp. Q gives your soldiers orders.', obj: [{ label: 'Sacks carried off', get: () => [w.bank, w.loads] }], at } : { title: 'Defend your base', hint: 'Keep them from your stores. Stand close and they can’t fill a sack. Strike them down and they drop it.', obj: [], at }; }
    if (T.mode === 'storm') return att ? { title: `Break ${esc(palName())}’s home`, hint: 'Bring it down before the time runs out and the race is yours. Q gives your people orders.', obj: [{ label: 'Home broken', get: () => [Math.round(100 - w.hall), 100] }], at: () => ({ x: 0, z: 0 }) } : { title: 'Hold your home', hint: T.night ? 'Hold out until the time runs out. In the dark, guns miss more often than not.' : 'Hold out until the time runs out, and they pay for it. Guns are slow to load: rush them after a shot.', obj: [{ label: 'Home still standing', get: () => [Math.round(w.hall), 100] }] };
    return att ? { title: `Take ${esc(palName())}’s hall`, hint: w.leg && w.t0 ? 'Take it faster than they took yours.' : 'Break the hall as fast as you can. Then they try yours.', obj: [{ label: 'Hall broken', get: () => [Math.round(100 - w.hall), 100] }], at: () => ({ x: 0, z: 0 }) } : { title: 'Hold your hall', hint: 'Every second you hold them counts.', obj: [] };
  }

  // ---------- Screen ----------
  const css = document.createElement('style'); css.textContent = `#vs{z-index:7;user-select:text;width:min(660px,calc(100vw - 32px))}#vs section{border-top:1px solid var(--line);padding:12px 0}#vs h3{font-size:24px}#vs .b{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:10px}#vs table{width:100%;border-collapse:collapse;margin-top:6px}#vs td,#vs th{padding:5px 8px;text-align:right;font-variant-numeric:tabular-nums}#vs td:first-child,#vs th:first-child{text-align:left}#vs .win{color:#ffe08a;font-weight:700}#vs small{color:var(--soft);display:block}#vs label{display:flex;gap:10px;align-items:center;margin-top:8px}#vs input[type=text]{font:inherit;color:var(--ink);background:#0a1222;border:1px solid #ffffff55;border-radius:3px;min-height:40px;padding:4px 10px;width:12em}#vs input[type=checkbox]{width:20px;height:20px;flex:none}#vs .msg{font-weight:700;color:#ffe08a;margin:0}
#vsBar{position:fixed;left:50%;top:14px;transform:translateX(-50%);display:flex;gap:16px;align-items:center;background:#0a1222cc;border-bottom:4px solid var(--madder);border-radius:3px;padding:8px 18px;font-weight:700;font-size:19px;pointer-events:none;z-index:3;white-space:nowrap}#vsBar b{font-size:27px;font-variant-numeric:tabular-nums}#vsBar .you{color:#9cc4ff}#vsBar .foe{color:#ff9a8c}#vsBig{position:fixed;left:50%;top:41%;transform:translate(-50%,-50%);font-weight:700;font-size:34px;text-align:center;text-shadow:0 2px 14px #000;pointer-events:none;z-index:3}#vsFill{height:8px;width:240px;margin:10px auto 0;background:#0009;border-radius:4px;overflow:hidden}#vsFill i{display:block;height:100%;background:#ffd35a}`; document.head.append(css);
  const mk = (id, c) => { const e = document.createElement('div'); e.id = id; e.hidden = true; if (c) e.className = c; document.body.append(e); return e; }, pane = mk('vs', 'panel'), strip = mk('vsBar'), big = mk('vsBig'); const html = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  for (const [q, before] of [['#invite', 1], ['#coopX', 1]]) { const at = $(q); if (at) { const b = document.createElement('button'); b.textContent = 'Versus'; b.className = 'vsOpen'; b.onclick = e => { e.stopPropagation(); open(); }; at.before(b); } }
  function open() { S.board = true; if (S.link && !busy()) hi(1); draw(); }
  function result() {
    const l = S.last; if (!l) return ''; const { R } = l, won = R.win === l.me, def = l.mode === 'raid' && l.att !== l.me; if (l.mode === 'storm') return `<section><h3>${R.win === l.att ? won ? 'You broke their home. The race is yours' : `${esc(l.name)} broke your home and won the race` : l.att === l.me ? 'Their home held' : 'Your home held'}</h3><p>${R.win === l.att ? 'Well run, both of you.' : l.att === l.me ? R.pay === l.me ? `You leave ${goods(R.take)} behind. Rest, grow, and try again in five minutes.` : 'Rest, grow, and try again in five minutes.' : R.pay >= 0 ? `They left ${goods(R.take)} behind. Nobody can march on you for five minutes.` : 'Nobody can march on you for five minutes.'}</p></section>`; const line = R.win < 0 ? 'A draw' : won ? 'You won' : `${esc(l.name)} won`; let g = l.honour ? 'Fought for honour. Nothing changes hands.' : R.pay < 0 ? '' : R.pay === l.me ? `You ${l.mode === 'raid' && !def ? 'lose the supplies you brought' : 'lose'}: ${goods(R.take)}.` : l.solo ? `You took ${goods(R.take)}. It arrives when you and your friend next meet.` : `You win ${goods(R.take)}.`; if (def && !l.honour) g += ' Your builders will mend the damage.' + (R.pay === l.me ? ' Your town is shielded for half an hour.' : '');
    return `<section><h3>${MODES[l.mode].n}: ${line}</h3><p>${l.mode === 'duel' ? `${l.w['s' + l.me]} to ${l.w['s' + (1 - l.me)]}. ` : ''}${g}</p>${S.link ? '<div class="b"><button class="go" data-a="again">Rematch</button></div>' : ''}</section>`;
  }
  const row3 = (n, a, b) => `<tr><td>${n}</td><td class="${b !== null && a > b ? 'win' : ''}">${a}</td>${b === null ? '' : `<td class="${b > a ? 'win' : ''}">${b}</td>`}</tr>`;
  let mineAt = 0, mineS = null; const myScore = () => { if (t() - mineAt > 4000 || !mineS) { mineAt = t(); const s = mySnap(), m = s && rule.mendSnap(s); mineS = m && rule.score(m); } return mineS; };
  function draw() {
    if (S.on && S.phase === 'fight' && !S.board) { pane.hidden = true; return; } if (S.phase === 'asked' && (G.mode === 'pause' || G.mode === 'title')) S.board = true; pane.hidden = !S.board; if (!S.board) return; const l = ledger(), p = S.pal, now = Date.now(), btn = (a, x, off, c = '') => `<button data-a="${a}" ${off ? 'disabled' : ''} class="${c}">${x}</button>`; let h = '<h2>Versus</h2>';
    if (S.on && S.phase === 'fight') h += `<p>You are in a match.</p><div class="b">${btn('shut', 'Back to the fight', 0, 'go')}${btn('leave', S.T.mode === 'raid' && S.w?.att === me() ? 'Sound the retreat' : S.T.mode === 'storm' ? S.w?.att === me() ? 'Sound the retreat' : 'Give up the race' : 'Give up')}</div>`;
    else if (S.phase === 'asked' && S.ask.mode === 'storm') h += `<section><h3>${esc(palName())} is marching on your home${S.ask.night ? ' by night' : ''}</h3><p>They will be here in moments. You will find yourself at your home with your soldiers.</p><div class="b">${btn('yes', 'Meet them now', 0, 'go')}</div></section>`;
    else if (S.phase === 'asked') h += `<section><h3>${esc(palName())} wants to ${TALK[S.ask.mode](S.ask.att !== me())}</h3><p>${words(S.ask.mode, S.ask.att === me())}</p><div class="b">${btn('yes', 'Accept', 0, 'go')}${btn('no', 'Not now')}</div></section>`; else if (busy() || S.phase === 'asking') h += `<p>${S.phase === 'asking' ? S.ask?.mode === 'storm' ? 'Your people are on the road. It takes a little under a minute…' : `Waiting for ${esc(palName())} to answer…` : S.phase === 'muster' ? 'Both sides are getting ready…' : 'Settling the result…'}</p>`;
    else {
      const a = myScore(), b = p?.snap ? rule.score(p.snap) : null; h += `<p>Two friends, two worlds. Raid each other, duel, or race for each other’s halls.</p>${S.msg ? `<p class="msg" role="status">${esc(S.msg)}</p>` : ''}${S.last ? result() : ''}${raceBox(btn)}`;
      if (a) h += `<section><table><tr><th></th><th>${esc(l.name || 'You')}</th>${b ? `<th>${esc(palName())}</th>` : ''}</tr>${row3('Castle', a.castle, b && b.castle)}${row3('Army', a.army, b && b.army)}${row3('Village', a.village, b && b.village)}${row3('All together', a.all, b && b.all)}</table><small>You have won ${l.rec[0]} and lost ${l.rec[1]}${l.rec[2] ? `, with ${l.rec[2]} drawn` : ''}.</small></section>`;
      if (p) { const no = why('raid'), nd = why('duel'), truce = l.truce > now || p.truce; h += G.race ? `<section><h3>${esc(palName())} is here</h3><div class="b">${btn('duel', 'Duel', nd)}</div><small>A duel costs nothing.</small></section>` : `<section><h3>${esc(palName())} is here</h3><div class="b">${btn('raid', 'Raid their base', no, 'go')}${btn('host', 'Let them raid yours', no)}${btn('conquest', 'Conquest', no)}${btn('duel', 'Duel', nd)}${btn(truce ? 'war' : 'truce', truce ? 'End the truce' : 'Offer a truce', !S.met)}</div><small>${esc(no) || (p.shield ? 'Their town is shielded after a raid. You can still raid it for honour, with nothing at stake.' : words('raid', true))}</small></section>`; }
      else { const c = rival(); h += `<section><h3>${S.link ? 'Your friend is here' : 'Meet your friend'}</h3>${S.link ? '<p>Saying hello…</p>' : D.net.on ? '' : `<p>One of you opens a room under Play with a friend. The other types the code here and keeps playing in their own world.</p><div class="b"><input type="text" id="vsCode" maxlength="9" autocomplete="off" placeholder="Room code" aria-label="Room code" value="${esc(D.pal())}">${btn('join', S.joining ? 'Connecting…' : 'Connect', S.joining, 'go')}</div>`}</section>`; if (c && !S.link) h += `<section><h3>${esc(c.name)} is away</h3><p>You may raid a copy of their base, guarded by their army. You can take up to ${goods(c.lose)}. It arrives when you next meet.</p><div class="b">${btn('away', 'Raid the copy', !l.play)}</div></section>`; }
      const out = l.out.length, due = Object.values(l.open).filter(o => o.due).length; h += `<section><label><input type="checkbox" data-s="play" ${l.play ? 'checked' : ''}> Play versus. Off means nobody can raid you</label><label><input type="checkbox" data-s="away" ${l.away ? 'checked' : ''} ${l.play ? '' : 'disabled'}> My friend may raid my base once while I am away</label><label>Name of your town <input type="text" id="vsName" maxlength="18" value="${esc(l.name)}">${btn('name', 'Keep')}</label>${l.shield > now ? `<small>Your town is shielded for ${Math.ceil((l.shield - now) / 60e3)} more minutes.</small>` : ''}${out ? `<small>Goods of yours on the road, handed over when you next meet: ${goods(l.out.reduce((s, q) => s.map((v, i) => v + q.take[i]), zero()))}.</small>` : ''}${due ? '<small>Winnings are on their way to you.</small>' : ''}</section>`;
    }
    const f = document.activeElement, id = pane.contains(f) && f.id, val = id && f.value, code = $('#vsCode')?.value, nm = $('#vsName')?.value; html(pane, h + btn('shut', 'Close')); if (id && $('#' + id)) { const e = $('#' + id); if (e !== f) { e.value = val; e.focus(); } } else { if (code && $('#vsCode')) $('#vsCode').value = code; }
  }
  function raceBox(btn) {
    const R = D.race(), p = S.pal; if (!HAS) return ''; if (!G.race) return p ? `<section><h3>The race</h3><p>Both of you start in the cave with nothing, each with your own valley. Climb the ages, march on each other, and break the other’s home to win. The one behind gets help. Your own stories stay as they are.</p><div class="b">${btn('race', p.race ? 'They are in a race' : 'Race from the cave up', !S.met || p.race, 'go')}</div></section>` : '';
    const over = G.race.over, no = why('storm'); return `<section><h3>${over ? over === 1 ? 'You won the race' : 'They won the race' : 'The race'}</h3><p>${over ? 'Go again? It starts a new race for both of you.' : 'A march lasts five minutes. If their home holds, you leave a tenth of your stores behind. At night guns miss far more.'}</p><div class="b">${over ? '' : btn('day', 'March at dawn', no, 'go') + btn('night', 'March by night', no)}${btn('race', over ? 'Rematch' : 'Start the race again', !p || !S.met, over ? 'go' : '')}</div>${!over && no ? `<small>${esc(no)}</small>` : ''}</section>`;
  }
  const words = (mode, a) => mode === 'race' ? 'You both start in the cave with nothing, each in your own valley. First to break the other’s home wins. The world you are playing now is saved and left alone.' : mode === 'raid' ? a ? 'You can win up to a fifth of their stores, and never more than 150 of anything. Fail, and they keep the supplies you bring.' : 'They can take up to a fifth of your stores, and never more than 150 of anything. Damage is mended by your builders, no soldier is lost for good, and your town is shielded for half an hour after.' : mode === 'conquest' ? 'Each of you attacks once. Whoever takes the other’s hall faster wins a tenth of the loser’s stores, never more than 100 of anything. Both towns stay as they are.' : mode === 'duel' ? 'First to three. Same sword, same bow, nothing at stake.' : '';
  pane.addEventListener('mousedown', e => e.stopPropagation());
  pane.addEventListener('click', e => {
    e.stopPropagation(); const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a; if (a === 'shut') { S.board = false; S.msg = ''; S.last = null; if (S.phase === 'asked') reply(false); S.board = false; return draw(); } if (a === 'yes' || a === 'no') return reply(a === 'yes'); if (a === 'leave') return leave(); if (a === 'join') return join($('#vsCode').value); if (a === 'away') return away();
    if (a === 'name') { set('name', cleanName($('#vsName').value)); pane._h = ''; mineAt = 0; return refresh(); } if (a === 'again') { const l = S.last; return ask(l.mode, l.att); } if (a === 'raid') return ask('raid', me()); if (a === 'day' || a === 'night') { ask('storm', me(), a === 'night'); if (S.phase === 'asking') { S.board = false; D.note('You set out. They will hear the horn'); } return draw(); } if (a === 'host') return ask('raid', 1 - me()); if (own(TALK, a)) ask(a, me());
  });
  pane.addEventListener('change', e => { const a = e.target.dataset?.s; if (a !== 'play' && a !== 'away') return; const v = e.target.checked; if (!book(k => { k.led[a] = v; if (a === 'play' && !v) k.led.away = false; if (!v) k.led.permits = []; return true; })) S.msg = 'Your game could not save just now'; pane._h = ''; refresh(); });
  addEventListener('keydown', e => { if (e.code === 'KeyY' && (S.phase === 'asked' || (G.race && !S.on && G.mode === 'play')) && !e.target.matches?.('input') && !S.board) { D.pause(); S.board = true; draw(); } }); addEventListener('pagehide', () => { if (S.link && !D.net.on) try { S.link.send(['bye']); } catch { } });
  function bar() {
    if (!S.on || !S.w || S.phase !== 'fight') { strip.hidden = big.hidden = true; return; } const w = S.w, i = me(), T = S.T, s = Math.max(0, Math.ceil(w.left)), clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; strip.hidden = false;
    html(strip, `<span class="you">You <b>${w['s' + i]}</b></span><b>${clock}</b><span class="foe"><b>${w['s' + (1 - i)]}</b> ${esc(palName())}</span>${T.mode === 'raid' ? `<span>Sacks ${w.bank} of ${w.loads}</span>` : T.mode === 'conquest' || T.mode === 'storm' ? `<span>${T.mode === 'storm' ? 'Home' : 'Hall'} ${Math.ceil(w.hall)}%</span>` : ''}`);
    let x = ''; if (P.hp <= 0) x = T.mode === 'duel' ? 'You are down' : 'You fall. Your people carry you back'; else if (w.grace > 0) x = `${T.mode === 'duel' ? 'Round' : w.att === i ? 'You attack' : 'They are coming'}<br>${Math.ceil(w.grace)}`; else if (w.att === i && w.fill > 0) x = `Filling a sack<div id="vsFill"><i style="width:${Math.round(w.fill * 100)}%"></i></div>`; big.hidden = !x; html(big, x);
  }
  function key(c) { if (['Space', 'KeyE', 'KeyQ', 'KeyF', 'KeyC', 'KeyP', 'KeyX'].includes(c)) return true; const n = /^Digit([1-4])$/.exec(c); return !!n; }

  D.steady(1000, pulse);
  return {
    get on() { return S.on; }, get hold() { return S.hold; }, get ords() { return S.ords; }, get linked() { return !!S.link; }, get phase() { return S.phase; }, get dark() { return S.on && !!S.T?.night; }, get reload() { return S.T?.mode === 'storm' ? 4.5 : 3; }, stage: () => D.stage(), tell: c => { if (c) put({ k: 'race', ...c }); }, S, rule, meet, data, lost, run, strike, still, reel, down, razed, order, base, slow, see, place, goal, bar, key, open, ask, reply, leave, away, book, draw, join,
    up: tm => S.on && S.T ? sheet(side(tm)).up : null, vet: tm => S.on && S.T ? sheet(side(tm)).vet : null, gun: tm => sheet(side(tm)).gun, rival: () => esc(palName()), led: ledger,
    pack: () => L ||= rule.freshLedger(), load(d) { L = rule.mendLedger(d); },
  };
}
