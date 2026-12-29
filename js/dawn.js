// The stone ages: a new world that begins in a cave. It has its own story, its own save and its own rules,
// and it never touches the Hearthfall story or a world already being played.
export const AGES = ['Old Stone Age', 'Middle Stone Age', 'New Stone Age'];
export const CAST = { una: ['Una', 'Eldest of the kin'], kinyou: ['You', 'Youngest hunter of the kin'], oska: ['Oska', 'Chief of the Red Hand'], neve: ['Neve', 'Chief of the River Folk'] };
export const TRIBES = [
  { id: 'red', n: 'the Red Hand', chief: 'oska', x: -108, z: -72, gift: { food: 120 }, brings: 'spears', mask: 1 },
  { id: 'river', n: 'the River Folk', chief: 'neve', x: 122, z: -34, gift: { hide: 40 }, brings: 'nets', mask: 2 },
];
export const DEN = { x: -52, z: 58 }, BEAR = { x: 56, z: -52 }, HERD = { x: 72, z: 74 };
export const WAYS = { hunt: ['Hunters', 'Your side hits a tenth harder, for ever'], grow: ['Growers', 'Farms give a quarter more, for ever'], trade: ['Traders', 'Gifts and hides go a quarter further, for ever'] };
/** What each age costs, what may be built in it, and what each grade needs. */
export const COST = [null, null, { food: 90, wood: 60, hide: 20 }, { food: 220, wood: 140, stone: 60, hide: 40 }];
export const NEEDS = { hitch: 2, stable: 3, tent: 1, rack: 1, totem: 2, menhir: 3, farm: 3, wall: 3, gate: 3, pen: 3, tannery: 3 };
export const WINTER = 200, FURS = [0, 0.45, 0.62, 0.75];

export const CHAPTERS = [
  { title: 'The cold cave', text: 'Before there were kings, or iron, or walls, there were five people and a hole in a hill. This is where all of it starts.' },
  { title: 'Other fires', text: 'You have fire, and fur, and a stone that cuts. Now you see that there are other smokes in the valley.' },
  { title: 'The ones who stayed', text: 'Every summer the kin have followed the herds. This year somebody asks what would happen if you did not.' },
];
export const INTRO = [
  'The ice has gone back to the north, and it has left a valley behind.',
  'There is no word for the valley. There is hardly a word for anything.',
  'Five of you came over the hills. You found a cave. It is dry, it is empty, and it is very cold.',
];

