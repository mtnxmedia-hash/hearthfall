// The story that never ends. It starts where the first one stops, casts its chapters from people who remember what you did,
// and writes every choice into the chronicle, where later chapters find it.
import { LANDS, landOf, landIx, ruler } from './abroad.js';
import { rng, clamp } from './world.js';
import { TALES } from './tales.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rand = (a, b) => a + Math.random() * (b - a), clean = (t, n = 300) => String(t ?? '').slice(0, n).replace(/[<>&"]/g, '');
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], words = n => WORDS[n] || String(n), ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
export const yearName = y => `the ${ORDER[y - 1] || `${y}th`} year`;
const MEN = 'Alden Bram Corin Dav Edric Fenn Garrick Hale Ivo Jory Kester Leof Marrick Nils Oswin Perrin Rafe Sten Tobin Ulric Wat Yorick Anselm Bertran Cuddy Emeric Godric Hob Lucan Piers'.split(' '), WOMEN = 'Ada Brenna Cate Dilys Edda Freya Gwen Hild Isolde Juna Kerra Linnet Mabel Nessa Orla Petra Rhoswen Sunniva Thea Una Wilda Ysmay Agnes Beatrix Elswyth Greta Ingrid Maud Sigrid Tilda'.split(' ');
const BY = ['of the Fen', 'Longstep', 'Ash-hand', 'from Lowmere', 'the Quiet', 'Redsleeve', 'of Nine Gates', 'Half-ear', 'the Younger', 'Crow', 'Underhill', 'the Lame', 'Saltbeard', 'of the Ford', 'Thorn', 'the Lucky'];
const ROLES = ['smith', 'shepherd', 'charcoal burner', 'weaver', 'old soldier', 'singer', 'trader', 'ferry hand', 'beekeeper', 'bell-founder', 'tanner', 'mapmaker', 'cooper', 'horse-breeder'];
const SPOTS = ['the charcoal pits', 'the split oak', 'the old sheepfold', 'the hanging stones', 'the dry well', 'the birch hollow', 'the hermit’s hut', 'the burned farm', 'the three graves', 'the fox bank', 'the long barrow', 'the broken cart', 'the wolf ditch', 'the leaning pine', 'the drovers’ camp', 'the quiet clearing'];
// How a deed is told later on. h: he or she, m: him or her
const RECALL = { in: 'You opened the gate to N once.', out: 'You turned N away at the gate once.', saved: 'You went out into the dark for N once.', spared: 'You had N on the ground once, and you let M go.', fed: 'You carried bread to N once.', refused: 'N asked you for bread once.', killed: 'You killed N.', lost: 'N lost somebody once, and you came too late.', cheated: 'N brought you gold once, and you kept it.', honoured: 'You did right by N once, when it cost you.', wronged: 'You ruled against N once.', hired: 'You offered N wages once, instead of a rope.', forgiven: 'You gave N a place at the fire once, after everything.', won: 'N beat you once.', beaten: 'You beat N once.', wed: 'You danced at N’s wedding.', judged: 'You settled N’s quarrel once.', paid: 'N came back to pay a debt once.', paidoff: 'You paid N to go away once.', grown: 'You found N in the woods once, very small.', honest: 'You told N the truth once.', true: 'N opened your gates once, and you brought M home.', stood: 'N stood with you at the reckoning.' };
const RETURNS = { in: ['You opened a gate for me. I thought I’d come and stand in it.'], saved: ['You came looking for me once. I was in the area.', 'I owe you a walk home.'], spared: ['Don’t look so surprised. Actually, do. I’m enjoying it.'], fed: ['I’ve brought people. They’ve all had the bread story, so be nice.'], honoured: ['You paid when you didn’t have to. So I came when I didn’t have to.'], forgiven: ['I’ve been on the other side of this wall. I prefer this one.'], hired: ['Is this in my wages? It had better be in my wages.'], wed: ['We had our wedding here. Nobody burns it down but us.'], true: ['I’ll take the gate. I’d like to be the one who holds it shut.'], honest: ['You told me the truth once. I came to see if it was a habit.'], grown: ['I know the way in the dark. I’ve had practice.'] };
const CHAT = { in: ['I still sleep near the door. It’s not that I’d leave. I just like to look at it.', 'People keep handing me things to carry. I think that means I live here.'], saved: ['I set a place for you every night. You never come. That’s all right.', 'I tell it better every time. You’re about nine feet tall now.'], honoured: ['I told my cousin about you. She thinks I made you up.', 'Good morning. I mean it, too. That’s new.'], judged: ['No complaints today. I’m saving them up.'], wed: ['We argued about the roof this morning. It was lovely.'], hired: ['I did the accounts. You’re being robbed. By the geese, mostly.'], forgiven: ['The soup’s still good. I check every day.', 'Somebody asked me to watch their children. Me.'], grown: ['The coat fits somebody else now.'], fed: ['I can’t throw a crust away. I’ve tried.'], stood: ['I still hear it at night. The horns. Then I hear you all snoring, and it’s fine.'], true: ['I count the bars on the gate every night. Then I count them again.'] };
const COOL = ['I’ve nothing to say to you. I’m saying it politely.', 'Oh. It’s you.'], PLAIN = ['The bread’s better than last year. Don’t tell the baker I noticed.', 'Rain by evening. My knee says so, and my knee is never sorry.', 'You look tired. I say that to everyone. With you it’s true.', 'I heard wolves last night. It was the dog.', 'They’re singing about you in the store. It doesn’t rhyme yet.', 'Somebody moved my good bucket. I’m not accusing anyone. I’m just standing here.'];
const QUIET = ['Nobody needs you this minute. It’s suspicious.', 'The smoke goes straight up tonight. Somebody will see it.', 'Word travels. Give it a day.', 'Somewhere down the road, somebody is telling a story about you.'];

