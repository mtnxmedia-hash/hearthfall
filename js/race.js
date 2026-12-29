// The race: two friends start in the cave, each in their own fresh world, and the first to break the other's home wins.
// The fights themselves are matches in versus.js. This file holds the clock, the help for whoever is behind, the way from the
// stone ages into the main game, and the strip at the top. The state lives in G.race and is saved with the race's own world.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), fin = Number.isFinite, obj = d => !!d && typeof d === 'object' && !Array.isArray(d), okId = s => typeof s === 'string' && /^[a-z0-9]{12}$/.test(s);
export const CALM = 480, REST = 300, WARN = 40, SLOT = 'hearthfall.race', LAST = 8;
/** From the longhouse to the first hall. */
export const JOIN = { food: 260, wood: 200, stone: 100, hide: 30 };
/** The main game's ages cost more in a race, or they would fly past. By the age you are leaving. */
const TOLL = { 4: 5, 5: 4.5, 6: 4, 7: 3.5 };
const HELP = { gather: 0.6, cost: 0.35, home: 0.7 }, PACE = 1.5;

/** 0 when level or ahead, 1 when two whole ages behind. */
export const behind = (mine, theirs) => clamp((theirs - mine) / 2, 0, 1);
export const gatherOf = b => PACE * (1 + HELP.gather * b), priceOf = (c, b) => c && Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.ceil(v * (1 - HELP.cost * b))])), sturdyOf = b => 1 + HELP.home * b;

export function mendRace(d) {
  if (!obj(d) || !okId(d.id)) return null; const n = (v, a, b, e) => fin(v) ? clamp(v, a, b) : e;
  return { id: d.id, host: d.host ? 1 : 0, pal: okId(d.pal) ? d.pal : '', name: String(d.name || '').slice(0, 18), t: n(d.t, 0, 1e6, 0), safe: n(d.safe, 0, 1e6 + REST, CALM), tired: n(d.tired, 0, 1e6 + REST, CALM), over: d.over === 1 || d.over === -1 ? d.over : 0, p: n(d.p, 1, LAST + 1, 1), n: n(d.n, 0, 999, 0) | 0 };
}
/** Writes the end of a march into a race. won: the marcher broke the home. */
export function settleRace(r, mine, att, won) { if (!r || r.over) return; r.n++; if (won) r.over = mine === att ? 1 : -1; else if (mine === att) r.tired = r.t + REST; else r.safe = r.t + REST; }

/**
 * The step nobody had built: a saved New Stone Age world becomes an Ember Age world. Works on a plain save and gives back a new one.
 * metal(id) says whether a starting ore pile is gold or iron, which the stone ages keep hidden.
 */
export function cross(d, metal) {
  if (!d?.dawn || d.dawn.n !== 3) return null; const o = JSON.parse(JSON.stringify(d)), TO = { tent: 'house', rack: 'store' }; delete o.dawn; o.age = 0; o.up = { steel: 0, mail: 0 };
  o.builds = o.builds.map(b => { const q = [...b]; if (Object.hasOwn(TO, q[0])) q[0] = TO[q[0]]; if (q[0] === 'hall') { q[5] = 1100; q[6] = 1; } else if (b[0] !== q[0]) q[5] = Math.round(q[5] * (q[0] === 'house' ? 2.1 : 2)); return q; }); o.nodes = o.nodes.filter(([i]) => !metal(i)); return o;
}