const talk = () => ({ label: 'Speak with Una', get: g => [g.talked ? 1 : 0, 1] }), una = g => g.maren, fire = () => ({ x: 0, z: 9 }), D = g => g.dawn || {};
const tribe = (i, title, hint, begin) => ({ ch: 1, title, hint, begin, obj: [{ label: `Settle things with ${TRIBES[i].n}`, get: g => [['friend', 'beaten'].includes(D(g).tribes?.[i]) ? 1 : 0, 1] }], at: () => ({ x: TRIBES[i].x, z: TRIBES[i].z }) });
export const STEPS = [
  { ch: 0, title: 'Five of us', hint: 'Una is by the ring of stones. Walk up to her and press E.', obj: [talk()], at: una,
    end: [['una', 'You are awake. Good. I counted us in the night. Still five.'], ['una', 'We have the cave. We have our hands. That is all of it, so we begin with the hands.'], ['kinyou', 'What do you need?'], ['una', 'Wood that is dry. Stone that is sharp. I will show you what they are for.']] },
  { ch: 0, title: 'Bare hands', hint: 'Hold the mouse button on trees and loose rock to pull pieces away. It is slow without a tool.', obj: [{ label: 'Gather wood', get: g => [g.hand.wood, 15] }, { label: 'Gather stone', get: g => [g.hand.stone, 10] }], at: g => g.hand.wood < 15 ? g.nearNode('tree') : g.nearNode('stone'),
    end: [['una', 'Now hit this one with that one. No. At the edge, and as if you mean it.'], ['una', 'There. Feel that. My mother’s mother found that edge, and nobody has made a better one.'], ['kinyou', 'It cuts.'], ['una', 'Everything after this will be somebody making it cut a little better.']] },
  { ch: 0, title: 'The red flower', hint: 'You have a hand axe now, on 1. Bring 20 wood to the ring of stones and press E.', start: g => { D(g).axe = 1; g.setDay(0.66); }, obj: [{ label: 'Light the fire', get: g => [D(g).lit ? 1 : 0, 1] }], at: fire,
    end: [['una', 'Look at their faces. None of us has seen the others at night before.'], ['una', 'Stay near it when it is dark. Away from it the cold gets into you, and it does not ask first.']] },
  { ch: 0, title: 'What runs', hint: 'Press 3 for a throwing spear. Hold the mouse button, aim a little high, let go. Deer bolt when you come close.', start: g => g.setDay(0.3), obj: [{ label: 'Bring home hides', get: g => [g.hand.hide || 0, 20] }], at: g => g.deer.filter(d => !d.dead).sort((a, b) => Math.hypot(a.x - g.player.x, a.z - g.player.z) - Math.hypot(b.x - g.player.x, b.z - g.player.z))[0] || g.hall,
    end: [['una', 'Meat for four days, and the skin besides. We thank it, and then we use every part.']] },
  { ch: 0, title: 'A second skin', hint: 'Press B and build a drying rack. The kin turn hides into furs on it, and furs keep the cold out.', start: g => g.gift({ wood: 10 }), obj: [{ label: 'Build a drying rack', get: g => [g.count('rack'), 1] }], at: g => g.sites()[0] || g.hall,
    end: [['una', 'Put it round you. The deer was warm all winter in this. Now you will be.']] },
  { ch: 0, title: 'Eyes past the light', hint: 'Press 2 for your club. Wolves are bold in the dark, but near the fire they bite half as hard.', raid: true, start: g => { g.setDay(0.8); D(g).wolves(4, 1); }, obj: [{ label: 'Drive off the wolves', get: g => g.raidCount() }], at: g => g.nearFoe() || fire(),
    end: [['una', 'They were hungry, that is all. So were we, last week.'], ['kinyou', 'One of them just sat and watched the fire.'], ['una', 'Yes. I saw that one too.']] },
  { ch: 0, title: 'More than five', hint: 'Go to the cave, press E, and lead the kin into the Middle Stone Age. It costs 90 food, 60 wood and 20 hides.', start: g => g.setDay(0.28), obj: [{ label: 'Reach the Middle Stone Age', get: g => [D(g).n > 1 ? 1 : 0, 1] }], at: g => g.hall },

  { ch: 1, title: 'The hunting party', hint: 'Go to the cave and press E to give people spears. Q makes them follow, hold or charge.', begin: [['una', 'You hunt well alone. Alone is how my brother hunted.'], ['una', 'Take others. Show them where to stand.']], obj: [{ label: 'Arm hunters', get: g => [g.troops('hunter'), 3] }], at: g => g.hall },
  { ch: 1, title: 'The one that sleeps', hint: 'A cave bear has the good ground to the north-east. Let your hunters take its eye, then strike from the side.', start: g => D(g).bear(), obj: [{ label: 'Bring down the cave bear', get: g => [D(g).slain?.bear ? 1 : 0, 1] }], at: g => g.units.find(u => u.kind === 'bear' && !u.dead) || BEAR },
  { ch: 1, title: 'The one that watched', hint: 'Go to the wolf den in the south-west. Wear a wolf down, then face it and press E to share your meat (20 food).', begin: [['kinyou', 'That wolf is back. It follows us, and it does not hunt us.'], ['una', 'It wants the fire. So would you. Go and see if it wants us as well.']], start: g => D(g).den(), obj: [{ label: 'Win a wolf', get: g => [D(g).tamed || 0, 1] }], at: g => g.units.find(u => u.kind === 'wolf' && !u.dead) || DEN,
    end: [['una', 'It sleeps with its back to us. That is trust, or it is tired. With people it is the same.']] },
  tribe(0, 'The Red Hand', 'Walk west to their camp and speak with Oska. You can bring a gift, or bring a fight.', [['una', 'The smoke in the west has a name. They press their hands on the rock in red, so that nobody forgets them.'], ['una', 'Go and be seen. How you do it is yours to choose.']]),
  tribe(1, 'The River Folk', 'Cross the river to the east and speak with Neve. The water is shallow enough to wade.', [['una', 'Now the ones across the water. They eat fish and laugh at us. I have never minded them.']]),
  { ch: 1, title: 'The great beast', hint: 'A mammoth is grazing in the south-east. Bring every hunter you have. It is slow to anger, and slow to stop.', begin: [['una', 'When I was small I saw one fall. We ate until the snow went, and we slept inside its bones.']], start: g => D(g).mammoth(), obj: [{ label: 'Bring down the mammoth', get: g => [D(g).slain?.mammoth ? 1 : 0, 1] }], at: g => g.units.find(u => u.kind === 'mammoth' && !u.dead) || HERD,
    end: [['una', 'Look how quiet they are. Nobody wants to be the first to be happy.'], ['kinyou', 'There were only a few of them left on the hill.'], ['una', 'Yes. Remember that you saw them.']] },
  { ch: 1, title: 'The cave is too small', hint: 'Go to the cave and lead the kin into the New Stone Age. It costs 220 food, 140 wood, 60 stone and 40 hides.', start: g => g.setDay(0.28), obj: [{ label: 'Reach the New Stone Age', get: g => [D(g).n > 2 ? 1 : 0, 1] }], at: g => g.hall },

  { ch: 2, title: 'Roofs of our own', hint: 'Press B for shelters. Face one and press U to turn it into a hide tent, then into a mammoth bone hut.', obj: [{ label: 'Raise shelters', get: g => [g.count('tent'), 3] }, { label: 'Improve one', get: g => [g.builds.some(b => b.kind === 'tent' && b.lvl > 1) ? 1 : 0, 1] }], at: g => g.sites()[0] || g.hall },
  { ch: 2, title: 'What we dropped', hint: 'Build a farm, then press G and send people to gather food. They will work the field.', begin: [['una', 'Come and look. This is where we spilled the grass seed last summer.'], ['kinyou', 'It grew.'], ['una', 'It grew where we dropped it. Think about that until your head hurts. I did.']], obj: [{ label: 'Plant a field', get: g => [g.count('farm'), 1] }, { label: 'People gathering food', get: g => [g.units.filter(u => u.kind === 'villager' && u.job === 'food' && !u.dead).length, 2] }], at: g => g.sites()[0] || g.hall },
  { ch: 2, title: 'Stones for the sky', hint: 'Press B and raise a standing stone. Everybody has to pull.', obj: [{ label: 'Raise a standing stone', get: g => [g.count('menhir'), 1] }], at: g => g.sites()[0] || g.hall,
    end: [['kinyou', 'What does it do?'], ['una', 'It stays. We have never made a thing that stays.']] },
  { ch: 2, title: 'Before the snow', hint: 'Winter is coming. Shelters make room for more people, and nothing grows in the snow, so fill your stores.', obj: [{ label: 'People in the village', get: g => [D(g).people(), 12] }, { label: 'Food put by', get: g => [Math.floor(g.res.food), 300] }], at: g => g.hall },
  { ch: 2, title: 'The long winter', hint: 'Keep your stores above nothing until the thaw. Hunt if you must. Stay warm.', begin: [['una', 'There. The first flakes. Nobody goes far alone now.']], start: g => { D(g).snow ??= 0; }, obj: [{ label: 'Winter gone by', get: g => [Math.min(100, Math.floor((D(g).snow || 0) / WINTER * 100)), 100] }], at: fire,
    end: [['una', 'Listen. Water, running. That is the ice letting go.'], ['una', 'I have counted us again. All here. I ran out of fingers, and I was so glad to run out.'], ['una', 'They will ask you what kind of people we are. You had better have an answer.'],
      { choice: Object.entries(WAYS).map(([k, [n, t]]) => ({ text: `We are ${n.toLowerCase()}. (${t})`, flag: ['way', k], then: [['una', { hunt: 'Then teach the children to be quiet, and to be brave, in that order.', grow: 'Then we stay. Put your hand on the ground. That is ours now, and we are its.', trade: 'Then go and learn their names. A person whose name you know is hard to rob.' }[k]]] })) }] },
  { ch: 2, title: 'The first village', hint: 'Keep building for as long as you like. The Copper Age is the next chapter still to be made, and this world will carry on into it.', final: true, obj: [], at: g => g.hall },
];