export const newSaga = (seed = (Math.random() * 1e6) | 0) => ({ n: 0, year: 1, seed, wait: 25, ids: 0, ease: 1, folk: [], mem: [], last: [], done: {}, cur: null, on: 0 });
const tidyVal = (x, d = 0) => typeof x === 'number' ? (Number.isFinite(x) ? x : 0) : typeof x === 'string' ? clean(x) : Array.isArray(x) && d < 4 ? x.slice(0, 40).map(q => tidyVal(q, d + 1)) : x && typeof x === 'object' && d < 4 ? Object.fromEntries(Object.entries(x).slice(0, 40).map(([k, q]) => [clean(k, 30), tidyVal(q, d + 1)])) : typeof x === 'boolean' ? x : 0;
/** Reads a saga out of a save, or from the other player, and drops anything that makes no sense. */
export function mendSaga(d) {
  const s = newSaga(); if (!d || typeof d !== 'object') return s; const n = (v, o, a = 0, b = 1e9) => Number.isFinite(v) ? clamp(v, a, b) : o;
  Object.assign(s, { n: n(d.n, 0) | 0, year: n(d.year, 1, 1) | 0, seed: n(d.seed, s.seed), wait: n(d.wait, 25, 0, 600), ids: n(d.ids, 0) | 0, ease: n(d.ease, 1, 0.5, 1.3), on: d.on ? 1 : 0 });
  s.folk = (Array.isArray(d.folk) ? d.folk : []).filter(f => f && Number.isInteger(f.id)).slice(-40).map(f => ({ id: f.id, n: clean(f.n, 40), r: clean(f.r, 30), v: n(f.v, 0, 0, 59) | 0, f: f.f ? 1 : 0, g: n(f.g, 0, -100, 100), k: ['new', 'here', 'away', 'foe', 'dead'].includes(f.k) ? f.k : 'away', t: (Array.isArray(f.t) ? f.t : []).slice(-12).map(q => clean(q, 12)), b: n(f.b, 0), d: n(f.d, 0), kin: n(f.kin, 0) })); for (const f of s.folk) s.ids = Math.max(s.ids, f.id);
  s.mem = (Array.isArray(d.mem) ? d.mem : []).slice(-60).filter(m => m && m.t).map(m => ({ y: n(m.y, 1), t: clean(m.t) })); s.last = (Array.isArray(d.last) ? d.last : []).slice(-6).map(q => clean(q, 20)); for (const k in d.done || {}) if (Object.hasOwn(TALES, k)) s.done[k] = 1;
  const c = d.cur; if (c && Object.hasOwn(TALES, c.t) && c.v && typeof c.v === 'object') s.cur = { t: c.t, v: tidyVal(c.v), b: n(c.b, 0, 0, 20) | 0, left: c.left === null || c.left === undefined ? null : n(c.left, 60), p: n(c.p, 0), spot: c.spot && Number.isFinite(c.spot.x) && Number.isFinite(c.spot.z) ? { x: c.spot.x, z: c.spot.z } : null, gen: n(c.gen, 0), tries: n(c.tries, 0) }; return s;
}
export const moodOf = g => g >= 55 ? 'Would die for you' : g >= 25 ? 'On your side' : g > -15 ? 'Watching you' : g > -45 ? 'Holds it against you' : 'Wants you gone';

