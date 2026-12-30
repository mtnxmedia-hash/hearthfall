// Winter: the cold, the fire that eats wood, camp fires and torches, and warm clothes for you and your people.
// The host's game runs it and a friend sees it. Two players each have their own clothes. Every piece has three grades.
import * as THREE from 'three';
import { SOLID, geo } from './art.js';
import { model, rewear } from './models.js';
import { clamp, heightAt } from './world.js';

const GRADE = ['', 'Hide', 'Fur', 'Deep winter'];
/** by: the share of the cold each grade keeps out. */
export const WEAR = {
  hood: { n: 'hood', by: [0, 0.08, 0.13, 0.18], cost: [null, { hide: 6 }, { hide: 12 }, { hide: 10, leather: 6 }] },
  coat: { n: 'coat', by: [0, 0.16, 0.26, 0.34], cost: [null, { hide: 16 }, { hide: 28 }, { hide: 20, leather: 14 }] },
  gloves: { n: 'mitts', by: [0, 0.06, 0.1, 0.14], cost: [null, { hide: 4 }, { hide: 8 }, { hide: 6, leather: 4 }] },
  boots: { n: 'boots', by: [0, 0.08, 0.13, 0.18], cost: [null, { hide: 6 }, { hide: 12 }, { hide: 8, leather: 6 }] },
};
const KEYS = Object.keys(WEAR), SETS = [null, { hide: 15 }, { hide: 25 }, { hide: 15, leather: 10 }], COVER = [0, 0.6, 0.8, 1], SET = 5;
/** What you know about fire. r: how far the town fire warms. burn: how fast it eats. camp, torch: seconds they last. */
export const CRAFT = [null,
  { n: 'Ring of stones', r: 13, burn: 1, camp: 150, torch: 90 },
  { n: 'Banked hearth', r: 16, burn: 0.8, camp: 240, torch: 140, cost: { wood: 40, stone: 30 }, gain: 'Warms further and eats a fifth less. Camp fires and torches last half as long again' },
  { n: 'Great hearth', r: 20, burn: 0.6, camp: 360, torch: 200, cost: { wood: 60, stone: 100 }, gain: 'Warms further still, eats two fifths less, and camp fires and torches last longest' }];
export const LONG = 480, REST = 2400, FIRST = 1200, WARN = 240, EMBERS = 30, CAMPS = 6, CAMP = 8, FEED = 4, TORCH = 4, LIGHT = 20;
const SAFE = { hall: 8, keep: 8, capital: 8, tent: 4.6, house: 4.6 }, HARSH = [0.7, 0.85, 1, 1.15];
const num = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d, int = (v, a, b, d) => Number.isInteger(v) ? clamp(v, a, b) : d;
const clock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const none = () => Object.fromEntries(KEYS.map(k => [k, [0, 1]])), blank = () => ({ v: 1, left: 0, next: FIRST, years: 0, out: 0, low: 0, chill: 0, craft: 1, gave: 0, cold: [100, 100], torch: [0, 0], wear: [none(), none()], sets: [0, 0, 0, 0], camps: [] });
/** A saved or received winter with anything strange put right. */
export function mendWinter(d) {
  const o = blank(); if (!d || typeof d !== 'object') return o; const two = (v, f) => [0, 1].map(i => f(Array.isArray(v) ? v[i] : undefined));
  o.left = num(d.left, 0, LONG, 0); o.next = num(d.next, 0, REST, FIRST); o.years = int(d.years, 0, 9999, 0); o.out = d.out ? 1 : 0; o.low = num(d.low, 0, EMBERS, 0); o.chill = num(d.chill, 0, 100, 0); o.craft = int(d.craft, 1, 3, 1); o.gave = d.gave ? 1 : 0;
  o.cold = two(d.cold, v => num(v, 0, 100, 100)); o.torch = two(d.torch, v => num(v, 0, 200, 0)); o.wear = two(d.wear, w => Object.fromEntries(KEYS.map(k => [k, [int(w?.[k]?.[0], 0, 3, 0), w?.[k]?.[1] === 0 ? 0 : 1]])));
  o.sets = [0, 1, 2, 3].map(i => i ? int(d.sets?.[i], 0, 500, 0) : 0); o.camps = (Array.isArray(d.camps) ? d.camps : []).filter(c => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite) && Math.abs(c[0]) < 1400 && Math.abs(c[1]) < 1400).slice(0, CAMPS).map(c => [c[0], c[1], clamp(c[2], 0, 360)]); return o;
}

