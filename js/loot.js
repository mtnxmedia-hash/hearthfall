// Loot: arms, armour, rings and potions worth finding, what each player carries, and the bag you open to look at it.
// Everything above "The bag on screen" is plain data and sums, so it runs without a browser.

export const ERAS = ['Flint', 'Bronze', 'Iron', 'Steel', 'Crown', 'Powder'], RARE = ['Plain', 'Good', 'Fine', 'Rare', 'Storied'], RCOL = ['#efe7d6', '#9fd08a', '#8fc0f2', '#d7a6f0', '#ffcf6b'];
/** What a plain weapon of each era is worth, and a plain piece of armour. */
export const HIT = [15, 19, 24, 29, 34, 39], GUARD = [0.55, 0.8, 1, 1.2, 1.4, 1.5], RMUL = [1, 1.07, 1.15, 1.24, 1.34];
/** slot, first and last era, names by era, and how it handles. mul: strength. cd: slower than a sword. far: extra reach. arc: how wide it sweeps. */
export const BASE = {
  sword: { slot: 'melee', a: 0, z: 5, mul: 1, cd: 1, far: 0, arc: 1, n: ['Toothed blade', 'Bronze sword', 'Iron sword', 'Long sword', 'Knight’s sword', 'Sabre'], w: 'sword', tip: 'Quick and even' },
  axe: { slot: 'melee', a: 0, z: 5, mul: 1.16, cd: 1.14, far: 0, arc: 0.9, n: ['Flint axe', 'Bronze axe', 'Iron axe', 'War axe', 'Gilded axe', 'Boarding axe'], w: 'axe', tip: 'Slower, and it bites deeper' },
  mace: { slot: 'melee', a: 0, z: 5, mul: 1.1, cd: 1.12, far: -0.1, arc: 0.85, stun: 0.12, n: ['Stone maul', 'Bronze mace', 'Spiked mace', 'Flanged mace', 'Marshal’s mace', 'Blued mace'], w: 'mace', tip: 'Knocks enemies off balance' },
  spear: { slot: 'melee', a: 0, z: 5, mul: 0.94, cd: 1.02, far: 0.9, arc: 0.55, n: ['Flint spear', 'Bronze spear', 'Iron spear', 'Winged spear', 'Banner spear', 'Half pike'], w: 'spear', tip: 'Reaches far, but only straight ahead' },
  great: { slot: 'melee', a: 2, z: 5, mul: 1.5, cd: 1.42, far: 0.4, arc: 1.15, two: 1, n: ['', '', 'Great sword', 'Tall sword', 'King’s great sword', 'Executioner’s sword'], w: 'great', tip: 'Both hands, so no shield' },
  bow: { slot: 'bow', a: 1, z: 5, mul: 1, cd: 1, n: ['', 'Hunting bow', 'Yew bow', 'Horn bow', 'Royal bow', 'Royal bow'], w: 'bow', tip: 'Hold to draw' },
  xbow: { slot: 'bow', a: 3, z: 5, mul: 1.45, cd: 1.9, n: ['', '', '', 'Crossbow', 'Gilt crossbow', 'Gilt crossbow'], w: 'xbow', tip: 'Slow to draw, hits very hard' },
  gun: { slot: 'gun', a: 5, z: 5, mul: 1.1, cd: 1, n: ['', '', '', '', '', 'Fine musket'], w: 'gun', tip: 'Needs a foundry at home for powder' },
  shield: { slot: 'shield', a: 0, z: 5, pr: 9, n: ['Hide shield', 'Round shield', 'Painted shield', 'Steel shield', 'King’s shield', 'Blued buckler'], w: 'shield', tip: 'Block with the right mouse button' },
  helm: { slot: 'head', a: 0, z: 5, pr: 8, n: ['Bone cap', 'Bronze cap', 'Iron helm', 'Steel helm', 'Plumed helm', 'Lobster helm'], tip: '' },
  coat: { slot: 'body', a: 0, z: 5, pr: 17, n: ['Bear hide coat', 'Bronze scales', 'Mail shirt', 'Plate coat', 'King’s plate', 'Buff coat and plate'], tip: '' },
  ring: { slot: 'ring', a: 0, z: 5, n: ['Bone ring', 'Bronze ring', 'Iron ring', 'Silver ring', 'Gold ring', 'Gold ring'], w: 'ring', tip: '' },
};
export const SLOTS = ['melee', 'bow', 'gun', 'shield', 'head', 'body', 'ring', 'ring2'], SLOTN = { melee: 'Hand', bow: 'Bow', gun: 'Gun', shield: 'Shield', head: 'Head', body: 'Body', ring: 'Ring', ring2: 'Other ring' };
/** Small bonuses: least, most, which pieces can have them, and how they read. */
export const MODS = {
  dmg: [0.04, 0.16, 'melee bow gun', v => `${pc(v)} harder hits`], fast: [0.04, 0.12, 'melee bow gun', v => `${pc(v)} quicker`], fire: [3, 10, 'melee bow', v => `Burns for ${Math.round(v)}`], leech: [0.02, 0.06, 'melee', v => `${pc(v)} of each hit heals you`], stun: [0.06, 0.2, 'melee gun', v => `${pc(v)} chance to stagger`],
  life: [5, 20, 'shield head body ring', v => `${Math.round(v)} more health`], guard: [2, 9, 'shield head body ring', v => `${Math.round(v)} more protection`], pace: [0.02, 0.06, 'body ring head', v => `${pc(v)} faster on foot`], breath: [0.06, 0.2, 'shield head body ring', v => `${pc(v)} less tiring`], luck: [0.05, 0.15, 'ring head', v => `${pc(v)} more luck with finds`],
};
const pc = v => `${Math.round(v * 100)}%`;
export const POTIONS = {
  heal: { n: 'Red draught', t: 'Mends 60 health at once', c: 'red' }, breath: { n: 'Green draught', t: 'No tiredness for a minute', c: 'green', s: 60 }, swift: { n: 'Blue draught', t: 'Faster on foot for a minute', c: 'blue', s: 60 }, might: { n: 'Amber draught', t: 'A quarter harder hits for a minute', c: 'gold', s: 60 }, stone: { n: 'Grey draught', t: 'Skin like bark for a minute: 40 more protection', c: 'green', s: 60 },
};
/** Pieces with a past. b: base, e: era, m: bonuses, t: the line people tell about it. */
export const NAMED = [
  { n: 'Thunder’s Tooth', b: 'spear', e: 0, m: { dmg: 0.15, stun: 0.12 }, t: 'Split from a stone the lightning struck. The one who made it never raised their voice again.' },
  { n: 'Old Mother’s Jaw', b: 'mace', e: 0, m: { dmg: 0.12, life: 15 }, t: 'She cracked marrow with it for forty winters, and one bear.' },
  { n: 'The Long Night Hide', b: 'coat', e: 0, m: { guard: 9, life: 15 }, t: 'Eleven people slept under it in the worst winter. All eleven woke.' },
  { n: 'First Fire', b: 'axe', e: 0, m: { fire: 10, dmg: 0.08 }, t: 'Its edge still smells of the tree that taught them to burn.' },
  { n: 'Dawnsplitter', b: 'sword', e: 1, m: { fast: 0.1, dmg: 0.1 }, t: 'The first sword in the valley. Nobody knew what to call it, so they named it after the hour.' },
  { n: 'Heron', b: 'spear', e: 1, m: { fast: 0.12, breath: 0.1 }, t: 'It stood in the river a hundred years, waiting for someone patient.' },
  { n: 'The Drowned Bell', b: 'mace', e: 1, m: { stun: 0.2 }, t: 'Cast from a bell that rang under water. Those it strikes still hear it.' },
  { n: 'Sunwheel', b: 'shield', e: 1, m: { guard: 9, breath: 0.1 }, t: 'Carried before the harvest. Never once dented by a friend.' },
  { n: 'Widow’s Answer', b: 'sword', e: 2, m: { leech: 0.06, dmg: 0.1 }, t: 'Three brothers came to take the farm. She only needed the one sword.' },
  { n: 'Barrowkeeper', b: 'great', e: 2, m: { dmg: 0.16, guard: 6 }, t: 'Buried with a king, and dug up by one.' },
  { n: 'Quiet Yew', b: 'bow', e: 2, m: { dmg: 0.14, fast: 0.06 }, t: 'Cut from the tree over the oldest grave. It makes no sound at all.' },
  { n: 'The Ninth Gate', b: 'shield', e: 2, m: { guard: 9, life: 12 }, t: 'Eight gates fell in one day. This is what was left of the ninth.' },
  { n: 'Frostmark', b: 'axe', e: 3, m: { stun: 0.16, dmg: 0.12 }, t: 'Quenched in snow on a mountain that is not on any map.' },
  { n: 'Maren’s Oath', b: 'sword', e: 3, m: { leech: 0.05, life: 15 }, t: 'She swore on it once and never said what. The blade has kept the secret.' },
  { n: 'Tollman’s Reach', b: 'spear', e: 3, m: { dmg: 0.14, stun: 0.1 }, t: 'Its owner held a bridge alone and charged both armies to cross.' },
  { n: 'The Patient Horn', b: 'xbow', e: 3, m: { dmg: 0.14, fast: 0.12 }, t: 'Made by a clockmaker who hated noise.' },
  { n: 'Candle of the North', b: 'sword', e: 4, m: { fire: 10, dmg: 0.12 }, t: 'It lit the queen’s way home, and then lit the bridge behind her.' },
  { n: 'Kingsbreak', b: 'mace', e: 4, m: { stun: 0.2, dmg: 0.1 }, t: 'Four crowns bent by it. The fourth was his own.' },
  { n: 'The Empty Chair', b: 'coat', e: 4, m: { guard: 9, life: 20 }, t: 'Worn by a king who would not sit while his people stood.' },
  { n: 'Lark Rising', b: 'bow', e: 4, m: { fast: 0.12, dmg: 0.14 }, t: 'Shot once at dawn over the valley. Some say the arrow has not landed.' },
  { n: 'Grandfather Clock', b: 'gun', e: 5, m: { dmg: 0.16, fast: 0.1 }, t: 'Always on time. The gunsmith went blind finishing the lock.' },
  { n: 'Red Letter', b: 'sword', e: 5, m: { fast: 0.12, leech: 0.05 }, t: 'It ended nine duels and one long correspondence.' },
  { n: 'Saint Barrel', b: 'gun', e: 5, m: { dmg: 0.12, stun: 0.2 }, t: 'Blessed by a priest who first made sure it was empty.' },
  { n: 'The Last Plume', b: 'helm', e: 5, m: { guard: 8, luck: 0.15 }, t: 'Of the hundred who rode out with one, only this came back clean.' },
  { n: 'Wolf’s Promise', b: 'ring', e: 0, m: { pace: 0.06, life: 12 }, t: 'Cut from the pup that chose to stay.' },
  { n: 'Tide Ring', b: 'ring', e: 2, m: { breath: 0.2, luck: 0.1 }, t: 'Thrown in the sea twice. It came home both times.' },
  { n: 'Ember Seal', b: 'ring', e: 4, m: { life: 20, guard: 7 }, t: 'Pressed into the wax of every peace this valley ever signed.' },
];
export const CAP = 32, MAXPO = 9;
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