/** q is what the game lends the story: ways to look at the world and to change it. */
export function endless(q) {
  let S = newSaga(), view = null, run = null, busyTalk = false, chat = 0, bossId = 0;
  const f = id => S.folk.find(x => x.id === id) || { id: 0, n: 'Somebody', r: 'stranger', v: 0, f: 0, g: 0, k: 'dead', t: [], b: 0, d: 0 }, seeded = i => rng(S.seed + S.n * 101 + i * 7919), choose = (a, r = Math.random()) => a[(r * a.length) | 0];
  let spots = []; const spotName = used => { const n = choose(SPOTS.filter(s => !used.includes(s) && !spots.includes(s))); spots = spots.concat(n).slice(-6); return n; };
  const lands = () => LANDS.filter(l => l.r === 'north' || l.r === 'europe' || q.dock() > (l.r === 'far' ? 2 : 1)), L = id => q.world().lands[id];
  const E = {
    get S() { return S; }, f, words, seed: () => (Math.random() * 1e6) | 0, int: (a, b) => a + ((Math.random() * (b - a + 1)) | 0), int2: (v, a, b) => a + ((rng(v.s + 77)() * (b - a + 1)) | 0), round: (x, k) => Math.round(x / k) * k, chance: p => Math.random() < p,
    pick: (v, i, a) => a[(rng(v.s + i * 131)() * a.length) | 0], res: r => q.res(r), cost: q.cost, gift: o => q.gift(Object.fromEntries(Object.entries(o).filter(([, n]) => n > 0))), join: q.join, flag: q.flag, dock: q.dock, once: t => !!S.done[t], shift: q.shift,
    fresh(kind) {
      const w = Math.random() < 0.5 ? 1 : 0, used = new Set(S.folk.map(x => x.n)); let n; for (let i = 0; i < 60; i++) { n = choose(w ? WOMEN : MEN); if (i > 12 || kind === 'foe' && i % 2) n += ' ' + choose(BY); if (!used.has(n)) break; }
      const x = { id: ++S.ids, n, r: { foe: 'raider captain', child: 'child', mason: 'mason', healer: 'healer', kin: 'stranger' }[kind] || choose(ROLES), v: ((Math.random() * 30) | 0) * 2 + (w ? 0 : 1), f: w, g: 0, k: kind === 'foe' ? 'foe' : 'new', t: [], b: S.n, d: S.n, kin: 0 }; S.folk.push(x); return x.id;
    },
    place(a, b) { const p = q.spot(a, b), used = Object.values(S.cur?.v || {}).map(x => x?.n); return { x: Math.round(p.x), z: Math.round(p.z), n: spotName(used), w: q.compass(p.x, p.z) }; },
    someone(ok) { const a = S.folk.filter(x => !q.taken?.(x.id) && ok(x)); if (!a.length) return 0; let t = 0; const w = a.map(x => t += 1 + Math.abs(x.g) / 25), r = Math.random() * t; return a[w.findIndex(k => r < k)].id; }, any: ok => S.folk.some(x => !q.taken?.(x.id) && ok(x)), here: () => S.folk.filter(x => x.k === 'here' && !q.taken?.(x.id)),
    had: (id, t) => f(id).t.includes(t), tag(id, t, g) { const x = f(id); x.t = x.t.filter(k => k !== t).concat(t).slice(-12); x.g = clamp(x.g + g, -100, 100); if (t !== 'avenged' && t !== 'stood') x.d = S.n; }, all(d) { for (const x of S.folk) if (x.k === 'here') x.g = clamp(x.g + d, -100, 100); }, kin(a, b) { f(a).kin = b; f(b).kin = a; },
    owes: x => ['spared', 'saved', 'fed', 'honoured', 'honest'].some(t => x.t.includes(t)) && !x.t.includes('paid'), recall(id) { const x = f(id), t = [...x.t].reverse().find(k => RECALL[k]); return (RECALL[t] || 'You have met N before.').replaceAll('N', x.n).replaceAll('M', x.f ? 'her' : 'him'); },
    ago(id) { const d = S.n - f(id).d; return d <= 1 ? 'not long ago' : d <= 3 ? 'last season' : d <= 7 ? 'a year ago' : `${words(Math.round(d / 6))} years ago`; }, friends: () => S.folk.filter(x => !q.taken?.(x.id) && (x.k === 'here' || x.k === 'away') && x.g >= 30 && x.r !== 'child').sort((a, b) => b.g - a.g),
    returns(id, i) { const x = f(id), t = [...x.t].reverse().find(k => RETURNS[k]); return t ? RETURNS[t][(x.id + i) % RETURNS[t].length] : ['I was passing.', 'Where do you want me?', 'I heard you could use a pair of hands.'][i % 3]; },
    hater() { const a = lands().filter(l => L(l.id).st === 'free' && L(l.id).rel < -15).sort((x, y) => L(x.id).rel - L(y.id).rel); if (a.length) return a[(seeded(1)() * Math.min(3, a.length)) | 0].id; if (S.n % 3 !== 2) return 0; const b = lands().filter(l => L(l.id).st === 'free' && L(l.id).rel < 25 && l.str < 5); return b.length ? b[(seeded(2)() * b.length) | 0].id : 0; },
    pair() { const o = id => ['free', 'ally'].includes(L(id).st), a = lands(), p = a.flatMap(l => l.foes.map(k => [l.id, k])).filter(([x, y]) => o(x) && o(y) && a.some(l => l.id === y)); return p.length ? p[(seeded(3)() * p.length) | 0] : null; },
    ruler: id => ruler(landOf(id), L(id), q.world().seed), pow: id => L(id).pow, world(d) { for (const l of LANDS) if (L(l.id).st !== 'ruled') q.shift(l.id, d); },
    grudge(id) { const l = landOf(id), pal = l.foes.find(k => L(k)?.st === 'ally'); return L(id).rel < -60 ? 'what your soldiers did on our shore' : pal ? `the company you keep. ${landOf(pal).n}’s company, to be exact` : ['a flag that was lowered too slowly', 'a toast you did not drink', 'a song about our ruler’s nose', 'three barrels of bad fish'][(seeded(4)() * 4) | 0]; },
    wish: () => q.wish(seeded(5)()), need: () => Math.round(clamp(Math.max(5 + S.n * 0.5, q.troops() + 2), 5, 24)),
  };
  const T = () => S.cur && TALES[S.cur.t], beats = () => T().beats(S.cur.v, E), beat = () => run?.beat;
  const face = (who, x) => { if (who === 'soul') { const p = f(x); return { n: p.n, r: p.r === 'child' ? 'Child of the town' : p.r[0].toUpperCase() + p.r.slice(1), v: p.v }; } const l = landOf(x); return l ? { n: `${l.adj} envoy`, r: `from ${E.ruler(x)}`, v: landIx(x) * 2 } : undefined; };
  const lines = a => a.map(l => Array.isArray(l) ? [l[0], l[1], ...(l[0] === 'soul' || l[0] === 'envoy' ? [face(l[0], l[2])] : [])] : { choice: l.choice.slice(0, 4).map(o => ({ text: o.text, flag: ['saga', o.key], then: lines(o.then || []) })) });
  const say = (a, then) => { busyTalk = true; const go = () => { busyTalk = false; then(); }; a.length ? q.talk(lines(a), go) : go(); };

  // ---------- Choosing what happens next ----------
  function next() {
    const w = Object.keys(TALES).map(t => { let k = 0; try { k = S.last.slice(-(TALES[t].w(E) >= 5 ? 1 : 5)).includes(t) ? 0 : TALES[t].w(E) || 0; } catch (e) { console.warn(t, e); } return [t, k]; }).filter(x => x[1] > 0); if (S.n % 6 === 5) return 'reckoning'; let r = Math.random() * w.reduce((a, x) => a + x[1], 0); for (const [t, k] of w) if ((r -= k) <= 0) return t; return 'refuge';
  }
  function open(t = next()) {
    let v = null; for (const k of [t, 'refuge', 'toll']) { v = TALES[k].make(E); if (v) { t = k; break; } } v.s ??= E.seed(); S.on = 1; S.cur = { t, v, b: 0, left: null, p: 0, spot: null, gen: 0, tries: 0 }; q.sound('age'); busyTalk = true;
    q.card(`<h2>${T().title}</h2><p>${T().card(v, E)}</p><p style="font-size:18px">Chapter ${S.n + 1}, ${yearName(S.year)}</p>`, () => { busyTalk = false; begin(); });
  }
  function begin(resumed) {
    const b = beats()[S.cur.b]; if (!b) return finish(); const go = () => { set(b, resumed); if (!resumed) q.save(); }; b.begin && !resumed ? say(b.begin, go) : go();
  }
  // ---------- Setting a scene ----------
  const seatOf = i => [[-7, 14], [8, 15.5], [-1, 18], [-10, 9.5], [11, 9.5], [-5, 19]][i % 6];
  function body(who, at, o = {}) {
    if (['maren', 'osric', 'tamsin', 'refugee'].includes(who)) { let u = q.find(who); if (!u) { const [x, z] = { osric: [5.5, 12], tamsin: [-5, 7.5], refugee: [-4.5, 13], maren: [2.6, 11.6] }[who]; u = q.add(who, at ? at.x : x, at ? at.z : z, { sg: who === 'refugee' || (who === 'tamsin' && q.flag('tamsin') !== 'held') ? 1 : 0, face: 1.5 }); } else if (at) { u.x = at.x; u.z = at.z; } return u; }
    if (who === 'envoy') return q.add('envoy', -14, 24, { sg: 1, safe: 1, v: landIx(o.land) * 2, at: { x: -1.5, z: 14.8 }, nm: `${landOf(o.land).adj} envoy` });
    const x = f(who); let u = q.units().find(k => k.fid === who && !k.dead); if (u && at && dist(u, at) > 12) { q.drop(u); u = null; } if (!u) u = at ? q.add(x.r === 'child' ? 'kid' : 'soul', at.x, at.z, { at: { x: at.x, z: at.z } }) : q.add(x.r === 'child' ? 'kid' : 'soul', -14, 23, { at: { x: -1.5, z: 14.8 } });
    Object.assign(u, { sg: 1, fid: who, safe: o.ward ? 0 : 1, nm: x.n }); if (u.v % 60 !== x.v) { const n = q.add(u.kind, u.x, u.z, { v: x.v, at: u.at, sg: 1, fid: who, safe: u.safe, nm: x.n }); q.drop(u); u = n; } return u;
  }
  /** The people who live here now sit near the fire. */
  function settle() { const l = S.folk.filter(x => x.k === 'here' && !q.married?.(x.id)).sort((a, b) => b.g - a.g).slice(0, 6); for (const u of [...q.units()]) if (u.fid && !l.some(x => x.id === u.fid && (x.r === 'child') === (u.kind === 'kid'))) q.drop(u); l.forEach((x, i) => { const [a, b] = seatOf(i), has = q.units().find(u => u.fid === x.id); if (has) has.at = { x: a, z: b }; else body(x.id, { x: a, z: b }); }); }
  const share = (n, a) => { const o = {}; let left = n; for (const [k, p] of a) { const c = Math.min(left, Math.round(n * p)); if (c > 0) { o[k] = c; left -= c; } } const k0 = a[0][0]; if (left > 0) o[k0] = (o[k0] || 0) + left; return o; };
  /** A force that fits how strong you are and how far the story has come. */
  function force(m, land, big, boss) {
    const n = clamp(Math.round((3.5 + S.n * 0.28 + q.troops() * 0.42 + q.towers() * 0.6) * m * S.ease * (q.more?.() ?? 1)), 2, 22), deep = S.n; const gun = q.powder?.(); if (land) return { o: gun ? { ...share(n, [['natfoot', 0.42], ['natgun', 0.24], ['natbow', 0.14], ['nataxe', 0.2]]), ...(big ? { natcannon: 1 } : {}) } : share(n, [['natfoot', 0.5], ['natbow', 0.3], ['nataxe', 0.2]]), v: landIx(land) * 2 };
    const o = share(n, [['raider', 0.44], ['ashbow', gun ? 0.08 : 0.2], ...(gun ? [['ashgun', 0.14]] : []), ['shield', 0.12], ['berserker', 0.12], ...(deep > 2 ? [['firebrand', 0.07]] : []), ...(deep > 1 ? [['brute', 0.08]] : [])]); if (deep > 3 && !boss && n > 6) o.captain = 1; if (big) { o.ashram = 1; if (deep > 8) o[gun ? 'natcannon' : 'ashmangonel'] = 1; } return { o };
  }
  const tough = () => 1 + Math.min(40, S.n) * 0.018;
  function place(c, x, z, spread, guard) { for (const k in c.o) for (let i = 0; i < c.o[k]; i++) { const u = q.enemy(k, x, z, spread, guard, c.v === undefined ? {} : { v: c.v + (Math.random() < 0.5 ? 1 : 0) }); u.sg = u.saga = 1; if (!u.mach) u.max = u.hp = Math.round(u.max * tough()); run.total++; } }
  function lord(id, x, z, guard) { const p = f(id), u = q.enemy('warlord', x, z, 1, guard, { v: p.v }); u.sg = u.saga = 1; u.fid = -id; u.nm = p.n; u.max = u.hp = Math.round((330 + q.troops() * 9) * (1 + Math.min(40, S.n) * 0.025) * S.ease * (q.tough?.() ?? 1)); run.boss = u; run.total++; bossId = u.id; }
  function set(b, resumed) {
    const c = S.cur, v = c.v; run = { beat: b, dead: 0, total: 0, waves: [], who: null, boss: null, t: 0, props: [], met: false, done: false }; if (!resumed) { c.p = 0; c.spot = null; c.left = b.time ?? b.soft ?? null; } b.start?.(v); if (b.night) q.setDay(0.77);
    for (const g of b.goal) {
      const at = g.at === 'here' || g.at === 'home' ? null : g.at; if (g.k === 'meet') run.who = body(g.who, at, g); if (g.k === 'bring' && g.who) run.who = body(g.who);
      if (at && at.n !== 'the fire' && !['hold', 'meet'].includes(g.k)) { run.props.push(['fire', at.x, at.z, 0]); for (const a of g.k === 'kill' ? [0.6, 2.6, 4.4] : [1.2]) run.props.push(['tent', at.x + Math.sin(a) * 5.5, at.z + Math.cos(a) * 5.5, a + 3.14]); } if (at && g.k === 'meet') run.props.push(['fire', at.x + 1.8, at.z + 1.2, 0]);
      if (g.k === 'search') { if (!c.spot) c.spot = q.near(at, 9, 23); if (g.amb) place(force(g.amb), at.x, at.z, 7, 1); const m = /Find (.+)$/.exec(g.label), p = m && S.folk.find(x => x.n === m[1]); if (p) run.who = body(p.id, c.spot); }
      if (g.k === 'kill') { place(force(g.m, g.f, 0, g.boss), at.x, at.z, 8, 1); if (g.boss) lord(g.boss, at.x, at.z, 1); }
      if (g.k === 'raid') { q.sound('horn'); b.open ? q.openGates() : q.shutGates(); run.waves = g.waves.map((m, i) => ({ m, last: i === g.waves.length - 1 })); run.f = g.f; run.big = g.big; run.lord = g.boss; run.next = 0; run.said = 0; }
      if (g.k === 'escort') { const p = g.at === 'home' ? null : c.spot || at; const u = run.who = body(g.who, null, { ward: 1 }); if (resumed && u) { u.x = q.hero().x + 1.5; u.z = q.hero().z + 1.5; } u.follow = 1; u.max = u.hp = 150; if (g.amb && u) { const a = q.near({ x: u.x * 0.6, z: u.z * 0.6 }, 2, 12); place(force(g.amb), a.x, a.z, 4, 1); } }
      if (g.k === 'land') c.gen = resumed ? c.gen : L(g.id).gen;
    }
    if (resumed && b.goal.some(g => g.k === 'raid')) { c.tries++; S.ease = Math.max(0.5, S.ease - 0.07); }
  }
  function wave() {
    const w = run.waves.shift(), p = q.edge(), c = force(w.m, run.f, run.big && !run.said ? 0 : run.big, run.lord); place(c, p.x, p.z, 5, 0); if (w.last && run.lord) lord(run.lord, p.x, p.z, 0); q.sound('horn'); q.say(`${run.said ? 'More of them' : run.f ? `${landOf(run.f).adj} soldiers` : 'Raiders'} from the ${p.n}${w.last && run.lord ? `. ${f(run.lord).n} is with them` : ''}`); run.said = 1; run.next = 48;
  }
  /** Is this part of the scene finished? Returns [have, need]. */
  function check(g) {
    const c = S.cur, H = q.heroes(), near = (p, r) => H.some(h => dist(h, p) < r);
    if (g.k === 'meet') return [run.met ? 1 : 0, 1]; if (g.k === 'search') return [run.found ? 1 : 0, 1];
    if (g.k === 'kill' || g.k === 'raid') return run.yield ? [1, 1] : [run.dead, Math.max(1, run.total) + (run.waves.length ? 1 : 0)];
    if (g.k === 'bring') { const p = g.who ? run.who : g.at, ok = Object.entries(g.res).every(([r, n]) => q.res(r) >= n); return [ok && p && near(p, 6) ? 1 : 0, 1]; }
    if (g.k === 'escort') { const u = run.who, to = g.to || { x: 0, z: 12 }; return [u && !u.dead && dist(u, to) < (g.to ? 6 : 13) ? 1 : 0, 1]; }
    if (g.k === 'have') return [q.count(g.kind, g.lvl), g.n]; if (g.k === 'army') return [q.troops(), g.n]; if (g.k === 'work') return [q.builders(), g.n]; if (g.k === 'hold') return [Math.floor(c.p), g.t];
    if (g.k === 'land') { const s = L(g.id); return [s.st !== 'free' || s.rel >= 25 || s.gen !== c.gen ? 1 : 0, 1]; } return [1, 1];
  }
  // ---------- Every moment ----------
  function tick(dt) {
    if (!q.over() || busyTalk || !q.playing()) return; S.on = 1; if (S.cur && !run) return begin(true); if (q.abroad()) return;
    if (!S.cur) { S.wait -= dt; if (S.wait <= 0 && q.calm()) try { open(); } catch (e) { console.error(e); S.cur = null; busyTalk = false; S.wait = 20; } return; }
    const b = beat(), c = S.cur; if (run.done) return; run.t += dt;
    if (run.waves.length) { run.next -= dt; if (run.next <= 0 || (run.said && run.total - run.dead <= 2 && run.next > 5 && (run.next = 5))) if (run.next <= 0) wave(); }
    // Anyone stranded on the way in is brought round by another road
    if (run.said && (run.look = (run.look || 0) - dt) <= 0) { run.look = 12; for (const u of q.units()) if (u.saga && !u.dead && !u.home && !u.calm) { const far = Math.hypot(u.x, u.z) > 34; if (far && u.was && dist(u, u.was) < 3) { if (++u.idle > 2) { const p = q.edge(); u.x = p.x + rand(-4, 4); u.z = p.z + rand(-4, 4); u.nav = u.target = null; u.idle = 0; } } else u.idle = 0; u.was = { x: u.x, z: u.z }; } }
    // The last few of a beaten raid lose heart, so no fight can drag on for ever
    if (run.said && !run.waves.length && !run.boss && run.total - run.dead <= 3) { run.quiet = (run.quiet || 0) + dt; if (run.dead !== run.was) { run.was = run.dead; run.quiet = 0; } if (run.quiet > 45) { for (const u of q.units()) if (u.saga && !u.dead) { u.hp = 0; u.dead = 0.001; run.dead++; } q.say('The last of them lose heart and run'); } }
    for (const g of b.goal) { const H = q.heroes(); if (g.k === 'hold' && H.some(h => dist(h, g.at) < 11)) c.p += dt; if (g.k === 'search' && !run.found && H.some(h => dist(h, c.spot) < 3.4)) { run.found = 1; q.sound('done'); } if (g.k === 'escort' && (!run.who || run.who.dead)) return fail(); }
    if (c.left !== null) { c.left -= dt; if (c.left <= 0) { if (b.soft) return end(); return fail(); } } if (b.goal.every(g => { const [x, y] = check(g); return x >= y; })) end();
  }
  function clearScene() { for (const u of [...q.units()]) if (u.saga || (u.sg && !u.fid) || u.follow) q.drop(u); run = null; bossId = 0; }
  function end() {
    const b = beat(); run.done = true; for (const g of b.goal) if (g.k === 'bring') q.cost(g.res); q.sound('done'); const boss = run.boss;
    say(b.end || [], () => { const keep = run?.who?.fid; clearScene(); S.cur.b++; const more = beats()[S.cur.b]; if (keep && more && !more.goal.some(g => g.k === 'escort')) settle(); if (b.night && !more?.night) q.setDay(0.27); more ? begin() : finish(); });
  }
  function fail() { const v = S.cur.v; run.done = true; let r = ['It did not end well', []]; try { r = T().lose(v, E); } catch (e) { console.error(e); } S.ease = Math.max(0.5, S.ease - 0.1); q.sound('horn'); say(r[1], () => { clearScene(); note(r[0]); wrap(); }); }
  const note = t => { S.mem.push({ y: S.year, t: clean(t) }); S.mem = S.mem.slice(-60); q.say(t); };
  function finish() { let t = ''; try { t = T().close(S.cur.v, E); } catch (e) { console.error(e); } S.ease = Math.min(1.3, S.ease + 0.03); if (t) note(t); wrap(); }
  function wrap() {
    const t = S.cur.t; S.done[t] = 1; S.last = S.last.concat(t).slice(-6); S.cur = null; run = null; S.n++; S.wait = rand(60, 110); for (const x of S.folk) if (x.k === 'new') x.k = 'away';
    if (S.folk.length > 34) { const junk = S.folk.filter(x => x.k === 'away' && Math.abs(x.g) < 20 || x.k === 'dead' && (!x.t.includes('killed') || x.t.includes('avenged'))); for (const x of junk.slice(0, S.folk.length - 34)) S.folk.splice(S.folk.indexOf(x), 1); const rest = [...S.folk].sort((x, y) => (x.k === 'here') - (y.k === 'here') || Math.abs(x.g) - Math.abs(y.g) || x.d - y.d); for (const x of rest.slice(0, Math.max(0, S.folk.length - 34))) S.folk.splice(S.folk.indexOf(x), 1); }
    settle(); if (t === 'reckoning') return turnYear(); q.save();
  }
  /** A year goes by. What you did in it is read back to you. */
  function turnYear() {
    const y = S.year++, l = S.mem.filter(m => m.y === y).slice(-4), fr = E.friends().length, fo = S.folk.filter(x => x.k !== 'dead' && x.g < -15).length; busyTalk = true;
    q.card(`<h2>${yearName(y)[0].toUpperCase() + yearName(y).slice(1)} ends</h2>${l.map(m => `<p style="font-size:21px">${m.t}.</p>`).join('')}<p style="font-size:21px">${fr ? `${words(fr)[0].toUpperCase() + words(fr).slice(1)} ${fr === 1 ? 'person' : 'people'} would come if you called.` : 'Nobody would come if you called.'} ${fo ? `${words(fo)[0].toUpperCase() + words(fo).slice(1)} ${fo === 1 ? 'is' : 'are'} still out there, remembering it differently.` : 'Nobody out there holds a grudge. It can’t last.'}</p>`, () => { busyTalk = false; q.save(); });
  }

  // ---------- What the player sees ----------
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function goal() {
    if (view) return { title: view.title, hint: view.hint, obj: view.obj.map(([label, a, b]) => ({ label, get: () => [a, b] })), at: () => view.at && { x: view.at[0], z: view.at[1] } }; const foe = !S.cur && q.threat(); if (foe) return { title: 'Raiders in the valley', hint: 'The next chapter can wait until they are dealt with.', obj: [], at: () => foe }; if (!S.cur || !run) return { title: S.n ? 'A quiet spell' : 'What comes after', hint: `${QUIET[S.n % QUIET.length]} Speak with Maren if you want the next chapter now. J opens your chronicle.`, obj: [], at: () => null };
    const b = run.beat, c = S.cur, H = q.heroes()[0]; let hint = b.hint;
    const s = b.goal.find(g => g.k === 'search'); if (s && !run.found) { const d = Math.min(...q.heroes().map(h => dist(h, c.spot))); if (dist(H, s.at) < 45) hint = `${b.hint} ${d < 7 ? 'Very close now.' : d < 13 ? 'You’re getting warm.' : d < 22 ? 'Something is near.' : 'Nothing here. Keep looking.'}`; } if (s || b.goal.some(g => g.at?.w)) { const p = b.goal.find(g => g.at?.w)?.at; if (p) hint += ` It lies to the ${p.w}.`; } if (c.left !== null) hint += ` ${b.soft ? 'They come in' : 'Time left:'} ${clock(Math.max(0, c.left))}.`;
    return { title: b.title, hint, obj: b.goal.map(g => ({ label: g.k === 'meet' ? `Speak with ${nameFor(g)}` : g.k === 'bring' ? `${g.label}: ${Object.entries(g.res).map(([r, n]) => `${Math.min(Math.floor(q.res(r)), n)} of ${n} ${r}`).join(', ')}` : g.label, get: () => check(g) })), at: () => where(b.goal.find(g => { const [x, y] = check(g); return x < y; })) };
  }
  const nameFor = g => ({ maren: 'Maren', osric: 'Osric', tamsin: 'Tamsin', refugee: 'Ysolde', envoy: `the ${landOf(g.land)?.adj} envoy` })[g.who] || f(g.who).n;
  function where(g) {
    if (!g) return null; if (g.k === 'meet' || (g.k === 'bring' && g.who)) return run.who; if (g.k === 'search') return dist(q.hero(), S.cur.spot) < 8 ? S.cur.spot : g.at; if (g.k === 'escort') return g.to || { x: 0, z: 12 }; if (g.k === 'kill' || g.k === 'raid') { const h = q.hero(), l = q.units().filter(u => u.saga && !u.dead && !u.calm).sort((a, b) => dist(a, h) - dist(b, h))[0]; return l || g.at; } return g.k === 'bring' || g.k === 'hold' ? g.at : g.k === 'land' ? null : { x: 0, z: 0 };
  }
  return {
    E, TALES, tick, goal, get S() { return S; }, get run() { return run; }, get active() { return view ? !!view.on : q.over(); }, get idle() { return view ? !!view.idle : !S.cur; },
    load(d) { S = d ? mendSaga(d) : newSaga(); view = null; run = null; busyTalk = false; bossId = 0; if (S.cur) try { if (!beats()[S.cur.b]) S.cur = null; } catch (e) { S.cur = null; } }, settle, open, data: () => S, get talking() { return busyTalk; }, fighting: () => !!run?.beat.goal.some(g => g.k === 'raid' || g.k === 'kill'),
    flag(k) { if (!S.cur) return; S.cur.v.c = k; try { T().pick?.(k, S.cur.v, E); } catch (e) { console.error(e); } }, letGo() { if (S.cur && run && !run.done) fail(); },
    kill(u) { if (u.saga && run) run.dead++; }, beaten(u) { if (!run || run.boss !== u || run.yield) return false; u.calm = true; u.target = null; for (const x of q.units()) if (x.saga && x !== u && !x.dead) { x.hp = 0; x.dead = 0.001; } run.waves = []; run.yield = 1; return true; },
    /** Does this person have something to say to move the story on? */
    /** Which person of the tale a unit is, on either computer. */
    idOf: u => view ? view.names.find(k => k[0] === u.id)?.[2] || 0 : u.fid || 0,
    wants(u) { if (!u) return false; if (view) return view.who === u.id || (view.idle && view.on && u.kind === 'maren'); return run && !run.done ? run.who === u && beat().goal.some(g => g.k === 'meet') && !run.met : !S.cur && u.kind === 'maren' && q.over(); },
    meet(u) { if (!S.cur) { if (u.kind === 'maren') S.wait = 0; } else if (run?.who === u) run.met = true; },
    follow(u, dt) { const h = q.heroes().sort((a, b) => dist(a, u) - dist(b, u))[0]; if (h && dist(u, h) > 2.6 && dist(u, h) < 40) q.go(u, h.x, h.z, dt, 2.2, dist(u, h) > 7 ? 1.5 : 1.05); },
    chat(u) { const l = view ? view.folk : S.folk, x = l.find(k => k.id === (view ? view.names.find(k => k[0] === u.id)?.[2] : u.fid)); if (!x) return null; const t = [...x.t].reverse().filter(k => CHAT[k]), a = x.g < -14 ? COOL : [...(t[0] ? CHAT[t[0]] : []), ...PLAIN.slice(x.id % 4, x.id % 4 + 2)]; return [['soul', a[chat++ % a.length], { n: x.n, r: `${x.r[0].toUpperCase() + x.r.slice(1)}. ${moodOf(x.g)}`, v: x.v }]]; },
    nameOf: u => view ? view.names.find(k => k[0] === u.id)?.[1] : u.nm, boss() { const id = view ? view.boss : bossId; return id ? q.units().find(u => u.id === id && !u.dead && !u.calm) : null; }, props: () => view ? view.props : run ? run.props : [],
    book() { const s = view || S; return { n: s.n, year: s.year, mem: s.mem.slice(-6).reverse(), folk: s.folk.filter(x => x.k !== 'new' && x.k !== 'dead').sort((a, b) => Math.abs(b.g) - Math.abs(a.g)).slice(0, 7), dead: s.folk.filter(x => x.k === 'dead').length, busy: view ? !view.idle : !!S.cur }; },
    /** What the friend needs to see. */
    row() { if (!q.over()) return null; const g = goal(), p = g.at?.(); return { on: 1, title: g.title, hint: g.hint, obj: g.obj.map(o => [o.label, ...o.get()]), at: p && [Math.round(p.x), Math.round(p.z)], who: run && !run.done && !run.met && beat().goal.some(k => k.k === 'meet') ? run.who?.id || 0 : 0, idle: S.cur ? 0 : 1, boss: bossId, names: q.units().filter(u => u.nm).map(u => [u.id, u.nm, u.fid || 0]), props: run ? run.props : [], n: S.n, year: S.year, mem: S.mem.slice(-6), folk: S.folk.filter(x => x.k !== 'new').slice(-34).map(x => ({ id: x.id, n: x.n, r: x.r, v: x.v, f: x.f, g: Math.round(x.g), k: x.k, t: x.t })) }; },
    see(d) {
      if (!d || typeof d !== 'object') { view = null; return; } const n = (x, o = 0) => Number.isFinite(x) ? x : o, a = x => Array.isArray(x) ? x : [], m = mendSaga({ n: d.n, year: d.year, mem: d.mem, folk: d.folk });
      view = { on: 1, title: clean(d.title, 80), hint: clean(d.hint, 400), obj: a(d.obj).slice(0, 5).map(o => [clean(o?.[0], 120), n(o?.[1]), n(o?.[2], 1)]), at: Array.isArray(d.at) && d.at.length === 2 && d.at.every(Number.isFinite) ? d.at : null, who: n(d.who), idle: !!d.idle, boss: n(d.boss), names: a(d.names).slice(0, 60).map(x => [n(x?.[0]), clean(x?.[1], 40), n(x?.[2])]), props: a(d.props).slice(0, 12).filter(p => ['fire', 'tent'].includes(p?.[0]) && p.slice(1, 4).every(Number.isFinite)), n: m.n, year: m.year, mem: m.mem, folk: m.folk };
    }, blind() { view = null; },
  };
}