/** q: what it needs from the game. See main.js. */
export function winter(G, q) {
  let S = blank(), debt = 0, meal = 0, sec = 0, said = {}, dressT = 0, seenCamps = [], lastBig = 0, mine = null, theirs = null;
  const cave = () => !!G.dawn, story = () => cave() && q.stone().winter(), off = () => q.off(), host = () => !q.guest(), me = () => q.guest() ? 1 : 0;
  const on = () => !off() && (story() || S.left > 0), left = () => story() ? q.WINTER - G.dawn.snow : S.left, craft = () => CRAFT[S.craft];
  /** Winters come back every year once the story of a world has been told. */
  const comes = () => !off() && !G.race && !story() && (cave() ? !!G.dawn.end : !!G.flags.done);
  const depth = () => { if (!on() || q.elsewhere()) return 0; return story() ? Math.min(1, G.dawn.snow / 14, (q.WINTER - G.dawn.snow) / 14) : clamp(Math.min(1, (LONG - S.left) / 20, S.left / 20), 0, 1); };
  const burning = () => (!cave() || !!G.dawn.lit) && !S.out, harsh = () => HARSH[G.hard] ?? 1;
  const folk = () => G.units.reduce((n, u) => n + (!u.team && !u.dead && !u.ally && (u.kind === 'villager' || q.troop(u)) ? 1 : 0), 0);
  const eats = () => 0.18 * (1 + folk() * 0.1) * craft().burn * harsh(), needs = () => Math.ceil(eats() * (on() ? left() : LONG)), soon = () => comes() && !on() && S.next < WARN, short = () => (on() || soon() || (cave() && q.step() === 'Before the snow')) && G.res.wood < needs() + 20;
  const shop = () => G.builds.reduce((m, b) => (b.kind === 'rack' || b.kind === 'tannery') && !b.team && b.prog >= 1 ? Math.max(m, b.lvl) : m, 0);
  const holds = i => KEYS.reduce((n, k) => n + (S.wear[i][k][1] ? WEAR[k].by[S.wear[i][k][0]] : 0), 0), code = i => off() ? 0 : KEYS.reduce((n, k, j) => n + (S.wear[i][k][1] ? S.wear[i][k][0] : 0) * 4 ** j, 0);
  const cover = () => { let n = Math.max(1, folk()), all = n, c = 0; for (const g of [3, 2, 1]) { const t = Math.min(n, S.sets[g]); c += t * COVER[g]; n -= t; } return c / all; };
  const cold = () => cave() ? G.dawn.cold : S.cold;

  /** How far a person is from warmth. warm: beside a fire or in a heated home. safe: out of the wind, but no warmer. */
  function warmth(p) {
    if (q.under(p) || q.away(p)) return { warm: true, d: 0 }; const lit = burning(); let d = 1e9, safe = false; const near = (x, z, r) => { d = Math.min(d, Math.max(0, Math.hypot(p.x - x, p.z - z) - r)); };
    if (lit) near(0, 9, craft().r); for (const c of S.camps) near(c[0], c[1], 5.5); if (cave()) q.tribes.forEach((c, i) => { if (G.dawn.tribes[i] !== 'war') near(c.x, c.z, 9); });
    for (const b of G.builds) { const r = SAFE[b.kind]; if (!r || b.team || b.prog < 1 || Math.hypot(b.x - p.x, b.z - p.z) > r) continue; if (lit) d = 0; else safe = true; } return { warm: d <= 0, safe, d };
  }
  /** How fast somebody loses warmth here, a second. */
  function bite(h, i, w = warmth(h)) {
    if (w.warm || w.safe || q.cosy?.(h)) return 0; const n = G.night > 0.45, s = on(), wet = h.y < -0.15 && !q.dry?.(h) && (s || (cave() && n)); const b = (n ? cave() ? 0.8 : s || q.lie?.() ? 0.5 : 0 : 0) + (s ? 1.1 : 0) + (wet ? 1.5 : 0); if (!b) return 0;
    return b * harsh() * (1 + 0.6 * clamp((w.d - 20) / 90, 0, 1)) * (1 - holds(i)) * (1 - (cave() ? q.stone().furs() : 0)) * (S.torch[i] > 0 && !wet ? 0.7 : 1);
  }
  function chill(dt) {
    const c = cold(); q.heroes().forEach((h, i) => {
      if (h.hp <= 0) return; const w = warmth(h), b = bite(h, i, w); c[i] = clamp(c[i] + dt * (w.warm ? 14 : b ? -b : w.safe ? 0 : 5), 0, 100); if (S.torch[i] > 0) { S.torch[i] = h.y < -0.6 ? 0 : Math.max(0, S.torch[i] - dt); if (!S.torch[i]) q.tell(h, h.y < -0.6 ? 'The water put your torch out' : 'Your torch has burned out'); }
      const was = said['w' + i] ?? 100, tell = (at, t) => { if (c[i] < at && was >= at) q.tell(h, t); }; tell(60, 'The cold is getting into you'); tell(30, 'You are freezing. Find a fire, or press L for a torch or a camp fire'); tell(8, 'Get warm now, or the cold will hurt you'); said['w' + i] = c[i]; if (c[i] <= 0 && b) q.freeze(h, dt * 2.5);
    });
  }
  /** The town fire in winter: it eats, it sinks, and then it goes out. */
  function hearth(dt) {
    const lean = !on() && q.lie?.(); if ((!on() && !lean) || !(cave() ? G.dawn.lit : true)) { S.low = 0; S.out = 0; S.chill = Math.max(0, S.chill - dt * 3); return; }
    if (S.out && lean) return; if (S.out) { S.chill = Math.min(100, S.chill + dt * (1.1 - 0.7 * cover())); if (S.chill >= 100) { S.chill = 60; const v = G.units.filter(u => u.kind === 'villager' && !u.team && !u.dead && !(u.sick > 0)); if (v.length > 5) q.part(v[v.length - 1], 'Somebody has left to look for a warmer fire'); else q.say('Your people are very cold. Light the fire'); } return; }
    S.chill = Math.max(0, S.chill - dt * 3); const burn = lean ? q.lean() : eats(); if (!burn) { if (G.res.wood >= 1) S.low = 0; return; } debt += burn * dt; while (debt >= 1 && G.res.wood >= 1) { debt--; G.res.wood--; } if (G.res.wood >= 1) { S.low = 0; return; }
    debt = Math.min(debt, 1); if (!S.low) { q.say('There is no wood left for the fire. It is sinking'); q.snd('no'); } S.low += dt; if (S.low >= EMBERS) { S.low = EMBERS; S.out = 1; q.say(`The fire is out. Bring ${LIGHT} wood to it and press E`); q.snd('howl'); }
  }
  function season(dt) {
    if (comes()) {
      if (S.left > 0) { S.left = Math.max(0, S.left - dt); if (!S.left) { S.years++; S.next = REST; S.out = 0; q.snd('done'); q.say('The snow is going. Your people came through the winter'); q.save(); } }
      else { const was = S.next; S.next = Math.max(0, S.next - dt); if (was > WARN && S.next <= WARN) { q.snd('horn'); q.say(`The first frost. Winter comes in ${clock(S.next)}. Your fire will need about ${needs()} wood`); } if (!S.next) { S.left = LONG; q.snd('howl'); q.say('Winter is here. Keep the fire fed, and dress warmly'); } }
    }
    if (S.left > 0 && !story() && (meal += dt) > 4) { meal = 0; G.res.food = Math.max(0, G.res.food - Math.ceil(folk() * (cave() ? 0.3 : 0.1))); }
  }
  /** The first drying rack makes a coat for each of you. */
  function gift() { if (S.gave || !cave() || !G.builds.some(b => b.kind === 'rack' && !b.team && b.prog >= 1)) return; S.gave = 1; for (const w of S.wear) w.coat[0] = Math.max(1, w.coat[0]); q.say('The first hides make a coat for you. Press L to see what keeps you warm'); }

  // ---------- What a player can ask for. The host checks and does it ----------
  const who = h => q.heroes().indexOf(h), open = h => !off() && h.hp > 0 && !q.under(h) && !q.away(h);
  const DO = {
    make(h, i, k) { if (!Object.hasOwn(WEAR, k)) return; const n = S.wear[i][k][0] + 1, c = WEAR[k].cost[n]; if (n > 3 || shop() < n || !q.canPay(c)) return; q.pay(c); S.wear[i][k] = [n, 1]; q.snd('build', h); q.tell(h, `${GRADE[n]} ${WEAR[k].n}, and you put ${WEAR[k].n.endsWith('s') ? 'them' : 'it'} on`); },
    put(h, i, k) { if (Object.hasOwn(WEAR, k) && S.wear[i][k][0]) S.wear[i][k][1] ^= 1; },
    sets(h, i, g) { if (![1, 2, 3].includes(g) || shop() < g || S.sets[g] + SET > 500 || !q.canPay(SETS[g])) return; q.pay(SETS[g]); S.sets[g] += SET; q.snd('build', h); q.tell(h, `Warm clothes for ${SET} more people`); },
    torch(h, i) { if (S.torch[i] > 0) { S.torch[i] = 0; return; } if (!open(h) || (cave() && !G.dawn.lit)) return q.tell(h, 'You need fire first'); if (h.y < -0.6) return q.tell(h, 'Not in the water'); if (!q.canPay({ wood: TORCH })) return q.tell(h, `A torch needs ${TORCH} wood`); q.pay({ wood: TORCH }); S.torch[i] = craft().torch; q.snd('pick', h); },
    camp(h) {
      if (!open(h) || (cave() && !G.dawn.lit)) return q.tell(h, 'You need fire first'); const old = S.camps.find(c => Math.hypot(c[0] - h.x, c[1] - h.z) < 5), pay = old ? FEED : CAMP; if (!q.canPay({ wood: pay })) return q.tell(h, `${old ? 'Feeding it' : 'A camp fire'} needs ${pay} wood`);
      if (old) { q.pay({ wood: pay }); old[2] = craft().camp; q.snd('chop', h); return q.tell(h, 'The camp fire burns high again'); }
      let at = null; for (let k = 0; k < 10 && !at; k++) { const a = h.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6, x = h.x - Math.sin(a) * 2.1, z = h.z - Math.cos(a) * 2.1; if (heightAt(x, z) > 0.25 && Math.abs(heightAt(x, z) - h.y) < 1.6 && q.clear(x, z)) at = [x, z]; } if (!at) return q.tell(h, 'No room for a fire here'); q.pay({ wood: pay }); if (S.camps.length >= CAMPS) S.camps.shift(); S.camps.push([+at[0].toFixed(2), +at[1].toFixed(2), craft().camp]); q.snd('chop', h);
    },
    craft(h) { const n = CRAFT[S.craft + 1]; if (!n || !burning() || Math.hypot(h.x, h.z - 9) > 9 || !q.canPay(n.cost)) return; q.pay(n.cost); S.craft++; q.snd('done', h); q.say(`${n.n}. ${n.gain}`); },
  };
  const cmd = (h, what, ...a) => { const i = who(h); if (i >= 0 && !off() && Object.hasOwn(DO, what)) DO[what](h, i, ...a); }, ask = (...a) => q.run('winter', ...a);
  /** Lights the town fire again. True when it was ours to light. */
  function relight(h) { if (!S.out || off()) return false; if (Math.hypot(h.x, h.z - 9) > 5) return true; if (!q.canPay({ wood: LIGHT })) { q.tell(h, `You need ${LIGHT} wood to light it`); return true; } q.pay({ wood: LIGHT }); S.out = 0; S.low = 0; debt = 0; sync(); q.snd('age', h); q.say('The fire is lit again'); return true; }

  // ---------- Menus ----------
  const pct = v => `${Math.round(v * 100)}%`;
  function makeRow(k) { const i = me(), n = S.wear[i][k][0] + 1, W = WEAR[k], low = n <= 3 && shop() < n; return { t: n > 3 ? `${GRADE[3]} ${W.n}` : `${GRADE[n]} ${W.n} for you`, s: n > 3 ? `Keeps out ${pct(W.by[3])} of the cold. The best there is` : low ? 'Needs a better drying rack or tannery' : `Keeps out ${pct(W.by[n])} of the cold${n > 1 ? `, up from ${pct(W.by[n - 1])}` : ''}`, c: n > 3 ? '' : q.costText(W.cost[n]), off: n > 3 || low, no: n <= 3 && !low && !q.canPay(W.cost[n]), f: () => { ask('make', k); return true; } }; }
  const setRow = g => ({ t: `${GRADE[g]} clothes for ${SET} of your people`, s: shop() < g ? 'Needs a better drying rack or tannery' : `You have ${S.sets[g]}. ${['', 'Some help', 'Good help', 'The best help'][g]} against the cold, so they work faster in winter`, c: q.costText(SETS[g]), off: shop() < g, no: shop() >= g && !q.canPay(SETS[g]), f: () => { ask('sets', g); return true; } });
  const clothes = b => { q.openMenu({ title: 'Warm clothes', sub: () => `${Math.floor(G.res.hide || 0)} hides, ${Math.floor(G.res.leather || 0)} leather. What you wear keeps out ${pct(holds(me()))} of the cold. ${S.sets.reduce((a, n) => a + n, 0)} of ${folk()} people have warm clothes`, rows: () => [...KEYS.map(makeRow), ...[1, 2, 3].map(setRow)] }); return true; };
  const row = () => ({ t: 'Make warm clothes', s: 'Coats, hoods, mitts and boots, for you and your people', f: () => clothes() });
  const rack = b => q.openMenu({ title: q.nameOf(b), sub: () => `Strength ${Math.ceil(b.hp)} of ${b.max}`, rows: () => [row(), ...q.better(b), q.raze(b)] });
  function page() {
    if (off()) return q.note('Not during a match'); const i = me();
    q.openMenu({ title: 'Keeping warm', warm: 1, sub: () => `${line() || 'It is not winter'}. You are ${pct(cold()[i] / 100)} warm. Your clothes keep out ${pct(holds(i))} of the cold.`, rows: () => {
      const near = S.camps.some(c => Math.hypot(c[0] - q.hero().x, c[1] - q.hero().z) < 5), n = CRAFT[S.craft + 1], by = Math.hypot(q.hero().x, q.hero().z - 9) <= 9;
      return [{ t: S.torch[i] > 0 ? 'Put your torch out' : 'Light a torch', s: S.torch[i] > 0 ? `${clock(S.torch[i])} left` : `Keeps some of the cold off you for ${clock(craft().torch)}`, c: S.torch[i] > 0 ? '' : `${TORCH} wood`, no: !(S.torch[i] > 0) && !q.canPay({ wood: TORCH }), f: () => ask('torch') },
        { t: near ? 'Feed this camp fire' : 'Make a camp fire here', s: `Burns for ${clock(craft().camp)} and warms everybody beside it`, c: `${near ? FEED : CAMP} wood`, no: !q.canPay({ wood: near ? FEED : CAMP }), f: () => ask('camp') },
        { t: n ? `Better fire: ${n.n.toLowerCase()}` : 'Great hearth', s: !n ? 'The best fire there is' : !by ? 'Stand beside the town fire to do this' : n.gain, c: n ? q.costText(n.cost) : '', off: !n || !by, no: !!n && by && !q.canPay(n.cost), f: () => { ask('craft'); return true; } },
        ...KEYS.map(k => { const [g, w] = S.wear[i][k]; return { t: g ? `${GRADE[g]} ${WEAR[k].n}` : `No ${WEAR[k].n}`, s: g ? `Keeps out ${pct(WEAR[k].by[g])} of the cold` : 'Make some at a drying rack or a tannery', c: g ? w ? 'Wearing' : 'Put away' : '', off: !g, f: () => { ask('put', k); return true; } }; })];
    } });
  }
  function line() {
    if (off()) return ''; const w = Math.floor(G.res.wood / Math.max(0.001, eats())); if (on()) return S.out ? `Winter, ${clock(left())} left. The fire is out` : `Winter, ${clock(left())} left. ${w >= left() ? 'Enough wood to the end' : `Wood for ${clock(w)}`}`; if (soon()) return `Winter in ${clock(S.next)}. The fire will need ${needs()} wood`; return '';
  }

  // ---------- What it looks like ----------
  const css = document.createElement('style'); css.textContent = '#winter{margin:6px 0 0;font-size:15px;font-weight:700;text-shadow:0 1px 3px #000c}#winter[hidden]{display:none}#frost{position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;background:radial-gradient(ellipse at center,transparent 48%,#dcecf866 78%,#f2f8fdd9 100%)}'; document.head.append(css);
  const tag = document.createElement('p'), frost = document.createElement('div'); tag.id = 'winter'; frost.id = 'frost'; tag.hidden = true; document.body.append(frost); document.querySelector('#bars').append(tag);
  const camps = new Map(), hearthX = {}, tip = new THREE.Vector3(); let fr = 0, shownCraft = 0;
  const stick = () => { const g = geo('w_torch'); if (!g) return null; const m = new THREE.Mesh(g, SOLID); m.castShadow = false; return m; };
  function sync() { // camp fires and the town fire, the same on both screens
    const want = new Set(off() ? [] : S.camps.map(c => c[0] + ',' + c[1])); for (const [k, c] of camps) if (!want.has(k)) { q.scene.remove(c.m); G.fires = G.fires.filter(f => f !== c.f); camps.delete(k); }
    for (const [x, z] of off() ? [] : S.camps) { const k = x + ',' + z; if (!camps.has(k)) { const y = heightAt(x, z), m = model('fire'), f = { x, y: y + 0.3, z, s: 0.8 }; m.position.set(x, y - 0.04, z); m.scale.setScalar(0.8); q.scene.add(m); camps.set(k, { m, f }); } const c = camps.get(k); if (!G.fires.includes(c.f)) G.fires.push(c.f); }
    const f = q.townFire, has = G.fires.includes(f), lit = burning() || off(); if (lit && !has && (!cave() || G.dawn.lit)) G.fires.push(f); if (!lit && has) G.fires = G.fires.filter(o => o !== f); f.s = S.low > 0 ? 0.5 : 1.3 + (S.craft - 1) * 0.15;
    if (shownCraft !== S.craft) { shownCraft = S.craft; for (const n of [2, 3]) { if (S.craft === n && !hearthX[n]) { const m = hearthX[n] = model('hearthx' + n); m.position.set(0, heightAt(0, 9) - 0.05, 9); q.scene.add(m); } if (hearthX[n]) hearthX[n].visible = S.craft === n; } q.hearthBox(S.craft > 1 ? 1.45 : 1.1); }
  }
  /** Dresses one person at a time, so nobody feels it. */
  function dress(dt) {
    if ((dressT -= dt) > 0) return; dressT = 0.35; const w = on() && !q.trip(); let n = 0, g = 3, room = S.sets[3];
    for (const u of G.units) { if (u.kind !== 'villager' || u.team || u.dead || u.mach) continue; n++; while (n > room && g > 1) room += S.sets[--g]; const c = w && n <= room && room > 0 ? g * 5 : 0; if ((u.wear || 0) !== c) { u.wear = c; rewear(u.m, u.kind, u.v, c); return; } }
  }
  function frame(dt) {
    const i = me(), t = S.torch[i] > 0 && !off() && G.mode === 'play'; if (t && !mine && (mine = stick())) { mine.position.set(-0.4, -0.36, -0.72); mine.rotation.set(1.15, 0.12, 0.1); q.camera.add(mine); } if (mine) mine.visible = t && !G.hawk; if (t && mine && !G.hawk) { fr += dt * 30; while (fr > 1) { fr--; tip.set(0, 0, -0.68).applyMatrix4(mine.matrixWorld); q.flame(tip.x, tip.y, tip.z, 0.2); } }
    let at = null, d0 = Math.hypot(q.hero().x, q.hero().z - 9); for (const c of off() ? [] : S.camps) { const d = Math.hypot(c[0] - q.hero().x, c[1] - q.hero().z); if (d < d0) { d0 = d; at = c; } } q.lamp.position.set(at ? at[0] : 0, heightAt(at ? at[0] : 0, at ? at[1] : 9) + (at ? 1.1 : 1.7), at ? at[1] : 9); frame.camp = !!at;
    const c = off() || !showing() ? 100 : cold()[i], o = clamp((45 - c) / 45, 0, 1); if (Math.abs(o - (frame.o || 0)) > 0.01 || (!o && frame.o)) { frame.o = o; frost.style.opacity = o.toFixed(2); } dress(dt);
  }
  const showing = () => !off() && (cave() || on() || S.cold[me()] < 99);
  /** The friend's torch, in the friend's hand. */
  function mate(av) { const t = S.torch[1 - me()] > 0 && !off(); if (t && (!theirs || theirs.parent !== (av.m.handL || av.m.armL))) { theirs?.removeFromParent(); theirs = stick(); if (theirs) { theirs.rotation.set(-0.5, Math.PI, 0); (av.m.handL || av.m.armL).add(theirs); } } if (theirs) { theirs.visible = t; if (t && av.m.root.visible && Math.random() < 0.6) { tip.set(0, 0, -0.68).applyMatrix4(theirs.matrixWorld); q.flame(tip.x, tip.y, tip.z, 0.2); } } }
  function hud() { const t = line(), T = S.torch[me()], s = [t, T > 0 && !off() ? `Torch ${clock(T)}` : ''].filter(Boolean).join('. '); tag.hidden = !s; if (tag._t !== s) tag.textContent = tag._t = s; return { show: showing(), warm: cold()[me()] }; }

  return {
    get S() { return S; }, on, left, depth, burning, warmth, bite, holds, cover, cold, line, needs, short, shop, cmd, relight, page, rack, row, clothes, frame, hud, mate, sync, folk, eats,
    code: h => code(h === q.hero() ? me() : 1 - me()), torch: h => S.torch[h === q.hero() ? me() : 1 - me()] > 0 && !off(), out: () => !!S.out && !off(), glow: () => off() ? 1 : frame.camp ? 0.55 : burning() ? S.low > 0 ? 0.35 : 1 : 0,
    /** How fast people work. Cold hands are slow hands. */
    pace: () => !on() ? 1 : (1 - 0.4 * (1 - cover())) * (S.chill > 50 ? 0.6 : 1) * (G.res.food < 1 ? 0.8 : 1), farm: () => on() && !cave() ? 0.35 : 1,
    tick(dt) { if (off() || q.trip()) return; chill(dt); hearth(dt); season(dt); for (let i = S.camps.length; i--;) if ((S.camps[i][2] -= dt) <= 0) S.camps.splice(i, 1); if ((sec -= dt) > 0) return; sec = 1; gift(); sync(); },
    /** The friend's screen counts down between messages. */
    drift(dt) { if (S.left > 0) S.left = Math.max(0.01, S.left - dt); else if (S.next > 0 && comes()) S.next = Math.max(0, S.next - dt); for (let i = 0; i < 2; i++) if (S.torch[i] > 0) S.torch[i] = Math.max(0.01, S.torch[i] - dt); },
    data: () => mendWinter({ ...S, camps: S.camps.map(c => c.map(v => +v.toFixed(2))) }), state: () => { const o = mendWinter(S), r = v => Math.round(v * 10) / 10; for (const k of ['left', 'next', 'low', 'chill']) o[k] = r(o[k]); o.cold = o.cold.map(r); o.torch = o.torch.map(r); o.camps = o.camps.map(c => [c[0], c[1], Math.round(c[2])]); return o; },
    see(d) { if (d && typeof d === 'object') { S = mendWinter(d); sync(); } }, load(d) { S = mendWinter(d); debt = 0; meal = 0; sec = 0; said = {}; sync(); },
  };
}
