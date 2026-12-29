// The first days of a new world: hunger, a night fire that eats wood, and wolves that come for a small camp.
// It ends for good once you have what a camp needs. The host runs it and a friend sees it. Older worlds never have it.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d;
const HARSH = [0.6, 0.85, 1, 1.2], PACK = [1, 2, 2, 3];
/** empty: seconds from full to starving. meal: what one costs and gives. fire: wood a second at night. folk: food each person eats a minute. */
export const EMPTY = 240, MEAL = 8, FILL = 40, FIRE = 0.08, FOLK = 2.5, FOOD = 80, WOOD = 60, HURT = 0.9;
const blank = () => ({ v: 1, on: 0, food: [100, 100], nights: 0 });
export function mendEarly(d) { const o = blank(); if (!d || typeof d !== 'object') return o; o.on = d.on ? 1 : 0; o.food = [0, 1].map(i => num(d.food?.[i], 0, 100, 100)); o.nights = num(d.nights, 0, 99, 0) | 0; return o; }

/** q: what it needs from the game. See main.js. */
export function early(G, q) {
  let S = blank(), t = 0, folkT = 0, debt = 0, dark = false, told = [100, 100], bare = 0, came = -1;
  const on = () => !!S.on && !q.off(), harsh = () => HARSH[G.hard] ?? 1, me = () => q.guest() ? 1 : 0, night = () => G.night > 0.45;
  /** What a camp needs before the hard days are over. */
  const needs = () => G.dawn ? [['light the fire', q.burning()], ['build a shelter', G.count('tent') > 0], ['build a drying rack', G.count('rack') > 0], [`put by ${FOOD} food`, G.res.food >= FOOD], ['live through a night', S.nights > 0]]
    : [['build a house', G.count('house') > 0], [`put by ${FOOD} food`, G.res.food >= FOOD], [`put by ${WOOD} wood`, G.res.wood >= WOOD], ['live through a night', S.nights > 0]];
  const safe = () => (G.dawn ? G.dawn.n > 1 : G.age > 0) || needs().every(n => n[1]);
  function eat(h, i, quiet) {
    if (h.hp <= 0) return; if (S.food[i] >= 100 - FILL / 2) return quiet || q.tell(h, 'You are not hungry'); if (!q.canPay({ food: MEAL })) return q.tell(h, `A meal needs ${MEAL} food. Pick berries or hunt a deer`);
    q.pay({ food: MEAL }); S.food[i] = Math.min(100, S.food[i] + FILL); q.snd('pick', h); q.tell(h, 'You eat');
  }
  function belly(dt) {
    q.heroes().forEach((h, i) => {
      if (h.hp <= 0) { if (told[i] !== 101) q.scatter(); S.food[i] = Math.max(50, S.food[i]); told[i] = 101; return; }
      S.food[i] = Math.max(0, S.food[i] - dt * 100 / EMPTY * harsh()); const f = S.food[i], was = told[i], say = (at, s) => { if (f < at && was >= at) q.tell(h, s); };
      say(50, 'You are getting hungry. Press N to eat'); say(25, 'You are very hungry. Your wounds will not close'); say(1, 'You are starving. Eat, or it will kill you'); told[i] = f; if (f <= 0) q.harm(h, dt * HURT);
    });
  }
  /** Everybody else eats from the same stores. */
  function folk(dt) {
    if ((folkT += dt) < 5) return; folkT -= 5; debt += q.folk() * FOLK * harsh() / 12; const n = Math.floor(debt); debt -= n; if (n) G.res.food = Math.max(0, G.res.food - n);
    const empty = G.res.food < 1; if (empty && !bare) q.say('There is no food left. Hungry people work slowly'); bare = empty ? 1 : 0;
  }
  function nights() {
    const n = night(); if (dark && !n) { S.nights++; q.say(S.nights > 1 ? 'Morning, and you are all still here' : 'You lived through the first night'); if (q.folk() < 2) q.wanderer(); } dark = n;
    if (G.dayTo === null && G.day > 0.82 && G.day < 0.86 && came !== S.nights && !q.busy()) { came = S.nights; q.wolves(PACK[G.hard] ?? 2); }
  }
  function done() { S.on = 0; S.food = [100, 100]; q.snd('done'); q.say('You made it. The camp can feed itself now, and nobody has to count every bite'); q.save(); }
  const bar = document.createElement('div'), tag = document.createElement('p'); bar.id = 'food'; bar.title = 'Food'; bar.hidden = true; bar.append(document.createElement('i')); tag.id = 'early'; tag.hidden = true;
  const css = document.createElement('style'); css.textContent = '#bars #food{height:7px}#bars #food i{background:#8aa84a}#early{margin:6px 0 0;font-size:15px;font-weight:700;text-shadow:0 1px 3px #000c}#early[hidden],#food[hidden]{display:none}#food.low{animation:hungry 1s infinite alternate}@keyframes hungry{to{opacity:.45}}'; document.head.append(css); document.querySelector('#bars').append(bar, tag);
  return {
    get S() { return S; }, on, needs, eat: () => q.run('eat'),
    begin() { S = blank(); S.on = 1; G.res.food = G.dawn ? 10 : 20; S.food = [70, 70]; t = folkT = debt = bare = 0; dark = false; came = -1; told = [100, 100]; },
    cmd(h) { const i = q.heroes().indexOf(h); if (i >= 0 && on()) eat(h, i); },
    /** Berries go in your mouth as well as in the basket. */
    nibble(h, n) { const i = q.heroes().indexOf(h); if (i >= 0 && on()) S.food[i] = Math.min(100, S.food[i] + n); },
    /** Somebody put something in your mouth when they dragged you home. */
    fed(h) { const i = q.heroes().indexOf(h); if (i >= 0) { S.food[i] = Math.max(50, S.food[i]); told[i] = 100; } if (on()) q.scatter(); },
    heals: i => !on() || S.food[i] >= 25, breath: () => on() && S.food[me()] < 25 ? 0.5 : 1, pace: () => on() && G.res.food < 1 ? 0.6 : 1, fire: () => on() && night() ? FIRE * harsh() : 0,
    tick(dt) { if (!on() || q.trip()) return; belly(dt); folk(dt); nights(); if ((t -= dt) > 0) return; t = 1; if (safe()) done(); },
    hud() { const a = on(); bar.hidden = !a; const n = a ? needs() : [], left = n.filter(x => !x[1]), s = a && left.length ? `Stay alive: ${n.length - left.length} of ${n.length} done. Next, ${left[0][0]}${S.food[me()] < 60 ? '. N to eat' : ''}` : ''; tag.hidden = !s; if (tag._t !== s) tag.textContent = tag._t = s; if (a) { bar.firstChild.style.width = `${S.food[me()]}%`; bar.classList.toggle('low', S.food[me()] < 25); } },
    data: () => S.on ? mendEarly(S) : undefined, state: () => S.on ? { ...S, food: S.food.map(v => Math.round(v * 10) / 10) } : 0, see(d) { S = mendEarly(d); }, load(d) { S = mendEarly(d); t = folkT = debt = bare = 0; dark = false; came = -1; told = [...S.food]; },
  };
}