/** Rolls one piece. rng gives 0..1, era is the age of the world, luck lifts the odds of something rare. */
export function roll(rng, era, luck = 0, o = {}) {
  era = clamp(era | 0, 0, 5); let e = era; if (!o.boss && rng() < 0.25) e = Math.max(0, era - 1); const q = rng() * (1 - clamp(luck, 0, 0.8)); let r = o.r ?? (q < 0.012 ? 4 : q < 0.07 ? 3 : q < 0.24 ? 2 : q < 0.58 ? 1 : 0); if (o.least) r = Math.max(r, o.least);
  if (r === 4) { const L = NAMED.map((n, i) => i).filter(i => NAMED[i].e === era && (!o.slot || BASE[NAMED[i].b].slot === o.slot)); if (L.length) { const u = L[(rng() * L.length) | 0], n = NAMED[u]; return { b: n.b, e: n.e, r: 4, u, m: { ...n.m } }; } r = 3; }
  const W = { sword: 5, axe: 4, mace: 3.5, spear: 4, great: 2.5, bow: 3.5, xbow: 2, gun: 3, shield: 4, helm: 4, coat: 4, ring: 3.5 }, L = Object.keys(BASE).filter(k => e >= BASE[k].a && e <= BASE[k].z && (!o.slot || BASE[k].slot === o.slot)); if (!L.length) return roll(rng, era, luck, { ...o, slot: undefined });
  let t = rng() * L.reduce((s, k) => s + W[k], 0), b = L[L.length - 1]; for (const k of L) if ((t -= W[k]) < 0) { b = k; break; }
  if (b === 'ring' && r === 0) r = 1; const m = {}, pool = Object.keys(MODS).filter(k => MODS[k][2].split(' ').includes(BASE[b].slot)); for (let i = 0; i < Math.min(r, 3) && pool.length; i++) { const k = pool.splice((rng() * pool.length) | 0, 1)[0], [lo, hi] = MODS[k], v = lo + (hi - lo) * rng() * (0.55 + r * 0.15); m[k] = hi > 1 ? Math.round(v) : Math.round(v * 100) / 100; }
  return { b, e, r, u: -1, m };
}
/** What a chest, a boss or a fallen enemy gives: {it: pieces, po: potions, res: goods for the town}. grade 1 to 3. */
export function spoils(rng, era, grade, kind, luck = 0) {
  const it = [], po = {}, res = {}, g = clamp(grade | 0, 1, 3), l = luck + (g - 1) * 0.16, pot = () => { const K = ['heal', 'heal', 'heal', 'breath', 'swift', 'might', 'stone'], k = K[(rng() * K.length) | 0]; po[k] = (po[k] || 0) + 1; };
  if (kind === 'boss') { it.push(roll(rng, era, l + 0.35, { boss: 1, least: 2, r: rng() < 0.2 + g * 0.12 ? 4 : undefined }), roll(rng, era, l + 0.2, { boss: 1, least: 1 })); if (g > 2) it.push(roll(rng, era, l, { boss: 1, least: 1 })); pot(); pot(); }
  else if (kind === 'chest') { it.push(roll(rng, era, l)); if (rng() < 0.25 + g * 0.1) it.push(roll(rng, era, l)); if (rng() < 0.7) pot(); }
  else if (kind === 'big') { it.push(roll(rng, era, l + 0.12, { least: 1 }), roll(rng, era, l)); pot(); }
  else { if (rng() < 0.1 + g * 0.03 + luck * 0.3) it.push(roll(rng, era, l - 0.1)); if (rng() < 0.16) pot(); }
  if (kind !== 'foe') { const k = (kind === 'boss' ? 3 : kind === 'big' ? 1.6 : 1) * (0.7 + g * 0.35); if (era < 2) { res.food = Math.round(18 * k); res.hide = Math.round(4 * k); } else { res.gold = Math.round((6 + era * 3) * k); if (era > 2) res.iron = Math.round(2.5 * k * (era - 1)); } }
  return { it, po, res };
}
/** A piece read from a save or the network. Anything odd gives null, anything too strong is brought back to its limit. */
export function mendItem(q) {
  if (!q || typeof q !== 'object' || Array.isArray(q) || !own(BASE, q.b)) return null; const B = BASE[q.b]; if (!int(q.e, B.a, B.z) || !int(q.r, 0, 4)) return null; let u = -1, m = {};
  if (q.r === 4) { if (!int(q.u, 0, NAMED.length - 1) || NAMED[q.u].b !== q.b || NAMED[q.u].e !== q.e) return null; u = q.u; m = { ...NAMED[u].m }; }
  else if (q.m && typeof q.m === 'object') for (const k of Object.keys(MODS)) if (Object.keys(m).length < 3 && own(q.m, k) && Number.isFinite(q.m[k]) && MODS[k][2].split(' ').includes(B.slot)) m[k] = clamp(q.m[k], 0, MODS[k][1]);
  return { id: int(q.id, 1, 1e9) ? q.id : 0, b: q.b, e: q.e, r: q.r, u, m };
}
export const emptyBag = () => ({ it: [], eq: {}, po: { heal: 1 }, n: 1 });
/** Which slots a piece can sit in. */
const fitsIn = (it, s) => s === 'ring2' ? BASE[it.b].slot === 'ring' : BASE[it.b].slot === s;
export function mendBag(d) {
  const I = emptyBag(); if (!d || typeof d !== 'object') return I; I.po = {}; const ids = new Set(); I.n = int(d.n, 1, 1e9) ? d.n : 1;
  for (const q of Array.isArray(d.it) ? d.it.slice(0, CAP) : []) { const it = mendItem(q); if (!it) continue; if (!it.id || ids.has(it.id)) it.id = 0; else ids.add(it.id); I.it.push(it); } for (const it of I.it) { if (it.id) I.n = Math.max(I.n, it.id + 1); } for (const it of I.it) if (!it.id) it.id = I.n++;
  const used = new Set(); if (d.eq && typeof d.eq === 'object') for (const s of SLOTS) { const it = I.it.find(i => i.id === d.eq[s]); if (it && fitsIn(it, s) && !used.has(it.id)) { I.eq[s] = it.id; used.add(it.id); } } tidyHands(I);
  if (d.po && typeof d.po === 'object') for (const k of Object.keys(POTIONS)) if (int(d.po[k], 1, 99)) I.po[k] = Math.min(MAXPO, d.po[k]); return I;
}
const get = (I, s) => I.it.find(i => i.id === I.eq[s]) || null; export { get as worn };
function tidyHands(I, last) { const w = get(I, 'melee'); if (w && BASE[w.b].two && I.eq.shield) delete I.eq[last === 'shield' ? 'melee' : 'shield']; }
/** Changes a bag. Returns what was dropped or given, true when it worked, or a short reason why not. */
export const bagDo = {
  add(I, it) { const q = mendItem(it); if (!q) return 'That is broken'; if (I.it.length >= CAP) return 'Your bag is full'; q.id = I.n++; I.it.push(q); return true; },
  pour(I, k, n = 1) { if (!own(POTIONS, k)) return 'Nothing there'; const was = I.po[k] || 0; I.po[k] = Math.min(MAXPO, was + n); return I.po[k] > was ? true : 'You carry enough of those'; },
  wear(I, id) { const it = I.it.find(i => i.id === id); if (!it) return 'You don’t have that'; const on = SLOTS.find(s => I.eq[s] === id); if (on) { delete I.eq[on]; return true; } let s = BASE[it.b].slot; if (s === 'ring' && I.eq.ring && !I.eq.ring2) s = 'ring2'; I.eq[s] = id; tidyHands(I, s); return true; },
  take(I, id) { const i = I.it.findIndex(q => q.id === id); if (i < 0) return null; for (const s of SLOTS) if (I.eq[s] === id) delete I.eq[s]; return I.it.splice(i, 1)[0]; },
  drink(I, k) { if (!own(POTIONS, k) || !(I.po[k] > 0)) return 'You have none left'; if (--I.po[k] <= 0) delete I.po[k]; return true; },
};
export const nameOf = it => it.u >= 0 ? NAMED[it.u].n : `${it.r ? RARE[it.r] + ' ' : ''}${it.r ? BASE[it.b].n[it.e].replace(/^[A-Z](?=[a-z ])/, c => /^(Knight|Marshal|King|Executioner)/.test(BASE[it.b].n[it.e]) ? c : c.toLowerCase()) : BASE[it.b].n[it.e]}`;
export const hitOf = it => HIT[it.e] * (BASE[it.b].mul || 0) * RMUL[it.r] * (1 + (it.m.dmg || 0)), guardOf = it => (BASE[it.b].pr || 0) * GUARD[it.e] * RMUL[it.r] + (it.m.guard || 0);
/** Everything worn, added up. era is the age of the world, buff the draughts still working. All limits live here. */
export function sums(I, era, buff = {}) {
  const S = { melee: 1, bow: 1, gun: 1, cd: 1, draw: 1, load: 1, far: 0, arc: 1, two: 0, stun: 0, fire: 0, bfire: 0, leech: 0, pr: 0, life: 0, pace: 1, breath: 1, luck: 0, shield: 0 }, base = HIT[clamp(era | 0, 0, 5)]; let slow = 0;
  for (const s of SLOTS) { const it = get(I, s); if (!it) continue; const B = BASE[it.b], m = it.m; S.pr += guardOf(it); S.life += m.life || 0; S.pace += m.pace || 0; S.breath -= m.breath || 0; S.luck += m.luck || 0; if (s === 'body') slow += it.e === 3 || it.e === 4 ? 0.04 : 0.02;
    if (s === 'melee') { S.melee = hitOf(it) / base; S.cd = B.cd * (1 - (m.fast || 0)); S.far = B.far; S.arc = B.arc; S.two = B.two || 0; S.stun = (m.stun || 0) + (B.stun || 0); S.fire = m.fire || 0; S.leech = m.leech || 0; if (B.two) slow += 0.03; } else if (s === 'bow') { S.bow = hitOf(it) / base; S.draw = B.cd * (1 - (m.fast || 0)); S.bfire = m.fire || 0; } else if (s === 'gun') { S.gun = hitOf(it) / base; S.load = 1 - (m.fast || 0); S.gstun = m.stun || 0; } else if (s === 'shield') S.shield = 1; }
  if (buff.might > 0) { S.melee *= 1.25; S.bow *= 1.25; S.gun *= 1.25; } if (buff.stone > 0) S.pr += 40; if (buff.swift > 0) S.pace += 0.15; if (buff.breath > 0) S.breath = 0; S.pace -= slow;
  for (const k of ['melee', 'bow', 'gun']) S[k] = clamp(S[k], 0.5, 2.5); S.cd = clamp(S.cd, 0.75, 1.6); S.draw = clamp(S.draw, 0.75, 2.2); S.load = clamp(S.load, 0.75, 1); S.pr = clamp(S.pr, 0, 150); S.guard = 1 - S.pr / (S.pr + 100); S.life = clamp(Math.round(S.life), 0, 90); S.pace = clamp(S.pace, 0.85, 1.25); S.breath = clamp(S.breath, 0, 1); S.luck = clamp(S.luck, 0, 0.4); S.stun = clamp(S.stun, 0, 0.35); S.leech = clamp(S.leech, 0, 0.06); return S;
}
/** The model for a piece, or null for what is worn on the body. */
export function modelOf(it) { const e = it.e; switch (it.b) { case 'bow': return `w_den_bow${Math.min(3, e - 1)}`; case 'xbow': return `w_den_xbow${e > 3 ? 1 : 0}`; case 'gun': return `w_den_gun${it.r > 2 ? 1 : 0}`; case 'ring': return `b_den_ring${[0, 1, 2, 2, 3, 3][e]}`; case 'helm': case 'coat': return null; default: return `w_den_${BASE[it.b].w}${e}`; } }
/** What wearing it would change, as [words, difference], good ones above zero. */
export function compare(I, it, era) {
  const a = sums(I, era), J = { ...I, eq: { ...I.eq } }; if (SLOTS.some(s => I.eq[s] === it.id)) return []; if (!J.it.includes(it)) J.it = [...J.it, it]; bagDo.wear(J, it.id); const b = sums(J, era), out = [], add = (n, d, k = 1, u = '') => { const v = Math.round(d * k); if (v) out.push([n, v, u]); }, base = HIT[era];
  add('Blade damage', b.melee / 1 - a.melee, base); add('Bow damage', b.bow - a.bow, base); add('Gun damage', b.gun - a.gun, base); add('Speed of blows', 1 / b.cd - 1 / a.cd, 100, '%'); add('Protection', b.pr - a.pr); add('Health', b.life - a.life); add('Pace', b.pace - a.pace, 100, '%'); add('Lighter breath', a.breath - b.breath, 100, '%'); add('Luck', b.luck - a.luck, 100, '%'); return out;
}
/** The clothes that show what someone is wearing, for the friend's body and the picture in the bag. */
export function dressOf(I, L) {
  const b = get(I, 'body'), h = get(I, 'head'), o = { ...L, weapon: undefined, shield: undefined };
  if (b) { const e = b.e; Object.assign(o, [{ tunic: 0x5a4632, cloak: 0x6b4a2e }, { plate: 0xb87f3e }, { mail: 1, plate: undefined }, { plate: 0xaab3ba, mail: 1 }, { plate: 0xd0d6da, mail: 1, cloak: 0x7a2028 }, { tunic: 0xb08a56, plate: 0x8b949c }][e]); if (e === 3 || e === 4) o.full = 1; }
  if (h) { const e = h.e; o.helm = ['hood', 'kettle', 'kettle', 'great', 'great', 'kettle'][e]; if (e === 0) o.style = undefined; } return o;
}
/** A short word for what someone wears, so a look is only built when it changes. */
export const dressKey = I => ['body', 'head'].map(s => { const i = get(I, s); return i ? i.e + 1 : 0; }).join('');