const D = g => g.dawn || {}, home = g => g.hall, people = g => g.units.filter(u => u.kind === 'villager' && !u.dead).length, step = (title, hint, obj, at = home, more = {}) => ({ ch: 0, title, hint, obj, at, ...more });
/** A guide step never holds back somebody who has already moved on an age. */
const past = g => !g.dawn || g.dawn.n > 1;
const reach = (label, f) => [{ label, get: g => [f(g) ? 1 : 0, 1] }];
export const STEPS = [
  step('Bare hands again', 'Hold the mouse button on trees and loose rock. Everything counts, and your friend is doing the same.', [{ label: 'Gather wood', get: g => [past(g) ? 15 : g.hand.wood, 15] }, { label: 'Gather stone', get: g => [past(g) ? 10 : g.hand.stone, 10] }], g => g.hand.wood < 15 ? g.nearNode('tree') : g.nearNode('stone')),
  step('Fire first', 'You have a hand axe now. Bring 20 wood to the ring of stones and press E.', reach('Light the fire', g => D(g).lit), () => ({ x: 0, z: 9 }), { start: g => { if (g.dawn) g.dawn.axe = 1; } }),
  step('Meat and hides', 'Press 3 for a spear and bring down deer. Welcome more people at the cave. Shelters make room for them.', [{ label: 'Bring home hides', get: g => [past(g) ? 20 : g.hand.hide || 0, 20] }, { label: 'People in the kin', get: g => [past(g) ? 5 : people(g), 5] }], g => g.deer.filter(q => !q.dead).sort((a, b) => Math.hypot(a.x - g.player.x, a.z - g.player.z) - Math.hypot(b.x - g.player.x, b.z - g.player.z))[0] || g.hall),
  step('The Middle Stone Age', 'Press E at the cave to lead the kin on. Then you can give people spears.', reach('Reach the Middle Stone Age', g => !g.dawn || g.dawn.n > 1)),
  step('The New Stone Age', 'Hunters guard your home and march with you. Walls and fields come with the next age.', reach('Reach the New Stone Age', g => !g.dawn || g.dawn.n > 2)),
  step('The first hall', 'Press E at the longhouse to raise a real hall. Shelters become houses, racks become storehouses, and you learn to see metal.', reach('Raise the hall', g => !g.dawn)),
  step('The Timber Age', 'A barracks gives you spearmen and archers. Press E at the hall to go on.', reach('Reach the Timber Age', g => !g.dawn && g.age > 0)),
  step('The Iron Age', 'Stone walls, a smithy and watchtowers come next.', reach('Reach the Iron Age', g => !g.dawn && g.age > 1)),
  step('The Crown Age', 'Knights and the keep. Gold pays for it.', reach('Reach the Crown Age', g => !g.dawn && g.age > 2)),
  step('The Powder Age', 'Muskets hit hard and load slowly. They only march against a home that has reached the Crown Age.', reach('Reach the Powder Age', g => !g.dawn && g.age > 3)),
  step('Take their home', 'You have climbed as far as there is. Press Y and march.', reach('Break your friend’s home', g => g.race?.over === 1)),
];