export const fresh = () => ({ n: 1, lit: 0, axe: 0, tamed: 0, tribes: ['', ''], slain: {}, cold: [100, 100], night: 0 });
/** A saved or received dawn, with anything strange put right. */
export function mend(d) {
  if (!d || typeof d !== 'object') return null; const o = fresh(), n = (v, a, b, e) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : e;
  o.n = n(d.n, 1, 3, 1) | 0; o.lit = d.lit ? 1 : 0; o.axe = d.axe ? 1 : 0; o.tamed = n(d.tamed, 0, 99, 0) | 0; o.night = n(d.night, 0, 1e6, 0) | 0;
  o.tribes = [0, 1].map(i => ['friend', 'beaten', 'war'].includes(d.tribes?.[i]) ? d.tribes[i] : ''); for (const k of ['bear', 'mammoth']) if (d.slain?.[k]) o.slain[k] = 1;
  o.cold = [0, 1].map(i => n(d.cold?.[i], 0, 100, 100)); if (Number.isFinite(d.snow)) o.snow = n(d.snow, 0, WINTER, 0); if (Object.hasOwn(WAYS, d.way ?? '')) o.way = d.way; if (d.end) o.end = 1; return o;
}
export const plain = d => d && mend(d);

/** The running side of it. g is the game; q holds what it needs from it. */
export function dawn(g, q) {
  const { rand, dist, alive, heroes, U } = q; let t = 0, meal = 0, hungry = 0, said = {};
  const live = (k, f = () => true) => g.units.filter(u => u.kind === k && !u.dead && f(u));
  const night = () => g.night > 0.45, winter = () => !!g.dawn && Number.isFinite(g.dawn.snow) && g.dawn.snow < WINTER, best = () => g.builds.reduce((m, b) => b.kind === 'rack' && b.prog >= 1 ? Math.max(m, b.lvl) : m, 0);
  const warmAt = p => (g.dawn.lit && Math.hypot(p.x, p.z - 9) < 13) || g.builds.some(b => (b.kind === 'tent' || b.kind === 'hall') && b.prog >= 1 && dist(b, p) < (b.kind === 'hall' ? 8 : 4.6)) || TRIBES.some((c, i) => g.dawn.tribes[i] !== 'war' && Math.hypot(p.x - c.x, p.z - c.z) < 9);
  const people = () => g.units.filter(u => !u.team && !u.dead && !u.ally && (u.kind === 'villager' || u.kind === 'hunter')).length + heroes().length;
  const ring = (n, k, x, z, r, o) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rand(0.5), p = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; q.collide(p, 0.5); q.add(k, p.x, p.z, o ? o(p, i) : {}); } };
  /** Things the story asks for. They hang on the saved record while it is running, and are never saved with it. */
  const helpers = {
    people,
    wolves(n, quest) { n = Math.round(n * (1 + q.more())); if (quest) g.raidTotal += n; q.snd('howl'); q.say('Wolves, coming out of the dark'); const a = rand(6.283); ring(n, 'wolf', Math.sin(a) * 52, Math.cos(a) * 52, 4, () => ({ quest: !!quest, prowl: 1 })); },
    bear() { if (!g.dawn.slain.bear && !live('bear').length) q.add('bear', BEAR.x, BEAR.z, { home: { ...BEAR }, face: 2.4 }); },
    den() { const n = 3 - live('wolf', u => u.den).length; if (n > 0) ring(n, 'wolf', DEN.x, DEN.z + 3, 3, p => ({ home: { ...p }, den: 1 })); },
    mammoth() { if (!g.dawn.slain.mammoth && !live('mammoth').length) q.add('mammoth', HERD.x, HERD.z, { home: { ...HERD } }); },
  };
  const bind = () => { for (const k in helpers) Object.defineProperty(g.dawn, k, { value: helpers[k], enumerable: false, configurable: true }); };
  /** Tribes stand in their camps when somebody is near, and go home when nobody is. */
  function camps() {
    if (g.dawn.n < 2) return; TRIBES.forEach((c, i) => {
      const s = g.dawn.tribes[i], near = Math.min(...heroes().map(h => Math.hypot(h.x - c.x, h.z - c.z))), mine = live('kin', u => u.tr === i), n = Math.round((i ? 5 : 6) * (1 + 0.5 * q.more()));
      if (s === 'war') { if (!mine.length) { if (near < 80 && g.dawn.war !== i) { g.dawn.war = i; ring(n, 'kin', c.x, c.z, 6, p => ({ tr: i, v: 2 + i, home: { ...p } })); } else if (g.dawn.war === i) { g.dawn.tribes[i] = 'beaten'; g.dawn.war = -1; q.snd('done'); q.gift({ food: 60, hide: 30 }); q.say(`${cap(c.n)} lay down their spears. Two of them walk home with you`); join(2); q.redress(); q.save(); } } return; }
      if (s !== 'beaten' && near < 95 && !mine.length) ring(5, 'kin', c.x, c.z, 6, p => ({ tr: i, v: 2 + i, calm: true, home: { ...p } })); if (near > 150) for (const u of mine) { u.hp = 0; u.dead = 7.9; }
      if (!live(c.chief).length) q.add(c.chief, c.x + 1.5, c.z + 3.5, { at: { x: c.x + 1.5, z: c.z + 3.5 } });
      if (near < 40 && !said[i]) { said[i] = 1; q.say(s ? `${cap(c.n)} know you` : `The camp of ${c.n}. They have seen you`); }
    });
  }
  const cap = t => t[0].toUpperCase() + t.slice(1), join = n => { for (let i = 0; i < n; i++) q.add('villager', rand(-3, 3), 14 + rand(3)); };
  function chief(u) {
    const i = TRIBES.findIndex(c => c.chief === u.kind), c = TRIBES[i], s = g.dawn.tribes[i], w = u.kind, y = g.dawn.way === 'trade' ? 0.75 : 1, cost = Object.fromEntries(Object.entries(c.gift).map(([k, v]) => [k, Math.round(v * y)])), words = Object.entries(cost).map(([k, v]) => `${v} ${k === 'hide' ? 'hides' : k}`).join(', ');
    if (s === 'friend') return q.talk([[w, i ? 'Sit. Eat. You are too thin to be proud.' : 'Your hand is on our rock now. It does not wash off.']]); if (s === 'beaten') return q.talk([[w, i ? 'You won. We are still better at fish.' : 'You hit hard. We remember it without anger. Mostly.']]); if (s === 'war') return;
    q.talk([[w, i ? 'So this is who has been frightening the deer. You are smaller than the smoke.' : 'You walk loudly, for somebody who came alone.'], [w, i ? 'We have more fish than we can eat, and no furs. What have you got?' : 'We are hungry, and we are strong. Those two do not sit well together. So. What are you?'],
      { choice: [{ text: `Friends. Here is a gift. (${words}. Two of them join you)`, flag: ['tribe', `${i}:gift`], then: [] }, { text: 'Stronger than you. Pick up your spears.', flag: ['tribe', `${i}:war`], then: [[w, i ? 'Oh, you poor thing. All right.' : 'Good. I was tired of talking.']] }, { text: 'Not today.', flag: ['tribe', `${i}:no`], then: [] }] }]);
  }
  function flag(k, v) {
    if (k === 'way' && Object.hasOwn(WAYS, v)) { g.dawn.way = v; q.say(`You are ${WAYS[v][0].toLowerCase()}. ${WAYS[v][1]}`); return true; }
    if (k !== 'tribe') return false; const [n, what] = String(v).split(':'), i = +n, c = TRIBES[i]; if (!c || g.dawn.tribes[i]) return true;
    if (what === 'gift') { const y = g.dawn.way === 'trade' ? 0.75 : 1, cost = Object.fromEntries(Object.entries(c.gift).map(([r, a]) => [r, Math.round(a * y)])); if (!q.pay(cost)) { q.say('You have not brought enough. Come back with the gift'); return true; } g.dawn.tribes[i] = 'friend'; q.snd('done'); join(2); q.say(`${cap(c.n)} are your friends. Two of them walk home with you`); q.redress(); q.save(); }
    if (what === 'war') { g.dawn.tribes[i] = 'war'; g.dawn.war = i; q.snd('horn'); const m = live('kin', u => u.tr === i); for (const u of m) u.calm = false; const n2 = Math.round(6 * (1 + 0.5 * q.more())) - m.length; if (n2 > 0) ring(n2, 'kin', c.x, c.z, 7, p => ({ tr: i, v: 2 + i, home: { ...p } })); }
    return true;
  }
  /** Cold creeps in at night and all winter, away from fire and shelter. */
  function cold(dt) {
    const hs = heroes(); hs.forEach((h, i) => {
      if (h.hp <= 0) return; const warm = warmAt(h) || h.x < -4500, bite = (night() ? 0.8 : 0) + (winter() ? 0.7 : 0) + (h.y < -0.15 && (night() || winter()) ? 1.5 : 0), c = g.dawn.cold; c[i] = Math.max(0, Math.min(100, c[i] + dt * (warm ? 14 : bite ? -bite * (1 - FURS[best()]) : 5)));
      if (c[i] < 30 && bite && !warm && !(g.t < (said['c' + i] || 0))) { said['c' + i] = g.t + 25; q.tell(h, 'You are getting cold. Find a fire'); } if (c[i] <= 0) q.freeze(h, dt * 2.5);
    });
  }
  function season(dt) {
    if (!winter()) return; const d = g.dawn, was = d.snow; d.snow = Math.min(WINTER, d.snow + dt); meal += dt; if (meal > 4) { meal = 0; const need = Math.ceil(people() * 0.45); g.res.food = Math.max(0, g.res.food - need); }
    if (g.res.food < 1) { hungry += dt; if (hungry > 12) { hungry = 4; q.say('There is nothing left to eat. Hunt, or people will leave'); d.snow = Math.max(0, d.snow - 6); const v = live('villager'); if (v.length > 5 && Math.random() < 0.5) q.leave(v[v.length - 1]); } } else hungry = 0;
    for (const k of [0.3, 0.7]) if (was < WINTER * k && d.snow >= WINTER * k) helpers.wolves(d.n + 1); if (d.snow >= WINTER) { q.snd('done'); q.say('The snow is going'); }
  }
  function hands() { // free people see for themselves what is short
    if (!g.auto.town || !g.dawn.lit || g.sites().length) return; const f = live('villager', u => !u.job && !u.own); if (f.length < 2 && !(f.length && g.dawn.n > 1)) return; const N = { food: 1, wood: 1.1, stone: 0.5 }, k = Object.keys(N).filter(j => j !== 'stone' || q.known('stone')).sort((a, b) => (g.res[a] / N[a] + 60 * q.jobs(a)) - (g.res[b] / N[b] + 60 * q.jobs(b)))[0]; q.setJob(f[0], k);
  }
  return {
    bind, warmAt, winter, night, people, chief, flag, furs: () => FURS[best()],
    tick(dt) {
      if (!g.dawn) return; cold(dt); season(dt); if ((t -= dt) > 0) return; t = 1; camps(); hands(); const s = STEPS[g.step], d = g.dawn; if (s.title === 'The one that sleeps') helpers.bear(); if (s.title === 'The great beast') helpers.mammoth(); if (s.title === 'The one that watched' && !live('wolf').length) helpers.den();
      const dusk = g.day > 0.8 && g.day < 0.84; if (dusk && !d.dusk && d.n > 1 && !s.raid && g.step > 7) { d.night++; const far = heroes().every(h => Math.hypot(h.x, h.z) > 90); if (!far) { if (d.n > 2 && d.night % 2) { const n = Math.round((2 + Math.min(4, d.night / 3)) * (1 + q.more())); q.snd('horn'); q.say('Strangers with spears, from the north'); ring(n, 'kin', rand(-20, 20), -70, 4, () => ({ v: 4 })); } else if (d.night % 3 === 1) helpers.wolves(2 + Math.min(4, d.night >> 1)); else q.menace(); } } if (dusk !== !!d.dusk) Object.defineProperty(d, 'dusk', { value: dusk, enumerable: false, configurable: true, writable: true });
    },
    /** How the beasts think. Wolves hunt people, a bear guards its ground, a mammoth only wants to be left alone. */
    beast(u, dt) {
      if (u.calm) return; const k = u.kind; u.mad = Math.max(0, (u.mad || 0) - dt); if (u.think <= 0) { u.think = 0.4; const r = u.mad > 0 ? 40 : k === 'mammoth' ? 0 : u.home ? 13 : 70; u.target = r ? q.nearest(u, r) : null; if (u.home && dist(u, u.home) > 45 && !u.mad) u.target = null; }
      if (u.target && (u.target.isPlayer ? u.target.hp > 0 : alive(u.target))) { if (u.hit?.b && !u.hit.b.team && u.stuck > 0.4 && (k === 'bear' || k === 'mammoth' || u.quest)) return q.fight(u, u.hit.b, dt); return q.fight(u, u.target, dt); }
      if (u.prowl) { u.age = (u.age || 0) + dt; if (!u.quest && !night() && u.age > 40) { q.go(u, u.x * 1.4, u.z * 1.4, dt, 0.5, 1); if (Math.hypot(u.x, u.z) > 120) { u.hp = 0; u.dead = 7.9; } return; } return void q.go(u, 0, 12, dt, 5, 0.8); }
      u.wt = (u.wt || 0) - dt; if (u.wt < 0) { u.wt = rand(5, 11); const a = rand(6.283), r = rand(k === 'mammoth' ? 14 : 5), h = u.home || u; u.wx = h.x + Math.sin(a) * r; u.wz = h.z + Math.cos(a) * r; } if (u.wx !== undefined) q.go(u, u.wx, u.wz, dt, 1, 0.35);
    },
    /** Near the fire a wolf bites half as hard. */
    softer: (from, at) => from?.kind === 'wolf' && g.dawn?.lit && Math.hypot(at.x, at.z - 9) < 12 ? 0.5 : 1,
    slain(u) { if (!g.dawn) { const n = q.meat(u.kind); if (n) q.gift({ food: n }); return; } const d = g.dawn, y = d?.way === 'trade' ? 1.25 : 1, m = { wolf: [15, 6], lion: [25, 8], bear: [140, 40], mammoth: [420, 90] }[u.kind]; if (!d || !m) return; q.gift({ food: m[0], hide: Math.round(m[1] * y) }); if (u.kind === 'mammoth' || (u.kind === 'bear' && !u.wild)) { d.slain[u.kind] = 1; q.snd('done'); } },
    canTame: (u, h) => !!g.dawn && g.dawn.n > 1 && u.kind === 'wolf' && alive(u) && u.hp <= u.max * 0.5 && dist(u, h) < 4,
    tame(u, h) { if (live('packwolf').length >= g.dawn.n * 2) return q.tell(h, 'You cannot feed another wolf yet'); if (!q.pay({ food: 20 })) return q.tell(h, 'You need 20 food to share'); const { x, z } = u; if (u.quest) g.raidDone++; q.drop(u); q.add('packwolf', x, z, { grp: 1 }); g.dawn.tamed++; q.snd('done', h); q.say('It takes the meat. Then it follows you home'); },
  };
}
