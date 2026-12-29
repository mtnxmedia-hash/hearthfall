// Things that come for the village: wolves, bears and mountain lions.
// And sickness. People left to die of it get up again at night. If nobody falls sick, there are no walking dead.
// They hunt people first. Villagers run for home when they see them, and somebody has to stand in the way.
export function beasts(g, q) {
  const { rand, dist, alive, heroes, U } = q; let was = false, due = -1, quiet = 0, day = 150, told = 0, ill = rand(260, 420), cough = 0; const LAST = 170; g.graves ??= [];
  const folk = f => g.units.filter(u => u.kind === 'villager' && alive(u) && !u.team && !u.ally && f(u)), herbs = () => q.herbs();
  function sicken(u, first) { if (!u || u.sick > 0 || u.well > g.t) return; u.sick = LAST; if (u.node) { u.node.claims--; u.node = null; } q.snd('groan', u); q.say(first ? 'Somebody in the village has fallen sick. Find them and press E to care for them' : 'The sickness is spreading'); }
  /** Those who died of it lie still until dark. */
  function bury(u) { g.graves.push([+u.x.toFixed(1), +u.z.toFixed(1), u.v | 0]); q.say('The sickness has taken somebody. Do not turn your back tonight'); }
  function rise() { if (!g.graves.length) return; q.shut(); q.snd('groan'); q.say(g.graves.length > 1 ? 'The ones the sickness took are getting up' : 'The one the sickness took is getting up'); for (const [x, z, v] of g.graves.splice(0)) { const p = { x, z }; q.collide(p, 0.5); q.add('zombie', p.x, p.z, { v, wild: 1 }); } }
  function illness(dt, free) {
    if ((ill -= dt) <= 0) { ill = rand(280, 480); const L = folk(u => !u.sick); if (free && L.length > 5 && !folk(u => u.sick > 0).length && Math.random() < 0.5 + (g.res.food < 25 ? 0.35 : 0) + 0.1 * q.more() - 0.12 * herbs()) sicken(L[(Math.random() * L.length) | 0], true); }
    if (herbs()) for (const u of g.units) if (!u.team && !u.mach && alive(u) && u.hp < u.max && !(u.sick > 0) && Math.hypot(u.x, u.z) < 34) u.hp = Math.min(u.max, u.hp + dt * herbs() * 0.7);
    const S = folk(u => u.sick > 0), tick = (cough -= dt) <= 0; if (tick) cough = 9;
    for (const u of S) { u.sick -= dt / (1 + 0.3 * herbs()); if (u.sick <= 0) { u.sick = 0; if (Math.random() < 0.2 * herbs()) { u.well = g.t + 400; q.say('One of the sick has pulled through'); } else { u.taken = 1; q.kill(u); } continue; }
      if (tick) { q.cough(u); if (Math.random() < 0.16) sicken(folk(v => !v.sick && !(v.well > g.t) && dist(u, v) < 3.2)[0]); } }
  }
  const people = () => g.units.filter(u => !u.team && !u.ally && alive(u) && U[u.kind].hp < 1e8).length, mine = f => g.units.filter(u => u.team && !u.dead && f(u));
  const dry = (x, z) => q.height(x, z) > 0.6 && Math.abs(x - q.river(z)) > 15;
  /** A place out in the dark, on dry land. */
  function edge(r) { for (let i = 0; i < 40; i++) { const a = rand(6.283), x = Math.sin(a) * r, z = 6 + Math.cos(a) * r; if (dry(x, z)) return { x, z }; } return { x: -r, z: 0 }; }
  function pack(kind, n, at, o = {}) { const L = []; for (let i = 0; i < n; i++) { const p = { x: at.x + rand(-4, 4), z: at.z + rand(-4, 4) }; q.collide(p, 0.5); L.push(q.add(kind, p.x, p.z, { prowl: 1, wild: 1, ...o })); } return L; }
  const size = (a, per, top) => Math.max(1, Math.round(Math.min(top, a + people() / per) * (1 + 0.6 * q.more())));
  const COME = {
    wolves() { q.snd('howl'); q.say('Wolves. They are coming for the village'); pack('wolf', size(3, 8, 7), edge(62)); },
    bear() { q.snd('growl'); q.say('A bear is coming in from the trees'); pack('bear', people() > 22 ? 2 : 1, edge(60)); },
    lions() { q.snd('growl'); q.say('Mountain lions. Something is moving in the long grass'); pack('lion', size(1, 14, 3), edge(56)); },
  };
  function come(kind) { told = 0; quiet = 0; q.shut(); COME[kind](); }
  /** What comes tonight, or nothing. Never three quiet nights in a row. */
  function tonight() { const r = Math.random(), hard = 0.1 * q.more(); if (quiet < 2 && r > 0.6 + hard) { quiet++; return null; } const k = Math.random(); return k < 0.5 ? 'wolves' : k < 0.78 ? 'lions' : 'bear'; }
  return {
    come, tonight,
    tick(dt, free) {
      illness(dt, free); if (g.night > 0.5 && g.graves.length && !g.units.some(u => u.kind === 'villager' && u.dead && u.dead < 3)) rise();
      const night = g.night > 0.5; if (g.night < 0.2) for (const u of mine(u => u.kind === 'zombie' && !u.keep)) { q.dust(u); u.hp = 0; u.dead = 6.5; } // the sun ends them
      if (night !== was) { was = night; if (night && free && !g.dawn) due = rand(4, 22); }
      if (due > 0 && (due -= dt) <= 0) { due = -1; if (free && night) { const k = tonight(); if (k) come(k); } }
      if (!night && (day -= dt) <= 0) { day = rand(200, 340); const far = g.units.filter(u => u.kind === 'villager' && alive(u) && !u.team && Math.hypot(u.x, u.z) > 28 && Math.hypot(u.x, u.z) < 120); if (free && far.length && Math.random() < 0.5) { const v = far[(Math.random() * far.length) | 0]; for (let i = 0; i < 20; i++) { const a = rand(6.283), p = { x: v.x + Math.sin(a) * 34, z: v.z + Math.cos(a) * 34 }; if (!dry(p.x, p.z)) continue; told = 0; const lion = Math.random() < 0.5; q.snd(lion ? 'growl' : 'howl'); pack(lion ? 'lion' : 'wolf', lion ? 1 : 2, p); q.say('Something is hunting your people outside the village'); break; } } }
    },
    /** People see a beast from further off than they see a man, and they stay afraid for a while. */
    fear(u, dt) { u.afraid = Math.max(0, (u.afraid || 0) - dt); if (u.think > 0) return; let b = null, bd = 24; for (const e of g.units) if (e.team && !e.dead && !e.calm && (U[e.kind].beast || e.kind === 'zombie')) { const d = dist(u, e); if (d < (e.kind === 'mammoth' ? 12 : bd)) { bd = d; b = e; } } if (b) { u.scare = b; if (!u.afraid) { q.snd('scream', u); if (!told) { told = 1; q.say('Your people are running for home. Get between them and it'); } } u.afraid = 7; } },
    bitten(t) { if (t.kind === 'villager' && Math.random() < 0.5) sicken(t); if (t.kind === 'villager') t.taken = 1; },
    sicken, rise,
    /** Somebody sits with them. It takes food, and it works. */
    care(h, u) { if (!(u?.sick > 0) || dist(u, h) > 5) return; if (!q.pay({ food: 15 })) return q.tell(h, 'You need 15 food to nurse them'); u.sick = 0; u.taken = 0; u.well = g.t + 400; u.hp = u.max; q.snd('done', h); q.say('They will live'); },
    /** True when it does not stay down. Some of the dead rise once more, and so does anyone they bring down. */
    fallen(u) { if (u.kind === 'zombie' && !u.rose && Math.random() < 0.35) { u.rose = 1; u.hp = u.max * 0.45; u.jolt = 0.4; u.cd = 1.6; return true; } if (u.taken && u.kind === 'villager' && !u.laid) { u.laid = 1; bury(u); } return false; },
    meat: { wolf: 12, lion: 20, bear: 70 },
  };
}