/** q: AGES (all eight names), RES, cost(stage) for the next age, vs() for versus, host(), code(), swap(d), read(), save(), node(id), note, fresh(state), title(), steady. */
export function race(G, q) {
  const $ = s => document.querySelector(s), now = () => performance.now(), S = { pal: null, at: -1e9, tryAt: 0 }, vs = () => q.vs(), on = () => !!G.race;
  const stage = () => G.dawn ? G.dawn.n : 4 + G.age;
  const due = s => { const c = q.cost(s), k = TOLL[s] || 1; return c && Object.fromEntries(Object.entries(c).map(([r, v]) => [r, v * k])); };
  /** How far along this world is: whole ages, plus how much of the next one is already in the stores. */
  function progress() { const s = stage(), c = due(s); if (!c) return s; const k = Object.keys(c); return s + 0.95 * k.reduce((a, r) => a + Math.min(1, (G.res[r] || 0) / c[r]), 0) / k.length; }
  const lag = () => on() && S.pal && !G.race.over ? behind(progress(), S.pal.p) : 0, here = () => !!S.pal && now() - S.at < 8000 && vs().linked;
  const waiting = () => on() && !G.race.over && !vs().on && !here(), left = k => Math.max(0, Math.ceil(G.race[k] - G.race.t));
  /** Why a march cannot start, or ''. who: 1 my own march, 0 theirs on me. */
  function no(mine) { const r = G.race; if (!r) return 'There is no race'; if (r.over) return 'This race is won'; if (!here()) return 'Your friend is not in the race just now'; if (mine) { const a = left('tired'), b = Math.ceil(S.pal.safe); return a > 0 || b > 0 ? `You can march in ${clock(Math.max(a, b))}` : ''; } return left('safe') > 2 ? 'Their home is still safe' : ''; }
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const card = () => on() ? { id: G.race.id, p: Math.round(progress() * 100) / 100, safe: left('safe'), over: G.race.over } : null;
  function see(m) { if (!obj(m) || !on() || m.id !== G.race.id) return false; S.pal = { p: fin(m.p) ? clamp(m.p, 1, LAST + 1) : 1, safe: fin(m.safe) ? clamp(m.safe, 0, CALM) : CALM, over: m.over === 1 || m.over === -1 ? m.over : 0 }; S.at = now(); G.race.p = S.pal.p; return true; }

  const css = document.createElement('style'); css.textContent = `#rc{position:fixed;right:16px;top:226px;width:188px;box-sizing:border-box;background:#0a1222cc;border-bottom:4px solid var(--madder);border-radius:3px;padding:8px 12px;font-weight:700;font-size:16px;pointer-events:none;z-index:2;display:grid;gap:7px}#rc small{display:block;font-size:14px;font-weight:400;color:var(--soft)}#rc .bar{height:6px;background:#0009;border-radius:3px;overflow:hidden;margin-top:3px}#rc i{display:block;height:100%}#rc .you i{background:#6fa8ff}#rc .foe i{background:#ff7a68}#rc[hidden],#rcWait[hidden]{display:none}#rcWait{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);background:#0a1222e6;border-radius:4px;padding:18px 28px;font-size:20px;text-align:center;pointer-events:none;z-index:3;max-width:min(560px,90vw)}#rcWait b{display:block;font-size:26px;margin-bottom:6px}`; document.head.append(css);
  const mk = id => { const e = document.createElement('div'); e.id = id; e.hidden = true; document.body.append(e); return e; }, strip = mk('rc'), wait = mk('rcWait'), html = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const ageName = p => q.AGES[clamp(Math.floor(p), 1, LAST) - 1], half = (c, n, p) => `<span class="${c}">${n}<small>${ageName(p)}</small><div class="bar"><i style="width:${Math.round((p >= LAST ? 1 : p % 1) * 100)}%"></i></div></span>`;
  function bar() {
    const show = on() && !vs().on && G.mode !== 'title' && !$('#hud').hidden; strip.hidden = !show; const w = show && waiting(); wait.hidden = !w || G.mode !== 'play'; if (!show) return; const r = G.race, pal = q.esc(vs().S.pal?.name || r.name || 'Your friend'), a = left('safe'), b = Math.max(left('tired'), Math.ceil(S.pal?.safe ?? CALM)), l = lag();
    const mid = r.over ? r.over === 1 ? 'You won the race' : `${pal} won the race` : a > 0 && b > 0 && r.n === 0 ? `Calm for ${clock(Math.max(a, b))}` : b > 0 ? `March in ${clock(b)}` : 'Press Y to march'; const low = r.over ? 'Press Y for a rematch' : l > 0.05 ? 'You are behind, so your people work harder' : a > 0 ? `Your home is safe for ${clock(a)}` : 'Your home can be attacked';
    const k = vs().S.ask, road = !r.over && k?.mode === 'storm' && (vs().phase === 'asked' || vs().phase === 'asking') ? clock(Math.max(0, Math.ceil(WARN - (now() - k.at) / 1000))) : '';
    html(strip, half('you', 'You', progress()) + half('foe', pal, S.pal?.p ?? r.p) + (road ? `<span>${k.mine ? 'You arrive' : 'They arrive'} in ${road}<small>${k.mine ? 'Your people are on the road' : 'Get back to your home, or press Y to meet them now'}</small></span>` : `<span>${mid}<small>${low}</small></span>`)); if (w) html(wait, `<b>The race is waiting for ${pal}</b>${vs().linked ? 'They are here, but not in the race yet. They can press Continue the race on their title screen.' : r.host ? `Your room is open${q.code() ? `, code ${q.esc(q.code())}` : ''}. It goes on by itself when they are back.` : 'Trying to reach them. It goes on by itself when they are back.'}`);
  }
  /** Once a second and a half, even with the game paused. */
  function pulse() {
    if (!on() || G.mode === 'title') return; if (vs().linked) { if (!vs().on) vs().tell(card()); return; }
    if (vs().on || G.race.over || now() < S.tryAt) return; S.tryAt = now() + 6000; if (G.race.host) q.host(); else if (q.pal()) vs().join(q.pal());
  }
  q.steady(1500, pulse);
  return {
    STEPS, S, get on() { return on(); }, get waiting() { return waiting(); }, get lag() { return lag(); }, get here() { return here(); }, stage, progress, no, card, see, bar, cross, left, clock,
    more: () => on() ? gatherOf(lag()) : 1, price: c => on() && c ? priceOf(due(stage()) || c, lag()) : c, home: () => sturdyOf(lag()), pack: () => mendRace(G.race),
    tick(dt) { if (on() && !G.race.over) G.race.t += dt; },
    load(d) { G.race = mendRace(d); S.pal = null; S.at = -1e9; },
    /** Both said yes: a new pair of worlds. */
    begin(id, host, name) { S.pal = null; S.at = -1e9; q.fresh(mendRace({ id, host, name, t: 0, safe: CALM, tired: CALM, p: 1 })); q.note('The race is on. Good luck'); },
    /** The New Stone Age ends here. True when the world has turned. */
    leap() { if (!on() || G.dawn?.n !== 3) return false; if (!q.save()) { q.note('Not in the middle of a fight. Try again in a moment'); return false; } const d = cross(q.read(), q.metal); if (!d) return false; q.swap(d); return true; },
  };
}