// ---------- The bag on screen ----------
const CSS = `#bag{position:fixed;inset:0;z-index:30;display:grid;place-items:center;pointer-events:none;font-family:"Alegreya Sans",sans-serif;color:#20160e;text-shadow:none}#bag[hidden]{display:none}
#bag .bagbox{pointer-events:auto;width:min(940px,94vw);height:min(590px,88vh);display:grid;grid-template-columns:minmax(0,1fr) 262px;grid-template-rows:auto minmax(0,1fr) auto;gap:0 20px;background:linear-gradient(#f6eedd,#eadfc6);border-radius:6px;box-shadow:0 18px 60px #000a,inset 0 0 0 1px #0002;padding:18px 22px 12px}
#bag header{grid-column:1/3;display:flex;gap:6px;align-items:baseline;border-bottom:1px solid #0003;padding-bottom:8px;margin-bottom:8px}#bag h2{font:600 30px/1 "Grenze Gotisch",serif;margin:0 18px 0 0}#bag header button{all:unset;cursor:pointer;padding:4px 10px;border-radius:4px;font-size:16px;opacity:.75}#bag header button.on{background:#7a2028;color:#fff;opacity:1}#bag header span{margin-left:auto;font-size:15px;opacity:.75;font-variant-numeric:tabular-nums}
#bag .baglist{overflow:auto;scrollbar-width:thin;padding-right:4px}#bag .baglist button{all:unset;box-sizing:border-box;width:100%;display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:8px;align-items:center;padding:6px 10px;border-radius:4px;cursor:pointer;font-size:17px;line-height:1.2}#bag .baglist button.on{background:#20160e;color:#f6eedd}#bag .baglist i{width:10px;height:10px;border-radius:2px;transform:rotate(45deg);box-shadow:0 0 0 1px #0005;justify-self:center}#bag .baglist b{font-weight:500}#bag .baglist small{font-size:14px;opacity:.75;font-variant-numeric:tabular-nums}#bag .baglist .w{font-size:13px;letter-spacing:.02em;opacity:.8;margin-left:8px}
#bag aside{display:flex;flex-direction:column;min-height:0;overflow:auto;scrollbar-width:none}#bag canvas{width:262px;height:196px;border-radius:4px;background:radial-gradient(circle at 50% 40%,#5d5346,#241d17);flex:none}#bag h3{font:600 24px/1.1 "Grenze Gotisch",serif;margin:12px 0 2px}#bag aside p{margin:4px 0;font-size:15.5px;line-height:1.35}#bag aside p.story{font-style:italic}#bag ul{list-style:none;margin:4px 0;padding:0;font-size:15.5px}#bag li{display:flex;justify-content:space-between;padding:1px 0}#bag .up{color:#2f6a2c;font-weight:700}#bag .dn{color:#9c2a1c;font-weight:700}
#bag footer{grid-column:1/3;border-top:1px solid #0003;margin-top:8px;padding-top:9px;display:flex;gap:6px 16px;flex-wrap:wrap;font-size:15px}#bag footer button{all:unset;cursor:pointer}#bag kbd{font:600 13px "Alegreya Sans",sans-serif;background:#20160e;color:#f6eedd;border-radius:3px;padding:1px 6px;margin-right:5px}
@media(max-width:720px){#bag .bagbox{grid-template-columns:1fr;height:92vh;overflow:auto}#bag aside{order:3;overflow:visible}#bag header,#bag footer{grid-column:1}#bag header{flex-wrap:wrap}#bag canvas{display:none}}`;
const TABS = [['All', () => true], ['Arms', i => ['melee', 'bow', 'gun'].includes(BASE[i.b].slot)], ['Armour', i => ['shield', 'head', 'body'].includes(BASE[i.b].slot)], ['Rings', i => i.b === 'ring'], ['Draughts', () => false]];
/** The bag. bag() gives what you carry, era() the age, send(what, id) asks the host, friend() says if they stand close enough to be given something. */
export function bagPanel({ bag, era, buffs, send, friend, picture, sfx = () => { }, onShut = () => { } }) {
  let el = null, open = false, tab = 0, sel = 0, was = '', drawn = ''; const $ = q => el.querySelector(q);
  const rows = () => { const I = bag(), L = tab === 4 ? [] : I.it.filter(TABS[tab][1]).sort((a, b) => worn(I, b) - worn(I, a) || SLOTS.indexOf(BASE[a.b].slot) - SLOTS.indexOf(BASE[b.b].slot) || hitOf(b) + guardOf(b) - hitOf(a) - guardOf(a)); return [...L, ...(tab === 0 || tab === 4 ? Object.keys(POTIONS).filter(k => I.po[k] > 0).map(k => ({ po: k, c: I.po[k] })) : [])]; }, worn = (I, it) => SLOTS.some(s => I.eq[s] === it.id) ? 1 : 0;
  function build() { const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); el = document.createElement('div'); el.id = 'bag'; el.hidden = true; el.innerHTML = '<div class="bagbox panel2" role="dialog" aria-label="Your bag"><header></header><div class="baglist"></div><aside><canvas width="524" height="392"></canvas><div class="bagtext"></div></aside><footer></footer></div>'; document.body.append(el);
    el.addEventListener('mousedown', e => e.stopPropagation()); el.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) { tab = +b.dataset.t; sel = 0; draw(); } else if (b.dataset.i) { const i = +b.dataset.i; if (sel === i) use(); sel = i; draw(); } else if (b.dataset.k) key(b.dataset.k); }); }
  function use() { const r = rows()[sel]; if (!r) return; sfx(); r.po ? send('drink', r.po) : send('wear', r.id); }
  function key(c) { // true when the bag used the key
    if (!open) return false; const n = rows().length, r = rows()[sel]; if (c === 'KeyI' || c === 'Escape' || c === 'KeyP') { shut(); return true; } if (c === 'ArrowDown' || c === 'KeyS') sel = n ? (sel + 1) % n : 0; else if (c === 'ArrowUp' || c === 'KeyW') sel = n ? (sel - 1 + n) % n : 0; else if (c === 'Tab' || c === 'ArrowRight' || c === 'KeyD') { tab = (tab + 1) % TABS.length; sel = 0; } else if (c === 'ArrowLeft' || c === 'KeyA') { tab = (tab + TABS.length - 1) % TABS.length; sel = 0; } else if (c === 'KeyE' || c === 'Enter' || c === 'Space') use(); else if (r && (c === 'KeyR' || c === 'KeyF')) { sfx(); send(c === 'KeyR' ? 'drop' : 'give', r.po || r.id); } else return true; draw(); return true; }
  const line = (n, v, k = '') => `<li><span>${n}</span><span class="${k}">${v}</span></li>`;
  function text(I, r) {
    if (!r) return '<h3>Nothing here yet</h3><p>Look in caves, tombs, mines and ruins. Raiders sometimes carry something good too.</p>'; if (r.po) return `<h3>${POTIONS[r.po].n}</h3><p>${POTIONS[r.po].t}.</p><p>You carry ${r.c}.</p>`; const B = BASE[r.b], on = worn(I, r), C = compare(I, r, era());
    return `<h3>${nameOf(r)}</h3><p>${RARE[r.r]}, ${ERAS[r.e].toLowerCase()} work. ${B.tip}</p>${r.u >= 0 ? `<p class="story">${NAMED[r.u].t}</p>` : ''}<ul>${B.mul ? line('Damage', Math.round(hitOf(r))) : ''}${B.pr ? line('Protection', Math.round(guardOf(r))) : ''}${Object.keys(r.m).filter(k => k !== 'guard' && k !== 'dmg').map(k => line(MODS[k][3](r.m[k]), '')).join('')}</ul>${on ? '<p>You are using this.</p>' : C.length ? `<p>If you use it instead:</p><ul>${C.map(([n, v, u]) => line(n, `${v > 0 ? '+' : ''}${v}${u}`, v > 0 ? 'up' : 'dn')).join('')}</ul>` : '<p>No better and no worse than what you use.</p>'}`; }
  function draw() {
    if (!open) return; const I = bag(), L = rows(), S = sums(I, era(), buffs()); sel = Math.min(sel, Math.max(0, L.length - 1)); const r = L[sel], f = friend(), html = [tab, sel, JSON.stringify(I), f, era(), JSON.stringify(S)].join('|'); if (html === was) return; was = html;
    $('header').innerHTML = `<h2>Your bag</h2>${TABS.map(([n], i) => `<button data-t="${i}" class="${i === tab ? 'on' : ''}">${n}</button>`).join('')}<span>${I.it.length} of ${CAP} pieces. Damage ${Math.round(HIT[era()] * S.melee)}, protection ${Math.round(S.pr)}</span>`;
    $('.baglist').innerHTML = L.map((q, i) => q.po ? `<button data-i="${i}" class="${i === sel ? 'on' : ''}"><i style="background:${{ red: '#b8283c', green: '#4a9a55', gold: '#e0a838', blue: '#3478c0', violet: '#8a4fc4', white: '#dfe8ee', black: '#45424f' }[POTIONS[q.po].c]};border-radius:50%"></i><b>${POTIONS[q.po].n}</b><small>${q.c}</small></button>` : `<button data-i="${i}" class="${i === sel ? 'on' : ''}"><i style="background:${RCOL[q.r]}"></i><b>${nameOf(q)}${worn(I, q) ? '<span class="w">in use</span>' : ''}</b><small>${BASE[q.b].mul ? `${Math.round(hitOf(q))} damage` : BASE[q.b].pr ? `${Math.round(guardOf(q))} protection` : ''}</small></button>`).join('') || '<p style="padding:10px;font-size:17px">Empty.</p>'; $('.baglist .on')?.scrollIntoView({ block: 'nearest' });
    $('.bagtext').innerHTML = text(I, r); $('footer').innerHTML = [['KeyE', 'E', r?.po ? 'Drink' : r && worn(I, r) ? 'Put away' : 'Use'], ['KeyR', 'R', 'Drop'], ...(f ? [['KeyF', 'F', 'Give to your friend']] : []), ['Tab', 'Tab', 'Next page'], ['KeyI', 'I', 'Close']].map(([k, n, t]) => `<button data-k="${k}"><kbd>${n}</kbd>${t}</button>`).join(''); const pk = `${r?.po || r?.id || 0}|${JSON.stringify(I.eq)}`; if (pk !== drawn) { drawn = pk; try { picture($('canvas'), r && !r.po ? r : null, I, r?.po); } catch (e) { console.warn(e); } }
  }
  function shut() { if (!open) return; open = false; el.hidden = true; onShut(); }
  return { get open() { return open; }, show() { if (!el) build(); open = true; el.hidden = false; was = drawn = ''; draw(); }, shut, key, draw, use, wheel(s) { const n = rows().length; if (n) sel = (sel + s + n) % n; draw(); }, get sel() { return rows()[sel]; }, pick(id) { tab = 0; sel = Math.max(0, rows().findIndex(r => r.id === id || r.po === id)); draw(); } };
}
